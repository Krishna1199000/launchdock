import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/app/api/auth/[...nextauth]/route'
import type { GitHubRepository } from '@/types'

export async function GET(request: NextRequest) {
  try {
    console.log('GitHub repos API called')
    
    // Check if GitHub OAuth is configured
    if (!process.env.GITHUB_CLIENT_ID || !process.env.GITHUB_CLIENT_SECRET) {
      console.error('GitHub OAuth not configured')
      return NextResponse.json(
        { error: 'GitHub OAuth not configured. Please set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET environment variables.' },
        { status: 500 }
      )
    }
    
    const session = await getServerSession(authOptions)
    console.log('Session:', session ? 'exists' : 'not found')
    
    if (!session) {
      console.log('No session found')
      return NextResponse.json(
        { error: 'No session found. Please sign in with GitHub first.' },
        { status: 401 }
      )
    }
    
    if (!session.accessToken) {
      console.log('No access token in session')
      return NextResponse.json(
        { error: 'No access token available. Please sign in with GitHub again.' },
        { status: 401 }
      )
    }

    console.log('Fetching GitHub repositories...')
    const { searchParams } = new URL(request.url)
    const page = searchParams.get('page') || '1'
    const per_page = searchParams.get('per_page') || '30'
    const sort = searchParams.get('sort') || 'updated'
    const type = searchParams.get('type') || 'owner'

    const githubUrl = `https://api.github.com/user/repos?page=${page}&per_page=${per_page}&sort=${sort}&type=${type}`
    console.log('GitHub URL:', githubUrl)

    const response = await fetch(githubUrl, {
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'LaunchDock'
      }
    })

    console.log('GitHub API response status:', response.status)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('GitHub API error:', response.status, errorText)
      
      if (response.status === 401) {
        return NextResponse.json(
          { error: 'GitHub access token expired. Please sign in again.' },
          { status: 401 }
        )
      }
      
      throw new Error(`GitHub API error: ${response.status} - ${errorText}`)
    }

    const repos: GitHubRepository[] = await response.json()
    console.log('Fetched repositories:', repos.length)
    
    return NextResponse.json(repos)
  } catch (error) {
    console.error('Error fetching GitHub repositories:', error)
    
    return NextResponse.json(
      { error: 'Failed to fetch repositories', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

