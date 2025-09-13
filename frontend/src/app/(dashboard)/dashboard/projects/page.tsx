'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Loading } from '@/components/ui/loading'
import { 
  Plus, 
  Search, 
  Globe, 
  GitBranch, 
  Calendar,
  ExternalLink,
  MoreVertical,
  Trash2,
  Settings,
  Github,
  AlertCircle
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { formatRelativeTime, generateDeploymentUrl } from '@/lib/utils'
import { useProjectStore } from '@/store/project-store'
import type { Project } from '@/types'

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

function getRepoName(gitUrl: string) {
  const match = gitUrl.match(/github\.com[\/:](.+)\/(.+?)(?:\.git)?$/i)
  return match ? `${match[1]}/${match[2]}` : gitUrl
}

export default function ProjectsPage() {
  const [searchQuery, setSearchQuery] = useState('')
  const { 
    projects, 
    isLoading, 
    error, 
    fetchProjects, 
    deleteProject 
  } = useProjectStore()

  useEffect(() => {
    fetchProjects()
  }, [fetchProjects])

  // Filter projects based on search query
  const filteredProjects = projects.filter(project =>
    project.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    getRepoName(project.gitUrl).toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleDeleteProject = async (projectId: string) => {
    if (confirm('Are you sure you want to delete this project? This action cannot be undone.')) {
      try {
        await deleteProject(projectId)
      } catch (error) {
        console.error('Failed to delete project:', error)
      }
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <h1 className="text-3xl font-bold">Projects</h1>
        </div>
        <Loading size="lg" text="Loading projects..." />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div>
          <h1 className="text-3xl font-bold">Projects</h1>
          <p className="text-muted-foreground">
            Manage your applications and deployments
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href="/dashboard/projects/import">
              <Github className="mr-2 h-4 w-4" />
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
                onClick={() => fetchProjects()}
              >
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search */}
      <div className="flex items-center space-x-2 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="Search projects..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      {/* Projects Grid */}
      {filteredProjects.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Plus className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No projects found</h3>
            <p className="text-muted-foreground text-center mb-4">
              {searchQuery 
                ? `No projects match "${searchQuery}"`
                : projects.length === 0 
                  ? "Get started by creating your first project"
                  : "No projects match your search"
              }
            </p>
            {!searchQuery && projects.length === 0 && (
              <div className="flex gap-2">
                <Button asChild>
                  <Link href="/dashboard/projects/new">
                    <Plus className="mr-2 h-4 w-4" />
                    Create Project
                  </Link>
                </Button>
                <Button variant="outline" asChild>
                  <Link href="/dashboard/projects/import">
                    <Github className="mr-2 h-4 w-4" />
                    Import from GitHub
                  </Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map((project) => {
            const latestDeployment = project.deployments?.[0]
            const deploymentUrl = generateDeploymentUrl(project.subDomain)
            
            return (
              <Card key={project.id} className="group hover:shadow-lg transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">
                        <Link 
                          href={`/dashboard/projects/${project.id}`}
                          className="hover:text-primary transition-colors"
                        >
                          {project.name}
                        </Link>
                      </CardTitle>
                      <CardDescription className="flex items-center gap-1">
                        <GitBranch className="h-3 w-3" />
                        {getRepoName(project.gitUrl)}
                      </CardDescription>
                    </div>
                    
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/dashboard/projects/${project.id}`}>
                            <Settings className="mr-2 h-4 w-4" />
                            Settings
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          className="text-destructive"
                          onClick={() => handleDeleteProject(project.id)}
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {/* Deployment Status */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Status</span>
                    {latestDeployment ? (
                      getStatusBadge(latestDeployment.status)
                    ) : (
                      <Badge variant="outline">No deployments</Badge>
                    )}
                  </div>

                  {/* Domain */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Domain</span>
                    <div className="flex items-center gap-1">
                      <Globe className="h-3 w-3 text-muted-foreground" />
                      <span className="text-sm font-mono">{project.subDomain}.launchdock.app</span>
                    </div>
                  </div>

                  {/* Last Updated */}
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Updated</span>
                    <div className="flex items-center gap-1">
                      <Calendar className="h-3 w-3 text-muted-foreground" />
                      <span className="text-sm">{formatRelativeTime(project.updatedAt)}</span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2 pt-2">
                    {latestDeployment?.status === 'READY' && (
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="flex-1"
                        asChild
                      >
                        <a href={deploymentUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="mr-2 h-3 w-3" />
                          Visit
                        </a>
                      </Button>
                    )}
                    <Button 
                      size="sm" 
                      className="flex-1"
                      asChild
                    >
                      <Link href={`/dashboard/projects/${project.id}`}>
                        Deploy
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
