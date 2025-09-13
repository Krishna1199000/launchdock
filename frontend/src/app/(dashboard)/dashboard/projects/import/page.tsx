'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Loading } from '@/components/ui/loading'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { 
  ArrowLeft, 
  Github, 
  Search,
  Star,
  GitBranch,
  Calendar,
  ExternalLink,
  Import,
  Filter,
  AlertCircle,
  RefreshCw,
  Lock,
  Globe
} from 'lucide-react'
import { formatRelativeTime } from '@/lib/utils'
import { githubApi } from '@/lib/api'
import type { GitHubRepository } from '@/types'

function getLanguageColor(language: string | null) {
  const colors: Record<string, string> = {
    JavaScript: 'bg-yellow-500',
    TypeScript: 'bg-blue-500',
    Python: 'bg-green-500',
    Java: 'bg-orange-500',
    'C++': 'bg-pink-500',
    Go: 'bg-cyan-500',
    Rust: 'bg-red-500',
    PHP: 'bg-purple-500',
    Ruby: 'bg-red-600',
    Swift: 'bg-orange-600',
    Kotlin: 'bg-purple-600',
    C: 'bg-gray-600',
    'C#': 'bg-purple-700',
    HTML: 'bg-orange-500',
    CSS: 'bg-blue-600',
    Shell: 'bg-green-600',
    PowerShell: 'bg-blue-700',
    Vue: 'bg-green-500',
    React: 'bg-blue-500',
    Angular: 'bg-red-500'
  }
  return colors[language || ''] || 'bg-gray-500'
}

