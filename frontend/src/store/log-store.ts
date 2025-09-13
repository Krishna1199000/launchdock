import { create } from 'zustand'
import { devtools } from 'zustand/middleware'
import type { LogEntry, SocketLogMessage } from '@/types'

interface LogState {
  // State
  logs: LogEntry[]
  isConnected: boolean
  subscribedChannels: string[]
  isLoading: boolean
  error: string | null

  // Actions
  addLog: (log: LogEntry) => void
  addSocketLog: (message: SocketLogMessage, deploymentId: string) => void
  clearLogs: () => void
  setLoading: (loading: boolean) => void
  setError: (error: string | null) => void
  setConnected: (connected: boolean) => void
  subscribeToChannel: (channel: string) => void
  unsubscribeFromChannel: (channel: string) => void
  filterLogsByLevel: (level: string) => LogEntry[]
  searchLogs: (query: string) => LogEntry[]
}

export const useLogStore = create<LogState>()(
  devtools(
    (set, get) => ({
      // Initial state
      logs: [],
      isConnected: false,
      subscribedChannels: [],
      isLoading: false,
      error: null,

      // Actions
      addLog: (log: LogEntry) => {
        set(state => ({
          logs: [...state.logs, log].sort((a, b) => 
            new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
          )
        }))
      },

      addSocketLog: (message: SocketLogMessage, deploymentId: string) => {
        const logEntry: LogEntry = {
          event_id: crypto.randomUUID(),
          deployment_id: deploymentId,
          log: message.log,
          timestamp: message.timestamp || new Date().toISOString()
        }
        
        get().addLog(logEntry)
      },

      clearLogs: () => {
        set({ logs: [] })
      },

      setLoading: (loading: boolean) => {
        set({ isLoading: loading })
      },

      setError: (error: string | null) => {
        set({ error })
      },

      setConnected: (connected: boolean) => {
        set({ isConnected: connected })
      },

      subscribeToChannel: (channel: string) => {
        set(state => ({
          subscribedChannels: state.subscribedChannels.includes(channel)
            ? state.subscribedChannels
            : [...state.subscribedChannels, channel]
        }))
      },

      unsubscribeFromChannel: (channel: string) => {
        set(state => ({
          subscribedChannels: state.subscribedChannels.filter(c => c !== channel)
        }))
      },

      filterLogsByLevel: (level: string) => {
        const { logs } = get()
        
        if (level === 'all') return logs
        
        return logs.filter(log => {
          const logText = log.log.toLowerCase()
          switch (level) {
            case 'error':
              return logText.includes('error') || logText.includes('fail')
            case 'warn':
              return logText.includes('warn') || logText.includes('warning')
            case 'info':
              return !logText.includes('error') && !logText.includes('warn')
            default:
              return true
          }
        })
      },

      searchLogs: (query: string) => {
        const { logs } = get()
        
        if (!query.trim()) return logs
        
        const searchTerm = query.toLowerCase()
        return logs.filter(log => 
          log.log.toLowerCase().includes(searchTerm)
        )
      }
    }),
    {
      name: 'log-store'
    }
  )
)

