# Sprint 02 — Fundação técnica e modelo de dados

**Período:** 2026-11-26
**Objetivo:** fechar a fundação da Etapa 2 e entregar o modelo de dados da Etapa 3 (E2).
**Tipo:** sprint técnica.

## Planning

| Item | Entregável | Pontos |
|---|---|---|
| Diagnóstico Etapa 2 (typecheck/lint/test/build) | relatório no chat + gaps | — |
| Fechar fundação Etapa 2 (build TS6, estrutura mínima, smoke tests) | código/config/testes | 11 (E1) |
| Modelo de dados MySQL (18 tabelas), seeds, DER/dicionário | migrations/seeds/docs | 18 (E2) |

**Fora desta sprint (mantido):** `git init`, GitHub, convite `willcotil` (decisão do usuário; R-12/R-13/R-15 abertos).

## Review

### Entregue

- **Etapa 2 fechada:** `typecheck/lint/test/build` OK. Correção TS6 em `tsconfig.main.json` (`moduleResolution: "Bundler"`, `module: "CommonJS"`). Estrutura mínima de camadas/pastas criada. Smoke tests Vitest (4 arquivos, 10 testes).
- **Etapa 3 entregue:**
  - 18 migrations SQL em `database/migrations/001..018_*.sql` (roles, users, categories, students, instructors, instructor_categories, vehicles, maintenances, theory_classes, theory_enrollments, practical_lessons, lesson_status_history, notifications, student_evaluations, theory_exams, learning_licenses, settings, setting_history).
  - 18 seeds idempotentes em `database/seeds/001..018_*.sql` (`ON DUPLICATE KEY UPDATE`).
  - `database/docs/DER.md` e `database/docs/DICIONARIO_DADOS.md`.
  - Validação MySQL local (`.env` pronto): `npm run db:migrate` exit 0 (18 aplicadas); `npm run db:seed` exit 0; reexecução `db:seed` exit 0; `db:migrate` exit 0 idempotente.
- **Conformidade:** sem números revogados em `database/**` (`45 h/20 h/90%/12 meses/789/2020` não encontrados). Settings com escopo federal não editável por UI; R-19 UF estadual não inventada.

### Não entregue / próximo

- Núcleo de domínio RN-01..RN-12 (Etapa 4).
- Git/GitHub/convite `willcotil`.

## Decisões e pendências

| Item | Status | Observação |
|---|---|---|
| `moduleResolution` do main | Decisão aplicada | `Bundler` + `CommonJS` no `tsconfig.main.json`; considerar ADR/nota técnica se mantido |
| UF da autoescola | Pendente (R-19) | Necessária antes de parâmetros estaduais em `settings` |
| Git/GitHub | Adiado | R-12, R-13, R-15 permanecem abertos |
| `password_hash` de seeds | Pendente Etapa 5 | Placeholder de demonstração; substituir por Argon2id na autenticação |
| Piso federal no domínio | Pendente Etapa 4 | `federalFloor.ts` e validação de regras devem reforçar ADR-009 |

## Retrospectiva

- **Funcionou:** validação real em MySQL expôs incompatibilidade de seeds que revisão estática não pegou completamente; correção direcionada rápida.
- **Ação:** incluir checagem automatizada de contagem colunas/valores de seeds (ou teste de integração de DB) na Etapa 4/CI local.
