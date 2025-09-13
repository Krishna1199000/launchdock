import { config } from './config'
import type {
  Project,
  Deployment,
  CreateProjectRequest,
  CreateProjectResponse,
  DeployProjectRequest,
  DeployProjectResponse,
  GetLogsResponse,
  GitHubRepository,
  ApiError
} from '@/types'

class ApiClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`
    
    const defaultHeaders = {
      'Content-Type': 'application/json',
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers: {
          ...defaultHeaders,
          ...options.headers,
        },
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const err = new ApiError(
          errorData.message || `HTTP ${response.status}: ${response.statusText}`,
          errorData.code,
          response.status
        )
        ;(err as any).data = errorData
        throw err
      }

      return await response.json()
    } catch (error) {
      if (error instanceof ApiError) {
        throw error
      }
      
      // Network or other errors
      throw new ApiError(
        error instanceof Error ? error.message : 'Network error occurred'
      )
    }
  }

  // Project endpoints
  async createProject(data: CreateProjectRequest): Promise<CreateProjectResponse> {
    return this.request<CreateProjectResponse>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async getProjects(): Promise<Project[]> {
    return this.request<Project[]>('/api/projects')
  }

  async getProject(id: string): Promise<Project> {
    return this.request<Project>(`/api/projects/${id}`)
  }

  async updateProject(id: string, data: Partial<Project>): Promise<{ status: string; data: { project: Project } }> {
    return this.request(`/api/projects/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteProject(id: string): Promise<{ status: string; message: string }> {
    return this.request(`/api/projects/${id}`, {
      method: 'DELETE',
    })
  }

  async checkSubdomainAvailability(subdomain: string): Promise<{
    available: boolean
    suggested?: string
    subdomain?: string
    message: string
  }> {
    return this.request(`/api/projects/check-subdomain/${encodeURIComponent(subdomain)}`)
  }

  // Deployment endpoints
  async deployProject(data: DeployProjectRequest): Promise<DeployProjectResponse> {
    return this.request<DeployProjectResponse>('/api/deployments', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  }

  async getDeployments(projectId?: string): Promise<Deployment[]> {
    const endpoint = projectId 
      ? `/api/deployments?projectId=${projectId}`
      : '/api/deployments'
    return this.request<Deployment[]>(endpoint)
  }

  async getDeployment(id: string): Promise<Deployment> {
    return this.request<Deployment>(`/api/deployments/${id}`)
  }

  async cancelDeployment(id: string): Promise<{ status: string; message: string }> {
    return this.request(`/api/deployments/${id}`, {
      method: 'DELETE',
    })
  }

  // Environment Variables endpoints
  async getEnvVars(projectId: string, includeSecrets = false): Promise<any[]> {
    return this.request(`/api/projects/${projectId}/env-vars?includeSecrets=${includeSecrets}`)
  }

  async createEnvVar(projectId: string, envVar: { key: string; value: string; isSecret?: boolean }): Promise<any> {
    return this.request(`/api/projects/${projectId}/env-vars`, {
      method: 'POST',
      body: JSON.stringify(envVar),
    })
  }

  async updateEnvVar(id: string, data: { value: string; isSecret?: boolean }): Promise<any> {
    return this.request(`/api/env-vars/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    })
  }

  async deleteEnvVar(id: string): Promise<{ status: string; message: string }> {
    return this.request(`/api/env-vars/${id}`, {
      method: 'DELETE',
    })
  }

  async bulkUpdateEnvVars(projectId: string, envVars: Array<{ key: string; value: string; isSecret?: boolean }>): Promise<any> {
    return this.request(`/api/projects/${projectId}/env-vars/bulk`, {
      method: 'POST',
      body: JSON.stringify({ envVars }),
    })
  }

  // Logs endpoint
  async getLogs(deploymentId: string, limit = 1000, offset = 0): Promise<GetLogsResponse> {
    return this.request<GetLogsResponse>(`/api/logs/${deploymentId}?limit=${limit}&offset=${offset}`)
  }

  async getLogStreamInfo(deploymentId: string): Promise<any> {
    return this.request(`/api/logs/${deploymentId}/stream`)
  }

  // Auth endpoints
  async verifyToken(token: string): Promise<any> {
    return this.request('/api/auth/verify-token', {
      method: 'POST',
      body: JSON.stringify({ token }),
    })
  }

  async getCurrentUser(): Promise<any> {
    return this.request('/api/auth/me', {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('auth-token') || 'mock-token'}`
      }
    })
  }
}

// Custom error class
class ApiError extends Error {
  constructor(
    message: string,
    public code?: string,
    public statusCode?: number
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

// Create and export the API client instance for backend API
export const api = new ApiClient(config.apiUrl)

// Create a separate client for Next.js API routes
export const nextApi = new ApiClient('')

// GitHub integration methods using backend API
export const githubApi = {
  async getRepositories(): Promise<GitHubRepository[]> {
    // Get access token from session storage or localStorage
    const accessToken = typeof window !== 'undefined' 
      ? sessionStorage.getItem('github-access-token') || localStorage.getItem('github-access-token')
      : null
    
    if (!accessToken) {
      throw new Error('GitHub access token not available. Please sign in again.')
    }

    const response = await api.request<{ status: string; data: { repositories: GitHubRepository[] } }>('/api/github/repos', {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    })
    return response.data.repositories
  },

  async getRepository(owner: string, repo: string): Promise<GitHubRepository> {
    const accessToken = typeof window !== 'undefined' 
      ? sessionStorage.getItem('github-access-token') || localStorage.getItem('github-access-token')
      : null
    
    if (!accessToken) {
      throw new Error('GitHub access token not available. Please sign in again.')
    }

    const response = await api.request<{ status: string; data: { repository: GitHubRepository } }>(`/api/github/repos/${owner}/${repo}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    })
    return response.data.repository
  },

  async getCurrentUser(): Promise<any> {
    const accessToken = typeof window !== 'undefined' 
      ? sessionStorage.getItem('github-access-token') || localStorage.getItem('github-access-token')
      : null
    
    if (!accessToken) {
      throw new Error('GitHub access token not available. Please sign in again.')
    }

    const response = await api.request<{ status: string; data: { user: any } }>('/api/github/user', {
      headers: {
        Authorization: `Bearer ${accessToken}`
      }
    })
    return response.data.user
  }
}

// Export types and error class
export { ApiError }
export type { ApiClient }

