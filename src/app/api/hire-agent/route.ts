import { NextRequest, NextResponse } from "next/server"
import { supabaseAdmin } from "@/app/lib/supabase/server"

export async function POST(req: NextRequest) {
  try {
    const { userEmail, agentTemplate } = await req.json()

    if (!userEmail || !agentTemplate) {
      return NextResponse.json(
        { error: "Missing data" },
        { status: 400 }
      )
    }

    // 1. Get user from users table
    const { data: userData, error: userError } = await supabaseAdmin
      .from("users")
      .select("id")
      .eq("email", userEmail)
      .single()

    if (userError || !userData) {
      return NextResponse.json(
        { error: "User not found in database" },
        { status: 404 }
      )
    }

    const userId = userData.id

    // 2. Get or create team
    let { data: teamData } = await supabaseAdmin
      .from("teams")
      .select("id")
      .eq("owner_id", userId)
      .single()

    let teamId = teamData?.id

    if (!teamId) {
      const { data: newTeam, error: createError } = await supabaseAdmin
        .from("teams")
        .insert({
          name: `${userEmail}'s Team`,
          owner_id: userId
        })
        .select()
        .single()

      if (createError) {
        return NextResponse.json({ error: createError.message }, { status: 500 })
      }

      teamId = newTeam.id
    }

    // 3. Hire agent
    let customName = agentTemplate.name

// Fetch existing agents of this user
const { data: userAgents } = await supabaseAdmin
  .from("agents")
  .select("custom_name")
  .eq("user_id", userId)

if (userAgents?.some(a => a.custom_name === customName)) {
  const count = userAgents.filter(a => a.custom_name.startsWith(agentTemplate.name)).length
  customName = `${agentTemplate.name} ${count + 1}`
}

// Insert agent
const { data: hiredAgent, error: hireError } = await supabaseAdmin
  .from("agents")
  .insert({
    user_id: userId,
    template_id: agentTemplate.id,
    team_id: teamId,
    custom_name: customName,
    avatar_url: agentTemplate.avatar_url,
    settings: {},
    is_active: true
  })
  .select()
  .single()


    if (hireError) {
      return NextResponse.json({ error: hireError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true, agent: hiredAgent })
  } catch (err) {
    console.error("API ERROR:", err)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
