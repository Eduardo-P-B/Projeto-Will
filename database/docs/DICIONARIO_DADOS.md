# Dicionário de Dados — Sistema de Autoescola

> Etapa 3. Convenções: nomes em `snake_case`, tabelas no plural, FKs `<tabela>_id`, índices `idx_<tabela>_...`, constraints `fk_`, `uq_`, `chk_`. Datas/horas em UTC (`DATETIME(3)`), dinheiro em `DECIMAL(10,2)`.

## 1. roles
Perfis de acesso (RBAC).

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| code | VARCHAR(32) | Não | — | Código estável do perfil | UK `uq_roles_code`; CHECK admin/instructor/student |
| name | VARCHAR(80) | Não | — | Nome exibível | — |
| description | VARCHAR(255) | Sim | NULL | Descrição | — |
| created_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Criação UTC | — |
| updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Atualização UTC | ON UPDATE |

## 2. users
Usuários autenticáveis.

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| role_id | BIGINT UNSIGNED | Não | — | Perfil | FK `roles.id` RESTRICT/CASCADE |
| name | VARCHAR(120) | Não | — | Nome | — |
| email | VARCHAR(255) | Não | — | E-mail de login | UK `uq_users_email` |
| password_hash | VARCHAR(255) | Não | — | Hash da senha | Nunca texto puro |
| is_active | TINYINT(1) | Não | 1 | Ativo | CHECK 0/1 |
| last_login_at | DATETIME(3) | Sim | NULL | Último login | — |
| deleted_at | DATETIME(3) | Sim | NULL | Exclusão lógica | — |
| created_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Criação UTC | — |
| updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Atualização UTC | — |

Índices: `idx_users_role_id`, `idx_users_is_active`, `idx_users_deleted_at`.

## 3. categories
Categorias de habilitação/veículo.

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| code | VARCHAR(10) | Não | — | Código A/B/C/D/E/AB/ACC | UK `uq_categories_code` |
| name | VARCHAR(80) | Não | — | Nome | — |
| description | VARCHAR(255) | Sim | NULL | Descrição | — |
| is_active | TINYINT(1) | Não | 1 | Ativa | CHECK 0/1 |
| created_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Criação UTC | — |
| updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Atualização UTC | — |

## 4. students
Cadastro de alunos.

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| user_id | BIGINT UNSIGNED | Sim | NULL | Usuário vinculado | FK `users.id`, UK `uq_students_user_id` |
| full_name | VARCHAR(120) | Não | — | Nome completo | — |
| cpf | CHAR(11) | Não | — | CPF (dígitos) | UK `uq_students_cpf`; dado pessoal |
| birth_date | DATE | Sim | NULL | Nascimento | — |
| email | VARCHAR(255) | Sim | NULL | E-mail | — |
| phone | VARCHAR(20) | Sim | NULL | Telefone | — |
| cep | CHAR(8) | Sim | NULL | CEP | — |
| street | VARCHAR(120) | Sim | NULL | Logradouro | — |
| number | VARCHAR(20) | Sim | NULL | Número | — |
| complement | VARCHAR(80) | Sim | NULL | Complemento | — |
| neighborhood | VARCHAR(80) | Sim | NULL | Bairro | — |
| city | VARCHAR(80) | Sim | NULL | Cidade | — |
| state | CHAR(2) | Sim | NULL | UF | Não inferir UF do cliente (R-19) |
| desired_category_id | BIGINT UNSIGNED | Sim | NULL | Categoria desejada | FK `categories.id` |
| status | ENUM(...) | Não | active | active/inactive/completed/cancelled | — |
| notes | TEXT | Sim | NULL | Observações | — |
| deleted_at | DATETIME(3) | Sim | NULL | Exclusão lógica | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

Índices: `idx_students_status`, `idx_students_deleted_at`, `idx_students_desired_category_id`, `idx_students_full_name`.

