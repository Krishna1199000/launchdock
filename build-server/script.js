require('dotenv').config()
const { exec } = require('child_process')
const path = require('path')
const fs = require('fs')
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3')
const mime = require('mime-types')
const { Kafka } = require('kafkajs')
const fetch = require('node-fetch')

const s3Client = new S3Client({
    region: process.env.AWS_REGION,
    credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY
    }
})

const PROJECT_ID = process.env.PROJECT_ID
const DEPLOYMENT_ID = process.env.DEPLOYMENT_ID // Fixed typo: DEPLOYEMENT_ID -> DEPLOYMENT_ID
const API_URL = process.env.API_URL || 'http://localhost:9000'
const REPO_URL = process.env.REPO_URL
const SUB_DOMAIN = process.env.SUB_DOMAIN

function assertEnv(name, value) {
    if (!value || String(value).trim().length === 0) {
        throw new Error(`Missing required env: ${name}`)
    }
}

assertEnv('API_URL', API_URL)
assertEnv('PROJECT_ID', PROJECT_ID)
assertEnv('DEPLOYMENT_ID', DEPLOYMENT_ID)
assertEnv('REPO_URL', REPO_URL)
assertEnv('SUB_DOMAIN', SUB_DOMAIN)

// Kafka configuration with fallback
let kafka = null
let producer = null

function initializeKafka() {
    try {
        const brokers = process.env.KAFKA_BROKERS.split(',').map(b => b.trim())
        
        kafka = new Kafka({
            clientId: `docker-build-server-${DEPLOYMENT_ID}`,
            brokers: brokers,
            ssl: {
                ca: [fs.readFileSync(path.join(__dirname, 'ca.pem'), 'utf-8')]
            },
            sasl: {
                mechanism: 'plain',
                username: process.env.KAFKA_USERNAME,
                password: process.env.KAFKA_PASSWORD
            }
        })
        
        producer = kafka.producer()
        console.log('Kafka initialized successfully')
        return true
    } catch (error) {
        console.error('Failed to initialize Kafka:', error.message)
        return false
    }
}

async function publishLog(log) {
    if (!producer) {
        console.log(`[LOG] ${log}`)
        return
    }
    
    try {
        await producer.send({ 
            topic: `container-logs`, 
            messages: [{ 
                key: 'log', 
                value: JSON.stringify({ PROJECT_ID, DEPLOYMENT_ID, log }) 
            }] 
        })
    } catch (error) {
        console.error('Failed to publish log to Kafka:', error.message)
        console.log(`[LOG] ${log}`)
    }
}

async function updateDeploymentStatus(status) {
    try {
        // Validate required parameters
        if (!DEPLOYMENT_ID) {
            console.error('DEPLOYMENT_ID is not set, cannot update status')
            return
        }
        
        if (!API_URL) {
            console.error('API_URL is not set, cannot update status')
            return
        }

        const url = `${API_URL}/api/deployments/${DEPLOYMENT_ID}/status`
        console.log(`Updating deployment status to ${status} at: ${url}`)
        
        const response = await fetch(url, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status })
        })
        
        if (!response.ok) {
            const errorText = await response.text()
            console.error(`Failed to update deployment status: ${response.status} ${response.statusText} - ${errorText}`)
        } else {
            console.log(`Successfully updated deployment status to: ${status}`)
        }
    } catch (error) {
        console.error('Error updating deployment status:', error)
        // Log additional error details for debugging
        if (error.code) {
            console.error('Error code:', error.code)
        }
        if (error.errno) {
            console.error('Error number:', error.errno)
        }
        if (error.syscall) {
            console.error('System call:', error.syscall)
        }
    }
}

function run(cmd, cwd) {
    return new Promise((resolve, reject) => {
        const p = exec(cmd, { cwd }, (error, stdout, stderr) => {
            if (error) return reject(error)
            resolve({ stdout, stderr })
        })
        p.stdout.on('data', d => process.stdout.write(d))
        p.stderr.on('data', d => process.stderr.write(d))
    })
}

async function validateRepo(url) {
    if (!/^https?:\/\/|^git@/i.test(url)) {
        throw new Error(`Invalid REPO_URL format: ${url}`)
    }
    try {
        await run(`git ls-remote ${url}`, process.cwd())
    } catch (e) {
        throw new Error(`Repository not reachable: ${url}`)
    }
}

