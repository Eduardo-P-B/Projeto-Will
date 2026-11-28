# 03 — Arquitetura

> Etapa 1. Última atualização: 2026-11-26.
> Decisões formais em [`docs/adr/`](./adr/). Este documento descreve a arquitetura **como um todo**;
> cada ADR justifica uma escolha específica.

## 1. Princípios

1. **A regra de negócio mora no domínio.** Handlers IPC, componentes visuais e SQL não decidem nada.
2. **O renderer é hostil.** Toda entrada vinda da interface é não confiável e é validada no main.
3. **Uma direção de dependência.** `presentation → application → domain`; `infrastructure` implementa
   interfaces declaradas no `domain`. O domínio não conhece Electron, MySQL nem HTTP.
4. **Contratos explícitos.** O renderer só enxerga o que o `preload` expõe, canal por canal, tipado.
5. **Falha previsível.** Todo erro atravessa a fronteira como um objeto `{ code, message }` em pt-BR,
   nunca como stack trace.
6. **Offline-first.** Sem internet, o app continua funcionando; integrações degradam com aviso.

## 2. Camadas

```text
┌──────────────────────────────────────────────────────────────┐
│ RENDERER (Chromium)                                          │
│  HTML + Bootstrap 5 + TypeScript · sem Node, sem banco        │
│  pages/ · components/ · services/ (cliente da API do preload) │
└───────────────────────────┬──────────────────────────────────┘
                            │ window.api.<método>(...)   (contextBridge)
┌───────────────────────────▼──────────────────────────────────┐
│ PRELOAD (isolado)                                            │
│  expõe apenas métodos nomeados e tipados; nunca ipcRenderer  │
└───────────────────────────┬──────────────────────────────────┘
                            │ ipcRenderer.invoke('canal', payload)
┌───────────────────────────▼──────────────────────────────────┐
│ MAIN — presentation                                          │
│  IpcHandlerRegistry · controllers · errorMapper · guards RBAC │
├──────────────────────────────────────────────────────────────┤
│ MAIN — application                                           │
│  Services de caso de uso · DTOs · validadores (schema)        │
├──────────────────────────────────────────────────────────────┤
│ MAIN — domain                                                │
│  Entities · Value Objects · Enums · Domain Errors · Rules     │
│  Interfaces de repositório e de gateway                       │
├──────────────────────────────────────────────────────────────┤
│ MAIN — infrastructure                                        │
│  MySQL (mysql2/promise) · gateways HTTP · config · logger      │
│  segurança (hash de senha, sessão)                            │
└──────────────────────────────────────────────────────────────┘
```

Regra de ouro: **`domain` não importa nada de fora**. Se precisar de banco ou HTTP, declara uma
interface e a infraestrutura implementa.

## 3. Estrutura de pastas

```text
src/
  main/
    domain/
      entities/          # Student, Instructor, Vehicle, PracticalLesson, TheoryClass, ...
      value-objects/     # Cpf, Cnh, Plate, Email, Phone, Money, Category, TimeRange
      enums/             # LessonStatus, MaintenanceStatus, UserRole, CategoryType
      errors/            # DomainError, ValidationError, BusinessRuleError, NotFoundError
      repositories/      # interfaces (StudentRepository, ...)
      gateways/          # interfaces (WeatherGateway, CepGateway, FipeGateway, HolidayGateway)
      rules/             # TheoryPrerequisiteRule, ScheduleConflictRule, WeatherRule, ...
    application/
      services/          # StudentService, SchedulingService, MaintenanceService, ReportService...
      dto/               # entrada/saída por caso de uso
      validators/        # schemas de entrada (por canal IPC)
    infrastructure/
      database/          # pool mysql2, repositórios concretos, migrations runner, seeds runner
      external/          # openMeteo, viaCep, brasilApiFipe, brasilApiHolidays
      security/          # passwordHasher (Argon2id), sessionStore
      logging/           # logger com mascaramento de dados sensíveis
      config/            # carregamento de .env e validação de configuração
    presentation/
      ipc/               # registro de canais, guards de autenticação e RBAC
      controllers/       # um por agregado (studentController, ...)
      mappers/           # erro de domínio → envelope de resposta
    bootstrap/           # composition root: instancia repositórios, serviços, handlers
    main.ts              # cria BrowserWindow, aplica CSP, registra IPC
  preload/
    index.ts             # contextBridge.exposeInMainWorld('api', ...)
    api.d.ts             # tipos da API exposta
  renderer/
    index.html           # login / shell da aplicação
    pages/               # dashboard, students, instructors, vehicles, schedule, reports...
    components/          # tabela, modal, formulário, toast, paginação
    services/            # cliente tipado que chama window.api
    styles/              # CSS próprio sobre o Bootstrap local
  shared/
    ipc.ts               # nomes de canal e tipos de payload/retorno
    dto.ts               # DTOs públicos
    enums.ts             # enums compartilhados
    result.ts            # envelope ApiResult<T>
database/
  migrations/            # 001_..., 002_... (SQL versionado, ordem lexicográfica)
  seeds/                 # dados de demonstração idempotentes
  docs/                  # DER e dicionário de dados
tests/
  unit/                  # regras de domínio e serviços
  integration/           # repositórios contra MySQL de teste
docs/
  adr/ legislacao/ 04-sprints/
```

