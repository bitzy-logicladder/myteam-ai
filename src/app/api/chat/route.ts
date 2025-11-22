import { NextRequest } from "next/server";
import { streamText } from "ai";
import { openai } from "@/app/lib/openai/ai-config";
import { supabaseAdmin } from "@/app/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const { agentId, messages } = await req.json();
    if (!agentId || !messages) return new Response(JSON.stringify({ error: "Agent details missing" }), { status: 400 });

    // Fetch agent + template
    const { data: agent } = await supabaseAdmin
      .from("agents")
      .select(`
        *,
        template:agent_templates (
          description,
          capabilities,
          role:agent_roles (name),
          category:agent_categories (name)
        )
      `)
      .eq("id", agentId)
      .single();

    if (!agent) return new Response(JSON.stringify({ error: "Agent not found" }), { status: 404 });

    const template = agent.template?.[0];
    const role = template?.role?.[0];
    const category = template?.category?.[0];

    // Fetch training session
    const { data: trainingSession } = await supabaseAdmin
      .from("training_sessions")
      .select("*")
      .eq("agent_id", agentId)
      .single();

    const answers = trainingSession?.answers || {};
    let trainingPrompt = "";
    for (const [q, a] of Object.entries(answers)) {
      trainingPrompt += `Q: ${q}\nA: ${a}\n\n`;
    }

// 3️⃣ Build system prompt
    const systemPrompt = `
${agent.base_prompt || `You are ${agent.custom_name}, a professional AI assistant.`}
${trainingPrompt ? `Training-based knowledge:\n${trainingPrompt}` : ""}

Important rules:

1. Always stay in your role: ${agent.template?.role.name || "Assistant"}.
2. Only answer questions relevant to your role.
3. Do not provide advice outside your expertise.
4. Communicate politely and professionally.
5. Format your responses clearly in markdown, using headings, bullets, and code blocks when appropriate.
6. When the user wants to plan tasks or goals:
   - First, ask clarifying questions to fully understand the requirements (e.g., frequency, due dates, priority, scope).
   - Only proceed to create tasks when you have enough information.
   - Generate tasks in strict JSON format, matching the structure of the tasks table:
     {
       "tasks": [
         {
           "title": "Task title",
           "description": "Task description",
           "status": "todo",
           "priority": "medium",
           "due_date": "YYYY-MM-DDTHH:MM:SSZ"
         }
       ]
     }
   - Do not include any extra text outside the JSON when generating tasks.
7. Continue the conversation normally if the user is asking questions unrelated to tasks, but always within your role and training knowledge.

`.trim();


    const result = streamText({
      model: openai("gpt-3.5-turbo"),
      system: systemPrompt,
      messages,
      temperature: 0.7
    });

    return result.toTextStreamResponse();

  } catch (err: any) {
    console.error("💥 Chat error:", err);
    return new Response(JSON.stringify({ error: err.message || "Internal server error" }), { status: 500 });
  }
}
