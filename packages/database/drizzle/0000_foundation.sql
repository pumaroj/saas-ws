-- nucleoflow — Phase 2 foundation
-- Apply with: pnpm --filter @nucleoflow/database migrate
-- Or paste in Supabase SQL Editor if migrate fails.

CREATE TABLE IF NOT EXISTS "organizations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "slug" varchar(64) NOT NULL UNIQUE,
  "country_code" varchar(2),
  "timezone" varchar(64) DEFAULT 'UTC' NOT NULL,
  "locale" varchar(8) DEFAULT 'es' NOT NULL,
  "currency" varchar(3) DEFAULT 'EUR' NOT NULL,
  "status" varchar(32) DEFAULT 'active' NOT NULL,
  "onboarding_step" varchar(64),
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "profiles" (
  "id" uuid PRIMARY KEY NOT NULL,
  "display_name" text,
  "locale" varchar(8) DEFAULT 'es' NOT NULL,
  "avatar_url" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

-- Link profiles to Supabase Auth users
DO $$ BEGIN
  ALTER TABLE "profiles"
    ADD CONSTRAINT "profiles_id_auth_users_fk"
    FOREIGN KEY ("id") REFERENCES auth.users("id") ON DELETE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "organization_members" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "profiles"("id") ON DELETE CASCADE,
  "role" varchar(32) DEFAULT 'owner' NOT NULL,
  "status" varchar(32) DEFAULT 'active' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "organization_members_org_user_uid" UNIQUE ("organization_id", "user_id")
);

CREATE INDEX IF NOT EXISTS "organization_members_user_id_idx"
  ON "organization_members" ("user_id");

CREATE INDEX IF NOT EXISTS "organization_members_organization_id_idx"
  ON "organization_members" ("organization_id");

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name, locale)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'locale', 'es')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- RLS
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;

-- Profiles: own row
DROP POLICY IF EXISTS "profiles_select_own" ON profiles;
CREATE POLICY "profiles_select_own" ON profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Memberships: see rows for orgs you belong to
DROP POLICY IF EXISTS "members_select_same_org" ON organization_members;
CREATE POLICY "members_select_same_org" ON organization_members
  FOR SELECT TO authenticated
  USING (
    organization_id IN (
      SELECT om.organization_id FROM organization_members om
      WHERE om.user_id = auth.uid() AND om.status = 'active'
    )
  );

DROP POLICY IF EXISTS "members_insert_self_owner_bootstrap" ON organization_members;
CREATE POLICY "members_insert_self_owner_bootstrap" ON organization_members
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- Organizations: members can read
DROP POLICY IF EXISTS "orgs_select_member" ON organizations;
CREATE POLICY "orgs_select_member" ON organizations
  FOR SELECT TO authenticated
  USING (
    id IN (
      SELECT om.organization_id FROM organization_members om
      WHERE om.user_id = auth.uid() AND om.status = 'active'
    )
  );

DROP POLICY IF EXISTS "orgs_insert_authenticated" ON organizations;
CREATE POLICY "orgs_insert_authenticated" ON organizations
  FOR INSERT TO authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "orgs_update_admin" ON organizations;
CREATE POLICY "orgs_update_admin" ON organizations
  FOR UPDATE TO authenticated
  USING (
    id IN (
      SELECT om.organization_id FROM organization_members om
      WHERE om.user_id = auth.uid()
        AND om.status = 'active'
        AND om.role IN ('owner', 'admin')
    )
  );
