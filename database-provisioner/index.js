require('dotenv').config()
const Docker = require('dockerode')
const { v4: uuidv4 } = require('uuid')
const bcrypt = require('bcrypt')
const express = require('express')

class DatabaseProvisioner {
  constructor() {
    this.docker = new Docker()
    this.databases = new Map() // In-memory storage for demo - use persistent storage in production
    this.app = express()
    this.setupRoutes()
  }

  setupRoutes() {
    this.app.use(express.json())

    // Provision a new database
    this.app.post('/provision', async (req, res) => {
      try {
        const { projectId, subdomain, databaseType, environment = 'production' } = req.body

        if (!projectId || !subdomain || !databaseType) {
          return res.status(400).json({
            error: 'Missing required fields: projectId, subdomain, databaseType'
          })
        }

        const result = await this.provisionDatabase(projectId, subdomain, databaseType, environment)
        res.json(result)
      } catch (error) {
        console.error('Database provisioning error:', error)
        res.status(500).json({ error: error.message })
      }
    })

    // Get database info
    this.app.get('/database/:projectId', (req, res) => {
      const { projectId } = req.params
      const database = this.databases.get(projectId)
      
      if (!database) {
        return res.status(404).json({ error: 'Database not found' })
      }

      res.json({
        projectId: database.projectId,
        type: database.type,
        status: database.status,
        connectionString: database.connectionString,
        createdAt: database.createdAt
      })
    })

    // Delete database
    this.app.delete('/database/:projectId', async (req, res) => {
      try {
        const { projectId } = req.params
        await this.deleteDatabase(projectId)
        res.json({ message: 'Database deleted successfully' })
      } catch (error) {
        console.error('Database deletion error:', error)
        res.status(500).json({ error: error.message })
      }
    })

    // List all databases
    this.app.get('/databases', (req, res) => {
      const databases = Array.from(this.databases.values()).map(db => ({
        projectId: db.projectId,
        subdomain: db.subdomain,
        type: db.type,
        status: db.status,
        createdAt: db.createdAt
      }))
      res.json(databases)
    })

    // Health check
    this.app.get('/health', (req, res) => {
      res.json({ 
        status: 'healthy',
        timestamp: new Date().toISOString(),
        databases: this.databases.size
      })
    })
  }

  async provisionDatabase(projectId, subdomain, databaseType, environment) {
    console.log(`Provisioning ${databaseType} database for project ${projectId}`)

    // Check if database already exists
    if (this.databases.has(projectId)) {
      const existing = this.databases.get(projectId)
      if (existing.status === 'running') {
        return {
          status: 'exists',
          connectionString: existing.connectionString,
          message: 'Database already exists and is running'
        }
      }
    }

    const dbConfig = {
      projectId,
      subdomain,
      type: databaseType,
      environment,
      containerName: `${databaseType}-${projectId}-${environment}`,
      databaseName: projectId.replace(/-/g, '_'),
      username: `user_${projectId.replace(/-/g, '_')}`,
      password: this.generateSecurePassword(),
      createdAt: new Date().toISOString(),
      status: 'provisioning'
    }

    // Store initial config
    this.databases.set(projectId, dbConfig)

    try {
      let container
      let connectionString

      switch (databaseType) {
        case 'postgresql':
          container = await this.createPostgreSQLContainer(dbConfig)
          connectionString = `postgresql://${dbConfig.username}:${dbConfig.password}@localhost:${container.port}/${dbConfig.databaseName}`
          break

        case 'mysql':
          container = await this.createMySQLContainer(dbConfig)
          connectionString = `mysql://${dbConfig.username}:${dbConfig.password}@localhost:${container.port}/${dbConfig.databaseName}`
          break

        case 'mongodb':
          container = await this.createMongoDBContainer(dbConfig)
          connectionString = `mongodb://${dbConfig.username}:${dbConfig.password}@localhost:${container.port}/${dbConfig.databaseName}`
          break

        case 'redis':
          container = await this.createRedisContainer(dbConfig)
          connectionString = `redis://localhost:${container.port}`
          break

        default:
          throw new Error(`Unsupported database type: ${databaseType}`)
      }

      // Update database config with container info
      dbConfig.containerId = container.id
      dbConfig.port = container.port
      dbConfig.connectionString = connectionString
      dbConfig.status = 'running'
      
      this.databases.set(projectId, dbConfig)

      console.log(`✅ Database provisioned successfully for project ${projectId}`)

      return {
        status: 'success',
        projectId,
        databaseType,
        connectionString,
        containerId: container.id,
        port: container.port,
        credentials: {
          username: dbConfig.username,
          password: dbConfig.password,
          database: dbConfig.databaseName
        }
      }

    } catch (error) {
      // Update status to failed
      dbConfig.status = 'failed'
      dbConfig.error = error.message
      this.databases.set(projectId, dbConfig)
      
      throw error
    }
  }

