# 05 — Registro de Riscos

> Etapa 0 — Descoberta. Última atualização: 2026-11-26.
> Escala: Probabilidade (P) e Impacto (I) de 1 a 5. Exposição = P × I.

## Riscos ativos

| ID | Risco | P | I | Exp. | Mitigação | Status |
|---|---|---|---|---|---|---|
| R-01 | Prazo "o mais rápido possível" com 155 pontos estimados para uma pessoa | 5 | 5 | 25 | Sprints de 2–3 dias; escopo cortável definido (US-22, US-28 podem sair); priorização por requisito obrigatório primeiro | Aberto |
| R-02 | Requisito da disciplina descoberto tarde (ex.: commits por etapa, MCP/RAG) | 2 | 5 | 10 | Matriz de rastreabilidade em `docs/01-requisitos.md` revisada a cada sprint | Mitigado |
| R-03 | API externa fora do ar ou sem internet durante a demonstração | 3 | 3 | 9 | Camada de integração com timeout, cache local e degradação com aviso; seeds com dados de exemplo | Aberto |
| R-04 | Limite de requisições ou mudança de contrato nas APIs públicas | 2 | 3 | 6 | Contratos isolados em gateways com DTO próprio; testes com mock | Aberto |
| R-05 | Complexidade do TypeScript `strict` + Electron atrasar a fundação | 3 | 4 | 12 | Etapa 2 dedicada só a build/estrutura antes de qualquer feature | Aberto |
| R-06 | Vazamento de dados sensíveis (CPF, CNH) em logs ou telas de terceiros | 3 | 5 | 15 | Mascaramento em logs, RBAC no main, minimização, ADR-008 (LGPD) | Aberto |
| R-07 | Regras de negócio implementadas na UI em vez do domínio | 3 | 4 | 12 | DoD exige teste de unidade do serviço; revisão de PR por camada | Aberto |
| R-08 | MySQL local com credenciais/porta divergentes entre ambientes | 2 | 3 | 6 | `.env` + `.env.example`; mensagem clara de erro de conexão no boot | Aberto |
| R-09 | Sobreposição de horário não detectada por fuso horário (UTC × local) | 3 | 4 | 12 | Conversão centralizada em um único utilitário; teste de unidade dedicado | Aberto |
| R-10 | Pré-requisito teórico modelado errado (carga horária × presença) | 3 | 4 | 12 | Resolvido pelo `legislacao`: gate = exame aprovado + Licença de Aprendizagem; parametrizado em `settings` (ADR-009) | Mitigado |
| R-11 | Dependência de CDN no Bootstrap quebrar uso offline | 2 | 3 | 6 | Bootstrap instalado via npm e empacotado localmente (RNF-03) | Mitigado por decisão |
| R-12 | Histórico de commits concentrado no fim do projeto | 3 | 5 | 15 | Branch e commits por etapa desde a Etapa 1; Conventional Commits | Aberto |
| R-13 | `willcotil` não aceitar o convite de colaborador a tempo | 2 | 5 | 10 | Enviar convite na Etapa 1 e registrar evidência no README | Aberto |
| R-14 | Escopo inflado (querer MCP, RAG, gateway de e-mail real) | 4 | 3 | 12 | ADR-006/ADR-007 com decisão "não usar" justificada; fora de escopo documentado | Mitigado |
| R-15 | Perda de trabalho por ausência de repositório remoto | 2 | 5 | 10 | Configurar Git + GitHub na Etapa 1, antes de qualquer código | Aberto |
| R-16 | Uso de números da **Res. 789/2020 revogada** (45 h, 20 h, 90%, 12 meses) em código, UI ou seeds | 4 | 5 | 20 | Piso federal em `federalFloor.ts`; busca no repositório no DoD; revisão com `docs/legislacao/` | Aberto |
| R-17 | RN-01 bloquear indevidamente adição de categoria e mudança C/D/E, que não têm etapa teórica | 3 | 3 | 9 | Regra quebrada por tipo de processo; teste de unidade específico (ADR-009) | Mitigado |
| R-18 | Apresentar os 15 alunos da RN-09 como limite legal federal | 3 | 2 | 6 | Documentar como regra do cliente; rótulo explícito na UI | Aberto |
| R-19 | UF do cliente desconhecida → parâmetros estaduais incorretos | 4 | 3 | 12 | Deixar UF como configuração obrigatória; marcar itens "A CONFIRMAR" como não editáveis até definição | Aberto |
| R-20 | Configuração de cliente afrouxar o piso federal de exigência legal | 3 | 5 | 15 | Agregação `max/min` + rejeição com `BUSINESS_RULE` + teste dedicado | Mitigado |
| R-21 | `vehicles.status` defasado quando uma manutenção agendada vence sem escrita nova | 3 | 3 | 9 | Agendamento consulta `listOpenByVehicle` por período (não a coluna); job diário de reconciliação previsto na Fase 4 | Aberto |

## Riscos encerrados

| ID | Risco | Motivo do encerramento |
|---|---|---|
| — | — | — |

## Revisão

Este registro é revisado no fim de cada sprint. Riscos com exposição ≥ 15 exigem ação na sprint
seguinte ou decisão explícita de aceite registrada na retrospectiva.
