const express = require('express')
const { z } = require('zod')
const { ECSClient, RunTaskCommand } = require('@aws-sdk/client-ecs')
const router = express.Router()

const deploySchema = z.object({
  projectId: z.string().uuid('Valid project ID is required'),
  repoUrl: z.string().url('Valid repository URL is required').optional(),
  branch: z.string().min(1, 'Branch is required').optional()
})

const updateStatusSchema = z.object({
  status: z.enum(['QUEUED', 'IN_PROGRESS', 'READY', 'FAIL'])
})

// GET /api/deployments - List deployments (optionally filtered by project)
router.get('/', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { projectId } = req.query
    
    const where = projectId ? { projectId } : {}
    
    const deployments = await prisma.deployment.findMany({
      where,
      include: {
        project: {
          select: {
            id: true,
            name: true,
            subDomain: true,
            deployUrl: true
          }
        }
      },
      orderBy: {
        createdAt: 'desc'
      }
    })

    res.json(deployments)
  } catch (error) {
    console.error('Error fetching deployments:', error)
    res.status(500).json({ error: 'Failed to fetch deployments' })
  }
})

// GET /api/deployments/:id - Get single deployment
router.get('/:id', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { id } = req.params

    const deployment = await prisma.deployment.findUnique({
      where: { id },
      include: {
        project: true
      }
    })

    if (!deployment) {
      return res.status(404).json({ error: 'Deployment not found' })
    }

    res.json(deployment)
  } catch (error) {
    console.error('Error fetching deployment:', error)
    res.status(500).json({ error: 'Failed to fetch deployment' })
  }
})

// POST /api/deployments - Create new deployment
router.post('/', async (req, res) => {
  try {
    const { prisma, ecsClient, config } = req.app.locals
    const validation = deploySchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      })
    }

    const { projectId, repoUrl, branch } = validation.data

    // Verify project exists
    const project = await prisma.project.findUnique({ 
      where: { id: projectId },
      include: {
        EnvVar: true
      }
    })

    if (!project) {
      return res.status(404).json({ error: 'Project not found' })
    }

    // Check if there's already a deployment in progress
    const activeDeployment = await prisma.deployment.findFirst({
      where: {
        projectId,
        status: {
          in: ['QUEUED', 'IN_PROGRESS']
        }
      }
    })

    if (activeDeployment) {
      return res.status(409).json({ 
        error: 'A deployment is already in progress for this project',
        activeDeploymentId: activeDeployment.id
      })
    }

    // Create deployment record
    const deployment = await prisma.deployment.create({
      data: {
        projectId,
        status: 'QUEUED',
        deployUrl: project.deployUrl
      },
      include: {
        project: true
      }
    })

    // Prepare environment variables for ECS task
    const envVars = project.EnvVar.map(env => ({
      name: env.key,
      value: env.value
    }))

    // Choose repo URL: prefer user-provided repoUrl, fallback to stored project.gitUrl
    const effectiveRepoUrl = repoUrl && repoUrl.trim().length > 0 ? repoUrl : project.gitUrl

    // Add system environment variables
    envVars.push(
      { name: 'REPO_URL', value: effectiveRepoUrl },
      { name: 'PROJECT_ID', value: projectId },
      { name: 'DEPLOYMENT_ID', value: deployment.id },
      // Provide subdomain to builder so it uploads under the same prefix
      { name: 'SUB_DOMAIN', value: project.subDomain },
      {
        name: 'API_URL',
        value:
          process.env.BUILDER_API_URL ||
          process.env.API_URL ||
          // Use the actual API server IP - update this to your server's IP
          'http://localhost:9000'
      },
      { name: 'BRANCH', value: (branch && branch.trim().length > 0 ? branch : 'main') }
    )

    // Trigger ECS task
    const command = new RunTaskCommand({
      cluster: config.ECS_CLUSTER,
      taskDefinition: config.ECS_TASK_DEFINITION,
      launchType: 'FARGATE',
      count: 1,
      networkConfiguration: {
        awsvpcConfiguration: {
          assignPublicIp: 'ENABLED',
          subnets: config.ECS_SUBNETS,
          securityGroups: config.ECS_SECURITY_GROUPS
        }
      },
      overrides: {
        containerOverrides: [
          {
            name: 'builder-image',
            environment: envVars
          }
        ]
      }
    })

    try {
      const result = await ecsClient.send(command)
      console.log('ECS task started:', result.tasks[0].taskArn)
    } catch (ecsError) {
      console.error('Failed to start ECS task:', ecsError)
      
      // Update deployment status to failed
      await prisma.deployment.update({
        where: { id: deployment.id },
        data: { status: 'FAIL' }
      })
      
      return res.status(500).json({ 
        error: 'Failed to start deployment task',
        deploymentId: deployment.id
      })
    }

    res.status(201).json({ 
      status: 'queued', 
      data: { 
        deployment,
        deploymentId: deployment.id,
        deployUrl: deployment.deployUrl
      } 
    })
  } catch (error) {
    console.error('Error creating deployment:', error)
    res.status(500).json({ error: 'Failed to create deployment' })
  }
})

// PATCH /api/deployments/:id/status - Update deployment status (for build server)
router.patch('/:id/status', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { id } = req.params
    const validation = updateStatusSchema.safeParse(req.body)

    if (!validation.success) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: validation.error.errors 
      })
    }

    const { status } = validation.data

    const deployment = await prisma.deployment.update({
      where: { id },
      data: { 
        status,
        // Update the updatedAt timestamp
        updatedAt: new Date()
      },
      include: {
        project: true
      }
    })

    // If deployment is successful, update project's deploy URL
    if (status === 'READY' && deployment.project) {
      await prisma.project.update({
        where: { id: deployment.projectId },
        data: { 
          deployUrl: `https://${deployment.project.subDomain}.launchdock.app`
        }
      })
    }

    res.json({ 
      status: 'success', 
      data: { deployment } 
    })
  } catch (error) {
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Deployment not found' })
    }
    console.error('Error updating deployment status:', error)
    res.status(500).json({ error: 'Failed to update deployment status' })
  }
})

// DELETE /api/deployments/:id - Cancel/delete deployment
router.delete('/:id', async (req, res) => {
  try {
    const { prisma } = req.app.locals
    const { id } = req.params
    
    const deployment = await prisma.deployment.findUnique({
      where: { id }
    })

    if (!deployment) {
      return res.status(404).json({ error: 'Deployment not found' })
    }

    // Can only cancel queued or in-progress deployments
    if (!['QUEUED', 'IN_PROGRESS'].includes(deployment.status)) {
      return res.status(400).json({ 
        error: 'Can only cancel queued or in-progress deployments' 
      })
    }

    await prisma.deployment.update({
      where: { id },
      data: { status: 'FAIL' }
    })

    res.json({ status: 'success', message: 'Deployment cancelled' })
  } catch (error) {
    console.error('Error cancelling deployment:', error)
    res.status(500).json({ error: 'Failed to cancel deployment' })
  }
})

module.exports = router

