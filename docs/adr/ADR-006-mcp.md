# ADR-006 — MCP: o projeto precisa?

- **Status:** Aceita
- **Data:** 2026-11-26
- **Decisores:** arquiteto
- **Relacionados:** ADR-007

## Contexto

O PDF da disciplina pede que o grupo **avalie, já na fase de arquitetura**, se o projeto precisa de
**MCP (Model Context Protocol)** — ou seja, se é necessário conectar a aplicação a algum serviço ou
aplicação externa específica por meio de um servidor MCP.

MCP, na prática, é um protocolo para que um **cliente de IA** acesse ferramentas e dados de forma
padronizada. Ele faz sentido quando existe um agente de IA em tempo de execução que precisa operar
sistemas externos.

## Análise

| Pergunta | Resposta |
|---|---|
| O sistema executa um agente de IA em runtime? | **Não.** É um app desktop CRUD com regras determinísticas. |
| Existe serviço externo que precise ser operado por IA? | **Não.** As 4 integrações são HTTP diretas e determinísticas. |
| Um LLM precisa tomar decisões dentro do fluxo? | **Não.** RN-01..RN-12 são regras fechadas, auditáveis e testáveis. |
| MCP agregaria valor ao usuário final? | **Não** no MVP. |
| MCP ajuda no desenvolvimento? | Poderia (ex.: servidor MCP de MySQL para inspeção), mas é ferramenta de produtividade do desenvolvedor, não requisito do produto. |

## Decisão

**Não adotar MCP na aplicação.**

A avaliação está registrada e justificada; a ausência é uma decisão consciente, não um esquecimento.
O uso de agentes especializados (backend, frontend, mysql, legislacao) já cobre a recomendação de
"usar IA para arquitetar antes de codar".

## Alternativas consideradas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| Servidor MCP próprio expondo o domínio da autoescola | demonstraria domínio do tema | adiciona superfície e complexidade sem usuário de IA no runtime | rejeitada |
| MCP de MySQL apenas em desenvolvimento | inspeção rápida do banco | não é parte da entrega; ferramenta local opcional | aceitável como uso pessoal, fora do escopo |
| MCP para integrar com agenda/calendário externo | integração real | nenhum requisito pede sincronização com Google Calendar | rejeitada |

## Consequências

**Positivas**

- Menos superfície de ataque e menos dependências.
- Arquitetura permanece determinística e testável.

**Negativas / custos**

- Nenhum custo técnico relevante.
- Se surgir requisito de assistente de IA no futuro, será necessário um ADR de revisão.

## Gatilho de revisão

Reavaliar se aparecer qualquer um destes: (a) requisito de assistente conversacional no app;
(b) necessidade de operar um sistema externo (ex.: ERP da autoescola) por IA; (c) exigência
explícita do professor de demonstrar MCP em funcionamento.
