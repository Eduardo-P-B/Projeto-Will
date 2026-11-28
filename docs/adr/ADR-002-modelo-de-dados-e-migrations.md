# ADR-002 — Modelo de dados e estratégia de migrations

- **Status:** Aceita — **atualizada por [ADR-009](./ADR-009-parametrizacao-legal.md)** (14 → 18 tabelas)
- **Data:** 2026-11-26
- **Decisores:** arquiteto
- **Relacionados:** ADR-001, ADR-008

## Contexto

A disciplina exige **no mínimo 6 tabelas relacionadas com FKs reais** e **CRUD para todas as
entidades**. O cliente lista 6 entidades (aluno, instrutor, veículo, aula prática, aula teórica,
manutenção), mas o sistema precisa também de autenticação por perfil, histórico de status,
notificações e desempenho (RN-12).

## Decisão

Adotar **14 tabelas** com integridade referencial explícita:

| # | Tabela | Papel | FKs principais |
|---|---|---|---|
| 1 | `roles` | perfis (admin, instructor, student) | — |
| 2 | `users` | credenciais e vínculo com perfil | `role_id → roles` |
| 3 | `students` | aluno | `user_id → users` |
| 4 | `instructors` | instrutor | `user_id → users` |
| 5 | `categories` | carro, moto, caminhão | — |
| 6 | `instructor_categories` | N:N instrutor × categoria | `instructor_id`, `category_id` |
| 7 | `vehicles` | veículo | `category_id → categories` |
| 8 | `maintenances` | manutenção preventiva/corretiva | `vehicle_id → vehicles` |
| 9 | `theory_classes` | turma teórica | `instructor_id → instructors` |
| 10 | `theory_enrollments` | N:N turma × aluno | `theory_class_id`, `student_id` |
| 11 | `practical_lessons` | aula prática individual | `student_id`, `instructor_id`, `vehicle_id` |
| 12 | `lesson_status_history` | auditoria de status da aula | `practical_lesson_id` |
| 13 | `notifications` | log de notificações | `student_id`, `user_id` |
| 14 | `student_evaluations` | desempenho e observações (RN-12) | `student_id`, `practical_lesson_id` |

**Regras de modelagem**

- `practical_lessons` guarda `start_at` e `end_at` em UTC; conflito é verificado por sobreposição
  de intervalo, com índice composto `(instructor_id, start_at)` e `(vehicle_id, start_at)`.
- `vehicles.status` (`available`, `maintenance`, `inactive`) é derivado também de manutenções
  abertas (RN-10), com constraint e verificação no serviço.
- Exclusão de aluno/instrutor/veículo é **soft delete** (`deleted_at`), preservando histórico.
- Enums de domínio são `ENUM` no MySQL apenas quando o conjunto é estável (status, categoria);
  caso contrário, tabela de referência.
- Dinheiro em `DECIMAL(10,2)`; nada de `FLOAT`.
- Todo `created_at`/`updated_at` em `DATETIME` UTC.

**Migrations**

- Arquivos SQL puros, numerados `001_...sql`, ordem lexicográfica.
- Runner próprio aplica cada arquivo em transação e registra em `schema_migrations`
  (`version`, `checksum`, `applied_at`).
- Checksum divergente de migration já aplicada → erro explícito, sem reaplicação silenciosa.
- Seeds idempotentes via `INSERT ... ON DUPLICATE KEY UPDATE`, em `database/seeds/`.

## Alternativas consideradas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| ORM (Prisma/TypeORM) | produtividade | esconde SQL, dificulta ensinar o modelo, gera código fora de TS puro | rejeitada |
| Apenas as 6 entidades do cliente | menos trabalho | sem auth, sem histórico, sem notificações → requisitos da disciplina não atendidos | rejeitada |
| `user_id` direto em `practical_lessons` sem `students` | menos joins | mistura credencial com dado pessoal e dificulta LGPD | rejeitada |
| Soft delete em todas as tabelas | histórico completo | complexidade desnecessária em tabelas de referência | rejeitada (só nas entidades principais) |
| Migration automática por diff de schema | rápido | imprevisível e difícil de auditar na apresentação | rejeitada |

## Consequências

**Positivas**

- Requisito de 6+ tabelas atendido com folga e relacionamentos reais.
- Histórico preservado (status e avaliações) para RN-12.
- SQL explícito e auditável na apresentação.

**Negativas / custos**

- 14 tabelas exigem DER e dicionário de dados bem mantidos.
- Regras de exclusão lógica precisam ser lembradas em todas as consultas.
- Runner próprio é código a testar.

## Critérios de verificação

- `npm run db:migrate` aplica tudo em banco vazio e é idempotente na segunda execução.
- Todas as FKs têm `ON DELETE`/`ON UPDATE` declarados.
- Consulta de conflito usa índice composto (verificado com `EXPLAIN`).
