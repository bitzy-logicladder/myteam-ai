import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/app/lib/auth";
import { supabaseAdmin } from "@/app/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userEmail = session.user.email;

    // Get user ID
    const { data: userData, error: userError } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("email", userEmail)
      .single();

    if (userError || !userData) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const userId = userData.id;

    // Fetch agents with training session info
    const { data: agents, error: agentsError } = await supabaseAdmin
      .from("agents")
      .select(`
        *,
        template:agent_templates(
          role:agent_roles(*),
          category:agent_categories(*)
        ),
        training_session:training_sessions(*)
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (agentsError) {
      return NextResponse.json({ error: "Failed to fetch agents" }, { status: 500 });
    }

    return NextResponse.json({ agents });

  } catch (err) {
    console.error("💥 GET /api/agents error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
