-- Deterministic ids for natural-key rows, identical to src/lib/uuid.ts `ids.*` (uuidv5 in the
-- Getaway namespace). Server code (edge functions, seed) must use these so a client writing the
-- same logical row upserts instead of hitting a unique-constraint error.
create extension if not exists "uuid-ossp" with schema extensions;

create or replace function public.natural_id(p_name text)
returns uuid language sql immutable set search_path = '' as $$
  select extensions.uuid_generate_v5('6f1c2d3e-8a4b-5c6d-9e0f-1a2b3c4d5e6f'::uuid, p_name);
$$;
