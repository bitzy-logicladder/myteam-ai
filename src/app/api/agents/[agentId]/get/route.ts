import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/app/lib/supabase/server";

export async function GET(req: NextRequest, context: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await context.params;

  try {
    // Fetch agent with template, role, category
    const { data: agent, error } = await supabaseAdmin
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

    if (error || !agent) return NextResponse.json({ error: "Agent not found" }, { status: 404 });

    return NextResponse.json({ agent });
  } catch (err: any) {
    console.error("💥 GET agent error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
