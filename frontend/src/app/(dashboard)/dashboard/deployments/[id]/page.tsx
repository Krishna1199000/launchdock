'use client'

import { useState, useEffect, useRef } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Loading } from '@/components/ui/loading'
import { 
  ArrowLeft,
  Rocket, 
  Globe, 
  GitBranch, 
  Calendar,
  ExternalLink,
  Play,
  Pause,
  Download,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
  RefreshCw,
  Copy
} from 'lucide-react'
import { formatRelativeTime, copyToClipboard } from '@/lib/utils'
import { api } from '@/lib/api'
import { useSocket } from '@/hooks/use-socket'
import type { Deployment, Project } from '@/types'

interface LogEntry {
  timestamp: string
  log: string
  deployment_id: string
  project_id?: string
  type?: string
}

function getStatusIcon(status: string) {
  switch (status) {
    case 'READY':
      return <CheckCircle className="h-4 w-4 text-green-500" />
    case 'IN_PROGRESS':
      return <Play className="h-4 w-4 text-blue-500" />
    case 'QUEUED':
      return <Clock className="h-4 w-4 text-yellow-500" />
    case 'FAIL':
      return <XCircle className="h-4 w-4 text-red-500" />
    default:
      return <AlertCircle className="h-4 w-4 text-gray-500" />
  }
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

export default function DeploymentLogsPage() {
  const params = useParams()
  const router = useRouter()
  const deploymentId = params.id as string
  const logsRef = useRef<HTMLDivElement>(null)
  
  const [deployment, setDeployment] = useState<Deployment | null>(null)
  const [project, setProject] = useState<Project | null>(null)
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isAutoScroll, setIsAutoScroll] = useState(true)
  const [isConnected, setIsConnected] = useState(false)

  // WebSocket connection for real-time logs
  const { socket, isConnected: socketConnected } = useSocket()

  useEffect(() => {
    loadDeploymentData()
  }, [deploymentId])

  useEffect(() => {
    if (socket && socketConnected && deploymentId) {
      const channel = `container-logs:${deploymentId}`
      
      console.log('Subscribing to log channel:', channel)
      
      // Subscribe to deployment logs
      socket.emit('subscribe', channel)
      setIsConnected(true)

      // Handle incoming log messages
      const handleLogMessage = (message: string) => {
        try {
          const data = JSON.parse(message)
          console.log('Received log message:', data)
          
          if (data.type === 'log' && data.deployment_id === deploymentId) {
            const logEntry: LogEntry = {
              timestamp: data.timestamp || new Date().toISOString(),
              log: data.log,
              deployment_id: data.deployment_id,
              project_id: data.project_id,
              type: data.type
            }
            
            setLogs(prevLogs => [...prevLogs, logEntry])
          }
        } catch (error) {
          console.error('Failed to parse log message:', error)
        }
      }

      socket.on('message', handleLogMessage)

      // Cleanup on unmount
      return () => {
        socket.emit('unsubscribe', channel)
        socket.off('message', handleLogMessage)
        setIsConnected(false)
      }
    }
  }, [socket, socketConnected, deploymentId])

  // Auto-scroll to bottom when new logs arrive
  useEffect(() => {
    if (isAutoScroll && logsRef.current) {
      logsRef.current.scrollTop = logsRef.current.scrollHeight
    }
  }, [logs, isAutoScroll])

  const loadDeploymentData = async () => {
    try {
      setIsLoading(true)
      setError(null)

      // Load deployment details
      const deploymentData = await api.getDeployment(deploymentId)
      setDeployment(deploymentData)

      // Load project details if we have a projectId
      if (deploymentData.projectId) {
        const projectData = await api.getProject(deploymentData.projectId)
        setProject(projectData)
      }

      // Load existing logs
      const logsResponse = await api.getLogs(deploymentId)
      if (logsResponse.data && logsResponse.data.logs) {
        setLogs(logsResponse.data.logs)
      }
    } catch (error: any) {
      console.error('Error loading deployment data:', error)
      setError('Failed to load deployment data')
    } finally {
      setIsLoading(false)
    }
  }

  const downloadLogs = () => {
    const logText = logs.map(log => 
      `[${new Date(log.timestamp).toLocaleString()}] ${log.log}`
    ).join('\n')
    
    const blob = new Blob([logText], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `deployment-${deploymentId}-logs.txt`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const copyLogsToClipboard = () => {
    const logText = logs.map(log => 
      `[${new Date(log.timestamp).toLocaleString()}] ${log.log}`
    ).join('\n')
    copyToClipboard(logText)
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/dashboard/deployments">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="text-3xl font-bold">Loading...</h1>
        </div>
        <Loading size="lg" text="Loading deployment logs..." />
      </div>
    )
  }

  if (!deployment) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/dashboard/deployments">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <h1 className="text-3xl font-bold">Deployment Not Found</h1>
        </div>
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <AlertCircle className="h-16 w-16 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Deployment Not Found</h3>
            <p className="text-muted-foreground mb-4">
              The deployment you're looking for doesn't exist or has been deleted.
            </p>
            <Button asChild>
              <Link href="/dashboard/deployments">Back to Deployments</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/dashboard/deployments">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">Deployment Logs</h1>
          <p className="text-muted-foreground">
            {project ? `${project.name} • ` : ''}Deploy ID: {deploymentId.substring(0, 8)}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {deployment.status === 'READY' && deployment.deployUrl && (
            <Button asChild>
              <a href={deployment.deployUrl} target="_blank" rel="noopener noreferrer">
                <Globe className="mr-2 h-4 w-4" />
                Visit Site
              </a>
            </Button>
          )}
          <Button variant="outline" onClick={downloadLogs} disabled={logs.length === 0}>
            <Download className="mr-2 h-4 w-4" />
            Download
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
                onClick={loadDeploymentData}
              >
                <RefreshCw className="mr-2 h-4 w-4" />
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Deployment Info */}
      <div className="grid gap-6 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              {getStatusIcon(deployment.status)}
              {getStatusBadge(deployment.status)}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Started</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-1">
              <Calendar className="h-3 w-3 text-muted-foreground" />
              <span className="text-sm">{formatRelativeTime(deployment.createdAt)}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Project</CardTitle>
          </CardHeader>
          <CardContent>
            {project ? (
              <Button variant="ghost" size="sm" className="h-auto p-0" asChild>
                <Link href={`/dashboard/projects/${project.id}`}>
                  <div className="flex items-center gap-1">
                    <GitBranch className="h-3 w-3 text-muted-foreground" />
                    <span className="text-sm">{project.name}</span>
                  </div>
                </Link>
              </Button>
            ) : (
              <span className="text-sm text-muted-foreground">Unknown</span>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium">Live Stream</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-1">
              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`} />
              <span className="text-sm">{isConnected ? 'Connected' : 'Disconnected'}</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Logs */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Build Logs</CardTitle>
              <CardDescription>
                Real-time logs from your deployment build process
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm"
                onClick={copyLogsToClipboard}
                disabled={logs.length === 0}
              >
                <Copy className="mr-2 h-4 w-4" />
                Copy
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsAutoScroll(!isAutoScroll)}
              >
                {isAutoScroll ? (
                  <>
                    <Pause className="mr-2 h-4 w-4" />
                    Pause Scroll
                  </>
                ) : (
                  <>
                    <Play className="mr-2 h-4 w-4" />
                    Auto Scroll
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div 
            ref={logsRef}
            className="bg-black text-green-400 p-4 rounded-lg font-mono text-sm max-h-[600px] overflow-y-auto"
          >
            {logs.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No logs available yet...</p>
                {deployment.status === 'QUEUED' && (
                  <p className="text-sm mt-2">Deployment is queued and will start soon.</p>
                )}
                {isConnected && (
                  <p className="text-sm mt-2">Connected to live stream. Logs will appear here as they are generated.</p>
                )}
              </div>
            ) : (
              logs.map((log, index) => (
                <div key={index} className="mb-1 whitespace-pre-wrap">
                  <span className="text-gray-500">
                    [{new Date(log.timestamp).toLocaleTimeString()}]
                  </span>{' '}
                  {log.log}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Success State with Site Link */}
      {deployment.status === 'READY' && deployment.deployUrl && (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <CheckCircle className="h-8 w-8 text-green-600" />
              <div className="flex-1">
                <h3 className="font-semibold text-green-900">Deployment Successful!</h3>
                <p className="text-sm text-green-700">
                  Your site has been deployed and is now live.
                </p>
              </div>
              <Button size="lg" asChild>
                <a href={deployment.deployUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Visit Live Site
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Failure State */}
      {deployment.status === 'FAIL' && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <XCircle className="h-8 w-8 text-red-600" />
              <div className="flex-1">
                <h3 className="font-semibold text-red-900">Deployment Failed</h3>
                <p className="text-sm text-red-700">
                  Your deployment encountered an error. Check the logs above for details.
                </p>
              </div>
              <Button variant="outline" onClick={() => router.push(`/dashboard/projects/${deployment.projectId}`)}>
                <Rocket className="mr-2 h-4 w-4" />
                Try Again
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}