async function init() {
    try {
        console.log('🚀 Starting build process...')
        console.log('Environment variables:')
        console.log('- PROJECT_ID:', PROJECT_ID)
        console.log('- DEPLOYMENT_ID:', DEPLOYMENT_ID)
        console.log('- API_URL:', API_URL)
        console.log('- REPO_URL:', REPO_URL)
        
        // Initialize Kafka (optional)
        const kafkaInitialized = initializeKafka()
        if (kafkaInitialized) {
            try {
                await producer.connect()
                console.log('✅ Connected to Kafka successfully')
            } catch (kafkaError) {
                console.error('❌ Failed to connect to Kafka:', kafkaError.message)
                console.log('⚠️  Continuing without Kafka logging...')
            }
        }
        
        await publishLog('Build Started...')
        await updateDeploymentStatus('IN_PROGRESS')

        console.log('🔍 Validating repository...')
        await validateRepo(REPO_URL)
        
        const workDir = path.join(__dirname, 'work')
        if (!fs.existsSync(workDir)) {
            fs.mkdirSync(workDir, { recursive: true })
        }

        console.log('📥 Cloning repository...')
        await publishLog('Cloning repository...')
        await run(`git clone ${REPO_URL} src`, workDir)
        
        console.log('📦 Installing dependencies...')
        await publishLog('Installing dependencies...')
        
        // Check if package.json exists
        const packageJsonPath = path.join(workDir, 'src', 'package.json')
        if (!fs.existsSync(packageJsonPath)) {
            console.log('No package.json found, skipping npm install')
            await publishLog('No package.json found, skipping npm install')
        } else {
            // Check if package-lock.json exists, use npm ci if it does, otherwise use npm install
            const packageLockPath = path.join(workDir, 'src', 'package-lock.json')
            if (fs.existsSync(packageLockPath)) {
                console.log('Found package-lock.json, using npm ci')
                await publishLog('Found package-lock.json, using npm ci')
        await run(`npm ci`, path.join(workDir, 'src'))
            } else {
                console.log('No package-lock.json found, using npm install')
                await publishLog('No package-lock.json found, using npm install')
                await run(`npm install`, path.join(workDir, 'src'))
            }
        }
        
        console.log('🔨 Building project...')
        await publishLog('Building project...')
        
        // Check if package.json exists and has a build script
        if (fs.existsSync(packageJsonPath)) {
            const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
            if (packageJson.scripts && packageJson.scripts.build) {
                try {
        await run(`npm run build`, path.join(workDir, 'src'))
                } catch (buildError) {
                    console.error('Build failed, checking if it\'s a static site...')
                    await publishLog('Build failed, checking if it\'s a static site...')
                    
                    // Check if it's a static site that doesn't need building
                    const publicDir = path.join(workDir, 'src', 'public')
                    const indexHtml = path.join(workDir, 'src', 'index.html')
                    
                    if (fs.existsSync(publicDir) || fs.existsSync(indexHtml)) {
                        console.log('Static site detected, skipping build step')
                        await publishLog('Static site detected, skipping build step')
                    } else {
                        throw buildError
                    }
                }
            } else {
                console.log('No build script found in package.json')
                await publishLog('No build script found in package.json')
            }
        } else {
            console.log('No package.json found, checking for static files...')
            await publishLog('No package.json found, checking for static files...')
        }
        
        // Check for common build output directories
        const possibleBuildDirs = ['dist', 'build', 'out', '.next', 'public']
        let buildOutputPath = null
        
        for (const dir of possibleBuildDirs) {
            const dirPath = path.join(workDir, 'src', dir)
            if (fs.existsSync(dirPath)) {
                buildOutputPath = dirPath
                console.log(`📁 Found build output in: ${dir}`)
                await publishLog(`Found build output in: ${dir}`)
                break
            }
        }
        
        // If no build directory found, check if it's a static site in the root
        if (!buildOutputPath) {
            const srcDir = path.join(workDir, 'src')
            const indexHtml = path.join(srcDir, 'index.html')
            const publicDir = path.join(srcDir, 'public')
            
            if (fs.existsSync(indexHtml) || fs.existsSync(publicDir)) {
                buildOutputPath = srcDir
                console.log(`📁 Using root directory as build output`)
                await publishLog(`Using root directory as build output`)
            } else {
                throw new Error('Build output directory not found. Checked: dist, build, out, .next, public, and root directory')
            }
        }
        
        // Count total files to upload
        function countFiles(dirPath) {
            let count = 0
            const items = fs.readdirSync(dirPath)
            
            for (const item of items) {
                const itemPath = path.join(dirPath, item)
                if (fs.lstatSync(itemPath).isDirectory()) {
                    count += countFiles(itemPath)
                } else {
                    count++
                }
            }
            return count
        }
        
        const totalFiles = countFiles(buildOutputPath)
        console.log(`📤 Starting to upload ${totalFiles} files`)
        await publishLog(`Starting to upload ${totalFiles} files`)
        
        // Function to recursively upload files
        async function uploadDirectory(dirPath, s3Prefix = '') {
            const items = fs.readdirSync(dirPath)
            
            for (const item of items) {
                const itemPath = path.join(dirPath, item)
                const s3Key = s3Prefix ? `${s3Prefix}/${item}` : item
                
                if (fs.lstatSync(itemPath).isDirectory()) {
                    // Recursively upload subdirectories
                    await uploadDirectory(itemPath, s3Key)
                } else {
                    console.log(`📤 Uploading ${s3Key}`)
                    await publishLog(`uploading ${s3Key}`)

            const command = new PutObjectCommand({
                Bucket: process.env.S3_BUCKET || 'propalai',
                        // Upload under subdomain prefix so reverse proxy path matches
                        Key: `__outputs/${SUB_DOMAIN}/${s3Key}`,
                        Body: fs.createReadStream(itemPath),
                        ContentType: mime.lookup(itemPath) || 'application/octet-stream'
            })

            await s3Client.send(command)
                    console.log(`✅ Uploaded ${s3Key}`)
                    await publishLog(`uploaded ${s3Key}`)
                }
            }
        }
        
        // Upload all files recursively
        await uploadDirectory(buildOutputPath)
        
        console.log('🎉 Deployment Complete!')
        await publishLog(`Deployment Complete`)
        await updateDeploymentStatus('READY')
        console.log('Done...')
        process.exit(0)
    } catch (error) {
        console.error('❌ Build failed:', error)
        await publishLog(`Build failed: ${error.message}`)
        await updateDeploymentStatus('FAIL')
        process.exit(1)
    }
}

init()