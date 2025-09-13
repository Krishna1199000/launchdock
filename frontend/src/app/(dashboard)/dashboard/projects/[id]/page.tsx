'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Loading } from '@/components/ui/loading'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { 
  ArrowLeft,
  Rocket, 
  Globe, 
  GitBranch, 
  Calendar,
  ExternalLink,
  MoreVertical,
  Eye,
  Plus,
  Trash2,
  Settings2,
  Key,
  EyeOff,
  Copy,
  AlertCircle
} from 'lucide-react'
import { formatRelativeTime } from '@/lib/utils'
import { api } from '@/lib/api'
import type { Project, Deployment } from '@/types'

interface EnvVar {
  id: string
  key: string
  value: string
  isSecret: boolean
  createdAt: string
  updatedAt: string
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'READY':
      return <Badge variant="success">Ready</Badge>
    case 'IN_PROGRESS':
      return <Badge variant="info">Building</Badge>
    case 'QUEUED':
      return <Badge variant="warning">Queued</Badge>
    case 'FAIL':
      return <Badge variant="destructive">Failed</Badge>
    default:
      return <Badge variant="outline">Unknown</Badge>
  }
}

export default function ProjectDetailPage() {
  const params = useParams()
  const router = useRouter()
  const projectId = params.id as string

  const [project, setProject] = useState<Project | null>(null)
  const [deployments, setDeployments] = useState<Deployment[]>([])
  const [envVars, setEnvVars] = useState<EnvVar[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isDeploying, setIsDeploying] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Environment variables state
  const [showEnvDialog, setShowEnvDialog] = useState(false)
  const [newEnvKey, setNewEnvKey] = useState('')
  const [newEnvValue, setNewEnvValue] = useState('')
  const [newEnvIsSecret, setNewEnvIsSecret] = useState(false)
  const [showSecrets, setShowSecrets] = useState(false)

  useEffect(() => {
    loadProjectData()
  }, [projectId])

  const loadProjectData = async () => {
    try {
      setIsLoading(true)
      setError(null)

      const [projectData, deploymentsData, envVarsData] = await Promise.all([
        api.getProject(projectId),
        api.getDeployments(projectId),
        api.getEnvVars(projectId, showSecrets)
      ])

      setProject(projectData)
      setDeployments(deploymentsData)
      setEnvVars(envVarsData)
    } catch (error) {
      console.error('Error loading project data:', error)
      setError('Failed to load project data')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDeploy = async () => {
    if (!project) return

    try {
      setIsDeploying(true)
      const response = await api.deployProject({ projectId: project.id })
      
      // Refresh deployments
      const updatedDeployments = await api.getDeployments(projectId)
      setDeployments(updatedDeployments)

      // Navigate to deployment logs
      router.push(`/dashboard/deployments/${response.data.deploymentId}`)
    } catch (error) {
      console.error('Error deploying project:', error)
      setError('Failed to start deployment')
    } finally {
      setIsDeploying(false)
    }
  }

  const handleDeleteProject = async () => {
    if (!project) return
    
    if (confirm(`Are you sure you want to delete "${project.name}"? This action cannot be undone.`)) {
      try {
        await api.deleteProject(project.id)
        router.push('/dashboard/projects')
      } catch (error) {
        console.error('Error deleting project:', error)
        setError('Failed to delete project')
      }
    }
  }

  const handleAddEnvVar = async () => {
    if (!newEnvKey.trim() || !newEnvValue.trim()) return

    try {
      await api.createEnvVar(projectId, {
        key: newEnvKey.toUpperCase(),
        value: newEnvValue,
        isSecret: newEnvIsSecret
      })

      // Refresh env vars
      const updatedEnvVars = await api.getEnvVars(projectId, showSecrets)
      setEnvVars(updatedEnvVars)

      // Reset form
      setNewEnvKey('')
      setNewEnvValue('')
      setNewEnvIsSecret(false)
      setShowEnvDialog(false)
    } catch (error) {
      console.error('Error adding environment variable:', error)
      setError('Failed to add environment variable')
    }
  }

  const handleDeleteEnvVar = async (envVarId: string) => {
    try {
      await api.deleteEnvVar(envVarId)
      
      // Refresh env vars
      const updatedEnvVars = await api.getEnvVars(projectId, showSecrets)
      setEnvVars(updatedEnvVars)
    } catch (error) {
      console.error('Error deleting environment variable:', error)
      setError('Failed to delete environment variable')
    }
  }

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text)
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/dashboard/projects">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="text-3xl font-bold">Loading...</h1>
        </div>
        <Loading size="lg" text="Loading project details..." />
      </div>
    )
  }

  if (!project) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/dashboard/projects">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="text-3xl font-bold">Project Not Found</h1>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <AlertCircle className="h-16 w-16 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Project Not Found</h3>
            <p className="text-muted-foreground mb-4">
              The project you're looking for doesn't exist or has been deleted.
            </p>
            <Button asChild>
              <Link href="/dashboard/projects">Back to Projects</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const latestDeployment = deployments[0]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/dashboard/projects">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">{project.name}</h1>
          <p className="text-muted-foreground flex items-center gap-1">
            <GitBranch className="h-4 w-4" />
            {project.gitUrl.replace(/^https:\/\/github\.com\//, '')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={handleDeploy}
            disabled={isDeploying}
            className="min-w-[120px]"
          >
            <Rocket className="mr-2 h-4 w-4" />
            {isDeploying ? 'Deploying...' : 'Deploy'}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setShowEnvDialog(true)}>
                <Settings2 className="mr-2 h-4 w-4" />
                Environment Variables
              </DropdownMenuItem>
              <DropdownMenuItem 
                className="text-destructive"
                onClick={handleDeleteProject}
              >
                <Trash2 className="mr-2 h-4 w-4" />
                Delete Project
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <Card className="border-destructive">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-destructive" />
              <div>
                <h3 className="font-semibold text-destructive">Error</h3>
                <p className="text-sm text-muted-foreground">{error}</p>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                className="ml-auto"
                onClick={() => setError(null)}
              >
                Dismiss
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Project Info */}
      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Status</CardTitle>
          </CardHeader>
          <CardContent>
            {latestDeployment ? (
              <div className="space-y-2">
                {getStatusBadge(latestDeployment.status)}
                <p className="text-xs text-muted-foreground">
                  {formatRelativeTime(latestDeployment.createdAt)}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <Badge variant="outline">No deployments</Badge>
                <p className="text-xs text-muted-foreground">
                  Deploy your project to get started
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Domain</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center gap-1">
                <Globe className="h-3 w-3 text-muted-foreground" />
                <span className="text-sm font-mono">{project.subDomain}.localhost:8000</span>
              </div>
              {latestDeployment?.status === 'READY' && project.deployUrl && (
                <Button variant="outline" size="sm" asChild>
                  <a href={project.deployUrl} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-2 h-3 w-3" />
                    Visit Site
                  </a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-medium">Last Updated</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex items-center gap-1">
                <Calendar className="h-3 w-3 text-muted-foreground" />
                <span className="text-sm">{formatRelativeTime(project.updatedAt)}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Deployments */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Deployments</CardTitle>
          <CardDescription>
            History of deployments for this project
          </CardDescription>
        </CardHeader>
        <CardContent>
          {deployments.length === 0 ? (
            <div className="text-center py-8">
              <Rocket className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No deployments yet</p>
              <Button 
                variant="outline" 
                size="sm" 
                className="mt-2"
                onClick={handleDeploy}
                disabled={isDeploying}
              >
                Deploy Now
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {deployments.slice(0, 5).map((deployment) => (
                <div key={deployment.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      {getStatusBadge(deployment.status)}
                      <span className="text-sm text-muted-foreground">
                        {formatRelativeTime(deployment.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Deploy ID: {deployment.id}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/dashboard/deployments/${deployment.id}`}>
                        <Eye className="mr-2 h-3 w-3" />
                        View Logs
                      </Link>
                    </Button>
                    {deployment.status === 'READY' && deployment.deployUrl && (
                      <Button variant="outline" size="sm" asChild>
                        <a href={deployment.deployUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="mr-2 h-3 w-3" />
                          Visit
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              
              {deployments.length > 5 && (
                <Button variant="outline" className="w-full" asChild>
                  <Link href={`/dashboard/deployments?project=${projectId}`}>
                    View All Deployments
                  </Link>
                </Button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Environment Variables Dialog */}
      <Dialog open={showEnvDialog} onOpenChange={setShowEnvDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Environment Variables</DialogTitle>
            <DialogDescription>
              Manage environment variables for your project deployments
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Add new env var */}
            <div className="space-y-4 p-4 border rounded-lg">
              <h4 className="font-medium">Add Environment Variable</h4>
              <div className="grid grid-cols-2 gap-4">
                <Input
                  placeholder="VARIABLE_NAME"
                  value={newEnvKey}
                  onChange={(e) => setNewEnvKey(e.target.value.toUpperCase())}
                />
                <Input
                  placeholder="value"
                  type={newEnvIsSecret ? 'password' : 'text'}
                  value={newEnvValue}
                  onChange={(e) => setNewEnvValue(e.target.value)}
                />
              </div>
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={newEnvIsSecret}
                    onChange={(e) => setNewEnvIsSecret(e.target.checked)}
                  />
                  Secret (hidden in UI)
                </label>
                <Button onClick={handleAddEnvVar} disabled={!newEnvKey.trim() || !newEnvValue.trim()}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Variable
                </Button>
              </div>
            </div>

            {/* Existing env vars */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="font-medium">Current Variables ({envVars.length})</h4>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSecrets(!showSecrets)}
                >
                  {showSecrets ? (
                    <>
                      <EyeOff className="mr-2 h-4 w-4" />
                      Hide Secrets
                    </>
                  ) : (
                    <>
                      <Eye className="mr-2 h-4 w-4" />
                      Show Secrets
                    </>
                  )}
                </Button>
              </div>
              
              {envVars.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  No environment variables configured
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {envVars.map((envVar) => (
                    <div key={envVar.id} className="flex items-center justify-between p-3 border rounded">
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm">{envVar.key}</span>
                          {envVar.isSecret && <Key className="h-3 w-3 text-muted-foreground" />}
                        </div>
                        <p className="text-xs text-muted-foreground font-mono">
                          {envVar.isSecret && !showSecrets ? '***HIDDEN***' : envVar.value}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => copyToClipboard(envVar.isSecret && !showSecrets ? envVar.key : envVar.value)}
                        >
                          <Copy className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteEnvVar(envVar.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}