-- =============================================================================
-- MAKE YOURSELF — ESQUEMA MAESTRO PARA SUPABASE (PostgreSQL + RLS)
-- Unidad de negocio de KREATEK Holding (kreatek.lat)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Tipos Enumerados
DO $$ BEGIN
  CREATE TYPE subscription_plan AS ENUM ('digital', 'fisico');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE subscription_status AS ENUM ('active', 'past_due', 'canceled', 'trialing', 'pending_payment');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE course_category AS ENUM ('Negocios', 'Tecnología / IA', 'Marketing', 'Habilidades Blandas', 'Finanzas');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_provider AS ENUM ('stripe', 'paypal', 'binance_pay', 'pago_movil');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Catálogo de Planes ($3 Digital / $5 Físico)
CREATE TABLE IF NOT EXISTS public.plans (
  id subscription_plan PRIMARY KEY,
  name TEXT NOT NULL,
  price_usd NUMERIC(8,2) NOT NULL,
  billing_interval TEXT NOT NULL DEFAULT 'month',
  includes_physical_kit BOOLEAN NOT NULL DEFAULT FALSE,
  description TEXT NOT NULL,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.plans (id, name, price_usd, includes_physical_kit, description, is_featured)
VALUES
  ('digital', 'Plan Digital', 3.00, FALSE, 'Acceso completo a +1,000 cursos grabados y 2 clases en vivo semanales desde cualquier dispositivo.', FALSE),
  ('fisico', 'Plan Físico', 5.00, TRUE, 'Todo lo incluido en el Plan Digital + kit de implementación física mensual, guías impresas y credencial/certificación física.', TRUE)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  price_usd = EXCLUDED.price_usd,
  includes_physical_kit = EXCLUDED.includes_physical_kit,
  description = EXCLUDED.description,
  is_featured = EXCLUDED.is_featured;

-- 3. Perfiles de Estudiantes (vinculados a auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT UNIQUE NOT NULL,
  whatsapp TEXT,
  country TEXT DEFAULT 'VE',
  shipping_address TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger automático para crear perfil al registrarse (Email o Google OAuth)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 4. Suscripciones Activas
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id subscription_plan NOT NULL DEFAULT 'digital',
  status subscription_status NOT NULL DEFAULT 'pending_payment',
  provider payment_provider,
  provider_customer_id TEXT,
  provider_subscription_id TEXT,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id)
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON public.subscriptions(status);

-- 5. Biblioteca de Cursos (+1,000 cursos grabados)
CREATE TABLE IF NOT EXISTS public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  category course_category NOT NULL,
  level TEXT NOT NULL DEFAULT 'Todos los niveles',
  duration_minutes INTEGER NOT NULL DEFAULT 45,
  lessons_count INTEGER NOT NULL DEFAULT 8,
  instructor TEXT NOT NULL DEFAULT 'Equipo Make Yourself',
  video_embed_url TEXT,
  thumbnail_url TEXT,
  min_plan subscription_plan NOT NULL DEFAULT 'digital',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_courses_category ON public.courses(category);
CREATE INDEX IF NOT EXISTS idx_courses_published ON public.courses(is_published);

-- 6. Clases en Vivo Semanales (2 sesiones/semana + Grabaciones)
CREATE TABLE IF NOT EXISTS public.live_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category course_category NOT NULL,
  mentor TEXT NOT NULL,
  scheduled_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  live_join_url TEXT,
  replay_video_url TEXT,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_live_classes_scheduled ON public.live_classes(scheduled_at);

-- 7. Progreso del Estudiante
CREATE TABLE IF NOT EXISTS public.course_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  last_watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, course_id)
);

-- 8. Bitácora Idempotente de Webhooks de Pago
CREATE TABLE IF NOT EXISTS public.payment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider payment_provider NOT NULL,
  external_event_id TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  plan_id subscription_plan,
  amount_usd NUMERIC(8,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL,
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================================================
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;

-- Planes visibles públicamente (solo lectura)
DROP POLICY IF EXISTS "Public plans read" ON public.plans;
CREATE POLICY "Public plans read" ON public.plans FOR SELECT USING (TRUE);

-- Cada usuario ve y edita únicamente su perfil
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- Cada usuario ve únicamente su suscripción (solo Service Role modifica suscripciones vía webhook)
DROP POLICY IF EXISTS "Users read own subscription" ON public.subscriptions;
CREATE POLICY "Users read own subscription" ON public.subscriptions FOR SELECT USING (auth.uid() = user_id);

-- Catálogo publicado visible para preview o suscriptores (video_embed_url protegido por API/RLS)
DROP POLICY IF EXISTS "Courses public catalog read" ON public.courses;
CREATE POLICY "Courses public catalog read" ON public.courses FOR SELECT USING (is_published = TRUE);

DROP POLICY IF EXISTS "Live classes active subscribers" ON public.live_classes;
CREATE POLICY "Live classes active subscribers" ON public.live_classes
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.subscriptions s
      WHERE s.user_id = auth.uid() AND s.status IN ('active', 'trialing')
    )
  );

-- Progreso personal del usuario
DROP POLICY IF EXISTS "Users manage own progress" ON public.course_progress;
CREATE POLICY "Users manage own progress" ON public.course_progress
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
