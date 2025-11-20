import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
console.log("SERVICE KEY:", process.env.SUPABASE_SERVICE_ROLE_KEY);
// This client bypasses RLS
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey)
