const express = require('express')
const { z } = require('zod')
// const { generateSlug } = require('random-word-slugs')
const router = express.Router()

// Validation schemas
const createProjectSchema = z.object({
  name: z.string().min(1, 'Project name is required'),
  gitUrl: z.string().url('Valid Git URL is required'),
  envVars: z.array(z.object({
    key: z.string(),
    value: z.string(),
    isSecret: z.boolean().default(false)
  })).optional()
})

const updateProjectSchema = z.object({
  name: z.string().min(1).optional(),
  deployUrl: z.string().url().optional()
})

// Helper function to generate a valid subdomain from project name
function generateSubdomain(name) {
  // Convert to lowercase and replace spaces/special chars with hyphens
  let subdomain = name
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-') // Replace non-alphanumeric chars with hyphens
    .replace(/-+/g, '-') // Replace multiple hyphens with single hyphen
    .replace(/^-|-$/g, '') // Remove leading/trailing hyphens
  
  // Ensure it starts with a letter or number
  if (!/^[a-z0-9]/.test(subdomain)) {
    subdomain = 'p-' + subdomain
  }
  
  // Limit length to 63 characters (DNS limit)
  if (subdomain.length > 63) {
    subdomain = subdomain.substring(0, 63)
  }
  
  return subdomain
}

// Helper function to find available subdomain
async function findAvailableSubdomain(prisma, baseSubdomain) {
  let subdomain = baseSubdomain
  let counter = 1
  
  while (true) {
    const existingProject = await prisma.project.findFirst({
      where: { subDomain: subdomain }
    })
    
    if (!existingProject) {
      return subdomain
    }
    
    // Try with counter suffix
    subdomain = `${baseSubdomain}${counter}`
    counter++
    
    // Prevent infinite loop
    if (counter > 100) {
      // Fallback to a deterministic suffix (no random words)
      return `${baseSubdomain}-${Date.now().toString().slice(-4)}`
    }
  }
}

// GET /api/projects - List all projects
router.get('/', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    
    const projects = await prisma.project.findMany({
      include: {
        Deployment: {
          orderBy: {
            createdAt: 'desc'
          },
          take: 1
        },
        EnvVar: {
          select: {
            id: true,
            key: true,
            isSecret: true,
            // Don't return secret values
            value: false
          }
        }
      },
      orderBy: {
        updatedAt: 'desc'
      }
    })

    res.json(projects)
  } catch (error) {
    console.error('Error fetching projects:', error)
    res.status(500).json({ error: 'Failed to fetch projects' })
  }
})

// GET /api/projects/:id - Get single project
router.get('/:id', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { id } = req.params

    const project = await prisma.project.findUnique({
      where: { id },
      include: {
        Deployment: {
          orderBy: {
            createdAt: 'desc'
          }
        },
        EnvVar: true
      }
    })

    if (!project) {
      return res.status(404).json({ error: 'Project not found' })
    }

    res.json(project)
  } catch (error) {
    console.error('Error fetching project:', error)
    res.status(500).json({ error: 'Failed to fetch project' })
  }
})

// POST /api/projects - Create new project
router.post('/', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const validation = createProjectSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      })
    }

    const { name, gitUrl, envVars = [] } = validation.data
    
    // Generate subdomain from project name and enforce exact match
    const baseSubdomain = generateSubdomain(name)
    // If subdomain already exists, return 409 with suggestion instead of auto-changing
    const existing = await prisma.project.findFirst({ where: { subDomain: baseSubdomain } })
    if (existing) {
      const suggested = await findAvailableSubdomain(prisma, baseSubdomain)
      return res.status(409).json({
        error: 'Subdomain already in use',
        message: `Subdomain "${baseSubdomain}" is already taken. Try "${suggested}" instead.`,
        subdomain: baseSubdomain,
        suggested
      })
    }
    const subDomain = baseSubdomain
    const deployUrl = `https://${subDomain}.launchdock.app`

    // Create project with environment variables
    const project = await prisma.project.create({
      data: {
        name,
        gitUrl,
        subDomain,
        deployUrl,
        EnvVar: {
          create: envVars
        }
      },
      include: {
        EnvVar: true
      }
    })

    res.status(201).json({ 
      status: 'success', 
      data: { project } 
    })
  } catch (error) {
    console.error('Error creating project:', error)
    res.status(500).json({ error: 'Failed to create project' })
  }
})

// PUT /api/projects/:id - Update project
router.put('/:id', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { id } = req.params
    const validation = updateProjectSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      })
    }

    const project = await prisma.project.update({
      where: { id },
      data: validation.data,
      include: {
        Deployment: {
          orderBy: {
            createdAt: 'desc'
          },
          take: 1
        },
        EnvVar: true
      }
    })

    res.json({ status: 'success', data: { project } })
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Project not found' })
    }
    console.error('Error updating project:', error)
    res.status(500).json({ error: 'Failed to update project' })
  }
})

// GET /api/projects/check-subdomain/:subdomain - Check subdomain availability
router.get('/check-subdomain/:subdomain', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { subdomain } = req.params
    
    // Clean the subdomain input
    const cleanSubdomain = generateSubdomain(subdomain)
    
    // Check if subdomain exists
    const existingProject = await prisma.project.findFirst({
      where: { subDomain: cleanSubdomain }
    })
    
    if (existingProject) {
      // Find next available subdomain
      const availableSubdomain = await findAvailableSubdomain(prisma, cleanSubdomain)
      return res.json({
        available: false,
        suggested: availableSubdomain,
        message: `Subdomain "${cleanSubdomain}" is already taken. Try "${availableSubdomain}" instead.`
      })
    }
    
    res.json({
      available: true,
      subdomain: cleanSubdomain,
      message: `Subdomain "${cleanSubdomain}" is available!`
    })
  } catch (error) {
    console.error('Error checking subdomain:', error)
    res.status(500).json({ error: 'Failed to check subdomain availability' })
  }
})

// DELETE /api/projects/:id - Delete project
router.delete('/:id', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { id } = req.params
    
    // Delete all related data first
    await prisma.envVar.deleteMany({
      where: { projectId: id }
    })
    
    await prisma.deployment.deleteMany({
      where: { projectId: id }
    })
    
    // Delete the project
    await prisma.project.delete({
      where: { id }
    })

    res.json({ status: 'success', message: 'Project deleted successfully' })
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Project not found' })
    }
    console.error('Error deleting project:', error)
    res.status(500).json({ error: 'Failed to delete project' })
  }
})

module.exports = router