## 4. Fluxo de uma operação (ex.: agendar aula prática)

```text
renderer/services/practicalLessonService.create(payload)
  → window.api.practicalLessons.create(payload)          [preload]
  → ipcRenderer.invoke('practical-lessons:create', p)    [canal]
  → IpcHandlerRegistry                                  [main/presentation]
      1. guard: sessão ativa? perfil permitido?         (RBAC)
      2. validação de schema do payload                 (zod)
      3. chama SchedulingService.create(...)            [application]
  → SchedulingService
      1. carrega aluno, instrutor, veículo               (repositórios)
      2. lê parâmetros efetivos                          (SettingsService)
      3. TheoryPrerequisiteRule · CategoryRule ·
         VehicleAvailabilityRule · ScheduleConflictRule ·
         WeatherRule                                    [domain/rules]
      4. persiste em transação                           (repositório)
      5. registra histórico de status                    (repositório)
  → retorno { ok: true, data: LessonDto }
  → erro: errorMapper → { ok: false, error: { code, message } }   (pt-BR)
```

## 5. Contratos IPC

Canais no formato `<recurso>:<ação>`. Todo canal devolve `ApiResult<T>`.

```ts
// src/shared/result.ts
export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; details?: unknown } };

export type ErrorCode =
  | 'UNAUTHENTICATED' | 'FORBIDDEN' | 'VALIDATION_ERROR' | 'NOT_FOUND'
  | 'CONFLICT' | 'BUSINESS_RULE' | 'EXTERNAL_API_ERROR' | 'INTERNAL_ERROR';
```

