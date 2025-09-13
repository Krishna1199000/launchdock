const express = require('express')
const { z } = require('zod')
const router = express.Router()

const envVarSchema = z.object({
  key: z.string().min(1, 'Environment variable key is required')
    .regex(/^[A-Z][A-Z0-9_]*$/, 'Key must be uppercase letters, numbers, and underscores only'),
  value: z.string(),
  isSecret: z.boolean().default(false)
})

const updateEnvVarSchema = z.object({
  value: z.string(),
  isSecret: z.boolean().optional()
})

// GET /api/projects/:projectId/env-vars - Get project environment variables
router.get('/projects/:projectId/env-vars', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { projectId } = req.params
    const { includeSecrets } = req.query

    // Verify project exists
    const project = await prisma.project.findUnique({
      where: { id: projectId }
    })

    if (!project) {
      return res.status(404).json({ error: 'Project not found' })
    }

    const envVars = await prisma.envVar.findMany({
      where: { projectId },
      select: {
        id: true,
        key: true,
        value: includeSecrets === 'true', // Only include values if explicitly requested
        isSecret: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: {
        key: 'asc'
      }
    })

    // Mask secret values unless explicitly requested
    const maskedEnvVars = envVars.map(envVar => ({
      ...envVar,
      value: envVar.isSecret && includeSecrets !== 'true' 
        ? '***HIDDEN***' 
        : envVar.value
    }))

    res.json(maskedEnvVars)
  } catch (error) {
    console.error('Error fetching environment variables:', error)
    res.status(500).json({ error: 'Failed to fetch environment variables' })
  }
})

// POST /api/projects/:projectId/env-vars - Create environment variable
router.post('/projects/:projectId/env-vars', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { projectId } = req.params
    const validation = envVarSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      })
    }

    const { key, value, isSecret } = validation.data

    // Verify project exists
    const project = await prisma.project.findUnique({
      where: { id: projectId }
    })

    if (!project) {
      return res.status(404).json({ error: 'Project not found' })
    }

    // Create environment variable
    const envVar = await prisma.envVar.create({
      data: {
        projectId,
        key,
        value,
        isSecret
      }
    })

    // Return without exposing secret values
    const response = {
      ...envVar,
      value: isSecret ? '***HIDDEN***' : value
    }

    res.status(201).json({ 
      status: 'success', 
      data: { envVar: response } 
    })
  } catch (error) {
    if (error.code === 'P2002') {
      return res.status(409).json({ 
        error: 'Environment variable with this key already exists for this project' 
      })
    }
    console.error('Error creating environment variable:', error)
    res.status(500).json({ error: 'Failed to create environment variable' })
  }
})

// PUT /api/env-vars/:id - Update environment variable
router.put('/env-vars/:id', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { id } = req.params
    const validation = updateEnvVarSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      })
    }

    const envVar = await prisma.envVar.update({
      where: { id },
      data: validation.data
    })

    // Return without exposing secret values
    const response = {
      ...envVar,
      value: envVar.isSecret ? '***HIDDEN***' : envVar.value
    }

    res.json({ 
      status: 'success', 
      data: { envVar: response } 
    })
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Environment variable not found' })
    }
    console.error('Error updating environment variable:', error)
    res.status(500).json({ error: 'Failed to update environment variable' })
  }
})

// DELETE /api/env-vars/:id - Delete environment variable
router.delete('/env-vars/:id', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { id } = req.params
    
    await prisma.envVar.delete({
      where: { id }
    })

    res.json({ 
      status: 'success', 
      message: 'Environment variable deleted successfully' 
    })
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Environment variable not found' })
    }
    console.error('Error deleting environment variable:', error)
    res.status(500).json({ error: 'Failed to delete environment variable' })
  }
})

// POST /api/projects/:projectId/env-vars/bulk - Bulk update environment variables
router.post('/projects/:projectId/env-vars/bulk', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { projectId } = req.params
    const { envVars } = req.body

    if (!Array.isArray(envVars)) {
      return res.status(400).json({ error: 'envVars must be an array' })
    }

    // Validate all environment variables
    const validatedEnvVars = []
    for (const envVar of envVars) {
      const validation = envVarSchema.safeParse(envVar)
      if (!validation.success) {
        return res.status(400).json({ 
          error: 'Validation failed', 
          details: validation.error.errors,
          invalidEnvVar: envVar
        })
      }
      validatedEnvVars.push(validation.data)
    }

    // Verify project exists
    const project = await prisma.project.findUnique({
      where: { id: projectId }
    })

    if (!project) {
      return res.status(404).json({ error: 'Project not found' })
    }

    // Delete existing environment variables and create new ones
    await prisma.$transaction(async (tx) => {
      await tx.envVar.deleteMany({
        where: { projectId }
      })

      await tx.envVar.createMany({
        data: validatedEnvVars.map(envVar => ({
          ...envVar,
          projectId
        }))
      })
    })

    // Fetch the created environment variables
    const createdEnvVars = await prisma.envVar.findMany({
      where: { projectId },
      orderBy: { key: 'asc' }
    })

    // Mask secret values
    const maskedEnvVars = createdEnvVars.map(envVar => ({
      ...envVar,
      value: envVar.isSecret ? '***HIDDEN***' : envVar.value
    }))

    res.json({ 
      status: 'success', 
      data: { envVars: maskedEnvVars } 
    })
  } catch (error) {
    console.error('Error bulk updating environment variables:', error)
    res.status(500).json({ error: 'Failed to bulk update environment variables' })
  }
})

module.exports = router

