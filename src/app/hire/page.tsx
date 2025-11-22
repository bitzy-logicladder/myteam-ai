'use client'

import { useSession } from "next-auth/react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { createClient } from '@/app/lib/supabase/client'
import type { AgentTemplate, AgentCategory } from '@/types/database'

export default function HirePage() {
  const { data: session, status } = useSession()
  const router = useRouter()

  const [categories, setCategories] = useState<AgentCategory[]>([])
  const [agents, setAgents] = useState<any[]>([]) // joined templates
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [loading, setLoading] = useState(true)
  const [currentUser, setCurrentUser] = useState<any>(null)

  const supabase = createClient()

  // Fetch current user
  const fetchCurrentUser = async () => {
    if (!session?.user?.email) return
    try {
      const res = await fetch(`/api/users/getUser?email=${session.user.email}`)
      const data = await res.json()
      if (res.ok) setCurrentUser(data)
      else console.error("User fetch error:", data.error)
    } catch (err) {
      console.error("User fetch error:", err)
    }
  }

  // Fetch agent templates + categories
  const fetchAgentData = async () => {
    try {
      const { data: categoriesData } = await supabase
        .from('agent_categories')
        .select('*')
        .order('name')

      const { data: agentsData } = await supabase
        .from('agent_templates')
        .select(`
          *,
          category:agent_categories(*)
        `)
        .eq('is_available', true)

      setCategories(categoriesData || [])
      setAgents(agentsData || [])
    } catch (error) {
      console.error("Fetch error:", error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (status === 'loading') return
    if (!session) return router.push('/auth/signin')

    fetchCurrentUser()
    fetchAgentData()
  }, [session, status])

  // Filter by category
  const filteredAgents = selectedCategory === 'all'
    ? agents
    : agents.filter(a => a.category?.id === selectedCategory)

  // Hire an agent
  const handleHireAgent = async (template: AgentTemplate) => {
    if (!session?.user?.email) return alert("User not logged in")

    try {
      const res = await fetch("/api/hire-agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userEmail: session.user.email,
          agentTemplate: template
        })
      })

      const data = await res.json()
      if (!res.ok) {
        console.error("Hire error:", data.error)
        return alert("Failed to hire agent: " + data.error)
      }

      router.push(`/dashboard/training/${data.agent.id}`)
    } catch (error) {
      console.error("Hire request error:", error)
    }
  }

  if (loading || status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-7xl mx-auto">

        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Hire Your AI Team</h1>
            <p className="text-gray-600">Choose from specialized AI agents to build your dream team</p>
          </div>

          <button
            onClick={() => router.push('/dashboard')}
            className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700"
          >
            Back to Dashboard
          </button>
        </div>

        {/* Category Filter */}
        <div className="mb-8 flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-4 py-2 rounded-full ${
              selectedCategory === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-white text-gray-700 border hover:bg-gray-50'
            }`}
          >
            All Agents
          </button>

          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-4 py-2 rounded-full ${
                selectedCategory === cat.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-700 border hover:bg-gray-50'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Agents Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredAgents.map(agent => (
            <div key={agent.id} className="bg-white rounded-lg shadow-sm border p-6 hover:shadow-md transition-shadow">
              <div className="text-center mb-4">

                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  {agent.avatar_url ? (
                    <img src={agent.avatar_url} alt={agent.name} className="w-12 h-12 rounded-full" />
                  ) : (
                    <span className="text-2xl">🤖</span>
                  )}
                </div>

                <h3 className="text-xl font-semibold text-gray-900">{agent.name}</h3>

                {/* NEW: role title from template */}
                {agent.role_title && (
                  <p className="text-blue-600 font-medium">
                    {agent.role_title.replace('_', ' ')}
                  </p>
                )}

                {/* Category pill */}
                {agent.category && (
                  <span
                    className="inline-block px-2 py-1 text-xs rounded-full text-white mt-1"
                    style={{ backgroundColor: agent.category.color || '#6B7280' }}
                  >
                    {agent.category.name}
                  </span>
                )}
              </div>

              <p className="text-gray-600 text-sm mb-4 line-clamp-3">{agent.description}</p>
              {agent.personality && (
                <p className="text-gray-500 text-xs mb-4 italic">"{agent.personality}"</p>
              )}

              <div className="mb-4">
                <h4 className="text-sm font-medium text-gray-900 mb-2">Capabilities:</h4>
                <div className="flex flex-wrap gap-1">
                  {agent.capabilities?.map((cap: string, i: number) => (
                    <span key={i} className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded">
                      {cap}
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={() => handleHireAgent(agent)}
                className="w-full bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 font-medium"
              >
                Hire {agent.name}
              </button>
            </div>
          ))}
        </div>

        {filteredAgents.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500 text-lg">No agents found in this category.</p>
          </div>
        )}
      </div>
    </div>
  )
}
