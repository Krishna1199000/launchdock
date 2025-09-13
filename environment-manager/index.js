require('dotenv').config()
const express = require('express')
const crypto = require('crypto')
const bcrypt = require('bcrypt')
const Joi = require('joi')
const helmet = require('helmet')
const cors = require('cors')

class EnvironmentManager {
  constructor() {
    this.app = express()
    this.environments = new Map() // In production, use encrypted database
    this.encryptionKey = process.env.ENCRYPTION_KEY || this.generateEncryptionKey()
    this.setupMiddleware()
    this.setupRoutes()
  }

  setupMiddleware() {
    this.app.use(helmet())
    this.app.use(cors())
    this.app.use(express.json({ limit: '1mb' }))
    
    // Request logging
    this.app.use((req, res, next) => {
      console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`)
      next()
    })
  }

  setupRoutes() {
    // Get environment variables for a project
    this.app.get('/environments/:projectId', (req, res) => {
      try {
        const { projectId } = req.params
        const { environment = 'production', includeSecrets = 'false' } = req.query

        const envKey = `${projectId}:${environment}`
        const envData = this.environments.get(envKey)

        if (!envData) {
          return res.status(404).json({ 
            error: 'Environment not found',
            projectId,
            environment
          })
        }

        const variables = this.decryptEnvironmentVariables(envData.variables)
        
        // Filter out secret values unless explicitly requested
        const filteredVariables = variables.map(variable => ({
          ...variable,
          value: variable.isSecret && includeSecrets !== 'true' 
            ? '***HIDDEN***' 
            : variable.value
        }))

        res.json({
          projectId,
          environment,
          variables: filteredVariables,
          updatedAt: envData.updatedAt
        })

      } catch (error) {
        console.error('Error fetching environment variables:', error)
        res.status(500).json({ error: 'Failed to fetch environment variables' })
      }
    })

    // Set environment variables for a project
    this.app.post('/environments/:projectId', async (req, res) => {
      try {
        const { projectId } = req.params
        const { environment = 'production', variables } = req.body

        // Validate input
        const schema = Joi.object({
          environment: Joi.string().valid('development', 'staging', 'production').default('production'),
          variables: Joi.array().items(
            Joi.object({
              key: Joi.string().pattern(/^[A-Z][A-Z0-9_]*$/).required(),
              value: Joi.string().required(),
              isSecret: Joi.boolean().default(false),
              description: Joi.string().optional()
            })
          ).required()
        })

        const { error, value } = schema.validate({ environment, variables })
        if (error) {
          return res.status(400).json({ 
            error: 'Validation failed',
            details: error.details
          })
        }

        const envKey = `${projectId}:${value.environment}`
        
        // Encrypt sensitive variables
        const encryptedVariables = this.encryptEnvironmentVariables(value.variables)
        
        const envData = {
          projectId,
          environment: value.environment,
          variables: encryptedVariables,
          createdAt: this.environments.has(envKey) ? 
            this.environments.get(envKey).createdAt : 
            new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }

        this.environments.set(envKey, envData)

        // Return success without exposing secret values
        const responseVariables = value.variables.map(variable => ({
          key: variable.key,
          isSecret: variable.isSecret,
          description: variable.description,
          value: variable.isSecret ? '***HIDDEN***' : variable.value
        }))

        res.json({
          status: 'success',
          projectId,
          environment: value.environment,
          variables: responseVariables,
          message: `${value.variables.length} environment variables saved`
        })

      } catch (error) {
        console.error('Error saving environment variables:', error)
        res.status(500).json({ error: 'Failed to save environment variables' })
      }
    })

    // Update specific environment variable
    this.app.put('/environments/:projectId/:key', async (req, res) => {
      try {
        const { projectId, key } = req.params
        const { environment = 'production', value, isSecret = false, description } = req.body

        // Validate input
        const schema = Joi.object({
          value: Joi.string().required(),
          isSecret: Joi.boolean().default(false),
          description: Joi.string().optional()
        })

        const { error, value: validatedData } = schema.validate({ value, isSecret, description })
        if (error) {
          return res.status(400).json({ 
            error: 'Validation failed',
            details: error.details
          })
        }

        const envKey = `${projectId}:${environment}`
        const envData = this.environments.get(envKey)

        if (!envData) {
          return res.status(404).json({ 
            error: 'Environment not found',
            projectId,
            environment
          })
        }

        // Decrypt existing variables
        const variables = this.decryptEnvironmentVariables(envData.variables)
        
        // Find and update the variable
        const variableIndex = variables.findIndex(v => v.key === key)
        
        if (variableIndex === -1) {
          return res.status(404).json({ 
            error: 'Environment variable not found',
            key
          })
        }

        variables[variableIndex] = {
          key,
          value: validatedData.value,
          isSecret: validatedData.isSecret,
          description: validatedData.description
        }

        // Re-encrypt and save
        envData.variables = this.encryptEnvironmentVariables(variables)
        envData.updatedAt = new Date().toISOString()
        this.environments.set(envKey, envData)

        res.json({
          status: 'success',
          message: `Environment variable ${key} updated`,
          variable: {
            key,
            isSecret: validatedData.isSecret,
            description: validatedData.description,
            value: validatedData.isSecret ? '***HIDDEN***' : validatedData.value
          }
        })

      } catch (error) {
        console.error('Error updating environment variable:', error)
        res.status(500).json({ error: 'Failed to update environment variable' })
      }
    })

    // Delete environment variable
    this.app.delete('/environments/:projectId/:key', (req, res) => {
      try {
        const { projectId, key } = req.params
        const { environment = 'production' } = req.query

        const envKey = `${projectId}:${environment}`
        const envData = this.environments.get(envKey)

        if (!envData) {
          return res.status(404).json({ 
            error: 'Environment not found',
            projectId,
            environment
          })
        }

        // Decrypt existing variables
        const variables = this.decryptEnvironmentVariables(envData.variables)
        
        // Filter out the variable to delete
        const filteredVariables = variables.filter(v => v.key !== key)
        
        if (filteredVariables.length === variables.length) {
          return res.status(404).json({ 
            error: 'Environment variable not found',
            key
          })
        }

        // Re-encrypt and save
        envData.variables = this.encryptEnvironmentVariables(filteredVariables)
        envData.updatedAt = new Date().toISOString()
        this.environments.set(envKey, envData)

        res.json({
          status: 'success',
          message: `Environment variable ${key} deleted`
        })

      } catch (error) {
        console.error('Error deleting environment variable:', error)
        res.status(500).json({ error: 'Failed to delete environment variable' })
      }
    })

    // Delete entire environment
    this.app.delete('/environments/:projectId', (req, res) => {
      try {
        const { projectId } = req.params
        const { environment = 'production' } = req.query

        const envKey = `${projectId}:${environment}`
        
        if (!this.environments.has(envKey)) {
          return res.status(404).json({ 
            error: 'Environment not found',
            projectId,
            environment
          })
        }

        this.environments.delete(envKey)

        res.json({
          status: 'success',
          message: `Environment ${environment} for project ${projectId} deleted`
        })

      } catch (error) {
        console.error('Error deleting environment:', error)
        res.status(500).json({ error: 'Failed to delete environment' })
      }
    })

    // List all environments for a project
    this.app.get('/projects/:projectId/environments', (req, res) => {
      try {
        const { projectId } = req.params
        
        const environments = []
        
        for (const [key, envData] of this.environments.entries()) {
          if (key.startsWith(`${projectId}:`)) {
            const variables = this.decryptEnvironmentVariables(envData.variables)
            environments.push({
              environment: envData.environment,
              variableCount: variables.length,
              secretCount: variables.filter(v => v.isSecret).length,
              createdAt: envData.createdAt,
              updatedAt: envData.updatedAt
            })
          }
        }

        res.json({
          projectId,
          environments
        })

      } catch (error) {
        console.error('Error listing environments:', error)
        res.status(500).json({ error: 'Failed to list environments' })
      }
    })

    // Generate environment file content
    this.app.post('/environments/:projectId/generate', (req, res) => {
      try {
        const { projectId } = req.params
        const { environment = 'production', format = 'dotenv' } = req.body

        const envKey = `${projectId}:${environment}`
        const envData = this.environments.get(envKey)

        if (!envData) {
          return res.status(404).json({ 
            error: 'Environment not found',
            projectId,
            environment
          })
        }

        const variables = this.decryptEnvironmentVariables(envData.variables)
        let content = ''

        switch (format) {
          case 'dotenv':
            content = variables
              .map(v => `${v.key}=${v.value}`)
              .join('\n')
            break

          case 'json':
            const jsonObj = {}
            variables.forEach(v => {
              jsonObj[v.key] = v.value
            })
            content = JSON.stringify(jsonObj, null, 2)
            break

          case 'yaml':
            content = variables
              .map(v => `${v.key}: ${JSON.stringify(v.value)}`)
              .join('\n')
            break

          default:
            return res.status(400).json({ 
              error: 'Invalid format. Supported: dotenv, json, yaml' 
            })
        }

        res.json({
          projectId,
          environment,
          format,
          content,
          variableCount: variables.length
        })

      } catch (error) {
        console.error('Error generating environment file:', error)
        res.status(500).json({ error: 'Failed to generate environment file' })
      }
    })

    // Health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        environments: this.environments.size
      })
    })
  }

  encryptEnvironmentVariables(variables) {
    return variables.map(variable => ({
      key: variable.key,
      value: variable.isSecret ? this.encrypt(variable.value) : variable.value,
      isSecret: variable.isSecret,
      description: variable.description,
      encrypted: variable.isSecret
    }))
  }

  decryptEnvironmentVariables(encryptedVariables) {
    return encryptedVariables.map(variable => ({
      key: variable.key,
      value: variable.encrypted ? this.decrypt(variable.value) : variable.value,
      isSecret: variable.isSecret,
      description: variable.description
    }))
  }

  encrypt(text) {
    try {
      const iv = crypto.randomBytes(16)
      const cipher = crypto.createCipher('aes-256-cbc', this.encryptionKey)
      let encrypted = cipher.update(text, 'utf8', 'hex')
      encrypted += cipher.final('hex')
      return iv.toString('hex') + ':' + encrypted
    } catch (error) {
      console.error('Encryption error:', error)
      throw new Error('Failed to encrypt data')
    }
  }

  decrypt(encryptedText) {
    try {
      const [ivHex, encrypted] = encryptedText.split(':')
      const iv = Buffer.from(ivHex, 'hex')
      const decipher = crypto.createDecipher('aes-256-cbc', this.encryptionKey)
      let decrypted = decipher.update(encrypted, 'hex', 'utf8')
      decrypted += decipher.final('utf8')
      return decrypted
    } catch (error) {
      console.error('Decryption error:', error)
      throw new Error('Failed to decrypt data')
    }
  }

  generateEncryptionKey() {
    const key = crypto.randomBytes(32).toString('hex')
    console.warn('Generated new encryption key. In production, set ENCRYPTION_KEY environment variable!')
    console.warn(`ENCRYPTION_KEY=${key}`)
    return key
  }

  async start(port = 9003) {
    return new Promise((resolve) => {
      this.app.listen(port, () => {
        console.log(`🔐 Environment Manager running on port ${port}`)
        console.log(`📊 Features:`)
        console.log(`   ✅ Encrypted secret storage`)
        console.log(`   ✅ Multiple environments`)
        console.log(`   ✅ Environment file generation`)
        console.log(`   ✅ Secure API endpoints`)
        console.log(`   ✅ Variable validation`)
        resolve()
      })
    })
  }
}

// Start the environment manager if run directly
if (require.main === module) {
  const manager = new EnvironmentManager()
  manager.start()
}

module.exports = { EnvironmentManager }



