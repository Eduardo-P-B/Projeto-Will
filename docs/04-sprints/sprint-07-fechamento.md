# Sprint 07 — Fechamento do projeto

Escopo entregue depois da Sprint 06: módulo teórico, APIs 2–4, notificações, avaliações, relatório,
calendário e parâmetros legais.

## Entregas

| Item | História | Observação |
|---|---|---|
| Turmas teóricas, matrículas, exames e Licença de Aprendizagem | US-16, US-20, US-36 | RN-09 com matrícula atômica (trava a turma e confere vagas na transação) |
| ViaCEP, FIPE e feriados | US-24, US-25, US-26 | Consumo só no main; consultas CEP/FIPE com botão nos formulários |
| Lembrete, remarcação e desempenho | US-27, US-28, US-30 | `NotificationScheduler` (ciclo de 5 min, idempotente por aula); log na tabela `notifications` |
| Relatório individual imprimível | US-29 | CSS de impressão; aluno vê só o próprio |
| Avaliação pós-aula | US-28/US-29 | Nível calculado a partir da nota (≥9, ≥7, ≥5, abaixo) |
| Calendário | US-22 | Aulas, turmas, manutenções e feriados |
| Parâmetros legais | US-37 | Piso federal somente leitura; histórico em `setting_history` |

## Decisões

- **Aprovação e tentativa do exame são calculadas no main.** O renderer envia só os acertos; `approved`, `attempt` e `approvedAt` nunca vêm de fora.
- **Exame e licença não são apagados quando há vínculo legal.** Licença é cancelada (exclusão lógica); exame só é excluído se nenhuma licença depende dele.
- **Parâmetros só endurecem.** Capacidade da turma é limitada a 15; o piso federal não é editável pela UI (ADR-009). Valores inválidos no banco caem no padrão em vez de afrouxar a regra.
- **Parâmetros consumidos pelo sistema:** `theory.class.maxStudents`, `scheduling.reminderHoursBefore` e `weather.rainProbabilityBlockMotorcycle`.
- **Notificações são efeito colateral.** Falha ao notificar nunca desfaz remarcação, avaliação ou agendamento.
- **Escopo de leitura no main.** Instrutor e aluno enxergam só os próprios registros; o filtro do renderer é sobrescrito.
- **Feriado em turma teórica:** bloqueia até o admin confirmar; calendário fora do ar apenas avisa.

## Limitações conhecidas

- Os testes e o typecheck foram executados em ambiente Linux sem MySQL e sem Electron. O SQL dos repositórios MySQL e as telas do renderer **não foram exercitados contra um banco real nem em janela Electron**; rode `npm run db:migrate`, `npm run db:seed` e `npm start` e percorra o roteiro abaixo.
- O processo de habilitação do aluno ainda é derivado da categoria desejada (limitação já documentada em `federalFloor.ts`).
- Aluno e instrutor não têm tela própria para turmas teóricas.
- O RN-07 remarca as aulas do período do agendamento tentado, não do dia inteiro.

## Roteiro de verificação manual

1. `npm run db:migrate && npm run db:seed && npm start`; entre como admin.
2. **Teoria e licenças:** registrar exame com 22 acertos para um aluno → aprovado; emitir a licença.
3. **Agenda:** agendar aula para esse aluno; tentar agendar de novo no mesmo horário → conflito.
4. **Turma:** criar turma com 15 vagas, matricular até lotar → a 16ª matrícula é recusada.
5. Concluir uma aula e avaliar → o aluno recebe a notificação de desempenho.
6. Entrar como aluno: Notificações e Relatório (botão Imprimir).
7. **Parâmetros:** tentar editar um item do piso federal (somente leitura) e colocar 16 na capacidade (recusado).
8. Desligar a rede e agendar aula de moto → pede confirmação; CEP e FIPE mostram aviso e mantêm o campo editável.
