-- Shared helpers for SQL tests (included with \ir). Each test runs inside one transaction and rolls back.
create schema if not exists tests;
grant usage on schema tests to authenticated, anon;

create or replace function tests.login(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

create or replace function tests.assert(p_ok boolean, p_msg text) returns void language plpgsql as $$
begin
  if p_ok is not true then raise exception 'ASSERTION FAILED: %', p_msg; end if;
end $$;

-- Expect a statement to raise an error.
create or replace function tests.throws(p_sql text, p_msg text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    return;
  end;
  raise exception 'EXPECTED ERROR: % (statement: %)', p_msg, p_sql;
end $$;

-- Rows affected by a statement (RLS filters UPDATE/DELETE silently).
create or replace function tests.affected(p_sql text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute p_sql;
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function tests.count(p_sql text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute 'select count(*) from (' || p_sql || ') q' into n;
  return n;
end $$;

grant execute on all functions in schema tests to authenticated, anon;
