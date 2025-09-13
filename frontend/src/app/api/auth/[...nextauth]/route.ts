import NextAuth from 'next-auth'
import { NextAuthOptions } from 'next-auth'
import GitHubProvider from 'next-auth/providers/github'
import { config } from '@/lib/config'

export const authOptions: NextAuthOptions = {
  providers: [
    GitHubProvider({
      clientId: config.githubClientId!,
      clientSecret: config.githubClientSecret!,
      authorization: {
        params: {
          scope: 'read:user user:email repo'
        }
      }
    })
  ],
  
  callbacks: {
    async jwt({ token, account, profile }) {
      // Persist the OAuth access_token to the token right after signin
      if (account && profile) {
        token.accessToken = account.access_token
        token.githubId = profile.id
      }
      return token
    },
    
    async session({ session, token }) {
      // Send properties to the client
      if (session.user) {
        session.user.id = token.sub!
        session.accessToken = token.accessToken as string
        session.user.githubId = token.githubId as string
      }
      return session
    },
    
    async signIn({ user, account, profile }) {
      // Allow sign in
      return true
    }
  },
  
  pages: {
    signIn: '/auth/signin',
    error: '/auth/error',
  },
  
  session: {
    strategy: 'jwt',
  },
  
  secret: config.nextAuthSecret,
}

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }

