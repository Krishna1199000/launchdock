const fs = require('fs')
const path = require('path')

class ProjectAnalyzer {
  constructor(projectPath) {
    this.projectPath = projectPath
    this.packageJson = this.loadPackageJson()
  }

  loadPackageJson() {
    try {
      const packageJsonPath = path.join(this.projectPath, 'package.json')
      if (fs.existsSync(packageJsonPath)) {
        return JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
      }
      return null
    } catch (error) {
      console.warn('Failed to parse package.json:', error.message)
      return null
    }
  }

  analyzeProject() {
    const analysis = {
      type: 'static',
      framework: null,
      hasServerFunctions: false,
      hasSSR: false,
      hasDatabase: false,
      buildCommand: null,
      outputDirectory: null,
      serverFunctions: [],
      environmentVariables: [],
      databaseType: null,
      runtimeConfig: {
        nodeVersion: '18.x',
        runtime: 'static'
      }
    }

    // Detect framework and project type
    if (this.packageJson) {
      analysis.framework = this.detectFramework()
      analysis.type = this.detectProjectType()
      analysis.buildCommand = this.detectBuildCommand()
      analysis.hasDatabase = this.detectDatabase()
      analysis.databaseType = this.detectDatabaseType()
      analysis.environmentVariables = this.detectEnvironmentVariables()
    }

    // Detect server functions
    analysis.serverFunctions = this.detectServerFunctions()
    analysis.hasServerFunctions = analysis.serverFunctions.length > 0

    // Detect SSR requirements
    analysis.hasSSR = this.detectSSR()

    // Determine output directory
    analysis.outputDirectory = this.detectOutputDirectory()

    // Set runtime configuration
    analysis.runtimeConfig = this.determineRuntimeConfig(analysis)

    return analysis
  }

  detectFramework() {
    if (!this.packageJson || !this.packageJson.dependencies) return null

    const deps = { ...this.packageJson.dependencies, ...this.packageJson.devDependencies }

    // Next.js
    if (deps.next) return 'nextjs'
    
    // React (standalone)
    if (deps.react && !deps.next && !deps.gatsby) return 'react'
    
    // Vue
    if (deps.vue || deps.nuxt) return 'vue'
    
    // Angular
    if (deps['@angular/core']) return 'angular'
    
    // Express
    if (deps.express) return 'express'
    
    // Svelte
    if (deps.svelte) return 'svelte'
    
    // Gatsby
    if (deps.gatsby) return 'gatsby'
    
    // Vite
    if (deps.vite) return 'vite'

    return null
  }

  detectProjectType() {
    const framework = this.detectFramework()
    
    // Check for server-side frameworks
    if (framework === 'express' || this.hasServerFiles()) {
      return 'fullstack'
    }
    
    // Check for SSR frameworks
    if (framework === 'nextjs' && this.hasNextjsServerFeatures()) {
      return 'ssr'
    }
    
    // Check for static site generators
    if (framework === 'gatsby' || framework === 'nextjs') {
      // Check if Next.js is configured for static export
      if (this.hasStaticExport()) {
        return 'static'
      }
      return 'ssr'
    }
    
    // Default to static for client-side frameworks
    if (framework === 'react' || framework === 'vue' || framework === 'angular' || framework === 'svelte') {
      return 'static'
    }
    
    // Check for static files
    if (this.hasStaticFiles()) {
      return 'static'
    }
    
    return 'static'
  }

  detectBuildCommand() {
    if (!this.packageJson || !this.packageJson.scripts) return null
    
    const scripts = this.packageJson.scripts
    
    // Common build commands in order of preference
    const buildCommands = ['build', 'build:prod', 'build:production', 'compile']
    
    for (const cmd of buildCommands) {
      if (scripts[cmd]) {
        return `npm run ${cmd}`
      }
    }
    
    return null
  }

