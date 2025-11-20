import { supabase } from '@/app/lib/supabase/supabase'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    // Test database connection
    const { data: categories, error } = await supabase
      .from('agent_categories')
      .select('*')

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json({ 
      success: true, 
      categories,
      message: 'Database connected successfully!' 
    })
  } catch (error) {
    return NextResponse.json({ error: 'Connection failed' }, { status: 500 })
  }
}