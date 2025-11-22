'use client'

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

interface Agent {
  id: string;
  custom_name: string;
  avatar_url?: string;
  template?: {
    role?: { display_name: string };
    category?: { name: string; color?: string };
  };
  training_session?: {
    completed_advanced: boolean;
  };
}

export default function AgentsPage() {
  const router = useRouter();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAgents();
  }, []);

  const fetchAgents = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/agents');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch agents');
      setAgents(data.agents || []);
    } catch (error) {
      console.error('💥 Error fetching agents:', error);
      alert('Failed to load agents. See console for details.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (agents.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <h1 className="text-2xl font-bold">No agents found</h1>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">Your Agents</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {agents.map((agent) => {
          const trained = agent.training_session?.completed_advanced ?? false;
          return (
            <div key={agent.id} className="bg-white rounded-xl shadow p-6 flex flex-col items-center">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mb-4">
                {agent.avatar_url ? (
                  <img src={agent.avatar_url} alt={agent.custom_name} className="w-16 h-16 rounded-full" />
                ) : (
                  <span className="text-3xl text-white">🤖</span>
                )}
              </div>
              <h2 className="text-xl font-semibold">{agent.custom_name}</h2>
              <p className="text-gray-600 mt-1">{agent.template?.role?.display_name || 'No role'}</p>
              {agent.template?.category && (
                <span
                  className="inline-block px-3 py-1 text-xs font-medium rounded-full mt-2 text-white"
                  style={{ backgroundColor: agent.template.category.color || '#6B7280' }}
                >
                  {agent.template.category.name}
                </span>
              )}
              <p className={`mt-2 font-medium ${trained ? 'text-green-600' : 'text-orange-600'}`}>
                {trained ? 'Trained ✅' : 'Training Incomplete ⚠️'}
              </p>
              <button
                className="mt-4 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                onClick={() => router.push(`/dashboard/agents/${agent.id}/chat`)}
              >
                Chat Now
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
