import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import type { Project, Deployment, CreateProjectRequest } from '@/types'
import { api } from '@/lib/api'

interface ProjectState {
  // State
  projects: Project[]
  currentProject: Project | null
  deployments: Deployment[]
  isLoading: boolean
  error: string | null

  // Actions
  fetchProjects: () => Promise<void>
  fetchProject: (id: string) => Promise<void>
  createProject: (data: CreateProjectRequest) => Promise<Project>
  deleteProject: (id: string) => Promise<void>
  deployProject: (projectId: string) => Promise<string>
  fetchDeployments: (projectId?: string) => Promise<void>
  setCurrentProject: (project: Project | null) => void
  clearError: () => void
}

export const useProjectStore = create<ProjectState>()(
  devtools(
    (set, get) => ({
      // Initial state
      projects: [],
      currentProject: null,
      deployments: [],
      isLoading: false,
      error: null,

      // Actions
      fetchProjects: async () => {
        set({ isLoading: true, error: null })
        try {
          const projects = await api.getProjects()
          set({ projects, isLoading: false })
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch projects',
            isLoading: false 
          })
        }
      },

      fetchProject: async (id: string) => {
        set({ isLoading: true, error: null })
        try {
          const project = await api.getProject(id)
          set({ currentProject: project, isLoading: false })
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch project',
            isLoading: false 
          })
        }
      },

      createProject: async (data: CreateProjectRequest) => {
        set({ isLoading: true, error: null })
        try {
          const response = await api.createProject(data)
          // Handle both old and new API response formats
          const newProject = response.data?.project || response
          
          set(state => ({
            projects: [...state.projects, newProject],
            isLoading: false
          }))
          
          return newProject
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to create project',
            isLoading: false 
          })
          throw error
        }
      },

      deleteProject: async (id: string) => {
        set({ isLoading: true, error: null })
        try {
          await api.deleteProject(id)
          set(state => ({
            projects: state.projects.filter(p => p.id !== id),
            currentProject: state.currentProject?.id === id ? null : state.currentProject,
            isLoading: false
          }))
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to delete project',
            isLoading: false 
          })
          throw error
        }
      },

      deployProject: async (projectId: string) => {
        set({ isLoading: true, error: null })
        try {
          const response = await api.deployProject({ projectId })
          
          // Refresh deployments after starting deployment
          await get().fetchDeployments(projectId)
          
          set({ isLoading: false })
          // Handle both old and new API response formats
          return response.data?.deploymentId || response.deploymentId || response.data?.deployment?.id
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to deploy project',
            isLoading: false 
          })
          throw error
        }
      },

      fetchDeployments: async (projectId?: string) => {
        try {
          const deployments = await api.getDeployments(projectId)
          set({ deployments })
        } catch (error) {
          set({ 
            error: error instanceof Error ? error.message : 'Failed to fetch deployments'
          })
        }
      },

      setCurrentProject: (project: Project | null) => {
        set({ currentProject: project })
      },

      clearError: () => {
        set({ error: null })
      }
    }),
    {
      name: 'project-store'
    }
  )
)