  async createPostgreSQLContainer(config) {
    const port = await this.getAvailablePort(5432)
    
    const container = await this.docker.createContainer({
      Image: 'postgres:15-alpine',
      name: config.containerName,
      Env: [
        `POSTGRES_DB=${config.databaseName}`,
        `POSTGRES_USER=${config.username}`,
        `POSTGRES_PASSWORD=${config.password}`,
        'POSTGRES_HOST_AUTH_METHOD=md5'
      ],
      HostConfig: {
        PortBindings: {
          '5432/tcp': [{ HostPort: port.toString() }]
        },
        RestartPolicy: {
          Name: 'unless-stopped'
        }
      },
      Labels: {
        'vercel-clone.project': config.projectId,
        'vercel-clone.service': 'database',
        'vercel-clone.type': 'postgresql'
      }
    })

    await container.start()
    
    // Wait for database to be ready
    await this.waitForDatabase('postgresql', {
      host: 'localhost',
      port: port,
      database: config.databaseName,
      username: config.username,
      password: config.password
    })

    return { id: container.id, port }
  }

  async createMySQLContainer(config) {
    const port = await this.getAvailablePort(3306)
    
    const container = await this.docker.createContainer({
      Image: 'mysql:8.0',
      name: config.containerName,
      Env: [
        `MYSQL_DATABASE=${config.databaseName}`,
        `MYSQL_USER=${config.username}`,
        `MYSQL_PASSWORD=${config.password}`,
        'MYSQL_ROOT_PASSWORD=rootpassword'
      ],
      HostConfig: {
        PortBindings: {
          '3306/tcp': [{ HostPort: port.toString() }]
        },
        RestartPolicy: {
          Name: 'unless-stopped'
        }
      },
      Labels: {
        'vercel-clone.project': config.projectId,
        'vercel-clone.service': 'database',
        'vercel-clone.type': 'mysql'
      }
    })

    await container.start()
    
    // Wait for database to be ready
    await this.waitForDatabase('mysql', {
      host: 'localhost',
      port: port,
      database: config.databaseName,
      user: config.username,
      password: config.password
    })

    return { id: container.id, port }
  }

  async createMongoDBContainer(config) {
    const port = await this.getAvailablePort(27017)
    
    const container = await this.docker.createContainer({
      Image: 'mongo:7.0',
      name: config.containerName,
      Env: [
        `MONGO_INITDB_ROOT_USERNAME=${config.username}`,
        `MONGO_INITDB_ROOT_PASSWORD=${config.password}`,
        `MONGO_INITDB_DATABASE=${config.databaseName}`
      ],
      HostConfig: {
        PortBindings: {
          '27017/tcp': [{ HostPort: port.toString() }]
        },
        RestartPolicy: {
          Name: 'unless-stopped'
        }
      },
      Labels: {
        'vercel-clone.project': config.projectId,
        'vercel-clone.service': 'database',
        'vercel-clone.type': 'mongodb'
      }
    })

    await container.start()
    
    // Wait for database to be ready
    await this.waitForDatabase('mongodb', {
      host: 'localhost',
      port: port,
      username: config.username,
      password: config.password,
      database: config.databaseName
    })

    return { id: container.id, port }
  }

  async createRedisContainer(config) {
    const port = await this.getAvailablePort(6379)
    
    const container = await this.docker.createContainer({
      Image: 'redis:7-alpine',
      name: config.containerName,
      Cmd: ['redis-server', '--requirepass', config.password],
      HostConfig: {
        PortBindings: {
          '6379/tcp': [{ HostPort: port.toString() }]
        },
        RestartPolicy: {
          Name: 'unless-stopped'
        }
      },
      Labels: {
        'vercel-clone.project': config.projectId,
        'vercel-clone.service': 'database',
        'vercel-clone.type': 'redis'
      }
    })

    await container.start()
    
    // Wait for database to be ready
    await this.waitForDatabase('redis', {
      host: 'localhost',
      port: port,
      password: config.password
    })

    return { id: container.id, port }
  }

