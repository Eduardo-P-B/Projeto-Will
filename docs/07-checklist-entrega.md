# 07 — Checklist de entrega e estado real

> Gerado em 2026-11-26. Objetivo: consolidar evidências, lacunas e roteiro de demonstração rápida.
> Fontes: `docs/01-requisitos.md`, `docs/02-backlog.md`, `docs/03-arquitetura.md`, `docs/04-sprints/*`, validações executadas no workspace.

## 1. Resumo executivo

- **Projeto**: Sistema de Autoescola (Electron + TypeScript + MySQL 8), trabalho individual.
- **Etapas fechadas**: 0 (descoberta), 1 (arquitetura/ADRs), 2 (fundação), 3 (modelo de dados 18 tabelas), 4 (núcleo de domínio RN-01..RN-12), 5 (auth/RBAC/login).
- **Etapas parciais**: 6 (CRUDs administrativos) — concluídos Usuários, Alunos, Instrutores, Veículos, **Categorias** e **Manutenções** (backend + frontend).
- **Correção 2026-11-27 (Fase 0)**: login no Electron estava quebrado (Argon2id do `node:crypto` não suportado pelo BoringSSL). Trocado para `hash-wasm`, seeds regenerados, `.env.example` criado e smoke de runtime adicionado (`npm run smoke`).
- **Etapa 1A (2026-11-27)**: categorias e manutenções com CRUD completo, seletores de categoria/usuário nos formulários (fim dos IDs crus) e RN-10 refletida por período.
- **Não entregues**: CRUDs restantes, agendamento completo IPC/UI, 4 APIs externas com uso real, notificações/relatórios completos, hardening final, documentação final de apresentação, git/GitHub com `willcotil`.

## 2. Matriz — requisitos obrigatórios da disciplina

| # | Requisito | Status | Evidência | Lacuna |
|---|-----------|--------|-----------|--------|
| 1 | Banco relacional com 6+ tabelas relacionadas (FKs reais) | **Atendido** | `database/migrations/001..018_*.sql`; `database/seeds/001..018_*.sql`; `database/docs/DER.md`; `database/docs/DICIONARIO_DADOS.md`; `npm run db:migrate` exit 0; `npm run db:seed` exit 0 e reexecução exit 0 | Confirmar em ambiente de apresentação; R-19 UF estadual indefinida |
| 2 | CRUD completo para todas as entidades | **Parcial** | `users:*`, `students:*`, `instructors:*`, `vehicles:*`, `categories:*`, `maintenances:*` com IPC tipado/RBAC/validação; UI concluída para as seis entidades; formulários usam seletores (sem IDs digitados) | Faltam turmas teóricas, matrículas, exames, licenças, settings, aulas/notificações/avaliações conforme política; definir política para tabelas de auditoria/referência |
| 3 | 4 consumos de API distintos com propósito real | **Não atendido** | ADR-005 define Open-Meteo, ViaCEP, BrasilAPI FIPE, BrasilAPI Feriados | Implementar gateways, timeout/retry/cache, fallback offline e uso real no fluxo |
| 4 | Segurança justificada desde o início | **Parcial** | `contextIsolation/nodeIntegration=false/sandbox/webSecurity` em `src/main/main.ts`; CSP em `src/main/infrastructure/security/contentSecurityPolicy.ts`; Argon2id via `hash-wasm` (PHC, compatível com Electron); sessão no main; RBAC `withIpcGuard`; validação no main; SQL parametrizado; `.env` ignorado; `npm run smoke` valida login no runtime | Lockout 5 falhas/5min (ADR-003); inatividade deslizante; mascaramento CPF/CNH/telefone em logs; validação schema central em todos canais; revisão LGPD final |
| 5 | Código modularizado em classes (POO) | **Parcial/forte base** | Camadas `domain/application/infrastructure/presentation/bootstrap`; entidades/VOs/serviços/regras/classes; 109 testes unitários | Completar POO/serviços nos módulos pendentes (turmas, aulas, APIs, relatórios) |
| 6 | Electron + TypeScript, sem `.js` de lógica | **Atendido na base** | `tsconfig*.json` strict; scripts build; `src/**` em TS; preload tipado; build OK | Manter regra até entrega final; nenhum `.js` de lógica versionado em `src/` |

## 3. Evidências validadas

