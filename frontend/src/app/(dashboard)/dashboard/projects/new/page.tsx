'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { 
  ArrowLeft, 
  Github, 
  Globe, 
  Plus,
  X,
  ExternalLink,
  AlertCircle,
  Lock,
  Key
} from 'lucide-react'
import Link from 'next/link'
import { validateGitHubUrl } from '@/lib/utils'
import { api } from '@/lib/api'
import { useProjectStore } from '@/store/project-store'
import { useToast } from '@/hooks/use-toast'

const createProjectSchema = z.object({
  name: z.string()
    .min(1, 'Project name is required')
    .max(50, 'Project name must be less than 50 characters')
    .regex(/^[a-zA-Z0-9\s-_]+$/, 'Project name can only contain letters, numbers, spaces, hyphens, and underscores'),
  gitURL: z.string()
    .min(1, 'GitHub URL is required')
    .refine(validateGitHubUrl, 'Please enter a valid GitHub repository URL'),
  envVars: z.array(z.object({
    key: z.string().min(1, 'Key is required'),
    value: z.string().min(1, 'Value is required')
  })).optional()
})

type CreateProjectFormData = z.infer<typeof createProjectSchema>

interface EnvVar {
  id: string
  key: string
  value: string
  isSecret: boolean
}

export default function NewProjectPage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [envVars, setEnvVars] = useState<EnvVar[]>([])
  const [newEnvKey, setNewEnvKey] = useState('')
  const [newEnvValue, setNewEnvValue] = useState('')
  const [newEnvIsSecret, setNewEnvIsSecret] = useState(false)
  const [isImport, setIsImport] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isCheckingSubdomain, setIsCheckingSubdomain] = useState(false)
  const [subdomainStatus, setSubdomainStatus] = useState<{
    available: boolean
    message: string
    suggested?: string
  } | null>(null)
  const { createProject } = useProjectStore()
  const { toast } = useToast()

  const form = useForm<CreateProjectFormData>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      name: '',
      gitURL: '',
      envVars: []
    }
  })

  // Handle import flow with pre-filled data from URL params
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search)
    const name = urlParams.get('name')
    const gitURL = urlParams.get('gitURL')
    const importFlag = urlParams.get('import')
    
    if (importFlag === 'true' && name && gitURL) {
      setIsImport(true)
      form.setValue('name', name)
      form.setValue('gitURL', gitURL)
    }
  }, [form])

  const addEnvVar = () => {
    if (newEnvKey && newEnvValue) {
      const newVar: EnvVar = {
        id: Date.now().toString(),
        key: newEnvKey.toUpperCase(),
        value: newEnvValue,
        isSecret: newEnvIsSecret
      }
      setEnvVars([...envVars, newVar])
      setNewEnvKey('')
      setNewEnvValue('')
      setNewEnvIsSecret(false)
    }
  }

  const removeEnvVar = (id: string) => {
    setEnvVars(envVars.filter(env => env.id !== id))
  }

  // Check subdomain availability
  const checkSubdomainAvailability = async (projectName: string) => {
    if (!projectName.trim()) {
      setSubdomainStatus(null)
      return { available: true }
    }
    
    setIsCheckingSubdomain(true)
    try {
      const result = await api.checkSubdomainAvailability(projectName)
      setSubdomainStatus(result)
      return result
    } catch (error) {
      console.error('Error checking subdomain:', error)
      setSubdomainStatus(null)
      return { available: true } // Assume available on error
    } finally {
      setIsCheckingSubdomain(false)
    }
  }

  // Debounced subdomain check
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      const projectName = form.watch('name')
      if (projectName && projectName.length > 2) {
        checkSubdomainAvailability(projectName)
      } else {
        setSubdomainStatus(null)
      }
    }, 500) // 500ms delay

    return () => clearTimeout(timeoutId)
  }, [form.watch('name')])

  const onSubmit = async (data: CreateProjectFormData) => {
    setIsLoading(true)
    setError(null)
    
    try {
      // Check subdomain availability first
      const subdomainCheck = await checkSubdomainAvailability(data.name)
      
      if (!subdomainCheck.available) {
        // Show toast with suggested subdomain
        toast({
          variant: "warning",
          title: "Subdomain Already Taken",
          description: subdomainCheck.message,
        })
        
        // Update the project name with the suggested subdomain
        const suggestedName = subdomainCheck.suggested?.replace(/^\d+/, '') || data.name
        form.setValue('name', suggestedName)
        
        setError(`The subdomain "${data.name}" is already taken. Please use a different project name.`)
        setIsLoading(false)
        return
      }
      
      // Prepare environment variables in the correct format
      const envVarsForApi = envVars.map(env => ({
        key: env.key,
        value: env.value,
        isSecret: env.isSecret
      }))

      const projectData = {
        name: data.name,
        gitUrl: data.gitURL,
        envVars: envVarsForApi
      }

      console.log('Creating project:', projectData)
      
      // Create project using the store
      let project
      try {
        project = await createProject(projectData)
      } catch (err: any) {
        // Handle backend 409 conflict enforcement just in case
        if (err?.statusCode === 409) {
          const suggested = err?.data?.suggested
          const message = err?.data?.message || 'Subdomain is already in use.'
          toast({ variant: 'warning', title: 'Subdomain Already Taken', description: message })
          if (suggested) {
            form.setValue('name', suggested)
          }
          setIsLoading(false)
          return
        }
        throw err
      }
      
      console.log('Project created successfully:', project)
      
      // Show success toast
      toast({
        variant: "success",
        title: "Project Created Successfully!",
        description: `Your project "${data.name}" has been created and will be available at ${project.subDomain}.localhost:8000`,
      })
      
      // Redirect to the project detail page
      router.push(`/dashboard/projects/${project.id}`)
    } catch (error: any) {
      console.error('Failed to create project:', error)
      setError(error.message || 'Failed to create project. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const getRepoName = (url: string) => {
    if (!url) return ''
    const match = url.match(/github\.com[\/:](.+)\/(.+?)(?:\.git)?$/i)
    return match ? `${match[1]}/${match[2]}` : ''
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/dashboard/projects">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold">
            {isImport ? 'Import from GitHub' : 'Create New Project'}
          </h1>
          <p className="text-muted-foreground">
            {isImport ? 'Configure and deploy your GitHub repository' : 'Deploy your GitHub repository with ease'}
          </p>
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

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          {/* Project Details */}
          <Card>
            <CardHeader>
              <CardTitle>Project Details</CardTitle>
              <CardDescription>
                Configure your project settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Project Name</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Input placeholder="My Awesome Project" {...field} />
                        {isCheckingSubdomain && (
                          <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary"></div>
                          </div>
                        )}
                      </div>
                    </FormControl>
                    <FormDescription>
                      Choose a descriptive name for your project. This will be used as your subdomain.
                    </FormDescription>
                    {subdomainStatus && (
                      <div className={`text-sm ${subdomainStatus.available ? 'text-green-600' : 'text-yellow-600'}`}>
                        {subdomainStatus.available ? (
                          <span>✅ {subdomainStatus.message}</span>
                        ) : (
                          <span>⚠️ {subdomainStatus.message}</span>
                        )}
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="gitURL"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>GitHub Repository URL</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="https://github.com/username/repository"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      The GitHub repository you want to deploy
                    </FormDescription>
                    <FormMessage />
                    {field.value && validateGitHubUrl(field.value) && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Github className="h-4 w-4" />
                        <span>{getRepoName(field.value)}</span>
                        <Button variant="ghost" size="sm" asChild>
                          <a href={field.value} target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </Button>
                      </div>
                    )}
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Environment Variables */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Environment Variables</CardTitle>
                  <CardDescription>
                    Configure environment variables for your project
                  </CardDescription>
                </div>
                <Dialog>
                  <DialogTrigger asChild>
                    <Button variant="outline" size="sm">
                      <Plus className="mr-2 h-4 w-4" />
                      Add Variable
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Add Environment Variable</DialogTitle>
                      <DialogDescription>
                        Add a new environment variable for your project
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium">Key</label>
                        <Input
                          placeholder="API_KEY"
                          value={newEnvKey}
                          onChange={(e) => setNewEnvKey(e.target.value.toUpperCase())}
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium">Value</label>
                        <Input
                          type={newEnvIsSecret ? 'password' : 'text'}
                          placeholder="your-api-key-value"
                          value={newEnvValue}
                          onChange={(e) => setNewEnvValue(e.target.value)}
                        />
                      </div>
                      <div className="flex items-center space-x-2">
                        <input
                          type="checkbox"
                          id="isSecret"
                          checked={newEnvIsSecret}
                          onChange={(e) => setNewEnvIsSecret(e.target.checked)}
                          className="rounded border-gray-300"
                        />
                        <label htmlFor="isSecret" className="text-sm font-medium">
                          Mark as secret (hidden in UI)
                        </label>
                      </div>
                      <Button 
                        onClick={addEnvVar}
                        disabled={!newEnvKey || !newEnvValue}
                        className="w-full"
                      >
                        Add Variable
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent>
              {envVars.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No environment variables added yet</p>
                  <p className="text-sm">Environment variables are optional</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {envVars.map((envVar) => (
                    <div 
                      key={envVar.id} 
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="flex items-center gap-1">
                            {envVar.isSecret && <Lock className="h-3 w-3" />}
                            {envVar.key}
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            = {envVar.isSecret ? '***HIDDEN***' : (
                              envVar.value.substring(0, 20) + (envVar.value.length > 20 ? '...' : '')
                            )}
                          </span>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => removeEnvVar(envVar.id)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Submit */}
          <div className="flex gap-4">
            <Button
              type="submit"
              disabled={isLoading}
              className="flex-1"
            >
              {isLoading 
                ? (isImport ? 'Importing...' : 'Creating...') 
                : (isImport ? 'Import & Deploy' : 'Create Project')
              }
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard/projects">Cancel</Link>
            </Button>
          </div>
        </form>
      </Form>
    </div>
  )
}
