'use client'

import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Rocket, Github, Zap, Shield, Globe } from 'lucide-react'
import Link from 'next/link'

export default function Home() {
  const { data: session, status } = useSession()
  const router = useRouter()

  useEffect(() => {
    if (status === 'loading') return // Still loading
    if (session) {
      router.push('/dashboard')
    }
  }, [session, status, router])

  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (session) {
    return null // Will redirect to dashboard
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-16">
          <div className="text-center">
            <div className="flex justify-center mb-8">
                          <div className="h-16 w-16 rounded-2xl bg-blue-600 flex items-center justify-center">
              <Rocket className="h-8 w-8 text-white" />
            </div>
            </div>
            
            <h1 className="text-4xl md:text-6xl font-bold text-gray-900 dark:text-white mb-6">
              Deploy with
              <span className="text-blue-600 dark:text-blue-400"> Confidence</span>
            </h1>
            
            <p className="text-xl text-gray-600 dark:text-gray-300 max-w-3xl mx-auto mb-8">
              A modern CI/CD platform that makes deployment seamless. 
              Connect your GitHub repositories and deploy with a single click.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button size="lg" asChild>
                <Link href="/auth/signin">
                  <Github className="mr-2 h-5 w-5" />
                  Get Started with GitHub
                </Link>
              </Button>
              <Button variant="outline" size="lg">
                <Globe className="mr-2 h-5 w-5" />
                View Demo
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
            Everything you need to deploy
          </h2>
          <p className="text-lg text-gray-600 dark:text-gray-300">
            Powerful features to streamline your deployment workflow
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <Card className="bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700">
            <CardHeader>
              <div className="h-12 w-12 rounded-lg bg-blue-500 flex items-center justify-center mb-4">
                <Zap className="h-6 w-6 text-white" />
              </div>
              <CardTitle className="text-gray-900 dark:text-white">Lightning Fast</CardTitle>
              <CardDescription className="text-gray-600 dark:text-gray-300">
                Deploy in seconds with our optimized build process and global CDN
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700">
            <CardHeader>
              <div className="h-12 w-12 rounded-lg bg-green-500 flex items-center justify-center mb-4">
                <Github className="h-6 w-6 text-white" />
              </div>
              <CardTitle className="text-gray-900 dark:text-white">GitHub Integration</CardTitle>
              <CardDescription className="text-gray-600 dark:text-gray-300">
                Seamlessly connect your repositories and deploy on every push
              </CardDescription>
            </CardHeader>
          </Card>

          <Card className="bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700">
            <CardHeader>
              <div className="h-12 w-12 rounded-lg bg-purple-500 flex items-center justify-center mb-4">
                <Shield className="h-6 w-6 text-white" />
              </div>
              <CardTitle className="text-gray-900 dark:text-white">Secure & Reliable</CardTitle>
              <CardDescription className="text-gray-600 dark:text-gray-300">
                Enterprise-grade security with 99.9% uptime guarantee
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>

      {/* CTA Section */}
      <div className="bg-blue-50 dark:bg-gray-800 border-y border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">
              Ready to get started?
            </h2>
            <p className="text-lg text-gray-600 dark:text-gray-300 mb-8">
              Join thousands of developers who trust our platform
            </p>
            <Button size="lg" asChild>
              <Link href="/auth/signin">
                <Github className="mr-2 h-5 w-5" />
                Sign up with GitHub
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                  <div className="text-center text-gray-600 dark:text-gray-300">
          <p>&copy; 2024 LaunchDock. Built with ❤️ and Next.js</p>
        </div>
        </div>
      </footer>
    </div>
  )
}
