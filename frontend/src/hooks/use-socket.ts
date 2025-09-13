import { useEffect, useRef } from 'react'
import { io, Socket } from 'socket.io-client'
import { config } from '@/lib/config'
import { useLogStore } from '@/store/log-store'
import type { SocketLogMessage } from '@/types'

interface UseSocketOptions {
  enabled?: boolean
  onConnect?: () => void
  onDisconnect?: () => void
  onError?: (error: Error) => void
}

export function useSocket(options: UseSocketOptions = {}) {
  const { enabled = true, onConnect, onDisconnect, onError } = options
  const socketRef = useRef<Socket | null>(null)
  const { setConnected, addSocketLog } = useLogStore()

  useEffect(() => {
    if (!enabled) return

    // Create socket connection
    const socket = io(config.socketUrl, {
      transports: ['websocket'],
      autoConnect: true,
    })

    socketRef.current = socket

    // Connection handlers
    socket.on('connect', () => {
      console.log('Socket connected:', socket.id)
      setConnected(true)
      onConnect?.()
    })

    socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason)
      setConnected(false)
      onDisconnect?.()
    })

    socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error)
      setConnected(false)
      onError?.(error)
    })

    // Message handler
    socket.on('message', (data: string) => {
      try {
        const message: SocketLogMessage = JSON.parse(data)
        if (message.deployment_id) {
          addSocketLog(message, message.deployment_id)
        }
      } catch (error) {
        console.error('Failed to parse socket message:', error)
      }
    })

    // Cleanup on unmount
    return () => {
      socket.disconnect()
      setConnected(false)
    }
  }, [enabled, setConnected, addSocketLog, onConnect, onDisconnect, onError])

  const subscribe = (channel: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('subscribe', channel)
    }
  }

  const unsubscribe = (channel: string) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('unsubscribe', channel)
    }
  }

  const isConnected = socketRef.current?.connected ?? false

  return {
    socket: socketRef.current,
    isConnected,
    subscribe,
    unsubscribe
  }
}

