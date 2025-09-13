'use client'

import { useSession } from 'next-auth/react'
import { useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Loading } from '@/components/ui/loading'
import { 
  FolderOpen, 
  Rocket, 
  GitBranch, 
  Clock,
  TrendingUp,
  Plus,
  AlertCircle
} from 'lucide-react'
import Link from 'next/link'
import { useProjectStore } from '@/store/project-store'
import { DeploymentStatus } from '@/types'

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

function calculateStats(projects: any[], deployments: any[]) {
  const totalProjects = projects.length
  const totalDeployments = deployments.length
  
  const successfulDeployments = deployments.filter(d => d.status === 'READY').length
  const successRate = totalDeployments > 0 ? Math.round((successfulDeployments / totalDeployments) * 100) : 0
  
  // Calculate average build time (mock for now)
  const avgBuildTime = '2m 34s'
  
  return {
    totalProjects,
    totalDeployments,
    successRate,
    avgBuildTime
  }
}

export default function DashboardPage() {
  const { data: session } = useSession()
  const { 
    projects, 
    deployments, 
    isLoading, 
    error, 
    fetchProjects, 
    fetchDeployments 
  } = useProjectStore()

  useEffect(() => {
    fetchProjects()
    fetchDeployments()
  }, [fetchProjects, fetchDeployments])

  const stats = calculateStats(projects, deployments)
  
  // Get recent projects (last 3 updated)
  const recentProjects = projects
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 3)
    .map(project => {
      const lastDeployment = project.deployments?.[0]
      return {
        id: project.id,
        name: project.name,
        subDomain: project.subDomain,
        lastDeployment: lastDeployment ? formatRelativeTime(lastDeployment.createdAt) : 'Never',
        status: lastDeployment?.status || 'No deployments'
      }
    })

  // Get recent deployments (last 3)
  const recentDeployments = deployments
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 3)
    .map(deployment => ({
      id: deployment.id,
      projectName: deployment.project?.name || 'Unknown Project',
      status: deployment.status,
      createdAt: formatRelativeTime(deployment.createdAt)
    }))

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loading size="lg" text="Loading dashboard..." />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold">
            Welcome back, {session?.user?.name?.split(' ')[0] || 'there'}! 👋
          </h1>
          <p className="text-muted-foreground mt-2">
            Here's what's happening with your projects today.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/dashboard/projects/import">
              <GitBranch className="mr-2 h-4 w-4" />
              Import from GitHub
            </Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard/projects/new">
              <Plus className="mr-2 h-4 w-4" />
              New Project
            </Link>
          </Button>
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
                onClick={() => {
                  fetchProjects()
                  fetchDeployments()
                }}
              >
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Projects</CardTitle>
            <FolderOpen className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalProjects}</div>
            <p className="text-xs text-muted-foreground">
              {stats.totalProjects > 0 ? 'Active projects' : 'No projects yet'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Deployments</CardTitle>
            <Rocket className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.totalDeployments}</div>
            <p className="text-xs text-muted-foreground">
              {stats.totalDeployments > 0 ? 'Total deployments' : 'No deployments yet'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Success Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.successRate}%</div>
            <p className="text-xs text-muted-foreground">
              {stats.totalDeployments > 0 ? 'Successful deployments' : 'No data yet'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Build Time</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.avgBuildTime}</div>
            <p className="text-xs text-muted-foreground">
              Recent deployments
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
          <CardDescription>
            Get started with these common tasks
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href="/dashboard/projects/new">
              <Plus className="mr-2 h-4 w-4" />
              New Project
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/dashboard/projects/import">
              <FolderOpen className="mr-2 h-4 w-4" />
              Import from GitHub
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/dashboard/projects">
              <FolderOpen className="mr-2 h-4 w-4" />
              View Projects
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/dashboard/deployments">
              <Rocket className="mr-2 h-4 w-4" />
              View Deployments
            </Link>
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Recent Projects */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Projects</CardTitle>
            <CardDescription>
              Your most recently updated projects
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {recentProjects.length > 0 ? (
              recentProjects.map((project) => (
                <div key={project.id} className="flex items-center justify-between">
                  <div className="space-y-1">
                    <h4 className="text-sm font-medium">{project.name}</h4>
                    <p className="text-xs text-muted-foreground">
                      {project.subDomain}.launchdock.app
                    </p>
                  </div>
                  <div className="flex items-center space-x-2">
                    {getStatusBadge(project.status)}
                    <p className="text-xs text-muted-foreground">
                      {project.lastDeployment}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <FolderOpen className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No projects yet</p>
                <Button variant="outline" size="sm" className="mt-2" asChild>
                  <Link href="/dashboard/projects/new">Create your first project</Link>
                </Button>
              </div>
            )}
            {recentProjects.length > 0 && (
              <Button variant="outline" className="w-full" asChild>
                <Link href="/dashboard/projects">View All Projects</Link>
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Recent Deployments */}
        <Card>
          <CardHeader>
            <CardTitle>Recent Deployments</CardTitle>
            <CardDescription>
              Latest deployment activity
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {recentDeployments.length > 0 ? (
              recentDeployments.map((deployment) => (
                <div key={deployment.id} className="flex items-center justify-between">
                  <div className="space-y-1">
                    <h4 className="text-sm font-medium">{deployment.projectName}</h4>
                    <p className="text-xs text-muted-foreground">
                      {deployment.createdAt}
                    </p>
                  </div>
                  {getStatusBadge(deployment.status)}
                </div>
              ))
            ) : (
              <div className="text-center py-8">
                <Rocket className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                <p className="text-sm text-muted-foreground">No deployments yet</p>
                <Button variant="outline" size="sm" className="mt-2" asChild>
                  <Link href="/dashboard/projects">Deploy your first project</Link>
                </Button>
              </div>
            )}
            {recentDeployments.length > 0 && (
              <Button variant="outline" className="w-full" asChild>
                <Link href="/dashboard/deployments">View All Deployments</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString)
  const now = new Date()
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000)

  if (diffInSeconds < 60) {
    return 'Just now'
  } else if (diffInSeconds < 3600) {
    const minutes = Math.floor(diffInSeconds / 60)
    return `${minutes} minute${minutes > 1 ? 's' : ''} ago`
  } else if (diffInSeconds < 86400) {
    const hours = Math.floor(diffInSeconds / 3600)
    return `${hours} hour${hours > 1 ? 's' : ''} ago`
  } else if (diffInSeconds < 2592000) {
    const days = Math.floor(diffInSeconds / 86400)
    return `${days} day${days > 1 ? 's' : ''} ago`
  } else {
    const months = Math.floor(diffInSeconds / 2592000)
    return `${months} month${months > 1 ? 's' : ''} ago`
  }
}

