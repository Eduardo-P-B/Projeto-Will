# Architecture Decision Records

Cada ADR registra **contexto, decisão, alternativas consideradas e consequências** de uma escolha
que afeta a arquitetura. ADRs são imutáveis: quando uma decisão muda, cria-se uma nova ADR que
substitui a anterior, mantendo o histórico.

## Índice

| ADR | Título | Status | Data |
|---|---|---|---|
| [ADR-001](./ADR-001-stack-e-estrutura.md) | Stack e estrutura de pastas | Aceita | 2026-11-26 |
| [ADR-002](./ADR-002-modelo-de-dados-e-migrations.md) | Modelo de dados e estratégia de migrations | Aceita | 2026-11-26 |
| [ADR-003](./ADR-003-autenticacao-rbac.md) | Autenticação, hash de senha e RBAC | Aceita | 2026-11-26 |
| [ADR-004](./ADR-004-contratos-ipc.md) | Contratos IPC e isolamento renderer/main | Aceita | 2026-11-26 |
| [ADR-005](./ADR-005-integracoes-de-api.md) | As 4 integrações de API e seus propósitos | Aceita | 2026-11-26 |
| [ADR-006](./ADR-006-mcp.md) | MCP: o projeto precisa? | Aceita (não adotar) | 2026-11-26 |
| [ADR-007](./ADR-007-rag.md) | RAG: o projeto precisa? | Aceita (não adotar) | 2026-11-26 |
| [ADR-008](./ADR-008-lgpd.md) | LGPD e tratamento de dados pessoais | Aceita | 2026-11-26 |
| [ADR-009](./ADR-009-parametrizacao-legal.md) | Parametrização legal e tabelas de configuração | Aceita | 2026-11-26 |

## Template

```markdown
# ADR-XXX — Título

- **Status:** Proposta | Aceita | Substituída por ADR-YYY
- **Data:** AAAA-MM-DD
- **Decisores:** arquiteto (+ especialistas consultados)
- **Relacionados:** ADR-...

## Contexto
## Decisão
## Alternativas consideradas
## Consequências
## Critérios de verificação
```

## Quando criar uma ADR

- escolha de biblioteca ou tecnologia;
- mudança de contrato IPC ou de modelo de dados;
- decisão de segurança ou de tratamento de dados;
- qualquer desvio do roteiro de etapas descrito no AGENTS.md.
