# Sprint 04 — Fase 0: desbloqueio do login e do setup

**Período:** 2026-11-27
**Objetivo:** corrigir o bloqueador de runtime que impedia qualquer login no Electron e restaurar um setup reproduzível.
**Tipo:** sprint de correção (hotfix) aprovada pelo usuário em 2026-11-27.

## Planning

| Item | Entregável | Pontos |
|---|---|---|
| Hash Argon2id compatível com Electron | `src/main/infrastructure/security/argon2PasswordHasher.ts` com `hash-wasm` (PHC) | 2 |
| Seeds regenerados | `database/seeds/002_users.sql` com hashes PHC e salts fixos documentados | 1 |
| Setup reproduzível | `.env.example` e instruções no README | 1 |
| Verificação de runtime | `npm run smoke` + `scripts/smoke-electron.cjs` | 1 |

**Decisões aplicadas:** `hash-wasm` (aprovado), banco `cl204269` mantido e documentado (aprovado),
escopo MVP 10–12 dias (aprovado). ADR-003 revisada.

## Review

### Entregue

- `Argon2PasswordHasher` reimplementado com `hash-wasm` (`argon2id`/`argon2Verify`), mantendo a
  interface `PasswordHasher` e os parâmetros 19 MB / 2 iterações / 1 thread / 32 bytes.
- Formato de hash migrado para PHC padrão (`$argon2id$v=19$...`); `verify()` rejeita formatos
  desconhecidos sem lançar.
- Seed `002_users.sql` regenerado com salt fixo por usuário (`autoescola-demo1..5`) para manter o
  arquivo reproduzível; `last_login_at` deixou de ser resetado no `ON DUPLICATE KEY UPDATE`.
- Novo utilitário `npm run db:hash -- "<senha>" ["<salt>"]` (`scripts/hash-password.ts`).
- `.env.example` criado com placeholders e aviso de que `.env` não é versionado.
- Novo `npm run smoke`: build + execução no Electron que valida hash/verify e o login
  `admin@autoescola.local` / `Demo@123` contra o MySQL real.
- ADR-003, README, `docs/01-requisitos.md` e `docs/07-checklist-entrega.md` atualizados.

### Evidências

| Verificação | Resultado |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm test` | 25 arquivos, 77 testes |
| `npm run build` | exit 0 |
| `npm run db:seed` | 18 seeds aplicados |
| `npm run smoke` | `[smoke] OK — Argon2id e login de Administrador Demo (admin) funcionam no Electron.` |
| Login via IPC real (CDP) | `{ ok: true, data: { role: 'admin', ... } }`; sessão e listagens OK; sem erros de console |

### Causa raiz registrada

O `node:crypto` do Electron 45.5.0 é compilado com BoringSSL e não implementa Argon2. A chamada
lançava `Argon2 algorithm not supported`, capturada por `verify()` como "senha inválida". O Vitest
não detectava porque roda no Node com OpenSSL — daí a necessidade do smoke de runtime.

## Retrospectiva

**Funcionou:** reproduzir o bug no runtime real antes de corrigir; testes de unidade + smoke cobrem
camadas diferentes.

**Melhoria acionável:** todo código que dependa de primitiva nativa do Node deve ter um teste no
runtime do Electron (ou justificativa registrada). O smoke será mantido no checklist de cada fase.

## Pendências para a próxima fase

- Fase 1: fechar CRUDs restantes e substituir campos de ID cru por seletores (categorias/usuários).
- Fase 2: agendamento ponta a ponta (RN-01..RN-10).
- Fase 3: 4 integrações de API.
- Fase 4: notificações e relatórios.
- Fase 5: hardening (lockout, máscara de logs, validação central).
- Fase 6: git/GitHub e `willcotil`.
