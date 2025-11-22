import { supabase } from '@/app/lib/supabase/supabase'
import { NextResponse } from 'next/server'
import { supabaseAdmin } from "@/app/lib/supabase/server";
export async function GET() {
  try {
    // Test database connection
    // const { data: categories, error } = await supabase
    //   .from('agent_categories')
    //   .select('*')
   const { data : agent, error } = await supabaseAdmin
      .from("agents")
      .select("*, template:agent_templates(*, role:agent_roles(*))")
      .eq("id", '1728c878-6311-49ef-a44c-9d504e024ed9')
      .single();
      
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true, 
      agent,
      message: 'Database connected successfully!' 
    })
  } catch (error) {
    return NextResponse.json({ error: 'Connection failed' }, { status: 500 })
  }
}