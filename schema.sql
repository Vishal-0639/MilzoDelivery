-- ==========================================
-- MILZO Delivery Agent Module Database Schema
-- Additive migrations ONLY.
-- ==========================================

-- 0. Create orders table if missing (for self-contained migration and testing)
CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    customer_name TEXT NOT NULL,
    phone_number TEXT,
    delivery_address TEXT NOT NULL,
    product_details TEXT NOT NULL,
    quantity INTEGER DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'Pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 1. Create delivery_agents if missing
CREATE TABLE IF NOT EXISTS public.delivery_agents (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    vehicle_details TEXT,
    assigned_zone TEXT,
    availability TEXT NOT NULL DEFAULT 'On Duty' CHECK (availability IN ('On Duty', 'Off Duty', 'On Leave')),
    profile_photo_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Create delivery_assignments mapping orders to agents
CREATE TABLE IF NOT EXISTS public.delivery_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
    agent_id UUID REFERENCES public.delivery_agents(id) ON DELETE SET NULL,
    delivery_slot TEXT NOT NULL CHECK (delivery_slot IN ('Morning', 'Evening')),
    status TEXT NOT NULL DEFAULT 'Assigned' CHECK (status IN ('Assigned', 'Accepted', 'Out for Delivery', 'Delivered', 'Failed', 'Delayed')),
    rejection_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Create proof_of_delivery
CREATE TABLE IF NOT EXISTS public.proof_of_delivery (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID REFERENCES public.delivery_assignments(id) ON DELETE CASCADE,
    method TEXT NOT NULL CHECK (method IN ('OTP', 'Photo', 'Signature')),
    otp_code TEXT,
    otp_created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    photo_url TEXT,
    signature_svg TEXT,
    verified_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Create delivery_issues for transit reports
CREATE TABLE IF NOT EXISTS public.delivery_issues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID REFERENCES public.delivery_assignments(id) ON DELETE SET NULL,
    agent_id UUID REFERENCES public.delivery_agents(id) ON DELETE SET NULL,
    issue_type TEXT NOT NULL CHECK (issue_type IN ('Spillage', 'Damage', 'Delayed Delivery', 'Wrong Address', 'Customer Unavailable', 'Vehicle Breakdown')),
    description TEXT,
    priority TEXT NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low', 'Medium', 'High', 'Critical')),
    evidence_url TEXT,
    status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Resolved')),
    reported_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Create delivery_notifications
CREATE TABLE IF NOT EXISTS public.delivery_notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id UUID REFERENCES public.delivery_agents(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('assignment', 'route_change', 'reminder', 'announcement')),
    is_read BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Audit Logging Table
CREATE TABLE IF NOT EXISTS public.delivery_audit_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id),
    action TEXT NOT NULL,
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.delivery_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.proof_of_delivery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_audit_logs ENABLE ROW LEVEL SECURITY;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_assignments_agent ON public.delivery_assignments(agent_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_agent ON public.delivery_notifications(agent_id, is_read);
CREATE INDEX IF NOT EXISTS idx_issues_agent ON public.delivery_issues(agent_id);

-- Policies
CREATE POLICY select_agent_profile ON public.delivery_agents
    FOR SELECT TO authenticated USING (id = auth.uid() OR auth.jwt() ->> 'role' IN ('admin', 'super_admin'));

CREATE POLICY update_agent_profile ON public.delivery_agents
    FOR UPDATE TO authenticated USING (id = auth.uid() OR auth.jwt() ->> 'role' IN ('admin', 'super_admin'));

CREATE POLICY select_agent_assignments ON public.delivery_assignments
    FOR SELECT TO authenticated USING (agent_id = auth.uid() OR auth.jwt() ->> 'role' IN ('admin', 'super_admin'));

CREATE POLICY update_agent_assignments ON public.delivery_assignments
    FOR UPDATE TO authenticated USING (agent_id = auth.uid() OR auth.jwt() ->> 'role' IN ('admin', 'super_admin'));

CREATE POLICY select_agent_pod ON public.proof_of_delivery
    FOR SELECT TO authenticated USING (
        assignment_id IN (SELECT id FROM public.delivery_assignments WHERE agent_id = auth.uid()) 
        OR auth.jwt() ->> 'role' IN ('admin', 'super_admin')
    );

CREATE POLICY insert_agent_pod ON public.proof_of_delivery
    FOR INSERT TO authenticated WITH CHECK (
        assignment_id IN (SELECT id FROM public.delivery_assignments WHERE agent_id = auth.uid()) 
        OR auth.jwt() ->> 'role' IN ('admin', 'super_admin')
    );

CREATE POLICY select_agent_issues ON public.delivery_issues
    FOR SELECT TO authenticated USING (agent_id = auth.uid() OR auth.jwt() ->> 'role' IN ('admin', 'super_admin'));

CREATE POLICY insert_agent_issues ON public.delivery_issues
    FOR INSERT TO authenticated WITH CHECK (agent_id = auth.uid() OR auth.jwt() ->> 'role' IN ('admin', 'super_admin'));

CREATE POLICY select_agent_notifications ON public.delivery_notifications
    FOR SELECT TO authenticated USING (agent_id = auth.uid() OR auth.jwt() ->> 'role' IN ('admin', 'super_admin'));

CREATE POLICY update_agent_notifications ON public.delivery_notifications
    FOR UPDATE TO authenticated USING (agent_id = auth.uid() OR auth.jwt() ->> 'role' IN ('admin', 'super_admin'));


-- ==========================================
-- FEATURE MIGRATION: Searchable Zones Combobox
-- ==========================================

-- Create zones table
CREATE TABLE IF NOT EXISTS public.zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    city TEXT,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Seed initial Chennai zones
INSERT INTO public.zones (name, city, is_active) VALUES 
('Adyar, Chennai', 'Chennai', true),
('Velachery, Chennai', 'Chennai', true),
('Mylapore, Chennai', 'Chennai', true),
('T. Nagar, Chennai', 'Chennai', true),
('Nungambakkam, Chennai', 'Chennai', true),
('Besant Nagar, Chennai', 'Chennai', true),
('Royapettah, Chennai', 'Chennai', true),
('Guindy, Chennai', 'Chennai', true)
ON CONFLICT (name) DO NOTHING;

-- Add assigned_zone_id foreign key column to delivery_agents
ALTER TABLE public.delivery_agents 
ADD COLUMN IF NOT EXISTS assigned_zone_id UUID REFERENCES public.zones(id) ON DELETE SET NULL;

-- Smart migration mapping: map existing text names to zones
UPDATE public.delivery_agents da
SET assigned_zone_id = z.id
FROM public.zones z
WHERE LOWER(TRIM(da.assigned_zone)) = LOWER(TRIM(z.name));

-- Create indexes on zones(name) and delivery_agents(assigned_zone_id) for search optimization
CREATE INDEX IF NOT EXISTS idx_zones_name ON public.zones(name);
CREATE INDEX IF NOT EXISTS idx_agents_zone_id ON public.delivery_agents(assigned_zone_id);

-- Enable RLS on zones table
ALTER TABLE public.zones ENABLE ROW LEVEL SECURITY;

-- Allow select/read access to authenticated users
CREATE POLICY select_zones ON public.zones
    FOR SELECT TO authenticated USING (true);


-- ==========================================
-- ROLLBACK CODE (Save separately as needed)
-- ==========================================
/*
DROP TABLE IF EXISTS public.delivery_audit_logs CASCADE;
DROP TABLE IF EXISTS public.delivery_notifications CASCADE;
DROP TABLE IF EXISTS public.delivery_issues CASCADE;
DROP TABLE IF EXISTS public.proof_of_delivery CASCADE;
DROP TABLE IF EXISTS public.delivery_assignments CASCADE;
DROP TABLE IF EXISTS public.delivery_agents CASCADE;
*/
