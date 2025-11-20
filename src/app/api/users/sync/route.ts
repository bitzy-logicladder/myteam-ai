import { NextRequest, NextResponse } from 'next/server'
import { supabaseAdmin } from '@/app/lib/supabase/server'
import { v4 as uuidv4 } from 'uuid'

export async function POST(request: NextRequest) {
  try {
    const { user } = await request.json()
    
    console.log('🔄 Syncing user to database:', user.email)

    // Check if user exists by provider_id
    const { data: existingUser } = await supabaseAdmin
      .from('users')
      .select('id')
      .eq('provider_id', user.id)
      .single()

    if (!existingUser) {
      console.log('👤 Creating new user in database...')
      
      const userId = uuidv4()
      
      const { error: userError } = await supabaseAdmin
        .from('users')
        .insert({
          id: userId,
          provider_id: user.id,
          provider_type: 'google',
          email: user.email,
          full_name: user.name,
          avatar_url: user.image,
          subscription_tier: 'free',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })

      if (userError) {
        console.error('❌ User creation error:', userError)
        return NextResponse.json({ error: userError.message }, { status: 500 })
      }

      console.log('✅ User created successfully')

      // Create team
      const { error: teamError } = await supabaseAdmin
        .from('teams')
        .insert({
          name: `${user.name}'s Team`,
          owner_id: userId,
          created_at: new Date().toISOString(),
        })

      if (teamError) {
        console.error('⚠️ Team creation error:', teamError)
      } else {
        console.log('✅ Team created successfully')
      }
    } else {
      console.log('✅ User already exists in database')
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('💥 Error in user sync:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}