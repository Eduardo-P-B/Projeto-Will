# DER — Sistema de Autoescola

> Etapa 3 (US-04, US-05, US-06, US-36). Modelo baseado em ADR-002 e ADR-009.

## Diagrama ER (Mermaid)

```mermaid
erDiagram
  roles ||--o{ users : "has"
  users ||--o| students : "may have"
  users ||--o| instructors : "may have"
  users ||--o{ lesson_status_history : "changes"
  users ||--o{ notifications : "receives/sends"
  users ||--o{ settings : "updates"
  users ||--o{ setting_history : "changes"

  categories ||--o{ students : "desired category"
  categories ||--o{ vehicles : "classifies"
  categories ||--o{ instructor_categories : "authorized"
  categories ||--o{ practical_lessons : "lesson category"
  categories ||--o{ learning_licenses : "license category"

  instructors ||--o{ instructor_categories : "has"
  instructors ||--o{ theory_classes : "teaches"
  instructors ||--o{ practical_lessons : "teaches"
  instructors ||--o{ student_evaluations : "evaluates"

  students ||--o{ theory_enrollments : "enrolls"
  students ||--o{ practical_lessons : "attends"
  students ||--o{ notifications : "receives"
  students ||--o{ student_evaluations : "evaluated"
  students ||--o{ theory_exams : "takes"
  students ||--o{ learning_licenses : "holds"

  theory_classes ||--o{ theory_enrollments : "has"

  vehicles ||--o{ maintenances : "has"
  vehicles ||--o{ practical_lessons : "used in"

  practical_lessons ||--o{ lesson_status_history : "tracks"
  practical_lessons ||--o{ notifications : "references"
  practical_lessons ||--o{ student_evaluations : "evaluated in"
  practical_lessons ||--o| practical_lessons : "rescheduled from"

  theory_exams ||--o{ learning_licenses : "supports"

  settings ||--o{ setting_history : "audits"

  roles {
    bigint_unsigned id PK
    varchar code UK
    varchar name
    datetime created_at
    datetime updated_at
  }

  users {
    bigint_unsigned id PK
    bigint_unsigned role_id FK
    varchar name
    varchar email UK
    varchar password_hash
    bool is_active
    datetime deleted_at
    datetime created_at
    datetime updated_at
  }

  students {
    bigint_unsigned id PK
    bigint_unsigned user_id FK,UK
    varchar full_name
    char cpf UK
    bigint_unsigned desired_category_id FK
    enum status
    datetime deleted_at
    datetime created_at
    datetime updated_at
  }

  instructors {
    bigint_unsigned id PK
    bigint_unsigned user_id FK,UK
    varchar full_name
    char cpf UK
    varchar cnh_number UK
    datetime deleted_at
    datetime created_at
    datetime updated_at
  }

  categories {
    bigint_unsigned id PK
    varchar code UK
    varchar name
    bool is_active
    datetime created_at
    datetime updated_at
  }

  instructor_categories {
    bigint_unsigned id PK
    bigint_unsigned instructor_id FK
    bigint_unsigned category_id FK
    date authorized_at
    datetime created_at
    datetime updated_at
  }

  vehicles {
    bigint_unsigned id PK
    bigint_unsigned category_id FK
    varchar plate UK
    enum status
    decimal fipe_value
    datetime deleted_at
    datetime created_at
    datetime updated_at
  }

  maintenances {
    bigint_unsigned id PK
    bigint_unsigned vehicle_id FK
    enum type
    enum status
    datetime start_at
    datetime end_at
    decimal cost
    datetime created_at
    datetime updated_at
  }

  theory_classes {
    bigint_unsigned id PK
    bigint_unsigned instructor_id FK
    datetime start_at
    datetime end_at
    smallint capacity
    enum status
    datetime deleted_at
    datetime created_at
    datetime updated_at
  }

  theory_enrollments {
    bigint_unsigned id PK
    bigint_unsigned theory_class_id FK
    bigint_unsigned student_id FK
    enum attendance_status
    decimal grade
    datetime created_at
    datetime updated_at
  }

  practical_lessons {
    bigint_unsigned id PK
    bigint_unsigned student_id FK
    bigint_unsigned instructor_id FK
    bigint_unsigned vehicle_id FK
    bigint_unsigned category_id FK
    datetime start_at
    datetime end_at
    enum status
    bigint_unsigned rescheduled_from_id FK
    datetime created_at
    datetime updated_at
  }

  lesson_status_history {
    bigint_unsigned id PK
    bigint_unsigned practical_lesson_id FK
    bigint_unsigned changed_by_user_id FK
    enum previous_status
    enum new_status
    datetime changed_at
    datetime created_at
    datetime updated_at
  }

  notifications {
    bigint_unsigned id PK
    bigint_unsigned student_id FK
    bigint_unsigned user_id FK
    bigint_unsigned practical_lesson_id FK
    enum type
    enum status
    datetime scheduled_for
    datetime sent_at
    datetime created_at
    datetime updated_at
  }

  student_evaluations {
    bigint_unsigned id PK
    bigint_unsigned student_id FK
    bigint_unsigned practical_lesson_id FK
    bigint_unsigned instructor_id FK
    decimal score
    datetime evaluated_at
    datetime created_at
    datetime updated_at
  }

  theory_exams {
    bigint_unsigned id PK
    bigint_unsigned student_id FK
    smallint score
    smallint questions
    smallint min_correct
    bool approved
    datetime taken_at
    datetime approved_at
    datetime created_at
    datetime updated_at
  }

  learning_licenses {
    bigint_unsigned id PK
    bigint_unsigned student_id FK
    bigint_unsigned category_id FK
    bigint_unsigned theory_exam_id FK
    enum status
    datetime issued_at
    datetime expires_at
    datetime created_at
    datetime updated_at
  }

  settings {
    bigint_unsigned id PK
    varchar setting_key
    enum scope
    char uf
    enum value_type
    text value_text
    bool is_editable_by_ui
    bigint_unsigned updated_by_user_id FK
    datetime created_at
    datetime updated_at
  }

  setting_history {
    bigint_unsigned id PK
    bigint_unsigned setting_id FK
    bigint_unsigned changed_by_user_id FK
    text old_value_text
    text new_value_text
    datetime changed_at
    datetime created_at
    datetime updated_at
  }
```

## Observações

- **18 tabelas** com FKs reais e constraints nomeadas.
- **Soft delete** (`deleted_at`) em `users`, `students`, `instructors`, `vehicles`, `theory_classes`.
- **Agenda/conflitos**: índices compostos em `practical_lessons(instructor_id, start_at)` e `(vehicle_id, start_at)`.
- **RN-01/ADR-009**: `theory_exams` registra aprovação; `learning_licenses` registra licença emitida. O bloqueio legal é aplicado no domínio/serviço.
- **Settings**: `scope=federal` é representado como não editável pela UI (`is_editable_by_ui=0` + CHECK). UF estadual não é inventada (R-19).