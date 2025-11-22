'use client'

import { useState } from 'react'

export default function TestAI() {
  const [message, setMessage] = useState('')
  const [response, setResponse] = useState('')
  const [loading, setLoading] = useState(false)

  const testAI = async () => {
    setLoading(true)
    setResponse('')
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          message, 
          agentRole: 'content_planner' 
        }),
      })
      const data = await res.json()
      setResponse(data.response || data.error)
    } catch (error: any) {
      console.error('Test failed:', error)
      setResponse('Test failed: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Test AI Integration</h1>
      <div className="space-y-4">
        <input
          type="text"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Ask your AI agent something..."
          className="w-full p-3 border border-gray-300 rounded-lg"
          onKeyPress={(e) => e.key === 'Enter' && testAI()}
        />
        <button
          onClick={testAI}
          disabled={loading || !message.trim()}
          className="bg-blue-600 text-white px-6 py-3 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? 'Testing...' : 'Test AI'}
        </button>
        {response && (
          <div className="p-4 bg-gray-100 rounded-lg border">
            <strong>Response:</strong> 
            <div className="mt-2 whitespace-pre-wrap">{response}</div>
          </div>
        )}
      </div>
    </div>
  )
}