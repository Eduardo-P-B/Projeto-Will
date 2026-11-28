# 01 — Requisitos e Rastreabilidade

> Etapa 0 — Descoberta. Última atualização: 2026-11-26.
> Fontes: `Projeto.md` (cliente fictício) e `requisitos-projeto-final.pdf` (disciplina DAD).

## 1. Requisitos funcionais

| ID | Requisito | Origem | Etapa |
|---|---|---|---|
| RF-01 | Autenticar usuário com e-mail e senha, com hash Argon2id e sessão local | Cliente (perfis) | 5 |
| RF-02 | Aplicar RBAC no processo principal: administrador, instrutor e aluno | Cliente + disciplina (segurança) | 5 |
| RF-03 | CRUD de alunos (dados pessoais, contato, documentos, categoria desejada) | Cliente | 6 |
| RF-04 | CRUD de instrutores com lista de categorias que pode ensinar | Cliente | 6 |
| RF-05 | CRUD de veículos (tipo, placa, status, histórico de manutenção) | Cliente | 6 |
| RF-06 | CRUD de turmas teóricas com matrícula de alunos e limite de 15 | Cliente | 6 |
| RF-07 | CRUD de aulas práticas (data, hora, tipo de veículo, status) | Cliente | 6 |
| RF-08 | CRUD de manutenções (data, descrição, status) com reflexo na disponibilidade | Cliente | 6 |
| RF-09 | CRUD de usuários e associação a perfil | Cliente (perfis) | 6 |
| RF-10 | Impedir agendamento de prática sem pré-requisito teórico cumprido | Cliente (RN-01) | 7 |
| RF-11 | Impedir conflito de horário de instrutor e de veículo | Cliente (RN-05) | 7 |
| RF-12 | Consultar previsão do tempo para a data/local da aula | Cliente (RN-08) | 8 |
| RF-13 | Bloquear aula de moto com chuva e remarcar todas as aulas em risco de alagamento | Cliente (RN-06/07) | 8 |
| RF-14 | Notificar automaticamente 1 dia antes da aula agendada | Cliente (RN-11) | 9 |
| RF-15 | Gerar notificação personalizada conforme desempenho do aluno | Cliente | 9 |
| RF-16 | Emitir relatório individual por aluno | Cliente (RN-12) | 9 |
| RF-17 | Registrar log de notificações enviadas | Cliente (RNF) | 9 |
| RF-18 | Consultar feriados nacionais e sinalizar no calendário de aulas | Disciplina (4 APIs) | 8 |
| RF-19 | Autopreencher endereço a partir do CEP no cadastro de aluno | Disciplina (4 APIs) | 8 |
| RF-20 | Consultar valor FIPE de referência do veículo | Disciplina (4 APIs) | 8 |
| RF-21 | Exibir agenda do dia e indicadores no painel inicial | Cliente (operação) | 9 |
| RF-22 | Registrar aprovação no exame teórico (nota, tentativas, data) e emissão da Licença de Aprendizagem | Legislação (RN-01) | 6 |
| RF-23 | Manter parâmetros legais configuráveis por UF e por cliente, com piso federal não editável | Legislação (A-01) | 6 |

## 2. Requisitos não funcionais

| ID | Requisito | Verificação |
|---|---|---|
| RNF-01 | Todo o código de lógica em TypeScript com `strict: true`, sem `any` implícito | `tsc --noEmit` no CI local |
| RNF-02 | Nenhum arquivo `.js` de lógica da aplicação no repositório | checagem de build + revisão |
| RNF-03 | Funcionar offline após instalado (Bootstrap e fontes locais, sem CDN) | teste manual com rede desligada |
| RNF-04 | Consultas locais abaixo de 500 ms com seeds de demonstração | medição manual |
| RNF-05 | Mensagens de erro e interface em pt-BR | revisão de telas |
| RNF-06 | Datas/horas em UTC no banco, exibição em `America/Sao_Paulo` | teste de unidade de conversão |
| RNF-07 | Valores monetários em `DECIMAL`, nunca `float` | revisão de schema |
| RNF-08 | Formulários acessíveis: `label` associado, navegação por teclado, contraste | revisão de telas |
| RNF-09 | Logs sem dados sensíveis (CPF, CNH, telefone mascarados) | revisão de código + teste |
| RNF-10 | CSP restritiva no renderer; sem conteúdo remoto arbitrário | revisão do `BrowserWindow` |

