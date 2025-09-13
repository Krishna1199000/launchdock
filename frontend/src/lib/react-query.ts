import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: (failureCount, error: any) => {
        // Don't retry on 4xx errors
        if (error?.statusCode >= 400 && error?.statusCode < 500) {
          return false
        }
        return failureCount < 3
      },
    },
    mutations: {
      retry: false,
    },
  },
})

// Query keys for consistent caching
export const queryKeys = {
  projects: ['projects'] as const,
  project: (id: string) => ['projects', id] as const,
  deployments: (projectId?: string) => 
    projectId ? ['deployments', projectId] : ['deployments'] as const,
  deployment: (id: string) => ['deployments', id] as const,
  logs: (deploymentId: string) => ['logs', deploymentId] as const,
  githubRepos: ['github', 'repos'] as const,
  githubRepo: (owner: string, repo: string) => ['github', 'repos', owner, repo] as const,
} as const

