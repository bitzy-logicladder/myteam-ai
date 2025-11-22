export type User = {
  id: string;
  email: string;
  full_name?: string | null;
  avatar_url?: string | null;
  subscription_tier?: 'free' | 'pro' | 'business';
  provider_id?: string | null;
  provider_type?: string | null;
  created_at: string;
  updated_at: string;
};

export type Team = {
  id: string;
  name: string;
  owner_id: string;
  created_at: string;
};

export type AgentCategory = {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  created_at: string;
};

export type AgentRole = {
  id: string;
  name: string;
  display_name: string;
  description?: string | null;
  created_at: string;
};

export type AgentTemplate = {
  id: string;
  name: string;
  role_id: string;
  description: string;
  personality?: string | null;
  avatar_url?: string | null;
  category_id?: string | null;
  base_prompt?: string | null;
  capabilities: string[];
  is_available: boolean;
  created_at: string;
  role?: AgentRole;
  category?: AgentCategory;
};

export type Agent = {
  id: string;
  user_id: string;
  template_id: string;
  team_id?: string | null;
  custom_name: string;
  avatar_url?: string | null;
  settings?: Record<string, any>;
  is_active: boolean;
  created_at: string;
  template?: AgentTemplate; // optional join
  team?: Team;
  profile_prompt: string | null;
  profile_summary: string | null;
};

export type TrainingQuestion = {
  id: string;
  role_id: string;
  question: string;
  placeholder?: string | null;
  question_type: string;
  is_basic: boolean;
  order_index: number;
  created_at: string;
  role?: AgentRole;
};

export type TrainingSession = {
  id: string;
  agent_id: string;
  user_id: string;
  current_step: number;
  answers: Record<string, string>;
  completed_basic: boolean;
  completed_advanced: boolean;
  created_at: string;
  updated_at: string;
  agent?: Agent;
};
