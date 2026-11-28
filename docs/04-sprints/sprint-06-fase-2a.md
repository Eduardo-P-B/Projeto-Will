# Sprint 06 — Fase 2A: agendamento de aulas práticas

**Período:** 2026-11-27
**Objetivo:** fechar o caminho crítico do produto — agendar, remarcar, concluir e cancelar aulas práticas com RN-01..RN-10 aplicadas no processo principal e primeira das 4 integrações de API (clima).
**Tipo:** sprint de feature (Fase 2), aprovada pelo usuário em 2026-11-27.

## Planning

| Item | Entregável | Pontos |
|---|---|---|
| Adaptadores MySQL | `StudentRepository` (exame/licença), `InstructorRepository` (categorias), `VehicleRepository`, `PracticalLessonRepository` | 8 |
| Contrato de criação | `save`/`saveMany` devolvem registro com `id` gerado; ajuste em `SchedulePracticalLessonService` | 3 |
| Clima (API 1/4) | `OpenMeteoWeatherGateway` com timeout, cache de 30 min e fallback `unknown` (RN-08) | 5 |
| Casos de uso | `ScheduleLessonUseCase`, listagem, remarcação e mudança de status com histórico | 8 |
| IPC/RBAC | `lessons:list|get|schedule|reschedule|update-status` + preload tipado | 3 |
| Testes | Ajuste dos testes existentes + cobertura dos casos de uso | 3 |

**Agentes:** `backend` (adaptadores, gateway, casos de uso, IPC) → `frontend` (tela Agenda) → revisão do arquiteto. `mysql` não é necessário: o schema 011/012/015/016 e os vínculos de instrutor já existem.

## Decisões da fatia

- **Criação sem `id`**: o `AUTO_INCREMENT` passa a ser responsabilidade do repositório; o caso de uso recebe o registro persistido.
- **Categoria**: DTO envia `categoryId`; a resolução para `CategoryCode` fica na camada de aplicação (`ScheduleLessonUseCase`), nunca no handler IPC.
- **Processo de habilitação**: derivado de `students.desired_category_id` (A/B/AB → primeira habilitação; C/D/E → mudança; ACC → ACC). `NULL` cai em `FIRST_HABILITATION_B` com limitação documentada; campo próprio entra na Etapa 1B.
- **Pré-requisitos (RN-01)**: `EXISTS` em `theory_exams.approved` e em `learning_licenses` com `status='issued'` e validade vigente.
- **Disponibilidade (RN-04/RN-10)**: consulta por período (`listOpenByVehicle`), não a coluna `vehicles.status` isolada — mitiga R-21.
- **Conflitos (RN-05)**: sobreposição de intervalo ignorando `cancelled`/`rescheduled` e a própria aula em remarcação.
- **Clima (RN-06/RN-07/RN-08)**: Open-Meteo, `timezone=UTC`, mapeamento WMO → `WeatherCondition`; falha de rede degrada para `unknown` com aviso, sem bloquear o agendamento.
- **Histórico**: toda transição de status grava `lesson_status_history` na mesma transação da aula.

## Review

_Pendente do relatório do backend e da validação no runtime._

## Retrospectiva

_Pendente._

## Fechamento

Concluída após a retomada do desenvolvimento (o trabalho anterior havia parado nas interfaces, validadores e canais IPC):

- Repositórios MySQL de aluno, instrutor, veículo e aula prática. O de aula usa transação, trava de linhas (`FOR UPDATE`) e recheca sobreposição para impedir *double booking* concorrente; toda mudança grava `lesson_status_history`.
- `OpenMeteoWeatherGateway` (API 1/4) com mapeamento WMO, cache e degradação para `unknown`.
- `PracticalLessonService` (listar, consultar, agendar, remarcar, mudar status) com RBAC de leitura por registro e transições válidas.
- Regra do ADR-005: sem previsão, aula de moto exige confirmação explícita.
- Instrutor inativo não recebe aulas; duração de 30 min a 4 h; não agenda no passado.
- IPC `lessons:*`, preload tipado e tela **Agenda**.

Decisões fora do escopo original da sprint estão em `docs/04-sprints/sprint-07-fechamento.md`.