  async waitForDatabase(type, config, maxRetries = 30) {
    console.log(`Waiting for ${type} database to be ready...`)
    
    for (let i = 0; i < maxRetries; i++) {
      try {
        switch (type) {
          case 'postgresql':
            const { Client } = require('pg')
            const pgClient = new Client(config)
            await pgClient.connect()
            await pgClient.query('SELECT 1')
            await pgClient.end()
            break

          case 'mysql':
            const mysql = require('mysql2/promise')
            const mysqlConnection = await mysql.createConnection(config)
            await mysqlConnection.query('SELECT 1')
            await mysqlConnection.end()
            break

          case 'mongodb':
            const { MongoClient } = require('mongodb')
            const mongoClient = new MongoClient(`mongodb://${config.username}:${config.password}@${config.host}:${config.port}/${config.database}`)
            await mongoClient.connect()
            await mongoClient.db(config.database).admin().ping()
            await mongoClient.close()
            break

          case 'redis':
            const redis = require('redis')
            const redisClient = redis.createClient({
              host: config.host,
              port: config.port,
              password: config.password
            })
            await redisClient.connect()
            await redisClient.ping()
            await redisClient.quit()
            break
        }
        
        console.log(`✅ ${type} database is ready`)
        return true
      } catch (error) {
        console.log(`Waiting for ${type} database... (${i + 1}/${maxRetries})`)
        await this.sleep(2000) // Wait 2 seconds
      }
    }
    
    throw new Error(`${type} database failed to start within ${maxRetries * 2} seconds`)
  }

  async deleteDatabase(projectId) {
    const database = this.databases.get(projectId)
    
    if (!database) {
      throw new Error('Database not found')
    }

    try {
      if (database.containerId) {
        const container = this.docker.getContainer(database.containerId)
        
        // Stop and remove container
        try {
          await container.stop()
        } catch (error) {
          console.warn('Container was already stopped:', error.message)
        }
        
        await container.remove({ force: true })
        console.log(`✅ Container ${database.containerId} removed`)
      }
      
      // Remove from memory
      this.databases.delete(projectId)
      
    } catch (error) {
      console.error('Error deleting database:', error)
      throw error
    }
  }

  async getAvailablePort(preferredPort) {
    // Simple port allocation - in production, use a proper port manager
    let port = preferredPort
    
    while (await this.isPortInUse(port)) {
      port += 1
    }
    
    return port
  }

  async isPortInUse(port) {
    return new Promise((resolve) => {
      const net = require('net')
      const server = net.createServer()
      
      server.once('error', () => resolve(true))
      server.once('listening', () => {
        server.close()
        resolve(false)
      })
      
      server.listen(port)
    })
  }

  generateSecurePassword() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*'
    let password = ''
    
    for (let i = 0; i < 16; i++) {
      password += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    
    return password
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  async start(port = 9001) {
    return new Promise((resolve) => {
      this.app.listen(port, () => {
        console.log(`🗄️  Database Provisioner running on port ${port}`)
        console.log(`📊 Supported databases:`)
        console.log(`   ✅ PostgreSQL`)
        console.log(`   ✅ MySQL`)
        console.log(`   ✅ MongoDB`)
        console.log(`   ✅ Redis`)
        resolve()
      })
    })
  }

  // Cleanup on shutdown
  async cleanup() {
    console.log('Cleaning up database provisioner...')
    
    for (const [projectId, database] of this.databases.entries()) {
      if (database.containerId && database.status === 'running') {
        try {
          const container = this.docker.getContainer(database.containerId)
          await container.stop()
          console.log(`Stopped container for project ${projectId}`)
        } catch (error) {
          console.error(`Failed to stop container for project ${projectId}:`, error.message)
        }
      }
    }
  }
}

// Handle graceful shutdown
process.on('SIGINT', async () => {
  console.log('Received SIGINT, shutting down gracefully...')
  if (global.provisioner) {
    await global.provisioner.cleanup()
  }
  process.exit(0)
})

process.on('SIGTERM', async () => {
  console.log('Received SIGTERM, shutting down gracefully...')
  if (global.provisioner) {
    await global.provisioner.cleanup()
  }
  process.exit(0)
})

// Start the provisioner if run directly
if (require.main === module) {
  const provisioner = new DatabaseProvisioner()
  global.provisioner = provisioner
  provisioner.start()
}

module.exports = { DatabaseProvisioner }



