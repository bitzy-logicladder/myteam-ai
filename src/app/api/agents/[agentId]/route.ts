// src/app/api/agents/[agentId]/route.ts
import { supabaseAdmin } from "@/app/lib/supabase/server";
import { NextResponse } from "next/server";

export async function GET(
  req: Request,
  context: { params: Promise<{ agentId: string }> }
  //{ params }: { params: { agentId: string } }
) {
  try {
    const { agentId } = await context.params;
    //const { agentId } = params;

    const { data, error } = await supabaseAdmin
      .from("agents")
      .select("*, template:agent_templates(*, role:agent_roles(*))")
      .eq("id", agentId)
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Agent not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: "Server error" },
      { status: 500 }
    );
  }
}
