export const config = {
  // API Configuration
  apiUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:9000',
  socketUrl: process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:9002',
  
  // NextAuth Configuration
  nextAuthUrl: process.env.NEXTAUTH_URL || 'http://localhost:3000',
  nextAuthSecret: process.env.NEXTAUTH_SECRET || 'fallback-secret-key',
  
  // GitHub OAuth
  githubClientId: process.env.GITHUB_CLIENT_ID || '',
  githubClientSecret: process.env.GITHUB_CLIENT_SECRET || '',
  
  // App Configuration
  appName: 'LaunchDock',
  appDescription: 'A modern CI/CD platform for seamless deployments',
  
  // Database
  databaseUrl: process.env.DATABASE_URL,
} as const

// Validate required environment variables
const requiredEnvVars = [
  'NEXTAUTH_SECRET',
  'GITHUB_CLIENT_ID', 
  'GITHUB_CLIENT_SECRET'
] as const

export function validateEnvironment() {
  const missing = requiredEnvVars.filter(
    (envVar) => !process.env[envVar]
  )
  
  if (missing.length > 0) {
    console.warn(
      `Missing environment variables: ${missing.join(', ')}. Some features may not work correctly.`
    )
  }
}

// Call validation on import
validateEnvironment()

