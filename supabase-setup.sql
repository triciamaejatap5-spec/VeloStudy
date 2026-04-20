-- Velo Study Pro: Ideal Supabase Schema

-- 1. Profiles: User metadata
CREATE TABLE public.profiles (
  id UUID REFERENCES auth.users NOT NULL PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  avatar_url TEXT,
  credits INTEGER DEFAULT 0,
  pro_status TEXT DEFAULT 'free' CHECK (pro_status IN ('free', 'pro')),
  subscription_expiry TIMESTAMPTZ,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  last_photo_update TIMESTAMPTZ
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile" 
  ON public.profiles FOR SELECT 
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" 
  ON public.profiles FOR UPDATE 
  USING (auth.uid() = id);

-- 2. Study Tasks
CREATE TABLE public.study_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users NOT NULL,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  deadline TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('reading', 'quiz', 'audio')),
  completed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.study_tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own tasks" 
  ON public.study_tasks FOR ALL 
  USING (auth.uid() = user_id);

-- 3. Learning Materials
CREATE TABLE public.learning_materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users NOT NULL,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('pdf', 'doc', 'link')),
  url TEXT,
  processed BOOLEAN DEFAULT FALSE,
  upload_date TIMESTAMPTZ DEFAULT NOW(),
  synthesis_shared BOOLEAN DEFAULT FALSE,
  original_contributor_id UUID
);

ALTER TABLE public.learning_materials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own materials" 
  ON public.learning_materials FOR ALL 
  USING (auth.uid() = user_id);

-- 4. Calendar Events
CREATE TABLE public.calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users NOT NULL,
  title TEXT NOT NULL,
  date_time TIMESTAMPTZ NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('deadline', 'session')),
  subject TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own events" 
  ON public.calendar_events FOR ALL 
  USING (auth.uid() = user_id);

-- 5. Voice Notes
CREATE TABLE public.voice_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  duration INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.voice_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own voice notes" 
  ON public.voice_notes FOR ALL 
  USING (auth.uid() = user_id);

-- 6. User Settings (Single row per user)
CREATE TABLE public.user_settings (
  user_id UUID REFERENCES auth.users NOT NULL PRIMARY KEY,
  settings JSONB NOT NULL DEFAULT '{"theme": "dark", "offlineMode": true, "notifications": {"days": ["Mon", "Tue", "Wed", "Thu", "Fri"], "studyNudges": true, "reminderTime": "08:30 AM"}}',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own settings" 
  ON public.user_settings FOR ALL 
  USING (auth.uid() = user_id);

-- 7. Chat Sessions
CREATE TABLE public.chat_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users NOT NULL,
  material_id TEXT NOT NULL,
  material_name TEXT NOT NULL,
  messages JSONB NOT NULL DEFAULT '[]',
  last_updated TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own chat sessions" 
  ON public.chat_sessions FOR ALL 
  USING (auth.uid() = user_id);

-- Storage Buckets Configuration
-- bucket: 'avatars' (public)
-- bucket: 'voice-notes' (private)
-- bucket: 'materials' (private)