## 5. instructors
Cadastro de instrutores.

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| user_id | BIGINT UNSIGNED | Não | — | Usuário vinculado | FK `users.id`, UK |
| full_name | VARCHAR(120) | Não | — | Nome | — |
| cpf | CHAR(11) | Não | — | CPF | UK |
| cnh_number | VARCHAR(20) | Não | — | CNH | UK; dado pessoal |
| cnh_category | VARCHAR(10) | Não | — | Categoria CNH | Validação fina no domínio |
| hire_date | DATE | Sim | NULL | Admissão | — |
| phone | VARCHAR(20) | Sim | NULL | Telefone | — |
| is_active | TINYINT(1) | Não | 1 | Ativo | CHECK 0/1 |
| deleted_at | DATETIME(3) | Sim | NULL | Exclusão lógica | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

## 6. instructor_categories
Habilitação N:N instrutor × categoria (RN-03).

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| instructor_id | BIGINT UNSIGNED | Não | — | Instrutor | FK `instructors.id` |
| category_id | BIGINT UNSIGNED | Não | — | Categoria | FK `categories.id` |
| authorized_at | DATE | Sim | NULL | Data autorização | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

UK `uq_instructor_categories (instructor_id, category_id)`.

## 7. vehicles
Veículos da autoescola.

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| category_id | BIGINT UNSIGNED | Não | — | Categoria | FK `categories.id` |
| plate | VARCHAR(10) | Não | — | Placa | UK `uq_vehicles_plate` |
| brand | VARCHAR(80) | Não | — | Marca | — |
| model | VARCHAR(80) | Não | — | Modelo | — |
| model_year | SMALLINT UNSIGNED | Não | — | Ano | CHECK 1900-2100 |
| color | VARCHAR(40) | Sim | NULL | Cor | — |
| status | ENUM(...) | Não | available | available/maintenance/inactive | RN-04/RN-10 |
| fipe_code | VARCHAR(20) | Sim | NULL | Código FIPE | Integração |
| fipe_value | DECIMAL(10,2) | Sim | NULL | Valor referência | CHECK >=0 |
| deleted_at | DATETIME(3) | Sim | NULL | Exclusão lógica | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

## 8. maintenances
Manutenções de veículos (RN-10).

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| vehicle_id | BIGINT UNSIGNED | Não | — | Veículo | FK `vehicles.id` |
| type | ENUM(...) | Não | — | preventive/corrective/inspection | — |
| description | TEXT | Não | — | Descrição | — |
| status | ENUM(...) | Não | scheduled | scheduled/in_progress/completed/cancelled | — |
| start_at | DATETIME(3) | Não | — | Início UTC | — |
| end_at | DATETIME(3) | Sim | NULL | Fim UTC | CHECK end_at>=start_at |
| cost | DECIMAL(10,2) | Sim | NULL | Custo | CHECK >=0 |
| notes | TEXT | Sim | NULL | Observações | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

Índices: `idx_maintenances_vehicle_id_status`, `idx_maintenances_vehicle_period`, `idx_maintenances_start_at`.

## 9. theory_classes
Turmas teóricas (RN-09).

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| instructor_id | BIGINT UNSIGNED | Não | — | Instrutor | FK `instructors.id` |
| subject | VARCHAR(120) | Não | — | Tema | — |
| start_at/end_at | DATETIME(3) | Não | — | Período UTC | CHECK end_at>start_at |
| capacity | SMALLINT UNSIGNED | Não | 15 | Capacidade | RN-09; CHECK >0 |
| status | ENUM(...) | Não | scheduled | scheduled/in_progress/completed/cancelled | — |
| location | VARCHAR(120) | Sim | NULL | Local | — |
| notes | TEXT | Sim | NULL | Observações | — |
| deleted_at | DATETIME(3) | Sim | NULL | Exclusão lógica | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

Índices: `idx_theory_classes_instructor_start`, `idx_theory_classes_status_start`.

## 10. theory_enrollments
Matrícula aluno × turma teórica.

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| theory_class_id | BIGINT UNSIGNED | Não | — | Turma | FK `theory_classes.id` |
| student_id | BIGINT UNSIGNED | Não | — | Aluno | FK `students.id` |
| attendance_status | ENUM(...) | Não | enrolled | enrolled/present/absent/cancelled | — |
| grade | DECIMAL(5,2) | Sim | NULL | Nota pedagógica interna | CHECK 0-100; não é exame legal |
| notes | TEXT | Sim | NULL | Observações | — |
| enrolled_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Matrícula | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

