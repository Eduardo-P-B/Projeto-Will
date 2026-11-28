# Sprint 00 — Descoberta

**Período:** 2026-11-26
**Objetivo:** transformar o briefing do cliente e o PDF da disciplina em base documental rastreável.
**Tipo:** sprint de descoberta, sem código.

## Planning

### Itens planejados

| Item | Entregável | Pontos |
|---|---|---|
| Visão, personas e escopo | `docs/00-visao.md` | — |
| Requisitos, RNs e matriz de rastreabilidade | `docs/01-requisitos.md` | — |
| Product backlog com Gherkin e DoR/DoD | `docs/02-backlog.md` | — |
| Registro de riscos | `docs/05-riscos.md` | — |
| Apresentação do projeto | `README.md` | — |

Story points: 0 (documentação de descoberta, não estimada).

### Decisões de cadência

- Trabalho **individual**; sprints de **2–3 dias**, uma por etapa do roteiro.
- Sem divisão de autoria de commits; histórico organizado por etapa.

## Review

### Entregue

- `README.md` — apresentação, stack, status dos 6 requisitos obrigatórios.
- `docs/00-visao.md` — problema, proposta de valor, 3 personas, escopo, fora de escopo, premissas, glossário, métricas.
- `docs/01-requisitos.md` — 21 RF, 10 RNF, 12 RNs com teste previsto, matriz de rastreabilidade, ambiguidades A-01..A-04.
- `docs/02-backlog.md` — 10 épicos, 35 histórias, 155 pontos, DoR/DoD, Gherkin.
- `docs/05-riscos.md` — 15 riscos com probabilidade, impacto e mitigação.
- `docs/04-sprints/sprint-00.md` — este registro.

### Não entregue (proposital)

- Nenhum arquivo em `src/`, `database/`, `package.json` ou `.git`.

## Retrospectiva

### O que funcionou

- Ler o PDF da disciplina **antes** de escrever o backlog evitou backlog genérico.
- Separar "fora de escopo" cedo reduziu o risco R-14.

### O que melhorar

- **Ação única:** a partir da Sprint 1, criar branch `feat/<etapa>` e commitar **ao fim de cada
  item de backlog**, não ao fim da sprint (mitiga R-12).

## Pendências e próximos passos

1. **Etapa 1 — Arquitetura:** camadas, contratos IPC, ADR-001..ADR-008 (incluindo MCP e RAG),
   criação do repositório no GitHub e convite a `willcotil`.
2. Resolver ambiguidade **A-01** (critério do pré-requisito teórico) com o agente `legislacao`.
3. Definir schema definitivo das 14 tabelas (entra na Etapa 1 e é implementado na Etapa 3).

## Riscos com ação na próxima sprint

| ID | Ação |
|---|---|
| R-12 | Criar repositório e commitar a Etapa 0 como primeiro commit |
| R-13 | Enviar convite para `willcotil` |
| R-10 | Consultar agente `legislacao` sobre pré-requisito teórico |
