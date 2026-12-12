-- Club del Granchio: iscritti, tessera timbri e premi.
-- Tutto passa dalle funzioni server di Vercel (chiave service role): nessun accesso pubblico diretto.

create table if not exists public.club_members (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null check (char_length(name) between 1 and 60),
  phone text not null unique check (phone ~ '^\+?[0-9]{8,15}$'),
  consent_marketing boolean not null default false,
  privacy_accepted_at timestamptz not null default now(),
  referred_by text,
  stamps integer not null default 1 check (stamps >= 0),      -- pizze; il primo timbro è il regalo della pesca
  orders integer not null default 0 check (orders >= 0),
  fritture_used integer not null default 0 check (fritture_used >= 0),
  dolci_earned integer not null default 0 check (dolci_earned >= 0),
  dolci_used integer not null default 0 check (dolci_used >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.club_events (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.club_members(id) on delete cascade,
  kind text not null check (kind in ('join','order','frittura','dolce','referral')),
  qty integer not null default 1,
  created_at timestamptz not null default now()
);
create index if not exists club_events_member_idx on public.club_events(member_id, created_at desc);

alter table public.club_members enable row level security;
alter table public.club_events enable row level security;
revoke all on public.club_members, public.club_events from anon, authenticated;

create or replace function public.club_card_json(m public.club_members)
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'code', m.code,
    'name', m.name,
    'stamps', m.stamps,
    'orders', m.orders,
    'progress', m.stamps - m.fritture_used * 5,
    'fritture', greatest(floor(m.stamps / 5)::int - m.fritture_used, 0),
    'dolci', greatest(m.dolci_earned - m.dolci_used, 0),
    'capitano', m.orders >= 10,
    'ordersToCapitano', greatest(10 - m.orders, 0),
    'referred', m.referred_by is not null
  );
$$;

create or replace function public.club_join(p_name text, p_phone text, p_marketing boolean, p_ref text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_code text;
  v_ref text := null;
  m public.club_members;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  if exists (select 1 from club_members where phone = p_phone) then
    return jsonb_build_object('error', 'exists');
  end if;
  if p_ref is not null and exists (select 1 from club_members where code = upper(p_ref)) then
    v_ref := upper(p_ref);
  end if;
  loop
    v_code := 'GR-';
    for i in 1..6 loop
      v_code := v_code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from club_members where code = v_code);
  end loop;
  insert into club_members (code, name, phone, consent_marketing, referred_by)
  values (v_code, p_name, p_phone, coalesce(p_marketing, false), v_ref)
  returning * into m;
  insert into club_events (member_id, kind) values (m.id, 'join');
  return jsonb_build_object('card', club_card_json(m));
end $$;

create or replace function public.club_get(p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('card', club_card_json(m)) from club_members m where m.code = upper(p_code)),
                  jsonb_build_object('error', 'not_found'));
$$;

-- Ordine registrato in cassa: aggiunge le pizze e, al primo ordine di un invitato, il dolce a entrambi.
create or replace function public.club_add_order(p_code text, p_pizzas int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m public.club_members; first_order boolean;
begin
  if p_pizzas < 0 or p_pizzas > 20 then return jsonb_build_object('error', 'qty'); end if;
  select * into m from club_members where code = upper(p_code) for update;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  first_order := m.orders = 0;
  update club_members set stamps = stamps + p_pizzas, orders = orders + 1 where id = m.id returning * into m;
  insert into club_events (member_id, kind, qty) values (m.id, 'order', p_pizzas);
  if first_order and m.referred_by is not null then
    update club_members set dolci_earned = dolci_earned + 1 where id = m.id returning * into m;
    update club_members set dolci_earned = dolci_earned + 1 where code = m.referred_by;
    insert into club_events (member_id, kind) select id, 'referral' from club_members where code = m.referred_by;
  end if;
  return jsonb_build_object('card', club_card_json(m));
end $$;

create or replace function public.club_redeem(p_code text, p_kind text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m public.club_members;
begin
  select * into m from club_members where code = upper(p_code) for update;
  if not found then return jsonb_build_object('error', 'not_found'); end if;
  if p_kind = 'frittura' then
    if floor(m.stamps / 5)::int - m.fritture_used < 1 then return jsonb_build_object('error', 'none'); end if;
    update club_members set fritture_used = fritture_used + 1 where id = m.id returning * into m;
  elsif p_kind = 'dolce' then
    if m.dolci_earned - m.dolci_used < 1 then return jsonb_build_object('error', 'none'); end if;
    update club_members set dolci_used = dolci_used + 1 where id = m.id returning * into m;
  else
    return jsonb_build_object('error', 'kind');
  end if;
  insert into club_events (member_id, kind) values (m.id, p_kind);
  return jsonb_build_object('card', club_card_json(m));
end $$;

revoke execute on function public.club_card_json(public.club_members), public.club_join(text, text, boolean, text),
  public.club_get(text), public.club_add_order(text, int), public.club_redeem(text, text) from public, anon, authenticated;
