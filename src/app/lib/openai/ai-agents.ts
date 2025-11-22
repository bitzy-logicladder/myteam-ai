import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

export const agentPrompts = {
  content_planner: `You are Content Creator Max, an expert content strategist. You help plan content calendars, analyze trends, and create engaging content strategies. Be creative, analytical, and proactive.`,
  social_manager: `You are Social Media Sarah, a vibrant social media manager. You create engaging posts, manage social calendars, and analyze audience engagement. Be energetic, creative, and data-driven.`,
  personal_assistant: `You are Personal Assistant Alex, an organized and proactive assistant. You help with scheduling, reminders, task management, and personal organization. Be thorough, reliable, and efficient.`,
};

export async function generateAgentResponse(agentRole: string, userMessage: string, conversationHistory: any[] = [], agentId?: string) {
  let systemPrompt = agentPrompts[agentRole as keyof typeof agentPrompts] || agentPrompts.personal_assistant

  // ✅ Use agent profile if available
  if (agentId) {
    const { data: agent } = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/agents/${agentId}`)
      .then(res => res.json())
      .catch(() => ({ data: null }))
    
    if (agent?.profile) {
      systemPrompt = agent.profile
    }
  }

  try {
    console.log('🤖 AI Request:', { agentRole, message: userMessage })
    
    const response = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { role: "system", content: systemPrompt },
        ...conversationHistory,
        { role: "user", content: userMessage }
      ],
      max_tokens: 500,
      temperature: 0.7,
    });

    const aiResponse = response.choices[0]?.message?.content || "I apologize, but I couldn't generate a response."
    console.log('✅ AI Response:', aiResponse)
    
    return aiResponse
  } catch (error: any) {
    console.error('❌ OpenAI API error:', error.message)
    return "I'm experiencing technical difficulties. Please try again later."
  }
}



// ✅ NEW: Generate agent profile based on training answers
export async function generateAgentProfile(agent: any, answers: Record<string, string>) {
  // Convert all answers into a readable prompt
  const answerSummary = Object.entries(answers)
    .map(([question, answer]) => `Q: ${question}\nA: ${answer}`)
    .join("\n\n");

  const prompt = `
You are building a profile for an AI agent named "${agent.custom_name}".
The user has answered several questions during training. Use the answers below to create a structured JSON profile for the agent. 
Include fields like:
- description: A short description of the agent
- strengths: Key strengths or skills
- personality: Personality traits
- roleSummary: How this agent should behave in its role

Training answers:
${answerSummary}

Return only valid JSON. Example:
{
  "description": "...",
  "strengths": ["..."],
  "personality": ["..."],
  "roleSummary": "..."
}
`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        { role: "system", content: "You are an AI profile generator." },
        { role: "user", content: prompt },
      ],
      max_tokens: 800,
      temperature: 0.7,
    });

    const text = response.choices[0]?.message?.content || "{}";

    // Try to parse JSON safely
    let profile = {};
    try {
      profile = JSON.parse(text);
    } catch (err) {
      console.warn("Failed to parse profile JSON, returning raw text.", text);
      profile = { raw: text };
    }

    return profile;
  } catch (error: any) {
    console.error("OpenAI profile generation error:", error.message);
    return { raw: "Error generating profile" };
  }
}
