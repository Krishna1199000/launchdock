const { PrismaClient } = require('@prisma/client')

async function setupDatabase() {
  const prisma = new PrismaClient()
  
  try {
    console.log('Setting up database...')
    
    // Test connection
    await prisma.$connect()
    console.log('✓ Connected to database')
    
    // Try to create a test record to verify schema
    try {
      const testProject = await prisma.project.create({
        data: {
          name: 'Test Project',
          gitUrl: 'https://github.com/test/test.git',
          subDomain: 'test-' + Date.now(),
          deployUrl: 'http://test.localhost:8000'
        }
      })
      console.log('✓ Database schema is working')
      
      // Clean up test data
      await prisma.project.delete({
        where: { id: testProject.id }
      })
      console.log('✓ Test data cleaned up')
      
    } catch (error) {
      if (error.code === 'P2002') {
        console.log('✓ Database schema exists (unique constraint hit)')
      } else {
        console.error('✗ Database schema issue:', error.message)
        
        // Try to run migrations
        console.log('Attempting to run database migrations...')
        const { execSync } = require('child_process')
        
        try {
          execSync('npx prisma db push --force-reset', { stdio: 'inherit' })
          console.log('✓ Database migrations completed')
        } catch (migrationError) {
          console.error('✗ Migration failed:', migrationError.message)
          console.log('Please run: npx prisma db push --force-reset')
        }
      }
    }
    
  } catch (error) {
    console.error('✗ Database setup failed:', error.message)
    console.log('\nPlease ensure:')
    console.log('1. PostgreSQL is running')
    console.log('2. DATABASE_URL environment variable is set')
    console.log('3. Run: npx prisma generate && npx prisma db push')
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  setupDatabase()
}

module.exports = { setupDatabase }

