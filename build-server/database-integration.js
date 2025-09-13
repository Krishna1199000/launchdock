const fetch = require('node-fetch')

class DatabaseIntegration {
  constructor(databaseProvisionerUrl = 'http://localhost:9001', environmentManagerUrl = 'http://localhost:9003') {
    this.databaseProvisionerUrl = databaseProvisionerUrl
    this.environmentManagerUrl = environmentManagerUrl
    this.timeout = 5000 // Add timeout for better error handling
  }

  async provisionProjectDatabase(projectId, subdomain, databaseType, environment = 'production') {
    try {
      console.log(`🗄️  Provisioning ${databaseType} database for project ${projectId}`)

      const response = await fetch(`${this.databaseProvisionerUrl}/provision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          projectId,
          subdomain,
          databaseType,
          environment
        })
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Database provisioning failed: ${response.status} - ${errorText}`)
      }

      const result = await response.json()
      console.log(`✅ Database provisioned successfully: ${result.connectionString}`)

      // Store database connection string as environment variable
      await this.storeEnvironmentVariable(
        projectId,
        environment,
        'DATABASE_URL',
        result.connectionString,
        true, // isSecret
        `Auto-generated ${databaseType} database connection string`
      )

      return result
    } catch (error) {
      console.error('Database provisioning error:', error)
      throw error
    }
  }

  async storeEnvironmentVariable(projectId, environment, key, value, isSecret = false, description = '') {
    try {
      console.log(`🔐 Storing environment variable: ${key}`)

      // First, check if environment exists and get existing variables
      let existingVariables = []
      try {
        const getResponse = await fetch(`${this.environmentManagerUrl}/environments/${projectId}?environment=${environment}&includeSecrets=true`)
        if (getResponse.ok) {
          const existingData = await getResponse.json()
          existingVariables = existingData.variables || []
        }
      } catch (error) {
        // Environment doesn't exist yet, that's fine
        console.log(`Environment doesn't exist yet for project ${projectId}, creating new one`)
      }

      // Add or update the variable
      const variableIndex = existingVariables.findIndex(v => v.key === key)
      const newVariable = { key, value, isSecret, description }

      if (variableIndex >= 0) {
        existingVariables[variableIndex] = newVariable
      } else {
        existingVariables.push(newVariable)
      }

      // Save all variables
      const response = await fetch(`${this.environmentManagerUrl}/environments/${projectId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          environment,
          variables: existingVariables
        })
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Environment variable storage failed: ${response.status} - ${errorText}`)
      }

      const result = await response.json()
      console.log(`✅ Environment variable stored: ${key}`)
      return result
    } catch (error) {
      console.error('Environment variable storage error:', error)
      throw error
    }
  }

  async getEnvironmentVariables(projectId, environment = 'production', includeSecrets = true) {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), this.timeout)
      
      const response = await fetch(
        `${this.environmentManagerUrl}/environments/${projectId}?environment=${environment}&includeSecrets=${includeSecrets}`,
        { signal: controller.signal }
      )
      
      clearTimeout(timeoutId)

      if (!response.ok) {
        if (response.status === 404) {
          return [] // No environment variables found
        }
        const errorText = await response.text()
        throw new Error(`Failed to fetch environment variables: ${response.status} - ${errorText}`)
      }

      const result = await response.json()
      return result.variables || []
    } catch (error) {
      console.error('Error fetching environment variables:', error)
      return []
    }
  }

  async generateEnvironmentFile(projectId, environment = 'production', format = 'dotenv') {
    try {
      const response = await fetch(`${this.environmentManagerUrl}/environments/${projectId}/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          environment,
          format
        })
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Environment file generation failed: ${response.status} - ${errorText}`)
      }

      const result = await response.json()
      return result.content
    } catch (error) {
      console.error('Environment file generation error:', error)
      throw error
    }
  }

  async cleanupProjectResources(projectId) {
    try {
      console.log(`🧹 Cleaning up resources for project ${projectId}`)

      // Delete database
      try {
        const dbResponse = await fetch(`${this.databaseProvisionerUrl}/database/${projectId}`, {
          method: 'DELETE'
        })
        if (dbResponse.ok) {
          console.log(`✅ Database cleaned up for project ${projectId}`)
        }
      } catch (error) {
        console.warn('Database cleanup failed:', error.message)
      }

      // Delete environment variables
      try {
        const environments = ['development', 'staging', 'production']
        for (const env of environments) {
          const envResponse = await fetch(`${this.environmentManagerUrl}/environments/${projectId}?environment=${env}`, {
            method: 'DELETE'
          })
          if (envResponse.ok) {
            console.log(`✅ Environment ${env} cleaned up for project ${projectId}`)
          }
        }
      } catch (error) {
        console.warn('Environment cleanup failed:', error.message)
      }

    } catch (error) {
      console.error('Resource cleanup error:', error)
      throw error
    }
  }

  async healthCheck() {
    const checks = {
      databaseProvisioner: false,
      environmentManager: false
    }

    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), this.timeout)
      
      const dbResponse = await fetch(`${this.databaseProvisionerUrl}/health`, {
        signal: controller.signal
      })
      checks.databaseProvisioner = dbResponse.ok
      clearTimeout(timeoutId)
    } catch (error) {
      console.warn('Database provisioner health check failed:', error.message)
    }

    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), this.timeout)
      
      const envResponse = await fetch(`${this.environmentManagerUrl}/health`, {
        signal: controller.signal
      })
      checks.environmentManager = envResponse.ok
      clearTimeout(timeoutId)
    } catch (error) {
      console.warn('Environment manager health check failed:', error.message)
    }

    return checks
  }
}

module.exports = { DatabaseIntegration }