UK `uq_theory_enrollments_class_student`.

## 11. practical_lessons
Aulas práticas individuais (RN-01..RN-08).

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| student_id | BIGINT UNSIGNED | Não | — | Aluno | FK `students.id` |
| instructor_id | BIGINT UNSIGNED | Não | — | Instrutor | FK `instructors.id` |
| vehicle_id | BIGINT UNSIGNED | Não | — | Veículo | FK `vehicles.id` |
| category_id | BIGINT UNSIGNED | Não | — | Categoria da aula | FK `categories.id` |
| start_at/end_at | DATETIME(3) | Não | — | Período UTC | CHECK end_at>start_at |
| status | ENUM(...) | Não | scheduled | scheduled/in_progress/completed/cancelled/rescheduled | — |
| weather_condition | VARCHAR(80) | Sim | NULL | Resumo clima | RN-06..08 |
| weather_rain_probability | DECIMAL(5,2) | Sim | NULL | Probabilidade chuva | CHECK 0-100 |
| is_flood_risk | TINYINT(1) | Não | 0 | Risco alagamento | CHECK 0/1 |
| rescheduled_from_id | BIGINT UNSIGNED | Sim | NULL | Aula original | FK `practical_lessons.id` SET NULL |
| notes | TEXT | Sim | NULL | Observações | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

Índices de conflito/consulta: `idx_practical_lessons_student_start`, `idx_practical_lessons_instructor_start`, `idx_practical_lessons_vehicle_start`, `idx_practical_lessons_status_start`.

## 12. lesson_status_history
Auditoria de status de aula prática.

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| practical_lesson_id | BIGINT UNSIGNED | Não | — | Aula | FK `practical_lessons.id` |
| previous_status | ENUM(...) | Sim | NULL | Status anterior | — |
| new_status | ENUM(...) | Não | — | Novo status | — |
| reason | VARCHAR(255) | Sim | NULL | Motivo | — |
| changed_by_user_id | BIGINT UNSIGNED | Sim | NULL | Usuário | FK `users.id` SET NULL |
| changed_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Quando mudou | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

## 13. notifications
Notificações/log de envio (RN-11).

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| student_id | BIGINT UNSIGNED | Sim | NULL | Aluno | FK `students.id` SET NULL |
| user_id | BIGINT UNSIGNED | Sim | NULL | Usuário | FK `users.id` SET NULL |
| practical_lesson_id | BIGINT UNSIGNED | Sim | NULL | Aula relacionada | FK `practical_lessons.id` SET NULL |
| type | ENUM(...) | Não | — | reminder/performance/reschedule/general | — |
| channel | ENUM(...) | Não | in_app | in_app/email/sms/whatsapp | — |
| status | ENUM(...) | Não | pending | pending/sent/failed/cancelled | — |
| subject | VARCHAR(160) | Sim | NULL | Assunto | — |
| message | TEXT | Não | — | Mensagem | — |
| scheduled_for/sent_at/read_at | DATETIME(3) | Sim | NULL | Datas UTC | CHECK sent_at>=scheduled_for quando aplicável |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

Índices: `idx_notifications_student_sent`, `idx_notifications_user_sent`, `idx_notifications_status_schedule`.

## 14. student_evaluations
Desempenho do aluno (RN-12).

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| student_id | BIGINT UNSIGNED | Não | — | Aluno | FK `students.id` |
| practical_lesson_id | BIGINT UNSIGNED | Sim | NULL | Aula | FK `practical_lessons.id` SET NULL |
| instructor_id | BIGINT UNSIGNED | Sim | NULL | Instrutor | FK `instructors.id` SET NULL |
| score | DECIMAL(5,2) | Sim | NULL | Nota 0-10 | CHECK 0-10 |
| performance_level | ENUM(...) | Sim | NULL | excellent/good/regular/needs_attention | — |
| strengths/weaknesses/notes | TEXT | Sim | NULL | Observações | — |
| evaluated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Avaliação | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

