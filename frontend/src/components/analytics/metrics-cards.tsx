'use client'

import { useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { 
  TrendingUp, 
  TrendingDown, 
  Rocket, 
  Clock, 
  CheckCircle, 
  XCircle,
  Users,
  Globe
} from 'lucide-react'
import { formatDuration } from '@/lib/utils'

interface MetricCardProps {
  title: string
  value: string | number
  change?: {
    value: number
    type: 'increase' | 'decrease'
    period: string
  }
  icon?: React.ReactNode
  className?: string
}

function MetricCard({ title, value, change, icon, className }: MetricCardProps) {
  return (
    <Card className={className}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {change && (
          <div className="flex items-center space-x-1 text-xs text-muted-foreground">
            {change.type === 'increase' ? (
              <TrendingUp className="h-3 w-3 text-green-500" />
            ) : (
              <TrendingDown className="h-3 w-3 text-red-500" />
            )}
            <span className={change.type === 'increase' ? 'text-green-500' : 'text-red-500'}>
              {change.value > 0 ? '+' : ''}{change.value}%
            </span>
            <span>from {change.period}</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// Mock data generator
const generateMetrics = () => {
  const totalDeployments = Math.floor(Math.random() * 200) + 100
  const successfulDeployments = Math.floor(totalDeployments * (0.85 + Math.random() * 0.1))
  const failedDeployments = totalDeployments - successfulDeployments
  const successRate = Math.round((successfulDeployments / totalDeployments) * 100)
  const avgBuildTime = Math.floor(Math.random() * 120) + 60 // 60-180 seconds
  const activeProjects = Math.floor(Math.random() * 20) + 10
  const totalViews = Math.floor(Math.random() * 10000) + 5000

  return {
    totalDeployments,
    successfulDeployments,
    failedDeployments,
    successRate,
    avgBuildTime,
    activeProjects,
    totalViews
  }
}

export function MetricsOverview() {
  const metrics = useMemo(() => generateMetrics(), [])

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      <MetricCard
        title="Total Deployments"
        value={metrics.totalDeployments}
        change={{
          value: Math.floor(Math.random() * 20) + 5,
          type: 'increase',
          period: 'last month'
        }}
        icon={<Rocket className="h-4 w-4 text-muted-foreground" />}
      />
      
      <MetricCard
        title="Success Rate"
        value={`${metrics.successRate}%`}
        change={{
          value: Math.floor(Math.random() * 5) + 1,
          type: 'increase',
          period: 'last week'
        }}
        icon={<CheckCircle className="h-4 w-4 text-green-500" />}
      />
      
      <MetricCard
        title="Avg Build Time"
        value={formatDuration(metrics.avgBuildTime)}
        change={{
          value: Math.floor(Math.random() * 10) + 2,
          type: 'decrease',
          period: 'last week'
        }}
        icon={<Clock className="h-4 w-4 text-blue-500" />}
      />
      
      <MetricCard
        title="Active Projects"
        value={metrics.activeProjects}
        change={{
          value: Math.floor(Math.random() * 15) + 3,
          type: 'increase',
          period: 'last month'
        }}
        icon={<Globe className="h-4 w-4 text-purple-500" />}
      />
    </div>
  )
}

export function DetailedMetrics() {
  const metrics = useMemo(() => generateMetrics(), [])

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Deployment Status</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-green-500" />
              <span className="text-sm">Successful</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium">{metrics.successfulDeployments}</span>
              <Badge variant="success">{metrics.successRate}%</Badge>
            </div>
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <XCircle className="h-4 w-4 text-red-500" />
              <span className="text-sm">Failed</span>
            </div>
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium">{metrics.failedDeployments}</span>
              <Badge variant="destructive">{100 - metrics.successRate}%</Badge>
            </div>
          </div>
          
          <div className="w-full bg-muted rounded-full h-2">
            <div 
              className="bg-green-500 h-2 rounded-full transition-all duration-500"
              style={{ width: `${metrics.successRate}%` }}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Performance Metrics</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Average Build Time</span>
              <span className="font-medium">{formatDuration(metrics.avgBuildTime)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Fastest Build</span>
              <span className="font-medium text-green-600">
                {formatDuration(Math.floor(metrics.avgBuildTime * 0.6))}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Slowest Build</span>
              <span className="font-medium text-red-600">
                {formatDuration(Math.floor(metrics.avgBuildTime * 1.8))}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Usage Statistics</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>Active Projects</span>
              <span className="font-medium">{metrics.activeProjects}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Total Page Views</span>
              <span className="font-medium">{metrics.totalViews.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Deployments Today</span>
              <span className="font-medium">{Math.floor(Math.random() * 10) + 2}</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

