# Sprint 01 — Arquitetura e decisões

**Período:** 2026-11-26
**Objetivo:** fechar camadas, contratos IPC e ADRs, e resolver a ambiguidade A-01 com base legal.
**Tipo:** sprint de arquitetura, sem código.

## Planning

| Item | Entregável | Pontos |
|---|---|---|
| Arquitetura em camadas e contratos IPC | `docs/03-arquitetura.md` | — |
| ADR-001 a ADR-005 | stack, dados, auth/RBAC, IPC, APIs | — |
| ADR-006 e ADR-007 | avaliação de MCP e RAG | — |
| ADR-008 | LGPD | — |
| Consulta ao `legislacao` | resolução da A-01 | — |
| Registro da sprint | este arquivo | — |

Story points: 0 (sprint de arquitetura, não estimada em pontos de produto).
**Fora desta sprint (por decisão do usuário):** `git init`, `.gitignore` e repositório no GitHub.

## Review

### Entregue

- `docs/03-arquitetura.md` — camadas, estrutura de pastas, fluxo de agendamento, 29 canais IPC com
  perfil mínimo, envelope `ApiResult`, segurança na fronteira, DI, build, testes e convenções.
- `docs/adr/ADR-001` a `ADR-009` + índice.
- `docs/legislacao/00-base-legal-pre-requisitos.md` e `01-parametros-configuraveis.md` (agente
  `legislacao`, catálogo LEG-001..LEG-074).
- `docs/01-requisitos.md` atualizado: A-01 resolvida, RN-01 detalhada, RF-22 e RF-23.
- `docs/02-backlog.md` atualizado: 18 tabelas, US-36, US-37, US-08 reescrita, total 160 pontos.
- `docs/05-riscos.md` atualizado: R-10 mitigado, R-16 a R-20 criados.

### Decisões da sprint

| Decisão | Registro |
|---|---|
| Stack, build e pastas | ADR-001 |
| 18 tabelas e migrations versionadas | ADR-002 + ADR-009 |
| Argon2id, sessão no main, RBAC por canal | ADR-003 |
| Preload por recurso, sem `invoke` genérico | ADR-004 |
| Open-Meteo, ViaCEP, BrasilAPI FIPE, BrasilAPI Feriados | ADR-005 |
| Não adotar MCP | ADR-006 |
| Não adotar RAG | ADR-007 |
| LGPD: minimização, mascaramento, anonimização | ADR-008 |
| Piso federal em código, `settings` por UF/cliente | ADR-009 |

### Mudança relevante descoberta na sprint

A decisão provisória da A-01 (carga horária mínima) estava **errada**: a Res. CONTRAN 789/2020 foi
integralmente revogada pela Res. 1.020/2025. O gate legal passou a ser **exame teórico aprovado
(20/30) + Licença de Aprendizagem**, e a carga horária teórica federal deixou de existir.

Impacto: 4 tabelas novas (`theory_exams`, `learning_licenses`, `settings`, `setting_history`),
RN-01 quebrada por tipo de processo e 5 riscos novos.

## Retrospectiva

### O que funcionou

- Acionar o `legislacao` **antes** de implementar evitou codificar regra revogada (R-16, exposição 20).
- ADR-009 criada em vez de reescrever a ADR-002 preservou o histórico da decisão.

### O que melhorar

- **Ação única:** toda afirmação legal que entrar no backlog precisa citar o parâmetro `LEG-xxx`,
  para não voltar a "cravar" números.

## Pendências

1. **Etapa 2 — Fundação:** Electron + TypeScript, scripts, estrutura de pastas, lint, Vitest.
2. Git/GitHub: pendente por decisão do usuário (riscos R-12, R-13, R-15 continuam abertos).
3. Definir a UF da autoescola antes de fixar parâmetros estaduais (R-19).
