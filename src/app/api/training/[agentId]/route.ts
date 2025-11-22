import { NextRequest, NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "@/app/lib/auth"
import { supabaseAdmin } from "@/app/lib/supabase/server"

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await context.params

  console.log("🔐 GET /api/training/[agentId] hit for agentId:", agentId)

  try {
    // 1. Authentication
    const session = await getServerSession(authOptions)
    console.log("➡ server session:", session)

    if (!session || !session.user?.email) {
      console.log("❌ Unauthorized: no valid session found")
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userEmail = session.user.email
    console.log("➡ userEmail from session:", userEmail)

    // 2. Get user ID from database
    const { data: userData, error: userError } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("email", userEmail)
      .single()

    console.log("➡ User query result:", { userData, userError })

    if (userError || !userData) {
      console.error("❌ User not found in database:", userError)
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      )
    }

    const userId = userData.id
    console.log("➡ userId from database:", userId)

    // 3. Verify agent belongs to user - SIMPLIFIED QUERY
    const { data: agent, error: agentError } = await supabaseAdmin
      .from("agents")
      .select(`
        *,
        template:agent_templates(
          *,
          role:agent_roles(*),
          category:agent_categories(*)
        )
      `)
      .eq("id", agentId)
      .eq("user_id", userId) // Direct check - agent must belong to this user
      .single()

    console.log("➡ Agent query result:", { agent, agentError })

    if (agentError) {
      if (agentError.code === 'PGRST116') {
        console.error("❌ Agent not found for this user")
        return NextResponse.json(
          { error: "Agent not found or access denied" },
          { status: 404 }
        )
      } else {
        console.error("❌ Database error fetching agent:", agentError)
        return NextResponse.json(
          { error: "Database error" },
          { status: 500 }
        )
      }
    }

    if (!agent) {
      console.error("❌ Agent not found")
      return NextResponse.json(
        { error: "Agent not found" },
        { status: 404 }
      )
    }

    console.log("✅ Agent found:", { 
      id: agent.id, 
      user_id: agent.user_id,
      template_id: agent.template_id,
      custom_name: agent.custom_name 
    })

    // 4. Get or create training session
    let trainingSession = null
    
    // Check if session exists
    const { data: existingSession, error: sessionError } = await supabaseAdmin
      .from("training_sessions")
      .select("*")
      .eq("agent_id", agentId)
      .eq("user_id", userId)
      .single()

    if (sessionError && sessionError.code !== 'PGRST116') {
      console.error("❌ Error checking training session:", sessionError)
    } else if (sessionError) {
      // No session exists - create one
      console.log("📝 Creating new training session...")
      const { data: newSession, error: createError } = await supabaseAdmin
        .from("training_sessions")
        .insert({
          agent_id: agentId,
          user_id: userId,
          current_step: 0,
          answers: {},
          completed_basic: false,
          completed_advanced: false
        })
        .select()
        .single()

      if (createError) {
        console.error("❌ Error creating training session:", createError)
      } else {
        trainingSession = newSession
        console.log("✅ Training session created:", newSession.id)
      }
    } else {
      trainingSession = existingSession
      console.log("✅ Training session found:", existingSession.id)
    }

    // 5. Fetch questions based on agent's template role
    const roleId = agent.template?.role_id
    console.log("➡ Fetching questions for role_id:", roleId)

    if (!roleId) {
      console.error("❌ No role_id found for agent template")
      return NextResponse.json(
        { error: "Agent template configuration error" },
        { status: 500 }
      )
    }

    const { data: questions, error: questionsError } = await supabaseAdmin
      .from("training_questions")
      .select("*")
      .eq("role_id", roleId)
      .order("order_index", { ascending: true })

    console.log("➡ Training questions result:", { 
      questionsCount: questions?.length, 
      error: questionsError 
    })

    if (questionsError) {
      console.error("❌ Error fetching training questions:", questionsError)
      return NextResponse.json(
        { error: "Failed to fetch training questions" },
        { status: 500 }
      )
    }

    // Return successful response
    return NextResponse.json({
      agent,
      questions: questions || [],
      session: trainingSession,
    })

  } catch (err) {
    console.error("💥 GET /api/training/[agentId] error:", err)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ agentId: string }> }
) {
  const { agentId } = await context.params

  console.log("🔐 POST /api/training/[agentId] hit for agentId:", agentId)

  try {
    // 1. Authentication
    const session = await getServerSession(authOptions)

    if (!session || !session.user?.email) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const userEmail = session.user.email

    // 2. Get user ID from database
    const { data: userData, error: userError } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("email", userEmail)
      .single()

    if (userError || !userData) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const userId = userData.id

    // 3. Parse request body
    const body = await req.json()
    console.log("➡ POST body:", body)

    const { sessionId, answers, current_step, completed_basic, completed_advanced } = body

    // 4. Update training session
    const updateData: any = {
      updated_at: new Date().toISOString()
    }
    if (!sessionId) {
  return NextResponse.json({ error: "Missing sessionId" }, { status: 400 });
}
    if (answers !== undefined) updateData.answers = answers
    if (current_step !== undefined) updateData.current_step = current_step
    if (completed_basic !== undefined) updateData.completed_basic = completed_basic
    if (completed_advanced !== undefined) updateData.completed_advanced = completed_advanced

    const { data: updatedSession, error: updateError } = await supabaseAdmin
      .from("training_sessions")
      .update(updateData)
      .eq("id", sessionId)
      .eq("user_id", userId) // Security check
      .select()
      .single()

    if (updateError) {
      console.error("❌ Error updating training session:", updateError)
      return NextResponse.json(
        { error: "Failed to save progress" },
        { status: 500 }
      )
    }

    console.log("✅ Training session updated:", updatedSession)
    return NextResponse.json({ success: true, session: updatedSession })

  } catch (err) {
    console.error("💥 POST /api/training/[agentId] error:", err)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}