| Evidência | Resultado | Observação |
|-----------|-----------|------------|
| `npm run typecheck` | OK | após Etapa 1A (backend + frontend), exit 0 |
| `npm run lint` | OK | após Etapa 1A, sem warnings |
| `npm test` | OK | 27 arquivos, 109 testes (Vitest) |
| `npm run build` | OK | main/preload/renderer |
| `npm run smoke` | OK | Argon2id + login `admin@autoescola.local` validados **dentro do Electron** |
| UI 1A (CDP) | OK | Categorias (7 registros) e manutenções (2 registros) renderizam; formulários sem campos “ID de…” |
| `npm run db:migrate` | OK | 18 migrations aplicadas/idempotentes |
| `npm run db:seed` | OK | 18 seeds aplicados; reexecução idempotente; seed 002 com Argon2id PHC demo |
| Auth demo | Disponível | `admin@autoescola.local` / `Demo@123` (validado via smoke e via IPC real) |
| RNs 01-12 | Cobertura unitária | testes em `tests/unit/domain` e `tests/unit/application` |

## 4. Lacunas críticas (prioridade)

1. **Req. 3 — 4 APIs externas**: não implementadas (bloqueador de requisito obrigatório).
2. **Req. 2 — CRUD todas entidades**: faltam turmas teóricas, matrículas, exames, licenças, aulas práticas, avaliações e settings.
3. **Agendamento completo**: RN-01..RN-08 no domínio existem, mas falta fluxo IPC/UI completo e integração com clima.
4. **Notificações/relatórios**: RN-11/RN-12 parciais no domínio, sem fluxo completo/persistência/UI final.
5. **Git/entrega**: repositório git não iniciado; `willcotil` não adicionado; histórico de commits por etapa ausente (R-12/R-13/R-15).
6. **Hardening/LGPD**: lockout, mascaramento, revisão final.

## 5. Roteiro de demonstração (5 minutos)

> Pré-requisito: `.env` configurado, MySQL acessível, `npm install`, `npm run db:migrate`, `npm run db:seed`, `npm run start`.

| Minuto | Ação | O que mostrar | Evidência |
|---:|---|---|---|
| 0:00-0:45 | Abertura | Stack, objetivo, requisitos obrigatórios e status honesto | `README.md`, este checklist |
| 0:45-1:30 | Login/RBAC | Login admin (`admin@autoescola.local` / `Demo@123`), acesso negado/guarda UI | `src/main/presentation/ipc/authGuard.ts`, `src/renderer/pages/LoginPage.ts` |
| 1:30-3:00 | CRUD Usuários/Alunos | Listar, criar, editar, excluir; mostrar erro de validação/duplicidade se aplicável | `window.api.users.*`, `window.api.students.*` |
| 3:00-4:00 | Base técnica | DB 18 tabelas, migrations/seeds, domínio RN-01..RN-12 com testes | `database/migrations`, `database/docs/DER.md`, `tests/unit/domain/*` |
| 4:00-5:00 | Lacunas e plano | Deixar claro: 4 APIs externas, CRUDs restantes, agendamento/notificações/hardening/git pendentes | seção 4 e 6 |

## 6. Checklist de entrega (pendente)

- [ ] Iniciar git, `.gitignore` já existe, criar commits por etapa/fatia com Conventional Commits.
- [ ] Criar repositório no GitHub e adicionar **`willcotil`** como colaborador desde o início (evidenciar convite).
- [x] CRUD de categorias e manutenções + seletores de categoria/usuário (Etapa 1A, 2026-11-27).
- [ ] Completar CRUD para as entidades restantes (turmas, matrículas, exames, licenças, aulas, avaliações, settings) e documentar política para tabelas de auditoria/referência.
- [ ] Implementar 4 APIs externas com propósito real e fallback offline.
- [ ] Implementar agendamento completo, notificações e relatórios RN-11/RN-12.
- [ ] Hardening: lockout, mascaramento de logs, revisão LGPD, validação schema central.
- [x] Cobrir testes de unidade para RN-01..RN-12 (109 testes verdes).
- [ ] Atualizar matriz de rastreabilidade em `docs/01-requisitos.md` com evidências finais.
- [ ] Preparar roteiro final de apresentação e README final.

## 7. Riscos e pendências abertas

| ID | Pendência | Impacto | Próxima ação |
|---|---|---|---|
| R-12/R-13/R-15 | Git/GitHub/convite `willcotil` ausentes | Alto na entrega | Iniciar repo e convidar antes de novo código |
| R-19 | UF da autoescola indefinida | Médio | Definir UF e configurar `settings` estaduais |
| Auth | Lockout 5 falhas/5 min não implementado | Médio | Implementar em hardening/Etapa 5.x |
| Req 3 | APIs externas ausentes | Bloqueador | Implementar FT-4 do plano fast-track |
| 6.2 UI | Frontend Instrutores+Veículos entregue em 2026-11-27 | Resolvido | — |
| R-21 | `vehicles.status` pode ficar defasado sem job periódico | Baixo | Agendamento usa consulta por período; job diário na Fase 4 |
| 1A | CRUD de categorias/manutenções e seletores entregues em 2026-11-27 | Resolvido | — |