## 3. Regras de negócio (RN-01..RN-12)

| ID | Regra | Origem | Teste previsto (unidade) |
|---|---|---|---|
| RN-01 | Aula teórica é pré-requisito para aula prática; impedir agendamento sem requisito cumprido. Detalhamento legal em §3.1: na primeira habilitação A/B exige **exame teórico aprovado + Licença de Aprendizagem**; adição e mudança C/D/E não são bloqueadas | Cliente / AGENTS / Res. 1.020/2025 | `theory-prerequisite.rule.test.ts` |
| RN-02 | Aula prática é individual: 1 aluno, 1 instrutor, 1 veículo | Cliente | `practical-lesson.entity.test.ts` |
| RN-03 | Instrutor só pode ser alocado em categoria que está habilitado a ensinar | Cliente | `instructor-category.rule.test.ts` |
| RN-04 | Veículo só pode ser agendado se estiver disponível (não em manutenção) | Cliente | `vehicle-availability.rule.test.ts` |
| RN-05 | Múltiplas aulas no mesmo dia, sem conflito de horário de instrutor ou veículo | Cliente | `schedule-conflict.rule.test.ts` |
| RN-06 | Aula de moto não pode ocorrer em caso de chuva | Cliente | `weather-moto.rule.test.ts` |
| RN-07 | Chuva forte com risco de alagamento remarca todas as aulas | Cliente | `weather-flood.rule.test.ts` |
| RN-08 | O sistema consulta previsão do tempo para validar RN-06 e RN-07 | Cliente | `weather-gateway.test.ts` |
| RN-09 | Turma teórica tem capacidade máxima de 15 alunos | Cliente | `theory-class-capacity.rule.test.ts` |
| RN-10 | Manutenção reflete automaticamente na disponibilidade do veículo | Cliente | `maintenance-availability.rule.test.ts` |
| RN-11 | Notificação automática 1 dia antes da aula agendada | Cliente | `lesson-reminder.scheduler.test.ts` |
| RN-12 | Relatório individual por aluno: práticas, teóricas, desempenho e observações | Cliente | `student-report.service.test.ts` |

### 3.1 Detalhamento legal da RN-01 (resolve a A-01)

Base: `docs/legislacao/00-base-legal-pre-requisitos.md` e
`docs/legislacao/01-parametros-configuraveis.md`. Norma vigente: **Res. CONTRAN 1.020/2025**.

| Tipo de processo | Gate aplicado |
|---|---|
| **Primeira habilitação A/B** | `theoryExamApproved === true` **E** `learningLicenseIssued === true` |
| **Adição de categoria A/B** | Sem etapa teórica; exige apenas Licença de Aprendizagem (art. 63) |
| **Mudança C/D/E** | Sem etapa teórica; exige curso especializado prático de 10 h (art. 57) |
| **ACC** | Aulas práticas dispensadas; exame de direção após aprovação teórica |

**O que o sistema NÃO pode usar como gate legal:** carga horária teórica mínima (inexistente
federalmente — art. 21 e Portaria SENATRAN 923/2025), frequência de 90% (norma revogada) e
"curso concluído" isolado. Conclusão de curso teórico é **regra do cliente** e pode ser exigida
**em adição** ao gate legal, nunca no lugar dele.

Números da revogada Res. 789/2020 (45 h, 20 h, 90%, 12 meses) não podem existir como constante,
texto de interface ou seed. Ver risco **R-16**.