| Canal | Perfil mínimo | Entrada | Saída |
|---|---|---|---|
| `auth:login` | público | `{ email, password }` | `SessionDto` |
| `auth:logout` | autenticado | — | `void` |
| `auth:session` | público | — | `SessionDto \| null` |
| `students:list` | admin, instrutor | `{ search?, page, pageSize }` | `Paged<StudentDto>` |
| `students:get` | admin, instrutor, aluno (próprio) | `{ id }` | `StudentDto` |
| `students:create` / `update` / `delete` | admin | `StudentInput` / `{ id, ... }` | `StudentDto` / `void` |
| `instructors:*` | admin (leitura também instrutor) | idem padrão | `InstructorDto` |
| `vehicles:*` | admin (leitura também instrutor) | idem padrão | `VehicleDto` |
| `theory-classes:*` | admin (leitura instrutor/aluno matriculado) | idem padrão | `TheoryClassDto` |
| `theory-enrollments:create` / `delete` | admin | `{ classId, studentId }` | `EnrollmentDto` |
| `practical-lessons:*` | admin (leitura instrutor/aluno próprio) | idem padrão | `PracticalLessonDto` |
| `practical-lessons:reschedule` | admin | `{ id, date, startTime, reason }` | `PracticalLessonDto` |
| `categories:list` | autenticado (admin, instrutor, aluno) | — | `CategoryDto[]` |
| `categories:create` / `update` / `delete` | admin | `CategoryCreateInputDto` / `CategoryUpdateInputDto` / `{ id }` | `CategoryDto` / `void` |
| `maintenances:list` / `get` | admin | `{ vehicleId?, status?, page?, pageSize? }` / `{ id }` | `Paged<MaintenanceDto>` / `MaintenanceDto` |
| `maintenances:create` / `update` | admin | `MaintenanceCreateInputDto` / `MaintenanceUpdateInputDto` | `MaintenanceDto` |
| `maintenances:cancel` | admin | `{ id }` | `MaintenanceDto` |
| `users:*` | admin | idem padrão | `UserDto` |
| `weather:forecast` | admin, instrutor | `{ date, latitude?, longitude? }` | `WeatherForecastDto` |
| `cep:lookup` | admin | `{ cep }` | `AddressDto` |
| `fipe:brands` / `fipe:models` / `fipe:price` | admin | `{ vehicleType, brandCode?, modelCode?, fipeCode? }` | `FipeBrand[]` / `FipeModel[]` / `FipePriceDto` |
| `holidays:list` | admin, instrutor | `{ year }` | `HolidayDto[]` |
| `notifications:list` | admin, aluno (próprio) | `{ page, pageSize }` | `Paged<NotificationDto>` |
| `notifications:send` | admin | `{ studentId, type, message }` | `NotificationDto` |
| `reports:student` | admin, aluno (próprio) | `{ studentId, from?, to? }` | `StudentReportDto` |
| `dashboard:summary` | admin, instrutor | `{ date }` | `DashboardSummaryDto` |
| `theory-exams:register` | admin | `{ studentId, score, questions }` | `TheoryExamDto` |
| `learning-licenses:issue` | admin | `{ studentId, categoryId }` | `LearningLicenseDto` |
| `settings:list` | admin | `{ scope?, uf? }` | `SettingDto[]` |
| `settings:update` | admin | `{ key, scope, uf?, value }` | `SettingDto` |
| `settings:history` | admin | `{ key, page, pageSize }` | `Paged<SettingHistoryDto>` |

O `preload` expõe um objeto por recurso (`api.students.create(...)`), nunca um `invoke` genérico.
Ver [ADR-004](./adr/ADR-004-contratos-ipc.md).

## 6. Segurança na fronteira

| Controle | Onde |
|---|---|
| `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` | `main.ts` (BrowserWindow) |
| CSP restritiva, sem `unsafe-eval`, sem origem remota | resposta `Content-Security-Policy` |
| Sessão guardada **no main**, não no renderer | `infrastructure/security/sessionStore` |
| RBAC aplicado por wrapper em cada handler | `presentation/ipc` |
| Validação de schema antes do serviço | `application/validators` |
| Queries parametrizadas, sem concatenação | repositórios |
| Mascaramento de CPF/CNH/telefone em logs | `infrastructure/logging` |
| Senha só existe em memória durante o hash | `passwordHasher` |

## 7. Injeção de dependência

Composition root único em `src/main/bootstrap/container.ts`:

```ts
// assinatura ilustrativa — implementação na Etapa 2
class Container {
  readonly students: StudentService;
  readonly scheduling: SchedulingService;
  readonly reports: ReportService;
  // ...
  static create(config: AppConfig): Container;
}
```

Sem framework de DI: o container instancia na ordem (config → pool → repositórios → gateways →
serviços → controllers → handlers). Testes de unidade instanciam serviços com dublês em memória.

## 8. Persistência

- Pool `mysql2/promise`, `charset utf8mb4`, `timezone: 'Z'`.
- Migrations em SQL puro, numeradas (`001_...sql`), aplicadas em transação e registradas em
  `schema_migrations`. Runner próprio, script `npm run db:migrate`.