export default function ImportProjectPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [repositories, setRepositories] = useState<GitHubRepository[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedRepo, setSelectedRepo] = useState<GitHubRepository | null>(null)
  const [showImportDialog, setShowImportDialog] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const loadRepositories = async () => {
      if (status === 'loading') return
      
      if (!session?.accessToken) {
        setError('GitHub access token not available. Please sign in again.')
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setError(null)
      
      try {
        // Store the access token for the API client to use
        if (session?.accessToken) {
          sessionStorage.setItem('github-access-token', session.accessToken)
        }
        
        const repos = await githubApi.getRepositories()
        setRepositories(repos)
      } catch (error: any) {
        console.error('Failed to load repositories:', error)
        
        // Handle specific GitHub API errors
        if (error.message?.includes('GitHub authentication failed')) {
          setError('GitHub authentication failed. Please reconnect your GitHub account.')
        } else if (error.message?.includes('rate limit')) {
          setError('GitHub API rate limit exceeded. Please try again later.')
        } else {
          setError('Failed to load repositories. Please try again.')
        }
      } finally {
        setIsLoading(false)
      }
    }

    loadRepositories()
  }, [session, status])

  const handleRefresh = async () => {
    if (!session?.accessToken) return
    
    setIsLoading(true)
    setError(null)
    
    try {
      // Store the access token for the API client to use
      if (session?.accessToken) {
        sessionStorage.setItem('github-access-token', session.accessToken)
      }
      
      const repos = await githubApi.getRepositories()
      setRepositories(repos)
    } catch (error: any) {
      console.error('Failed to refresh repositories:', error)
      setError('Failed to refresh repositories. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const filteredRepositories = repositories.filter(repo =>
    repo.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    repo.description?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    repo.language?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const handleImportRepo = (repo: GitHubRepository) => {
    setSelectedRepo(repo)
    setShowImportDialog(true)
  }

  const confirmImport = () => {
    if (selectedRepo) {
      // Navigate to create project page with pre-filled data
      // Use repository name as project name (which will become subdomain)
      const params = new URLSearchParams({
        name: selectedRepo.name,
        gitURL: selectedRepo.clone_url,
        import: 'true'
      })
      router.push(`/dashboard/projects/new?${params.toString()}`)
    }
  }

  // Show loading state while session is loading
  if (status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loading size="lg" text="Loading..." />
      </div>
    )
  }

  // Show error if not authenticated
  if (status === 'unauthenticated') {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/dashboard/projects">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl font-bold">Import from GitHub</h1>
            <p className="text-muted-foreground">
              Select a repository from your GitHub account to deploy
            </p>
          </div>
        </div>
        
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <AlertCircle className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Authentication Required</h3>
            <p className="text-muted-foreground text-center mb-4">
              You need to sign in with GitHub to import repositories.
            </p>
            <Button asChild>
              <Link href="/auth/signin">
                <Github className="mr-2 h-4 w-4" />
                Sign in with GitHub
              </Link>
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
          <Link href="/dashboard/projects">
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold">Import from GitHub</h1>
          <p className="text-muted-foreground">
            Select a repository from your GitHub account to deploy
          </p>
        </div>
      </div>

      {/* User Info */}
      {session?.user && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                <Github className="h-6 w-6" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold">{session.user.name}</h3>
                <p className="text-sm text-muted-foreground">
                  Connected GitHub account • {repositories.length} repositories loaded
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={handleRefresh}
                  disabled={isLoading}
                >
                  <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
                <Badge variant="success">Connected</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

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
                onClick={handleRefresh}
                disabled={isLoading}
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="Search repositories..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button variant="outline">
          <Filter className="mr-2 h-4 w-4" />
          Filter
        </Button>
      </div>

      {/* Repositories */}
      {isLoading ? (
        <Loading size="lg" text="Loading your repositories..." />
      ) : filteredRepositories.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Github className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">No repositories found</h3>
            <p className="text-muted-foreground text-center mb-4">
              {searchQuery 
                ? `No repositories match "${searchQuery}"`
                : "You don't have any repositories yet"
              }
            </p>
            <Button variant="outline" asChild>
              <a href="https://github.com/new" target="_blank" rel="noopener noreferrer">
                <Github className="mr-2 h-4 w-4" />
                Create Repository
              </a>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredRepositories.map((repo) => (
            <Card key={repo.id} className="group hover:shadow-lg transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg truncate">{repo.name}</CardTitle>
                      {repo.private ? (
                        <Badge variant="outline" className="text-xs">
                          <Lock className="mr-1 h-3 w-3" />
                          Private
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-xs">
                          <Globe className="mr-1 h-3 w-3" />
                          Public
                        </Badge>
                      )}
                      {repo.fork && (
                        <Badge variant="secondary" className="text-xs">Fork</Badge>
                      )}
                    </div>
                    <CardDescription className="line-clamp-2">
                      {repo.description || 'No description provided'}
                    </CardDescription>
                  </div>
                  <Button variant="ghost" size="icon" asChild>
                    <a href={repo.html_url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </Button>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Repository Stats */}
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <div className="flex items-center gap-4">
                    {repo.language && (
                      <div className="flex items-center gap-1">
                        <div className={`w-3 h-3 rounded-full ${getLanguageColor(repo.language)}`} />
                        <span>{repo.language}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      <Star className="h-3 w-3" />
                      <span>{repo.stargazers_count}</span>
                    </div>
                    {repo.open_issues_count > 0 && (
                      <div className="flex items-center gap-1">
                        <AlertCircle className="h-3 w-3" />
                        <span>{repo.open_issues_count}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Calendar className="h-3 w-3" />
                    <span>{formatRelativeTime(repo.updated_at)}</span>
                  </div>
                </div>

                {/* Default Branch */}
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <GitBranch className="h-3 w-3" />
                  <span>Default branch: {repo.default_branch}</span>
                </div>

                {/* Import Button */}
                <Button 
                  onClick={() => handleImportRepo(repo)}
                  className="w-full"
                >
                  <Import className="mr-2 h-4 w-4" />
                  Import
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Import Confirmation Dialog */}
      <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import Repository</DialogTitle>
            <DialogDescription>
              You're about to import the following repository:
            </DialogDescription>
          </DialogHeader>
          
          {selectedRepo && (
            <div className="space-y-4">
              <div className="p-4 border rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Github className="h-5 w-5" />
                  <span className="font-semibold">{selectedRepo.full_name}</span>
                  {selectedRepo.private && (
                    <Badge variant="outline" className="text-xs">Private</Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground mb-2">
                  {selectedRepo.description}
                </p>
                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  {selectedRepo.language && (
                    <div className="flex items-center gap-1">
                      <div className={`w-3 h-3 rounded-full ${getLanguageColor(selectedRepo.language)}`} />
                      <span>{selectedRepo.language}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    <GitBranch className="h-3 w-3" />
                    <span>{selectedRepo.default_branch}</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowImportDialog(false)}>
                  Cancel
                </Button>
                <Button onClick={confirmImport}>
                  <Import className="mr-2 h-4 w-4" />
                  Import Repository
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

