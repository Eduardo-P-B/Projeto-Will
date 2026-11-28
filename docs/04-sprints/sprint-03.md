# Sprint 03 — Núcleo de domínio e autenticação/RBAC

**Período:** 2026-11-26
**Objetivo:** entregar o núcleo de domínio da Etapa 4 (RN-01..RN-12) e autenticação/RBAC da Etapa 5 (US-11/US-12).
**Tipo:** sprint técnica.

## Planning

| Item | Entregável | Pontos |
|---|---|---|
| Núcleo de domínio (entidades, VOs, enums, erros, regras, serviços) | `src/main/domain/**`, `src/main/application/**` | 23 (E3) |
| Testes unitários RN-01..RN-12 | `tests/unit/domain/**`, `tests/unit/application/**` | — |
| Auth/RBAC backend (US-11) | `auth:login/logout/session`, Argon2id, sessão main, guard RBAC | 8 (E4 parcial) |
| Login/acesso negado frontend (US-12) | `src/renderer/**`, Bootstrap local | 5 (E4 parcial) |

## Review

### Entregue

- **Etapa 4 concluída** (backend `ses_de5f00452ffeZ35bhjNXgBAp09`): domínio/aplicação com RN-01..RN-12, `federalFloor.ts` (ADR-009), gateways/repos por interface. Validação: `typecheck/lint/test/build` OK (16 arquivos, 47 testes).
- **Etapa 5 US-11 backend** (`ses_de5e676e0ffeV6GZvX3bWoHcB4`): contratos `auth:login/logout/session` + `auth:admin-ping`; `AuthService`; Argon2id via `node:crypto` (formato `$node-argon2id$...`); sessão em memória no main (TTL 8h); `MySqlUserAuthRepository`; guard RBAC `withIpcGuard`; seed `002_users.sql` atualizado (`Demo@123`). Validação: 20 arquivos, 58 testes, build OK.
- **Etapa 5 US-12 frontend** (`ses_de5dd88c1ffe7wFvJ5uc2clU2h`): login, restauração de sessão, shell placeholder por perfil, logout, acesso negado por guarda no renderer; Bootstrap 5 local/offline copiado por `scripts/copy-static.ts`; sem `ipcRenderer`/Node no renderer. Validação: typecheck/lint/test/build OK.
- **DB local**: `npm run db:seed` reexecutado com sucesso (exit 0) para aplicar hashes Argon2id.

### Cobertura RN (Etapa 4)

| RN | Evidência de teste |
|---|---|
| RN-01 | `tests/unit/domain/rn01-theory-prerequisite.test.ts` |
| RN-02 | `tests/unit/domain/rn02-practical-lesson.test.ts` |
| RN-03 | `tests/unit/domain/rn03-category.test.ts` |
| RN-04 | `tests/unit/domain/rn04-vehicle-availability.test.ts` |
| RN-05 | `tests/unit/domain/rn05-schedule-conflict.test.ts` |
| RN-06/07/08 | `tests/unit/domain/rn06-rn07-rn08-weather.test.ts`, `tests/unit/application/schedule-practical-lesson.test.ts` |
| RN-09 | `tests/unit/domain/rn09-theory-capacity.test.ts` |
| RN-10 | `tests/unit/domain/rn10-maintenance-availability.test.ts` |
| RN-11 | `tests/unit/application/rn11-reminder.test.ts` |
| RN-12 | `tests/unit/application/rn12-student-report.test.ts` |

## Decisões e pendências

| Item | Status | Observação |
|---|---|---|
| Lockout 5 falhas/5 min | Pendente | ADR-003 cita; TTL fixo 8h implementado, lockout não |
| Hash Argon2id formato Node | Decisão aplicada | `$node-argon2id$...` via `node:crypto`, sem dep nativa; documentar/estender se precisar PHC |
| RN-07 janela operacional | Pendente | Confirmar período/localidade na integração real |
| RN-10 transação | Pendente | `OpenMaintenanceService` precisa transação MySQL na infra |
| Git/GitHub | Adiado | R-12/R-13/R-15 abertos |
| R-19 UF | Pendente | Antes de parâmetros estaduais |

## Retrospectiva (preliminar)

- **Funcionou:** contratos IPC/preload antes da UI reduziram retrabalho; validação MySQL real pegou problema de seeds.
- **Melhorar:** incluir lockout/inatividade deslizante no hardening (Etapa 10) ou antes dos CRUDs sensíveis.
