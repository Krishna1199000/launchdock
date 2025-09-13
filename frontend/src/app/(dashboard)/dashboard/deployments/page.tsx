'use client'

import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Loading } from '@/components/ui/loading'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { 
  Rocket, 
  Search, 
  Filter,
  Calendar,
  Clock,
  ExternalLink,
  MoreVertical,
  Eye,
  RotateCcw,
  AlertCircle
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { formatDate, formatRelativeTime, formatDuration } from '@/lib/utils'
import { useProjectStore } from '@/store/project-store'
import type { Deployment, Project } from '@/types'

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

function getStatusIcon(status: string) {
  switch (status) {
    case 'READY':
      return <Rocket className="h-4 w-4 text-green-600" />
    case 'IN_PROGRESS':
      return <Clock className="h-4 w-4 text-blue-600 animate-spin" />
    case 'QUEUED':
      return <Clock className="h-4 w-4 text-yellow-600" />
    case 'FAIL':
      return <AlertCircle className="h-4 w-4 text-red-600" />
    default:
      return <Rocket className="h-4 w-4 text-gray-600" />
  }
}

function calculateBuildTime(createdAt: string, updatedAt: string, status: string) {
  if (status === 'IN_PROGRESS' || status === 'QUEUED') {
    return 'In progress...'
  }
  
  const start = new Date(createdAt)
  const end = new Date(updatedAt)
  const diffSeconds = Math.floor((end.getTime() - start.getTime()) / 1000)
  
  return formatDuration(diffSeconds)
}

export default function DeploymentsPage() {
  const searchParams = useSearchParams()
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  
  const { 
    deployments, 
    isLoading, 
    error, 
    fetchDeployments 
  } = useProjectStore()

  const projectFilter = searchParams.get('project')

  useEffect(() => {
    if (projectFilter) {
      fetchDeployments(projectFilter)
    } else {
      fetchDeployments()
    }
  }, [fetchDeployments, projectFilter])

  // Filter deployments based on search and status
  const filteredDeployments = deployments.filter(deployment => {
    const matchesSearch = 
      deployment.project?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      deployment.id.toLowerCase().includes(searchQuery.toLowerCase())
    
    const matchesStatus = statusFilter === 'all' || deployment.status === statusFilter
    
    return matchesSearch && matchesStatus
  })

  const handleRetryDeployment = async (deploymentId: string) => {
    try {
      // Find the project for this deployment
      const deployment = deployments.find(d => d.id === deploymentId)
      if (deployment?.projectId) {
        // This would trigger a new deployment
        console.log('Retrying deployment for project:', deployment.projectId)
        // TODO: Implement retry logic in the store
      }
    } catch (error) {
      console.error('Failed to retry deployment:', error)
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <h1 className="text-3xl font-bold">Deployments</h1>
        <Loading size="lg" text="Loading deployments..." />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
        <div>
          <h1 className="text-3xl font-bold">Deployments</h1>
          <p className="text-muted-foreground">
            {projectFilter 
              ? `Deployments for ${deployments[0]?.project?.name || 'selected project'}`
              : 'Monitor all your deployment activity'
            }
          </p>
        </div>
        {projectFilter && (
          <Button variant="outline" asChild>
            <Link href="/dashboard/deployments">
              View All Deployments
            </Link>
          </Button>
        )}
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
                onClick={() => fetchDeployments(projectFilter || undefined)}
              >
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
            <Rocket className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{deployments.length}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Successful</CardTitle>
            <Rocket className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {deployments.filter(d => d.status === 'READY').length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            <Clock className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {deployments.filter(d => d.status === 'IN_PROGRESS' || d.status === 'QUEUED').length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed</CardTitle>
            <AlertCircle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {deployments.filter(d => d.status === 'FAIL').length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="Search deployments..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="READY">Ready</SelectItem>
            <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
            <SelectItem value="QUEUED">Queued</SelectItem>
            <SelectItem value="FAIL">Failed</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Deployments List */}
      {filteredDeployments.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Rocket className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No deployments found</h3>
            <p className="text-muted-foreground text-center mb-4">
              {searchQuery || statusFilter !== 'all'
                ? "No deployments match your filters"
                : deployments.length === 0
                  ? "Start deploying your projects to see them here"
                  : "No deployments match your search"
              }
            </p>
            {deployments.length === 0 && (
              <Button asChild>
                <Link href="/dashboard/projects">
                  View Projects
                </Link>
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredDeployments.map((deployment) => (
            <Card key={deployment.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                      {getStatusIcon(deployment.status)}
                      <div>
                        <div className="flex items-center space-x-2">
                          <h3 className="font-semibold">{deployment.project?.name || 'Unknown Project'}</h3>
                          {getStatusBadge(deployment.status)}
                        </div>
                        <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                          <span>Deploy ID: {deployment.id}</span>
                          <div className="flex items-center space-x-1">
                            <Calendar className="h-3 w-3" />
                            <span>{formatRelativeTime(deployment.createdAt)}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <Clock className="h-3 w-3" />
                            <span>{calculateBuildTime(deployment.createdAt, deployment.updatedAt, deployment.status)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    {deployment.status === 'READY' && deployment.project?.subDomain && (
                      <Button variant="outline" size="sm" asChild>
                        <a 
                          href={`https://${deployment.project.subDomain}.launchdock.app`} 
                          target="_blank" 
                          rel="noopener noreferrer"
                        >
                          <ExternalLink className="mr-2 h-3 w-3" />
                          Visit
                        </a>
                      </Button>
                    )}
                    
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/dashboard/deployments/${deployment.id}`}>
                        <Eye className="mr-2 h-3 w-3" />
                        View Logs
                      </Link>
                    </Button>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild>
                          <Link href={`/dashboard/deployments/${deployment.id}`}>
                            <Eye className="mr-2 h-4 w-4" />
                            View Details
                          </Link>
                        </DropdownMenuItem>
                        {deployment.status === 'FAIL' && (
                          <DropdownMenuItem onClick={() => handleRetryDeployment(deployment.id)}>
                            <RotateCcw className="mr-2 h-4 w-4" />
                            Retry Deployment
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

