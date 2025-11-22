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
  const agentId = params.agentId as string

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
  }, [session, status, router, agentId])

  const fetchTrainingData = async () => {
    setLoading(true)
    console.log('🟢 fetchTrainingData started for agentId:', agentId)
    console.log('➡ client session:', {
      userId: session?.user?.id,
      email: session?.user?.email,
      name: session?.user?.name
    })

    try {
      const res = await fetch(`/api/training/${agentId}`, {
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
      const res = await fetch(`/api/training/${agentId}`, {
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

  // FIXED: Only update local state, no API call on every keystroke
  const handleAnswerChange = (questionText: string, answer: string) => {
    const newAnswers = { ...answers, [questionText]: answer }
    setAnswers(newAnswers)
    // REMOVED: saveProgress(newAnswers, currentQuestionIndex)
  }

  const handleNext = async () => {
    if (currentQuestionIndex < currentQuestions.length - 1) {
      const newIndex = currentQuestionIndex + 1
      setCurrentQuestionIndex(newIndex)
      // FIXED: Save progress only when moving to next question
      await saveProgress(answers, newIndex)
      return
    }

    // completing basic training
    const basicQuestions = questions.filter(q => q.is_basic)
    const allBasicAnswered = basicQuestions.every(q => answers[q.question]?.trim())

    if (allBasicAnswered && !trainingSession?.completed_basic) {
      // FIXED: Save progress with basic training completed
      await saveProgress(answers, currentQuestionIndex, true)
      setShowAdvanced(true)
      setCurrentQuestionIndex(0) // Reset to first question for advanced
    }
  }

  const handlePrevious = async () => {
    if (currentQuestionIndex > 0) {
      const newIndex = currentQuestionIndex - 1
      setCurrentQuestionIndex(newIndex)
      // FIXED: Save progress only when moving to previous question
      await saveProgress(answers, newIndex)
    }
  }

  const handleCompleteTraining = async () => {
  setSaving(true);

  try {
    // ✅ 1. Mark training as completed
    const trainingRes = await fetch(`/api/training/${agentId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sessionId: trainingSession?.id, completed_advanced: true })
    });

    const trainingData = await trainingRes.json();
    if (!trainingRes.ok) throw new Error(trainingData.error || 'Failed to complete training');
    console.log('✅ Training marked as completed');

    // ✅ 2. Build AI agent profile
    const buildRes = await fetch(`/api/agents/${agentId}/build-profile`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });

    const buildData = await buildRes.json();
    if (!buildRes.ok) throw new Error(buildData.error || 'Failed to build agent profile');
    console.log('✅ Agent profile built:', buildData.profile);

    // ✅ 3. Fetch full agent data to ensure everything exists
    const agentRes = await fetch(`/api/agents/${agentId}`);
    if (!agentRes.ok) {
      const errData = await agentRes.json();
      throw new Error(errData.error || 'Failed to fetch agent data');
    }
    const agentData = await agentRes.json();
    if (!agentData.agent) throw new Error('Agent data is missing after build');

    // ✅ 4. Redirect to chat page with full agent ready
    router.push(`/dashboard/agents/${agentId}/chat`);
    
  } catch (error: any) {
    console.error('💥 Error completing training or building profile:', error);
    alert(error.message || 'An unexpected error occurred. Check console.');
  } finally {
    setSaving(false);
  }
};



  const currentQuestions = showAdvanced
    ? questions
    : questions.filter(q => q.is_basic)

  const currentQuestion = currentQuestions[currentQuestionIndex] || null

  // FIXED: Progress starts at 0% for first question
  const progress = currentQuestions.length > 0
    ? (currentQuestionIndex / currentQuestions.length) * 100
    : 0

  const isLastQuestion = currentQuestionIndex === currentQuestions.length - 1
  const hasAdvancedQuestions = questions.filter(q => !q.is_basic).length > 0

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
    <div className="p-8">
      {/* Training Header */}
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-xl shadow-sm border p-6 mb-8">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
              {agent.avatar_url ? (
                <img src={agent.avatar_url} alt={agent.custom_name} className="w-12 h-12 rounded-full" />
              ) : (
                <span className="text-2xl text-white">🤖</span>
              )}
            </div>
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-gray-900">Training {agent.custom_name}</h1>
              <p className="text-gray-600 mt-1">
                {showAdvanced ? 'Advanced Training' : 'Basic Training'} • {agent.template?.role?.display_name || agent.template?.role_id}
              </p>
              {agent.template?.category && (
                <span 
                  className="inline-block px-3 py-1 text-xs font-medium rounded-full text-white mt-2"
                  style={{ backgroundColor: agent.template.category.color || '#6B7280' }}
                >
                  {agent.template.category.name}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Progress Section */}
        <div className="bg-white rounded-xl shadow-sm border p-6 mb-8">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                {showAdvanced ? 'Advanced Training' : 'Basic Training'} Progress
              </h2>
              <p className="text-sm text-gray-600">
                Question {currentQuestionIndex + 1} of {currentQuestions.length}
              </p>
            </div>
            <span className="text-lg font-bold text-blue-600">{Math.round(progress)}%</span>
          </div>
          
          {/* Progress Bar */}
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div 
              className="bg-gradient-to-r from-blue-500 to-purple-600 h-3 rounded-full transition-all duration-500 ease-out"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>

        {/* Question Card */}
        {currentQuestion ? (
          <div className="bg-white rounded-xl shadow-sm border p-6 mb-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold text-gray-900">
                {currentQuestion.question}
              </h3>
              <span className="px-3 py-1 bg-gray-100 text-gray-700 text-sm rounded-full">
                {showAdvanced ? 'Advanced' : 'Basic'}
              </span>
            </div>
            
            <textarea
              value={answers[currentQuestion.question] || ''}
              onChange={(e) => handleAnswerChange(currentQuestion.question, e.target.value)}
              placeholder={currentQuestion.placeholder || 'Type your answer here...'}
              className="w-full h-32 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none transition-colors"
              disabled={saving}
            />

            <div className="flex justify-between items-center mt-8">
              <div className="space-x-3">
                {currentQuestionIndex > 0 && (
                  <button
                    onClick={handlePrevious}
                    disabled={saving}
                    className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 transition-colors"
                  >
                    Previous
                  </button>
                )}
              </div>

              <div className="space-x-3">
                {!isLastQuestion ? (
                  <button
                    onClick={handleNext}
                    disabled={saving || !answers[currentQuestion.question]?.trim()}
                    className="px-8 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
                  >
                    {saving ? 'Saving...' : 'Next Question'}
                  </button>
                ) : showAdvanced ? (
                  <button
                    onClick={handleCompleteTraining}
                    disabled={saving}
                    className="px-8 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors font-medium"
                  >
                    {saving ? 'Completing...' : 'Complete Training'}
                  </button>
                ) : hasAdvancedQuestions ? (
                  <button
                    onClick={handleNext}
                    disabled={saving}
                    className="px-8 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
                  >
                    {saving ? 'Saving...' : 'Continue to Advanced Training'}
                  </button>
                ) : (
                  <button
                    onClick={handleCompleteTraining}
                    disabled={saving}
                    className="px-8 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 transition-colors font-medium"
                  >
                    {saving ? 'Completing...' : 'Complete Training'}
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border p-8 text-center">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-3xl">🎉</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Training Complete!</h2>
            <p className="text-gray-600 mb-6">
              {agent.custom_name} is now fully trained and ready to assist you!
            </p>
            <button
              onClick={handleCompleteTraining}
              className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-medium"
            >
              Start Working with {agent.custom_name}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}