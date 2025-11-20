'use client'

import { useSession } from 'next-auth/react'
import { useRouter, useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import type { TrainingQuestion, TrainingSession, Agent } from '@/types/database'

interface TrainingData {
  agent: Agent | null
  questions: TrainingQuestion[]
  session: TrainingSession | null
}

export default function TrainingPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const params = useParams()
  const agentid = params.agentId as string

  const [agent, setAgent] = useState<Agent | null>(null)
  const [questions, setQuestions] = useState<TrainingQuestion[]>([])
  const [trainingSession, setTrainingSession] = useState<TrainingSession | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)

  useEffect(() => {
    if (status === 'loading') return
    if (!session) {
      console.warn('No session — redirecting to signin')
      router.push('/auth/signin')
      return
    }
    fetchTrainingData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, status, router, agentid])

  const fetchTrainingData = async () => {
    setLoading(true)
    console.log('🟢 fetchTrainingData started for agentId:', agentid)
    console.log('➡ client session:', {
      userId: session?.user?.id,
      email: session?.user?.email,
      name: session?.user?.name
    })

    try {
      const res = await fetch(`/api/training/${agentid}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        }
      })
      console.log('📡 Fetch request sent. Response status:', res.status, 'ok:', res.ok)

      if (!res.ok) {
        const text = await res.text()
        console.error('❌ fetchTrainingData response not OK. Body:', text)
        // include the status for easier debugging
        throw new Error(`Failed to fetch training data (status ${res.status})`)
      }

      const data: TrainingData = await res.json()
      console.log('✅ Training data fetched (parsed):', data)

      // extra checks
      if (!data.agent) {
        console.warn('⚠️ API returned no agent for this id/user')
      } else {
        console.log('🔎 agent returned:', {
          id: data.agent.id,
          user_id: (data.agent as any).user_id,
          template_id: (data.agent as any).template_id,
          custom_name: (data.agent as any).custom_name,
          template: (data.agent as any).template || null
        })
      }

      console.log('🔎 questions count:', data.questions?.length ?? 0)
      console.log('🔎 session data:', data.session)

      setAgent(data.agent)
      setQuestions(data.questions || [])
      setTrainingSession(data.session)
      setAnswers(data.session?.answers || {})
      setCurrentQuestionIndex(data.session?.current_step || 0)
      setShowAdvanced(data.session?.completed_basic || false)

      console.log('📌 State updated with training data')

    } catch (error) {
      console.error('💥 Error loading training data:', error)
      // Keep the alert but include the actual error text in console
      alert('Failed to load training data. See console for details.')
    } finally {
      setLoading(false)
      console.log('🔵 fetchTrainingData finished')
    }
  }

  const saveProgress = async (
    newAnswers: Record<string, string>,
    step: number,
    completedBasic = false
  ) => {
    if (!trainingSession) {
      console.warn('saveProgress called but no trainingSession available')
      return
    }
    setSaving(true)
    console.log('💾 saveProgress called', { sessionId: trainingSession.id, step, completedBasic })

    try {
      const res = await fetch(`/api/training/${agentid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: trainingSession.id,
          answers: newAnswers,
          current_step: step,
          completed_basic: completedBasic
        })
      })
      const text = await res.text()
      // attempt to parse JSON safely
      let parsed = null
      try { parsed = JSON.parse(text) } catch (e) { parsed = text }
      console.log('💾 saveProgress response:', { status: res.status, ok: res.ok, body: parsed })

      if (!res.ok) {
        throw new Error('Failed to save progress')
      }
    } catch (error) {
      console.error('Error saving progress:', error)
    } finally {
      setSaving(false)
    }
  }

  const handleAnswerChange = (questionId: string, answer: string) => {
    const newAnswers = { ...answers, [questionId]: answer }
    setAnswers(newAnswers)
    saveProgress(newAnswers, currentQuestionIndex)
  }

  const handleNext = () => {
    if (currentQuestionIndex < currentQuestions.length - 1) {
      const newIndex = currentQuestionIndex + 1
      setCurrentQuestionIndex(newIndex)
      saveProgress(answers, newIndex)
      return
    }

    // completing basic training
    const basicQuestions = questions.filter(q => q.is_basic)
    const allBasicAnswered = basicQuestions.every(q => answers[q.id]?.trim())

    if (allBasicAnswered && !trainingSession?.completed_basic) {
      saveProgress(answers, currentQuestionIndex, true)
      setShowAdvanced(true)
    }
  }

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      const newIndex = currentQuestionIndex - 1
      setCurrentQuestionIndex(newIndex)
      saveProgress(answers, newIndex)
    }
  }

  const handleCompleteTraining = async () => {
    if (!trainingSession) return
    setSaving(true)
    console.log('🏁 handleCompleteTraining called for session:', trainingSession.id)
    try {
      const res = await fetch(`/api/training/${agentid}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: trainingSession.id,
          completed_advanced: true
        })
      })
      const payload = await res.json().catch(() => null)
      console.log('🏁 complete response:', res.status, payload)
      if (!res.ok) throw new Error('Failed to complete training')
      router.push(`/agents/${agentid}`)
    } catch (error) {
      console.error('Error completing training:', error)
      alert('Failed to complete training.')
    } finally {
      setSaving(false)
    }
  }

  const currentQuestions = showAdvanced
    ? questions
    : questions.filter(q => q.is_basic)

  const currentQuestion = currentQuestions[currentQuestionIndex] || null

  const progress =
    currentQuestions.length > 0
      ? ((currentQuestionIndex + 1) / currentQuestions.length) * 100
      : 0

  if (loading || status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!agent) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <h1 className="text-2xl font-bold">Agent Not Found</h1>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <h1 className="text-2xl font-bold mb-4">
        Training {agent.template?.name}
      </h1>

      {/* Safe role display */}
      <p className="text-blue-600 font-medium mb-4">
        { (agent.template?.role?.name ?? String(agent.template?.role ?? '')).replace('_', ' ') || 'No Role' }
      </p>

      {/* Category label (safe) */}
      {agent.template?.category && (
        <span
          className="inline-block px-3 py-1 rounded-full text-white text-xs mb-4"
          style={{
            backgroundColor: agent.template.category.color || '#6B7280'
          }}
        >
          {agent.template.category.name}
        </span>
      )}

      <div className="mb-4">Progress: {Math.round(progress)}%</div>

      {currentQuestion ? (
        <div className="mb-4">
          <h2 className="font-semibold mb-2">
            {currentQuestion.question}
          </h2>

          <textarea
            value={answers[currentQuestion.id] || ''}
            onChange={e =>
              handleAnswerChange(currentQuestion.id, e.target.value)
            }
            className="w-full border p-2 rounded bg-white"
            disabled={saving}
          />
        </div>
      ) : (
        <p>No questions available.</p>
      )}

      <div className="flex gap-3">
        {currentQuestionIndex > 0 && (
          <button
            onClick={handlePrevious}
            disabled={saving}
            className="px-4 py-2 bg-gray-300 rounded"
          >
            Previous
          </button>
        )}
        <button
          onClick={handleNext}
          disabled={saving}
          className="px-4 py-2 bg-blue-500 text-white rounded"
        >
          Next
        </button>

        {currentQuestionIndex === currentQuestions.length - 1 && (
          <button
            onClick={handleCompleteTraining}
            disabled={saving}
            className="px-4 py-2 bg-green-600 text-white rounded"
          >
            Complete Training
          </button>
        )}
      </div>
    </div>
  )
}
