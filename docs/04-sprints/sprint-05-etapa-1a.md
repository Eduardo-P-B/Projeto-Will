# Sprint 05 — Etapa 1A: categorias, seletores e manutenções

**Período:** 2026-11-27
**Objetivo:** eliminar os IDs crus dos formulários e entregar o CRUD de manutenções com RN-10, preparando a base para o agendamento.
**Tipo:** sprint de feature (primeira fatia da Fase 1), aprovada pelo usuário em 2026-11-27.

## Planning

| Item | Entregável | Pontos |
|---|---|---|
| Categorias | `categories:list/create/update/delete` (delete = desativar) + página administrativa | 5 |
| Manutenções | `maintenances:list/get/create/update/cancel` + RN-10 por período + página administrativa | 8 |
| Seletores | Categoria em aluno/veículo, usuário em aluno/instrutor, categorias múltiplas em instrutor | 5 |
| Rotas/nav | `#/admin/categorias` e `#/admin/manutencoes` | 1 |
| Testes | Serviços de categorias e manutenções (32 testes novos) | 2 |

**Agentes:** `backend` (contratos + serviços + IPC + repositórios) e `frontend` (telas + seletores). `mysql` não foi necessário (tabelas 003 e 008 já existiam).

## Review

### Entregue — backend

- 9 canais IPC: `categories:list|create|update|delete` e `maintenances:list|get|create|update|cancel` (sem delete físico).
- `CategoryAdminService`: código validado contra `CategoryCode` e imutável; duplicidade → `CONFLICT`; desativação idempotente.
- `MaintenanceAdminService`: validação de período/custo/enums, transições de status, cancelamento lógico e sincronização transacional de `vehicles.status`.
- `MaintenanceAvailabilityPolicy`: disponibilidade por período (`startAt <= at < endAt`; `endAt` nulo = aberto), nunca reativa veículo `inactive`.
- `MySqlCategoryAdminRepository` e `MySqlMaintenanceAdminRepository` com queries parametrizadas e transações.
- DTOs e preload tipados; RBAC no main (admin para escrita; `categories:list` para qualquer sessão).

### Entregue — frontend

- `CategoriesPage`: listagem com busca, criação (código imutável), edição (inclui reativar) e desativação com confirmação.
- `MaintenancesPage`: filtros por veículo/status, paginação, criação/edição, ações Iniciar/Concluir/Cancelar; custo normalizado para decimal e datas em `datetime-local` convertidas para ISO.
- Seletores: `VehiclesPage` (categoria), `InstructorsPage` (usuário + checkboxes de categorias), `StudentsPage` (categoria desejada + usuário vinculado).
- Rotas e navegação administrativa; helpers em `components/ui.ts` (`formatMoney`, `parseMoneyInput`, conversão de datas, `collectPaged`).

### Evidências

| Verificação | Resultado |
|---|---|
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npm test` | 27 arquivos, **109 testes** (77 + 32 novos) |
| `npm run build` | exit 0 |
| UI via CDP | Categorias: 7 linhas; Manutenções: 2 linhas; formulários sem “ID de…” |
| Seletores via CDP | Veículo: 7 categorias + placeholder; Manutenção: veículo/tipo/descrição/início/fim/custo/observações presentes |
| Console do renderer | sem erros ou warnings |

### Causa/risco registrado

- `vehicles.status` é um retrato do instante; sem job periódico pode ficar defasado quando uma manutenção agendada vence. Mitigação: o agendamento consulta por período (`listOpenByVehicle`) e a reconciliação diária entra na Fase 4 (R-21).

## Retrospectiva

**Funcionou:** congelar os contratos no backend antes do frontend evitou retrabalho; validar a UI via CDP pegou detalhes que o build não pega.

**Melhoria acionável:** incluir no handoff do frontend o `id` exato dos campos gerados, para acelerar a verificação automatizada da UI.

## Pendências para a próxima fatia

- Etapa 1B: turmas teóricas + matrículas (RN-09) + exames teóricos + licenças de aprendizagem.
- Fase 2: agendamento de aulas práticas (RN-01..RN-08) + CRUD de aulas.
- Fase 3: 4 integrações de API.
- Fase 4: notificações, relatórios e job de reconciliação de manutenções.
- Fase 5: hardening (lockout, máscara, validação central, settings).
- Fase 6: git/GitHub e `willcotil`.