- Seeds idempotentes (`INSERT ... ON DUPLICATE KEY UPDATE`), script `npm run db:seed`.
- 18 tabelas: `roles`, `users`, `students`, `instructors`, `categories`, `instructor_categories`,
  `vehicles`, `maintenances`, `theory_classes`, `theory_enrollments`, `practical_lessons`,
  `lesson_status_history`, `notifications`, `student_evaluations`, `theory_exams`,
  `learning_licenses`, `settings`, `setting_history`.
- Parâmetros legais em `settings` com precedência `max/min(federal, estadual, cliente)`; piso federal
  em `domain/legislation/federalFloor.ts`, não editável pela UI.
- Ver [ADR-002](./adr/ADR-002-modelo-de-dados-e-migrations.md) e
  [ADR-009](./adr/ADR-009-parametrizacao-legal.md).

## 9. Integrações externas

Quatro gateways, cada um com interface no domínio e implementação HTTP na infraestrutura:

| Gateway | Provedor | Uso real | Fallback |
|---|---|---|---|
| `WeatherGateway` | Open-Meteo | RN-06/RN-07/RN-08 | aviso "previsão indisponível" + bloqueio conservador para moto |
| `CepGateway` | ViaCEP | autopreencher endereço do aluno | preenchimento manual |
| `FipeGateway` | BrasilAPI FIPE | valor de referência do veículo | campo manual |
| `HolidayGateway` | BrasilAPI Feriados | calendário de aulas | calendário sem marcação de feriado |

Todos com timeout de 5 s, 1 retry e cache em memória por sessão. Ver
[ADR-005](./adr/ADR-005-integracoes-de-api.md).

## 10. Build e scripts previstos

| Script | Função |
|---|---|
| `npm run build` | `tsc --noEmit` (typecheck) + `tsc` (main/preload) + `esbuild` (renderer) |
| `npm start` | build + `electron .` |
| `npm run dev` | build em watch + Electron |
| `npm run lint` | ESLint com `@typescript-eslint` |
| `npm test` | Vitest (unidade) |
| `npm run db:migrate` / `db:seed` | runner de migrations e seeds |

Nenhum `.js` de lógica é versionado: `dist/` fica no `.gitignore`.

## 11. Estratégia de testes

| Nível | Alvo | Ferramenta |
|---|---|---|
| Unidade | RN-01..RN-12, value objects, serviços com dublês | Vitest |
| Integração | repositórios MySQL contra banco de teste | Vitest + MySQL |
| Manual roteirizado | fluxos por perfil, offline, acessibilidade | checklist na Review |

Cada RN tem um arquivo de teste nomeado em `docs/01-requisitos.md`.

## 12. Convenções

- Código (classes, métodos, variáveis, tabelas, colunas): **inglês**; TS `camelCase`, SQL `snake_case`.
- Interface, mensagens, documentação e commits: **pt-BR**.
- Datas/horas em UTC no banco; exibição em `America/Sao_Paulo`.
- Dinheiro em `DECIMAL(10,2)`.
- Commits em Conventional Commits; branch por etapa (`feat/etapa-02-fundacao`).

## 13. Decisões relacionadas

| ADR | Assunto |
|---|---|
| [ADR-001](./adr/ADR-001-stack-e-estrutura.md) | Stack e estrutura de pastas |
| [ADR-002](./adr/ADR-002-modelo-de-dados-e-migrations.md) | Modelo de dados e migrations |
| [ADR-003](./adr/ADR-003-autenticacao-rbac.md) | Autenticação, hash e RBAC |
| [ADR-004](./adr/ADR-004-contratos-ipc.md) | Contratos IPC e isolamento |
| [ADR-005](./adr/ADR-005-integracoes-de-api.md) | As 4 integrações de API |
| [ADR-006](./adr/ADR-006-mcp.md) | MCP: precisa? |
| [ADR-007](./adr/ADR-007-rag.md) | RAG: precisa? |
| [ADR-008](./adr/ADR-008-lgpd.md) | LGPD e dados pessoais |
| [ADR-009](./adr/ADR-009-parametrizacao-legal.md) | Parametrização legal e tabelas de configuração |
