-- 2.1 Users (keep referencing auth.users)
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  subscription_tier TEXT DEFAULT 'free',
  provider_id TEXT UNIQUE,
  provider_type TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.2 Teams (user can have many teams)
CREATE TABLE IF NOT EXISTS teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_teams_owner_id ON teams(owner_id);

-- 2.3 Agent categories
CREATE TABLE IF NOT EXISTS agent_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  icon TEXT,
  color TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.4 Agent roles (normalized)
CREATE TABLE IF NOT EXISTS agent_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.5 Agent templates (canonical)
CREATE TABLE IF NOT EXISTS agent_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  role_id UUID NOT NULL REFERENCES agent_roles(id) ON DELETE RESTRICT,
  description TEXT NOT NULL,
  personality TEXT,
  avatar_url TEXT,
  category_id UUID REFERENCES agent_categories(id),
  base_prompt TEXT,
  capabilities TEXT[] DEFAULT '{}',
  is_available BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_templates_role_id ON agent_templates(role_id);

-- 2.6 Hired agents (instances)
CREATE TABLE IF NOT EXISTS agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, -- owner/hirer
  template_id UUID NOT NULL REFERENCES agent_templates(id) ON DELETE RESTRICT,
  team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
  custom_name TEXT NOT NULL, -- unique per user (see constraint below)
  avatar_url TEXT,            -- user override
  settings JSONB DEFAULT '{}'::jsonb,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Unique custom_name per user so you can tell "Sarah", "Sarah2" etc.
CREATE UNIQUE INDEX IF NOT EXISTS ui_agents_user_custom_name ON agents(user_id, custom_name);

CREATE INDEX IF NOT EXISTS idx_agents_user_id ON agents(user_id);
CREATE INDEX IF NOT EXISTS idx_agents_template_id ON agents(template_id);

-- 2.7 Training questions (per role)
CREATE TABLE IF NOT EXISTS training_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES agent_roles(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  placeholder TEXT,
  question_type TEXT DEFAULT 'text',
  is_basic BOOLEAN DEFAULT true,
  order_index INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_training_questions_role ON training_questions(role_id);

-- 2.8 Training sessions (per agent instance + user)
CREATE TABLE IF NOT EXISTS training_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  current_step INTEGER DEFAULT 0,
  answers JSONB DEFAULT '{}'::jsonb,
  completed_basic BOOLEAN DEFAULT false,
  completed_advanced BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (agent_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_training_sessions_agent_user ON training_sessions(agent_id, user_id);

-- 2.9 Tasks
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'todo',
  priority TEXT DEFAULT 'medium',
  due_date TIMESTAMPTZ,
  agent_id UUID REFERENCES agents(id),
  team_id UUID REFERENCES teams(id),
  created_by UUID REFERENCES users(id) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_agent_id ON tasks(agent_id);

-- 2.10 Messages
CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content TEXT NOT NULL,
  role TEXT NOT NULL,
  agent_id UUID REFERENCES agents(id),
  user_id UUID REFERENCES users(id),
  team_id UUID REFERENCES teams(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2.11 Optional shared memory (for cross-agent references / notes)
CREATE TABLE IF NOT EXISTS agent_shared_memory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) NOT NULL,
  agent_id UUID REFERENCES agents(id),
  reference TEXT NOT NULL,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION public.generate_unique_agent_name(p_user_id UUID, p_base_name TEXT)
RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  candidate TEXT := p_base_name;
  n INTEGER := 1;
  exists BOOLEAN := TRUE;
BEGIN
  -- Normalize whitespace
  candidate := trim(p_base_name);

  LOOP
    SELECT EXISTS (
      SELECT 1 FROM agents WHERE user_id = p_user_id AND custom_name = candidate
    ) INTO exists;

    IF NOT exists THEN
      RETURN candidate;
    END IF;

    n := n + 1;
    candidate := p_base_name || n::text;
  END LOOP;
END;
$$;
-- Enable RLS
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE training_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE training_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_shared_memory ENABLE ROW LEVEL SECURITY;

-- Users: auth users can select own row and insert their own record
CREATE POLICY "users_select_self" ON users
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "users_insert_self" ON users
  FOR INSERT
  TO public
  WITH CHECK (auth.uid() = id);

-- Teams: owner can select/insert/update/delete
CREATE POLICY "teams_owner_select" ON teams
  FOR SELECT
  TO authenticated
  USING (auth.uid() = owner_id);

CREATE POLICY "teams_owner_insert" ON teams
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "teams_owner_update" ON teams
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id)
  WITH CHECK (auth.uid() = owner_id);

-- Agent categories & templates: public read for UI
CREATE POLICY "agent_categories_public" ON agent_categories
  FOR SELECT
  USING (true);

CREATE POLICY "agent_templates_public" ON agent_templates
  FOR SELECT
  USING (is_available = true);

-- Agents (hired instances): only the owner (user_id) can read/update their agents
CREATE POLICY "agents_owner_select" ON agents
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "agents_owner_insert" ON agents
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "agents_owner_update" ON agents
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "agents_owner_delete" ON agents
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Training questions: templates read by UI (no auth required if you want)
CREATE POLICY "training_questions_public" ON training_questions
  FOR SELECT
  USING (true);

-- Training sessions: owner can see and update their sessions
CREATE POLICY "training_sessions_owner_select" ON training_sessions
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "training_sessions_owner_insert" ON training_sessions
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "training_sessions_owner_update" ON training_sessions
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Tasks: owner (creator) can update, and agent owner can see tasks for their agents
CREATE POLICY "tasks_creator_insert" ON tasks
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "tasks_creator_select" ON tasks
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = created_by OR
    EXISTS (SELECT 1 FROM agents a WHERE a.id = tasks.agent_id AND a.user_id = auth.uid())
  );

CREATE POLICY "tasks_creator_update" ON tasks
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = created_by);

-- Messages: owners & agent owners
CREATE POLICY "messages_select" ON messages
  FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id OR 
    EXISTS (SELECT 1 FROM agents a WHERE a.id = messages.agent_id AND a.user_id = auth.uid())
  );

CREATE POLICY "messages_insert" ON messages
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id OR EXISTS(SELECT 1 FROM agents a WHERE a.id = messages.agent_id AND a.user_id = auth.uid()));



ALTER TABLE public.agents
ADD COLUMN profile_prompt text;

ALTER TABLE public.agents
ADD COLUMN profile_summary text;