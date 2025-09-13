// Database Models
export interface Project {
  id: string
  name: string
  gitUrl: string
  subDomain: string
  createdAt: string
  updatedAt: string
  deployments?: Deployment[]
}

export interface Deployment {
  id: string
  projectId: string
  status: DeploymentStatus
  createdAt: string
  updatedAt: string
  project?: Project
}

export enum DeploymentStatus {
  QUEUED = 'QUEUED',
  IN_PROGRESS = 'IN_PROGRESS',
  READY = 'READY',
  FAIL = 'FAIL'
}

// API Request/Response Types
export interface CreateProjectRequest {
  name: string
  gitURL: string
}

export interface CreateProjectResponse {
  status: string
  data: {
    project: Project
  }
}

export interface DeployProjectRequest {
  projectId: string
}

export interface DeployProjectResponse {
  status: string
  data: {
    deploymentId: string
  }
}

export interface LogEntry {
  event_id: string
  deployment_id: string
  log: string
  timestamp: string
}

export interface GetLogsResponse {
  logs: LogEntry[]
}

// GitHub Integration Types
export interface GitHubRepository {
  id: number
  name: string
  full_name: string
  description: string | null
  private: boolean
  html_url: string
  clone_url: string
  default_branch: string
  language: string | null
  stargazers_count: number
  updated_at: string
}

export interface GitHubUser {
  id: number
  login: string
  name: string | null
  avatar_url: string
  email: string | null
}

// UI State Types
export interface User {
  id: string
  name: string | null
  email: string | null
  image: string | null
  githubId: string
}

// Environment Variables
export interface EnvironmentVariable {
  id: string
  key: string
  value: string
  isSecret: boolean
}

// Socket Events
export interface SocketLogMessage {
  log: string
  deployment_id?: string
  timestamp?: string
}

// Form Types
export interface CreateProjectFormData {
  name: string
  gitURL: string
  envVars?: Record<string, string>
}

export interface ImportRepositoryFormData {
  repository: GitHubRepository
  name: string
  branch: string
  envVars?: Record<string, string>
}

// API Error Types
export interface ApiError {
  message: string
  code?: string
  statusCode?: number
}

// Pagination Types
export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
}

// Analytics Types
export interface DeploymentMetrics {
  totalDeployments: number
  successfulDeployments: number
  failedDeployments: number
  averageBuildTime: number
  deploymentsToday: number
  deploymentsThisWeek: number
}

export interface BuildTimeChart {
  date: string
  buildTime: number
  status: DeploymentStatus
}

