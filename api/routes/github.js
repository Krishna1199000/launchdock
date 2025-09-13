const express = require('express')
const fetch = require('node-fetch')

const router = express.Router()

// Middleware to extract GitHub token from Authorization header
router.use((req, res, next) => {
    const authHeader = req.headers.authorization || ''
    const token = authHeader.startsWith('Bearer ')
        ? authHeader.slice('Bearer '.length).trim()
        : ''

    if (!token) {
        return res.status(401).json({ status: 'error', message: 'Missing GitHub access token' })
    }

    req.githubToken = token
    next()
})

/**
 * GET /api/github/user
 * Returns the authenticated GitHub user
 */
router.get('/user', async (req, res) => {
    try {
        const response = await fetch('https://api.github.com/user', {
            headers: {
                Authorization: `Bearer ${req.githubToken}`,
                Accept: 'application/vnd.github+json',
                'User-Agent': 'vercel-clone-api'
            }
        })

        if (!response.ok) {
            const text = await response.text()
            return res.status(response.status).json({ status: 'error', message: text || response.statusText })
        }

        const user = await response.json()
        return res.json({ status: 'success', data: { user } })
    } catch (err) {
        return res.status(500).json({ status: 'error', message: 'Failed to fetch GitHub user' })
    }
})

/**
 * GET /api/github/repos
 * Lists repositories for the authenticated user
 * Supports optional query params: visibility, affiliation, per_page, page
 */
router.get('/repos', async (req, res) => {
    try {
        const params = new URLSearchParams()
        if (req.query.visibility) params.set('visibility', req.query.visibility)
        if (req.query.affiliation) params.set('affiliation', req.query.affiliation)
        params.set('per_page', req.query.per_page || '100')
        if (req.query.page) params.set('page', req.query.page)

        const url = `https://api.github.com/user/repos?${params.toString()}`
        const response = await fetch(url, {
            headers: {
                Authorization: `Bearer ${req.githubToken}`,
                Accept: 'application/vnd.github+json',
                'User-Agent': 'vercel-clone-api'
            }
        })

        if (!response.ok) {
            const text = await response.text()
            return res.status(response.status).json({ status: 'error', message: text || response.statusText })
        }

        const repositories = await response.json()
        return res.json({ status: 'success', data: { repositories } })
    } catch (err) {
        return res.status(500).json({ status: 'error', message: 'Failed to fetch GitHub repositories' })
    }
})

/**
 * GET /api/github/repos/:owner/:repo
 * Returns a single repository by owner/name
 */
router.get('/repos/:owner/:repo', async (req, res) => {
    const { owner, repo } = req.params
    try {
        const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`
        const response = await fetch(url, {
            headers: {
                Authorization: `Bearer ${req.githubToken}`,
                Accept: 'application/vnd.github+json',
                'User-Agent': 'vercel-clone-api'
            }
        })

        if (!response.ok) {
            const text = await response.text()
            return res.status(response.status).json({ status: 'error', message: text || response.statusText })
        }

        const repository = await response.json()
        return res.json({ status: 'success', data: { repository } })
    } catch (err) {
        return res.status(500).json({ status: 'error', message: 'Failed to fetch GitHub repository' })
    }
})

module.exports = router