  detectOutputDirectory() {
    const possibleDirs = [
      'dist',
      'build', 
      'out',
      '.next',
      '_site',
      'public',
      'www'
    ]
    
    for (const dir of possibleDirs) {
      const dirPath = path.join(this.projectPath, dir)
      if (fs.existsSync(dirPath)) {
        return dir
      }
    }
    
    // Check for index.html in root
    if (fs.existsSync(path.join(this.projectPath, 'index.html'))) {
      return '.'
    }
    
    return 'dist' // Default
  }

  detectServerFunctions() {
    const functions = []
    
    // Check for Next.js API routes
    const apiDir = path.join(this.projectPath, 'pages', 'api')
    const appApiDir = path.join(this.projectPath, 'app', 'api')
    
    if (fs.existsSync(apiDir)) {
      functions.push(...this.scanApiRoutes(apiDir, '/api'))
    }
    
    if (fs.existsSync(appApiDir)) {
      functions.push(...this.scanApiRoutes(appApiDir, '/api'))
    }
    
    // Check for Express server files
    const serverFiles = ['server.js', 'app.js', 'index.js']
    for (const file of serverFiles) {
      const filePath = path.join(this.projectPath, file)
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf8')
        if (content.includes('express') || content.includes('app.listen')) {
          functions.push({
            type: 'server',
            path: file,
            runtime: 'nodejs18.x',
            handler: file.replace('.js', '.handler')
          })
        }
      }
    }
    
    // Check for serverless functions directory
    const functionsDir = path.join(this.projectPath, 'functions')
    if (fs.existsSync(functionsDir)) {
      functions.push(...this.scanFunctionsDirectory(functionsDir))
    }
    
