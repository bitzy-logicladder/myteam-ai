'use client'

import { useSession, signOut } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { supabase } from '../lib/supabase/supabase'
export default function Dashboard() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [syncStatus, setSyncStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [error, setError] = useState<string | null>(null)
  
  useEffect(() => {
    if (status === "loading") return
    if (!session) {
      router.push('/auth/signin')
    }
    else{
      // Sync user to database
      syncUserToDatabase(session.user)
    }
  }, [session, status, router])
  const syncUserToDatabase = async (user: any) => {
    try {
      console.log('🔄 Syncing user to database...')
       setSyncStatus('loading')
      setError(null)
      const response = await fetch('/api/users/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ user }),
      })
      
      const result = await response.json()
      console.log('📊 Sync result:', result)
      if (result.success) {
        setSyncStatus('success')
      } else {
        setSyncStatus('error')
        setError(result.error || 'Failed to sync user data')
      }
    } catch (error) {
      console.error('❌ Sync error:', error)
      setSyncStatus('error')
      setError('Network error while syncing user data')
    }
  }
  const handleHireAgent = () => {
    router.push('/hire')
  }

  if (status === "loading" || syncStatus === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Setting up your account...</p>
        </div>
      </div>
    )
  }

  if (!session) {
    return null
  }
  if (syncStatus === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="max-w-md w-full bg-white p-8 rounded-lg shadow-sm border text-center">
          <div className="text-red-500 text-6xl mb-4">⚠️</div>
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Setup Failed</h1>
          <p className="text-gray-600 mb-4">
            We couldn't set up your account properly. Please try signing in again.
          </p>
          {error && (
            <p className="text-sm text-red-600 bg-red-50 p-3 rounded mb-4">
              Error: {error}
            </p>
          )}
          <button
            onClick={() => {
              signOut({ callbackUrl: '/auth/signin' })
            }}
            className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
          >
            Sign In Again
          </button>
        </div>
      </div>
    )
  }
  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">
              Welcome back, {session.user?.name}!
            </h1>
            <p className="text-gray-600">Ready to build your AI dream team?</p>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: '/auth/signin' })}
            className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700"
          >
            Sign Out
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Your AI Team</h3>
            <p className="text-3xl font-bold text-blue-600">0</p>
            <p className="text-gray-600">AI agents hired</p>
          </div>
          
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Active Tasks</h3>
            <p className="text-3xl font-bold text-green-600">0</p>
            <p className="text-gray-600">Tasks in progress</p>
          </div>
          
          <div className="bg-white p-6 rounded-lg shadow-sm border">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Productivity</h3>
            <p className="text-3xl font-bold text-yellow-600">0%</p>
            <p className="text-gray-600">This week</p>
          </div>
        </div>

        {/* Empty State - Hire Agent CTA */}
        <div className="bg-white p-8 rounded-lg shadow-sm border text-center">
          <div className="max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">
              Your AI Team Awaits!
            </h2>
            <p className="text-gray-600 mb-6 text-lg">
              It's quiet here... Start by hiring your first AI team member to get things done!
            </p>
            <button 
              onClick={handleHireAgent}
              className="bg-blue-600 text-white px-8 py-4 rounded-lg text-lg font-semibold hover:bg-blue-700 transition-colors"
            >
              🚀 Hire Your First AI Agent
            </button>
            <p className="text-gray-500 text-sm mt-4">
              Choose from content planners, social media managers, and more specialized AI roles
            </p>
          </div>
        </div>

        {/* Quick Actions (for future) */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 opacity-50">
          <div className="bg-white p-6 rounded-lg border text-center">
            <h3 className="font-semibold text-gray-700 mb-2">View Team Members</h3>
            <p className="text-sm text-gray-500">Coming soon</p>
          </div>
          <div className="bg-white p-6 rounded-lg border text-center">
            <h3 className="font-semibold text-gray-700 mb-2">Check Reports</h3>
            <p className="text-sm text-gray-500">Coming soon</p>
          </div>
        </div>
      </div>
    </div>
  )
}