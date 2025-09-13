# Environment Setup Guide

## Required Environment Variables

Create a `.env.local` file in the `frontend` directory with the following variables:

```env
# NextAuth Configuration
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-nextauth-secret-key-here

# GitHub OAuth (Required for repository import)
GITHUB_CLIENT_ID=your-github-client-id
GITHUB_CLIENT_SECRET=your-github-client-secret

# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:9000
NEXT_PUBLIC_SOCKET_URL=http://localhost:9002
```

## Setting up GitHub OAuth

1. Go to [GitHub Developer Settings](https://github.com/settings/developers)
2. Click "New OAuth App"
3. Fill in the details:
   - **Application name**: LaunchDock
   - **Homepage URL**: `http://localhost:3000`
   - **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
4. Click "Register application"
5. Copy the **Client ID** and **Client Secret** to your `.env.local` file

## Generating NextAuth Secret

You can generate a secure secret using:

```bash
openssl rand -base64 32
```

Or use any secure random string.

## Starting the Application

1. Start the backend API server:
   ```bash
   cd api && npm start
   ```

2. Start the frontend development server:
   ```bash
   cd frontend && npm run dev
   ```

3. Visit `http://localhost:3000` and sign in with GitHub

## Troubleshooting

- If you see "GitHub OAuth not configured" error, make sure your `.env.local` file has the correct GitHub OAuth credentials
- If you see "No session found" error, try signing in again with GitHub
- If you see "GitHub access token expired" error, sign out and sign in again

## Testing the API Routes

You can test if the API routes are working by visiting:
- `http://localhost:3000/api/test` - Should return a success message
- `http://localhost:3000/api/github/repos` - Should return repositories if signed in, or an error if not