    return functions
  }

  scanApiRoutes(dirPath, basePath) {
    const routes = []
    
    try {
      const items = fs.readdirSync(dirPath)
      
      for (const item of items) {
        const itemPath = path.join(dirPath, item)
        const stat = fs.lstatSync(itemPath)
        
        if (stat.isDirectory()) {
          // Recursive scan for nested routes
          routes.push(...this.scanApiRoutes(itemPath, `${basePath}/${item}`))
        } else if (item.endsWith('.js') || item.endsWith('.ts')) {
          const routeName = item.replace(/\.(js|ts)$/, '')
          routes.push({
            type: 'api-route',
            path: `${basePath}/${routeName}`,
            file: itemPath,
            runtime: 'nodejs18.x',
            handler: 'handler'
          })
        }
      }
    } catch (error) {
      console.warn('Error scanning API routes:', error.message)
    }
    
    return routes
  }

  scanFunctionsDirectory(dirPath) {
    const functions = []
    
    try {
      const items = fs.readdirSync(dirPath)
      
      for (const item of items) {
        const itemPath = path.join(dirPath, item)
        const stat = fs.lstatSync(itemPath)
        
        if (stat.isFile() && (item.endsWith('.js') || item.endsWith('.ts'))) {
          const functionName = item.replace(/\.(js|ts)$/, '')
          functions.push({
            type: 'function',
            name: functionName,
            path: itemPath,
            runtime: 'nodejs18.x',
            handler: `${functionName}.handler`
          })
        }
      }
    } catch (error) {
      console.warn('Error scanning functions directory:', error.message)
    }
    
    return functions
  }

  detectSSR() {
    const framework = this.detectFramework()
    
    // Next.js with SSR features
    if (framework === 'nextjs') {
      return this.hasNextjsServerFeatures() && !this.hasStaticExport()
    }
    
    // Other SSR frameworks
    if (framework === 'nuxt') return true
    
    return false
  }

  hasNextjsServerFeatures() {
    // Check for getServerSideProps, getStaticProps, API routes, etc.
    const pagesDir = path.join(this.projectPath, 'pages')
    const appDir = path.join(this.projectPath, 'app')
    
    // Check for API routes
    if (fs.existsSync(path.join(pagesDir, 'api')) || 
        fs.existsSync(path.join(appDir, 'api'))) {
      return true
    }
    
    // Check for server-side rendering functions in page files
    if (fs.existsSync(pagesDir)) {
      return this.hasServerSideFunctions(pagesDir)
    }
    
    return false
  }

  hasServerSideFunctions(dirPath) {
    try {
      const items = fs.readdirSync(dirPath)
      
      for (const item of items) {
        const itemPath = path.join(dirPath, item)
        const stat = fs.lstatSync(itemPath)
        
        if (stat.isDirectory() && item !== 'api') {
          if (this.hasServerSideFunctions(itemPath)) return true
        } else if (item.endsWith('.js') || item.endsWith('.ts') || item.endsWith('.tsx')) {
          const content = fs.readFileSync(itemPath, 'utf8')
          if (content.includes('getServerSideProps') || 
              content.includes('getStaticProps') ||
              content.includes('getStaticPaths')) {
            return true
          }
        }
      }
    } catch (error) {
      // Ignore errors and continue
    }
    
    return false
  }

  hasStaticExport() {
    // Check next.config.js for static export configuration
    const nextConfigPath = path.join(this.projectPath, 'next.config.js')
    if (fs.existsSync(nextConfigPath)) {
      try {
        const content = fs.readFileSync(nextConfigPath, 'utf8')
        return content.includes('output: \'export\'') || content.includes('trailingSlash: true')
      } catch (error) {
        return false
      }
    }
    return false
  }

  hasServerFiles() {
    const serverFiles = ['server.js', 'app.js', 'index.js']
    return serverFiles.some(file => {
      const filePath = path.join(this.projectPath, file)
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf8')
        return content.includes('express') || content.includes('app.listen') || content.includes('server')
      }
      return false
    })
  }

  hasStaticFiles() {
    const staticFiles = ['index.html', 'index.htm']
    return staticFiles.some(file => fs.existsSync(path.join(this.projectPath, file)))
  }

  detectDatabase() {
    if (!this.packageJson) return false
    
    const deps = { ...this.packageJson.dependencies, ...this.packageJson.devDependencies }
    
    const dbLibraries = [
      'prisma', '@prisma/client',
      'mongoose', 'mongodb',
      'mysql', 'mysql2', 
      'pg', 'postgres',
      'sqlite3', 'better-sqlite3',
      'redis', 'ioredis',
      'typeorm', 'sequelize',
      'knex'
    ]
    
    return dbLibraries.some(lib => deps[lib])
  }

  detectDatabaseType() {
    if (!this.packageJson) return null
    
    const deps = { ...this.packageJson.dependencies, ...this.packageJson.devDependencies }
    
    // Prisma
    if (deps.prisma || deps['@prisma/client']) {
      // Try to detect database from Prisma schema
      const schemaPath = path.join(this.projectPath, 'prisma', 'schema.prisma')
      if (fs.existsSync(schemaPath)) {
        const schema = fs.readFileSync(schemaPath, 'utf8')
        if (schema.includes('provider = "postgresql"')) return 'postgresql'
        if (schema.includes('provider = "mysql"')) return 'mysql'
        if (schema.includes('provider = "sqlite"')) return 'sqlite'
        if (schema.includes('provider = "mongodb"')) return 'mongodb'
      }
      return 'postgresql' // Default for Prisma
    }
    
    // MongoDB
    if (deps.mongoose || deps.mongodb) return 'mongodb'
    
    // PostgreSQL
    if (deps.pg || deps.postgres) return 'postgresql'
    
    // MySQL
    if (deps.mysql || deps.mysql2) return 'mysql'
    
    // SQLite
    if (deps.sqlite3 || deps['better-sqlite3']) return 'sqlite'
    
    // Redis
    if (deps.redis || deps.ioredis) return 'redis'
    
    return null
  }

  detectEnvironmentVariables() {
    const envVars = []
    
    // Scan for .env files
    const envFiles = ['.env', '.env.local', '.env.production', '.env.example']
    
    for (const envFile of envFiles) {
      const envPath = path.join(this.projectPath, envFile)
      if (fs.existsSync(envPath)) {
        try {
          const content = fs.readFileSync(envPath, 'utf8')
          const vars = this.parseEnvFile(content)
          envVars.push(...vars.map(v => ({ ...v, source: envFile })))
        } catch (error) {
          console.warn(`Failed to parse ${envFile}:`, error.message)
        }
      }
    }
    
    // Scan source code for process.env usage
    const codeEnvVars = this.scanForEnvironmentUsage()
    envVars.push(...codeEnvVars)
    
    // Remove duplicates
    const uniqueVars = envVars.filter((var1, index, self) => 
      index === self.findIndex(var2 => var2.name === var1.name)
    )
    
    return uniqueVars
  }

  parseEnvFile(content) {
    const vars = []
    const lines = content.split('\n')
    
    for (const line of lines) {
      const trimmed = line.trim()
      if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
        const [name, ...valueParts] = trimmed.split('=')
        const value = valueParts.join('=')
        vars.push({
          name: name.trim(),
          example: value.trim().replace(/^["']|["']$/g, ''), // Remove quotes
          required: !value.trim().startsWith('#') && value.trim() !== ''
        })
      }
    }
    
    return vars
  }

  scanForEnvironmentUsage() {
    const envVars = []
    
    try {
      this.scanDirectoryForEnvUsage(this.projectPath, envVars)
    } catch (error) {
      console.warn('Error scanning for environment variables:', error.message)
    }
    
    return envVars
  }

  scanDirectoryForEnvUsage(dirPath, envVars, depth = 0) {
    if (depth > 3) return // Limit recursion depth
    
    try {
      const items = fs.readdirSync(dirPath)
      
      for (const item of items) {
        // Skip node_modules and other irrelevant directories
        if (['node_modules', '.git', '.next', 'dist', 'build'].includes(item)) {
          continue
        }
        
        const itemPath = path.join(dirPath, item)
        const stat = fs.lstatSync(itemPath)
        
        if (stat.isDirectory()) {
          this.scanDirectoryForEnvUsage(itemPath, envVars, depth + 1)
        } else if (item.endsWith('.js') || item.endsWith('.ts') || item.endsWith('.tsx')) {
          const content = fs.readFileSync(itemPath, 'utf8')
          const matches = content.match(/process\.env\.([A-Z_][A-Z0-9_]*)/g)
          
          if (matches) {
            for (const match of matches) {
              const varName = match.replace('process.env.', '')
              if (!envVars.some(v => v.name === varName)) {
                envVars.push({
                  name: varName,
                  required: true,
                  source: 'code',
                  file: itemPath
                })
              }
            }
          }
        }
      }
    } catch (error) {
      // Ignore errors and continue
    }
  }

  determineRuntimeConfig(analysis) {
    const config = {
      nodeVersion: '18.x',
      runtime: 'static',
      memory: 128,
      timeout: 30,
      environment: {}
    }
    
    if (analysis.type === 'static') {
      config.runtime = 'static'
      return config
    }
    
    if (analysis.type === 'ssr' || analysis.hasServerFunctions) {
      config.runtime = 'nodejs18.x'
      config.memory = 512
      config.timeout = 60
    }
    
    if (analysis.type === 'fullstack') {
      config.runtime = 'nodejs18.x'
      config.memory = 1024
      config.timeout = 300
    }
    
    // Database-specific configurations
    if (analysis.hasDatabase) {
      config.memory = Math.max(config.memory, 512)
      config.timeout = Math.max(config.timeout, 120)
      
      // Add database-specific environment variables
      if (analysis.databaseType === 'postgresql') {
        config.environment.DATABASE_URL = 'postgresql://user:password@host:5432/database'
      } else if (analysis.databaseType === 'mongodb') {
        config.environment.MONGODB_URI = 'mongodb://host:27017/database'
      } else if (analysis.databaseType === 'mysql') {
        config.environment.DATABASE_URL = 'mysql://user:password@host:3306/database'
      }
    }
    
    return config
  }
}

module.exports = { ProjectAnalyzer }



