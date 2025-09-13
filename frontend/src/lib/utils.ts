import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Format date utilities
export function formatDate(date: string | Date) {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(date))
}

export function formatRelativeTime(date: string | Date) {
  const now = new Date()
  const target = new Date(date)
  const diffInSeconds = Math.floor((now.getTime() - target.getTime()) / 1000)
  
  if (diffInSeconds < 60) return 'just now'
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`
  if (diffInSeconds < 2592000) return `${Math.floor(diffInSeconds / 86400)}d ago`
  
  return formatDate(date)
}

// URL utilities
export function generateDeploymentUrl(subdomain: string) {
  return `https://${subdomain}.localhost:3000`
}

export function extractRepoName(gitUrl: string) {
  const match = gitUrl.match(/github\.com[\/:](.+)\/(.+?)(?:\.git)?$/i)
  return match ? `${match[1]}/${match[2]}` : gitUrl
}

// Status utilities
export function getStatusColor(status: string) {
  switch (status.toUpperCase()) {
    case 'READY':
      return 'text-green-600 bg-green-100'
    case 'IN_PROGRESS':
      return 'text-blue-600 bg-blue-100'
    case 'QUEUED':
      return 'text-yellow-600 bg-yellow-100'
    case 'FAIL':
      return 'text-red-600 bg-red-100'
    default:
      return 'text-gray-600 bg-gray-100'
  }
}

// Form utilities
export function validateGitHubUrl(url: string) {
  const githubPattern = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(?:\.git)?$/
  return githubPattern.test(url)
}

// Environment variable utilities
export function validateEnvKey(key: string) {
  // Environment variable keys should only contain letters, numbers, and underscores
  const pattern = /^[A-Z][A-Z0-9_]*$/
  return pattern.test(key)
}

// File size utilities
export function formatFileSize(bytes: number) {
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  if (bytes === 0) return '0 Bytes'
  const i = Math.floor(Math.log(bytes) / Math.log(1024))
  return `${Math.round(bytes / Math.pow(1024, i) * 100) / 100} ${sizes[i]}`
}

// Duration utilities
export function formatDuration(seconds: number) {
  if (seconds < 60) return `${Math.round(seconds)}s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${Math.round(seconds % 60)}s`
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`
}

// Error handling utilities
export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  if (typeof error === 'string') return error
  return 'An unexpected error occurred'
}

// Copy to clipboard utility
export async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch (error) {
    console.error('Failed to copy to clipboard:', error)
    return false
  }
}

// Debounce utility
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null
  
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout)
    timeout = setTimeout(() => func(...args), wait)
  }
}