## 15. theory_exams
Evidência de exame teórico (ADR-009, RN-01).

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| student_id | BIGINT UNSIGNED | Não | — | Aluno | FK `students.id` |
| score | SMALLINT UNSIGNED | Não | — | Acertos | CHECK score <= questions |
| questions | SMALLINT UNSIGNED | Não | 30 | Total questões | Referência federal vigente no registro |
| min_correct | SMALLINT UNSIGNED | Não | 20 | Mínimo aprovação | Referência federal vigente no registro |
| attempt | SMALLINT UNSIGNED | Não | 1 | Tentativa | CHECK >0 |
| approved | TINYINT(1) | Não | — | Aprovado | CHECK 0/1 |
| taken_at | DATETIME(3) | Não | — | Data/hora UTC | — |
| approved_at | DATETIME(3) | Sim | NULL | Aprovação UTC | CHECK coerência com approved |
| source | VARCHAR(80) | Não | manual | Origem | manual/renach/import |
| evidence_reference | VARCHAR(255) | Sim | NULL | Protocolo/certificado | Minimizar dado sensível |
| notes | TEXT | Sim | NULL | Observações | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

## 16. learning_licenses
Licença de Aprendizagem (ADR-009, RN-01).

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| student_id | BIGINT UNSIGNED | Não | — | Aluno | FK `students.id` |
| category_id | BIGINT UNSIGNED | Não | — | Categoria | FK `categories.id` |
| theory_exam_id | BIGINT UNSIGNED | Sim | NULL | Exame base | FK `theory_exams.id` SET NULL |
| license_number | VARCHAR(40) | Sim | NULL | Número licença | UK |
| status | ENUM(...) | Não | issued | issued/expired/cancelled/suspended | — |
| issued_at | DATETIME(3) | Não | — | Emissão UTC | — |
| expires_at | DATETIME(3) | Sim | NULL | Expiração UTC | CHECK >= issued_at |
| source | VARCHAR(80) | Não | manual | Origem | — |
| notes | TEXT | Sim | NULL | Observações | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

## 17. settings
Parâmetros configuráveis (ADR-009).

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| setting_key | VARCHAR(80) | Não | — | Chave do parâmetro | UK composta com scope/uf |
| scope | ENUM(...) | Não | — | federal/state/client/project | — |
| uf | CHAR(2) | Sim | NULL | UF para escopo estadual | CHECK scope=state => uf NOT NULL |
| value_type | ENUM(...) | Não | — | boolean/integer/decimal/string/enum/duration/json | — |
| value_text | TEXT | Não | — | Valor serializado | Interpretado pelo domínio |
| description | VARCHAR(255) | Sim | NULL | Descrição | — |
| legal_reference | VARCHAR(255) | Sim | NULL | Base legal | — |
| is_editable_by_ui | TINYINT(1) | Não | 1 | Editável pela UI | CHECK federal => 0 |
| updated_by_user_id | BIGINT UNSIGNED | Sim | NULL | Usuário que alterou | FK `users.id` SET NULL |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |

UK `uq_settings_key_scope_uf (setting_key, scope, uf)`. Observação: em MySQL, `UNIQUE` permite múltiplos NULLs; como `scope=state` exige `uf NOT NULL`, o risco é controlado.

## 18. setting_history
Auditoria de alterações de settings (ADR-009).

| Coluna | Tipo | Nulo | Default | Descrição | Regra/FK |
|---|---|---:|---|---|---|
| id | BIGINT UNSIGNED | Não | AI | Identificador | PK |
| setting_id | BIGINT UNSIGNED | Não | — | Parâmetro | FK `settings.id` RESTRICT |
| old_value_text | TEXT | Sim | NULL | Valor anterior | — |
| new_value_text | TEXT | Não | — | Novo valor | — |
| changed_by_user_id | BIGINT UNSIGNED | Sim | NULL | Usuário | FK `users.id` SET NULL |
| change_reason | VARCHAR(255) | Sim | NULL | Motivo | — |
| changed_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Data da mudança | — |
| created_at/updated_at | DATETIME(3) | Não | CURRENT_TIMESTAMP(3) | Auditoria UTC | — |
