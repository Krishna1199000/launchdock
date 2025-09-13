const express = require('express')
const { generateSlug } = require('random-word-slugs')
const { ECSClient, RunTaskCommand } = require('@aws-sdk/client-ecs')
const { Server } = require('socket.io')
const cors = require('cors')
const { z } = require('zod')
const { PrismaClient } = require('@prisma/client')
const { createClient } = require('@clickhouse/client')
const { Kafka } = require('kafkajs')
const { v4: uuidv4 } = require('uuid')
const fs = require('fs')
const path = require('path')

// Import route handlers
const projectRoutes = require('./routes/projects')
const deploymentRoutes = require('./routes/deployments')
const envVarRoutes = require('./routes/env-vars')
const authRoutes = require('./routes/auth')
const githubRoutes = require('./routes/github')
const logRoutes = require('./routes/logs')


const app = express()
const PORT = process.env.PORT || 9000

// Initialize services
const prisma = new PrismaClient({})

const io = new Server({ cors: '*' })

const kafka = new Kafka({
    clientId: `api`,
    brokers: [process.env.KAFKA_BROKERS],
    ssl: {
        ca: [fs.readFileSync(path.join(__dirname, process.env.KAFKA_SSL_CA_PATH || 'ca.pem'), 'utf-8')]
    },
    sasl: {
        username: process.env.KAFKA_USERNAME,
        password: process.env.KAFKA_PASSWORD,
        mechanism: 'plain'
    }
})

const clickHouseClient = createClient({
    host: process.env.CLICKHOUSE_HOST,
    database: process.env.CLICKHOUSE_DATABASE,
    username: process.env.CLICKHOUSE_USERNAME,
    password: process.env.CLICKHOUSE_PASSWORD
})

const consumer = kafka.consumer({ groupId: 'api-server-logs-consumer' })

const ecsClient = new ECSClient({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
})

const config = {
    ECS_CLUSTER: process.env.ECS_CLUSTER,
    ECS_TASK_DEFINITION: process.env.ECS_TASK_DEFINITION,
    ECS_SUBNETS: process.env.ECS_SUBNETS.split(','),
    ECS_SECURITY_GROUPS: process.env.ECS_SECURITY_GROUPS.split(',')
}

// Make services available to routes
app.locals.prisma = prisma
app.locals.clickHouseClient = clickHouseClient
app.locals.ecsClient = ecsClient
app.locals.config = config
app.locals.io = io

// Middleware
app.use(express.json())
app.use(cors())

// Mount organized routes
app.use('/api/projects', projectRoutes)
app.use('/api/deployments', deploymentRoutes)
app.use('/api', envVarRoutes)  // Includes both /api/projects/:id/env-vars and /api/env-vars
app.use('/api/auth', authRoutes)
app.use('/api/github', githubRoutes)
app.use('/api/logs', logRoutes)

// Legacy endpoints for backward compatibility
app.post('/project', async (req, res) => {
    // Redirect to new API
    res.redirect(307, '/api/projects')
})

app.post('/deploy', async (req, res) => {
    // Redirect to new API
    res.redirect(307, '/api/deployments')
})

app.get('/logs/:id', async (req, res) => {
    // Redirect to new API
    res.redirect(301, `/api/logs/${req.params.id}`)
})

// Enhanced WebSocket handling for real-time logs
io.on('connection', socket => {
    console.log('Client connected:', socket.id)
    
    socket.on('subscribe', channel => {
        socket.join(channel)
        console.log(`Client ${socket.id} subscribed to ${channel}`)
        socket.emit('message', JSON.stringify({ 
            type: 'subscription',
            message: `Subscribed to ${channel}`,
            timestamp: new Date().toISOString()
        }))
    })
    
    socket.on('unsubscribe', channel => {
        socket.leave(channel)
        console.log(`Client ${socket.id} unsubscribed from ${channel}`)
        socket.emit('message', JSON.stringify({ 
            type: 'unsubscription',
            message: `Unsubscribed from ${channel}`,
            timestamp: new Date().toISOString()
        }))
    })
    
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id)
    })
    
    // Send initial connection message
    socket.emit('message', JSON.stringify({
        type: 'connection',
        message: 'Connected to log stream',
        timestamp: new Date().toISOString()
    }))
})

// Start WebSocket server
io.listen(9002, () => console.log('Socket Server running on port 9002'))

async function initkafkaConsumer() {
    await consumer.connect();
    await consumer.subscribe({ topics: ['container-logs'], fromBeginning: true })

    await consumer.run({

        eachBatch: async function ({ batch, heartbeat, commitOffsetsIfNecessary, resolveOffset }) {

            const messages = batch.messages;
            console.log(`Recv. ${messages.length} messages..`)
            for (const message of messages) {
                if (!message.value) continue;
                const stringMessage = message.value.toString()
                const { PROJECT_ID, DEPLOYMENT_ID, log } = JSON.parse(stringMessage)
                console.log({ log, DEPLOYMENT_ID })
                try {
                    // Store log in ClickHouse
                    const { query_id } = await clickHouseClient.insert({
                        table: 'log_events',
                        values: [{ event_id: uuidv4(), deployment_id: DEPLOYMENT_ID, log }],
                        format: 'JSONEachRow'
                    })
                    console.log('Stored log with query_id:', query_id)
                    
                    // Broadcast log to WebSocket clients subscribed to this deployment
                    const channel = `container-logs:${DEPLOYMENT_ID}`
                    io.to(channel).emit('message', JSON.stringify({
                        type: 'log',
                        deployment_id: DEPLOYMENT_ID,
                        project_id: PROJECT_ID,
                        log: log,
                        timestamp: new Date().toISOString()
                    }))
                    
                    resolveOffset(message.offset)
                    await commitOffsetsIfNecessary(message.offset)
                    await heartbeat()
                } catch (err) {
                    console.error('Error processing log message:', err)
                }

            }
        }
    })
}

initkafkaConsumer()

app.listen(PORT, () => console.log(`API Server Running..${PORT}`))