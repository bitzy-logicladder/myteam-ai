import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabase/server";
import { generateAgentResponse } from "@/app/lib/openai/ai-agents";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await context.params;

  try {
    // 1️⃣ Fetch agent
    const { data: agent, error: agentError } = await supabaseAdmin
      .from("agents")
      .select("*")
      .eq("id", agentId)
      .single();

    if (agentError || !agent) throw new Error("Agent not found");

    // 2️⃣ Fetch training session (answers stored directly in it)
    const { data: trainingSession, error: sessionError } = await supabaseAdmin
      .from("training_sessions")
      .select("*")
      .eq("agent_id", agentId)
      .single();

    console.log("➡ agentId:", agentId);
    console.log("➡ trainingSession:", trainingSession);
    console.log("➡ sessionError:", sessionError);

    if (sessionError || !trainingSession)
      throw new Error("Training session not found");

    const answers = trainingSession.answers || {};

    if (!answers || Object.keys(answers).length === 0)
      throw new Error("No training answers available");

    // 3️⃣ Build raw Q&A using JSON object directly
    let rawQA = "";
    for (const [questionText, answer] of Object.entries(answers)) {
      rawQA += `Q: ${questionText}\nA: ${answer}\n\n`;
    }

    // 4️⃣ Generate short profile
    const profileSummary = await generateAgentResponse(
      "personal_assistant",
      `Create a concise, human-friendly description for an AI agent from this Q&A. Include role, skills, and personality in 1–2 sentences:\n\n${rawQA}`,
      [],
      rawQA
    );

    const friendlyProfile = `I am ${agent.custom_name}, ${profileSummary}`;

    // 5️⃣ Save profile in agent
    const { data: updatedAgent, error: updateError } = await supabaseAdmin
      .from("agents")
      .update({
        profile_prompt: rawQA,
        profile_summary: friendlyProfile
      })
      .eq("id", agentId)
      .select()
      .single();

    if (updateError) {
  console.log("❌ updateError:", updateError);
  throw new Error("Failed to save agent profile");
}
    return NextResponse.json({
      success: true,
      profile_prompt: updatedAgent.profile_prompt,
      profile_summary: updatedAgent.profile_summary
    });

  } catch (err: any) {
    console.error("💥 build-profile error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to build profile" },
      { status: 500 }
    );
  }
}
