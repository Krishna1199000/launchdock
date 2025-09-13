'use client'

import { useMemo } from 'react'
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar
} from 'recharts'
import { format, subDays, startOfDay } from 'date-fns'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

interface DeploymentData {
  date: string
  successful: number
  failed: number
  total: number
}

interface BuildTimeData {
  date: string
  averageBuildTime: number
  deployment: string
}

// Mock data generation
const generateDeploymentData = (): DeploymentData[] => {
  const data: DeploymentData[] = []
  
  for (let i = 29; i >= 0; i--) {
    const date = startOfDay(subDays(new Date(), i))
    const total = Math.floor(Math.random() * 10) + 1
    const failed = Math.floor(Math.random() * 3)
    const successful = total - failed
    
    data.push({
      date: format(date, 'MMM dd'),
      successful,
      failed,
      total
    })
  }
  
  return data
}

const generateBuildTimeData = (): BuildTimeData[] => {
  const data: BuildTimeData[] = []
  
  for (let i = 29; i >= 0; i--) {
    const date = startOfDay(subDays(new Date(), i))
    const buildTime = Math.floor(Math.random() * 180) + 30 // 30-210 seconds
    
    data.push({
      date: format(date, 'MMM dd'),
      averageBuildTime: buildTime,
      deployment: `deployment-${i}`
    })
  }
  
  return data
}

export function DeploymentSuccessChart() {
  const data = useMemo(() => generateDeploymentData(), [])
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>Deployment Success Rate</CardTitle>
        <CardDescription>
          Daily deployment success and failure counts over the last 30 days
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis 
              dataKey="date" 
              className="text-muted-foreground"
              tick={{ fontSize: 12 }}
            />
            <YAxis 
              className="text-muted-foreground"
              tick={{ fontSize: 12 }}
            />
            <Tooltip 
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '6px'
              }}
            />
            <Bar 
              dataKey="successful" 
              stackId="a" 
              fill="hsl(142, 76%, 36%)" 
              name="Successful"
            />
            <Bar 
              dataKey="failed" 
              stackId="a" 
              fill="hsl(0, 84%, 60%)" 
              name="Failed"
            />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

export function BuildTimeChart() {
  const data = useMemo(() => generateBuildTimeData(), [])
  
  return (
    <Card>
      <CardHeader>
        <CardTitle>Build Time Trends</CardTitle>
        <CardDescription>
          Average build times over the last 30 days
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={data} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
            <XAxis 
              dataKey="date" 
              className="text-muted-foreground"
              tick={{ fontSize: 12 }}
            />
            <YAxis 
              className="text-muted-foreground"
              tick={{ fontSize: 12 }}
              tickFormatter={(value) => `${Math.floor(value / 60)}m ${value % 60}s`}
            />
            <Tooltip 
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '6px'
              }}
              labelFormatter={(label) => `Date: ${label}`}
              formatter={(value: number) => [
                `${Math.floor(value / 60)}m ${value % 60}s`,
                'Build Time'
              ]}
            />
            <Line 
              type="monotone" 
              dataKey="averageBuildTime" 
              stroke="hsl(var(--primary))" 
              strokeWidth={2}
              dot={{ fill: 'hsl(var(--primary))', strokeWidth: 2, r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  )
}