Parâmetros efetivos são lidos de `settings` com precedência
`max(federal, estadual, cliente)` — o ente inferior só endurece. Ver
[ADR-009](./adr/ADR-009-parametrizacao-legal.md).

## 4. Matriz de rastreabilidade — requisitos obrigatórios da disciplina

| Requisito do PDF | Onde é atendido | Evidência prevista | Status |
|---|---|---|---|
| 6+ tabelas relacionadas com FKs reais | Etapa 3 — `database/migrations` | 18 migrations com FKs; `database/docs/DER.md`; `npm run db:migrate` e `db:seed` exit 0 | Atendido |
| CRUD completo de todas as entidades | Etapa 6 — telas + serviços + repositórios | Usuários, alunos, instrutores, veículos, categorias e manutenções com CRUD backend + UI; demais entidades pendentes | Parcial |
| 4 consumos de API distintos com propósito real | Etapa 8 — `infrastructure/external` | Open-Meteo (RN-06/07), ViaCEP (cadastro), FIPE (veículo), Feriados (calendário) — ADR-005 | Pendente |
| Segurança justificada | Etapas 5, 10 — ADR-003 e ADR-008 | Argon2id `hash-wasm` (PHC), RBAC no main, CSP/sandbox, validação no main, queries parametrizadas, LGPD em ADR | Parcial |
| POO / classes | Etapa 4 — `src/main/domain` e `application` | Entidades, value objects, serviços e repositórios como classes com injeção de dependência; 77 testes | Em andamento |
| Electron + TypeScript, sem `.js` de lógica | Etapa 2 — `tsconfig`, build | `strict: true`, build via `tsc`/esbuild, nenhum `.js` de aplicação versionado | Atendido na base |
| Avaliar MCP | Etapa 1 — ADR-006 | Decisão registrada: **não adotar**, com análise e gatilho de revisão | Decidido |
| Avaliar RAG | Etapa 1 — ADR-007 | Decisão registrada: **não adotar**, com análise e gatilho de revisão | Decidido |
| `willcotil` colaborador desde o início | Etapa 1 — setup do repositório | Convite aceito + print/registro no README | Pendente |
| Commits por etapa e por integrante | Todas as etapas | Histórico em Conventional Commits, uma branch `feat/...` por etapa | Em andamento |

## 5. Mapa PDF da disciplina → documentos do projeto

| Exigência do PDF | Documento que cobre |
|---|---|
| Levantar requisitos | `docs/01-requisitos.md` (este) |
| Projetar antes de codar | `docs/03-arquitetura.md` + `docs/adr/` (Etapa 1) |
| Segurança justificada | ADR-003 (auth/RBAC) e ADR-008 (LGPD) |
| Avaliar MCP | ADR-006 |
| Avaliar RAG | ADR-007 |
| Entrega no GitHub com histórico | `docs/04-sprints/` + Conventional Commits |

## 6. Ambiguidades registradas

| # | Dúvida | Decisão provisória | Prazo para resolver |
|---|---|---|---|
| A-01 | "Pré-requisito teórico" = carga horária total ou presença em N aulas? | **RESOLVIDA** pelo agente `legislacao`: na primeira habilitação A/B o gate é **exame teórico aprovado (20/30) + Licença de Aprendizagem**; carga horária e presença são políticas do cliente. Detalhes em §3.1 e `docs/legislacao/` | Resolvida (2026-11-26) |
| A-02 | Aluno pode agendar sozinho? | **Não** no MVP; apenas administrador agenda | Etapa 6 |
| A-03 | Notificação "enviada" = e-mail real ou registro interno? | Registro interno + tela de notificações (sem gateway externo) | Etapa 9 |
| A-04 | Aula remarcada por chuva gera nova data automática ou fica pendente de remarcação? | Fica **pendente de remarcação** com status `rescheduled`, decisão registrada em `docs/03-arquitetura.md` e no backlog | Etapa 8 |
