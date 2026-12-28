-- Challenge 52 — estrutura do banco no Supabase.
-- Rodar uma vez em: painel do projeto → SQL Editor → New query → colar tudo → Run.
-- Pode rodar de novo sem erro (usa "if not exists" / "or replace" / drop antes de criar).

-- Uma linha por usuário com o progresso inteiro (desafios, registros, notas, preferências).
create table if not exists public.progresso (
  user_id       uuid primary key references auth.users (id) on delete cascade,
  dados         jsonb not null,
  atualizado_em timestamptz not null default now(),
  -- teto de ~1 MB por pessoa: o progresso real tem poucos KB; evita uso abusivo do banco
  constraint progresso_tamanho check (pg_column_size(dados) < 1000000)
);

-- Row Level Security: cada pessoa só enxerga e grava a própria linha.
alter table public.progresso enable row level security;

drop policy if exists "ler o próprio progresso" on public.progresso;
create policy "ler o próprio progresso" on public.progresso
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "criar o próprio progresso" on public.progresso;
create policy "criar o próprio progresso" on public.progresso
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "atualizar o próprio progresso" on public.progresso;
create policy "atualizar o próprio progresso" on public.progresso
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Quem não entrou não acessa a tabela; quem entrou só lê, cria e atualiza (sem apagar direto).
revoke all on public.progresso from anon;
revoke all on public.progresso from authenticated;
grant select, insert, update on public.progresso to authenticated;

-- "Apagar conta" no app: apaga o usuário logado. A linha de progresso sai junto
-- (on delete cascade). Roda com permissão elevada, mas só sobre auth.uid().
create or replace function public.apagar_conta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'não autenticado';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.apagar_conta() from public, anon;
grant execute on function public.apagar_conta() to authenticated;
