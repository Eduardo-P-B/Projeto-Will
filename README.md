# Sistema de Autoescola

Aplicação **desktop** de gestão para uma autoescola que oferece aulas práticas individuais de
**carro, moto e caminhão** e aulas teóricas em **turmas de até 15 alunos**.

O sistema cobre cadastros de alunos, instrutores e veículos, agendamento de aulas com validação
de conflitos e pré-requisitos, controle de manutenção, restrições climáticas, notificações
automáticas, relatórios individuais por aluno e controle de acesso por perfil.

> Projeto final da disciplina **DAD (Desenvolvimento de Aplicações Desktop)**.
> Briefing do cliente em [`Projeto.md`](./Projeto.md) e contexto para agentes em [`AGENTS.md`](./AGENTS.md).

## Stack

| Camada | Tecnologia |
|---|---|
| Runtime desktop | Electron (main + preload + renderer) |
| Linguagem | **TypeScript** em toda a lógica (`strict: true`, sem `.js` de aplicação) |
| Interface | HTML + **Bootstrap 5** instalado localmente (offline) |
| Banco | **MySQL 8** com `mysql2/promise` |
| Segurança | Argon2id, `contextIsolation`, `sandbox`, RBAC no main, queries parametrizadas |

Sem Python, sem PHP, sem framework SPA. Nenhuma dependência de CDN.

## Requisitos obrigatórios da disciplina

| # | Requisito | Status |
|---|-----------|--------|
| 1 | Banco relacional com 6+ tabelas relacionadas (FKs reais) | **Atendido** — 18 tabelas com FKs (Etapa 3) |
| 2 | CRUD completo para todas as entidades | **Parcial** — usuários, alunos, instrutores, veículos, categorias e manutenções com CRUD + UI; demais entidades pendentes |
| 3 | 4 consumos de API distintos com propósito real | **Pendente** — ADR-005 define Open-Meteo, ViaCEP, BrasilAPI FIPE e Feriados |
| 4 | Segurança justificada desde o início | **Parcial** — Argon2id (`hash-wasm`), RBAC no main, CSP, sandbox, validação e SQL parametrizado |
| 5 | Código modularizado em classes (POO) | **Em andamento** — camadas `domain/application/infrastructure/presentation/bootstrap`, 77 testes |
| 6 | Electron + TypeScript, sem `.js` de lógica | **Atendido na base** — `strict: true`, build `tsc`/esbuild, preload tipado |

A matriz de rastreabilidade completa, com evidências, fica em
[`docs/01-requisitos.md`](./docs/01-requisitos.md).

## Documentação

| Documento | Conteúdo |
|---|---|
| [`docs/00-visao.md`](./docs/00-visao.md) | Visão, personas, escopo e fora de escopo |
| [`docs/01-requisitos.md`](./docs/01-requisitos.md) | Requisitos, regras de negócio e rastreabilidade |
| [`docs/02-backlog.md`](./docs/02-backlog.md) | Product backlog, histórias, DoR/DoD |
| [`docs/03-arquitetura.md`](./docs/03-arquitetura.md) | Camadas, contratos IPC, estrutura de pastas |
| [`docs/adr/`](./docs/adr/) | 9 ADRs (stack, dados, auth/RBAC, IPC, APIs, MCP, RAG, LGPD, parametrização legal) |
| [`docs/legislacao/`](./docs/legislacao/) | Base legal e catálogo de parâmetros configuráveis |
| [`docs/05-riscos.md`](./docs/05-riscos.md) | Registro de riscos |
| [`docs/04-sprints/`](./docs/04-sprints/) | Planning, review e retrospectiva por sprint |

## Funcionalidades entregues

| Área | O que o sistema faz | Perfis |
|---|---|---|
| Cadastros | Alunos (com busca de endereço por CEP), instrutores, veículos (com valor FIPE), categorias, usuários, manutenções | admin |
| Agenda de aulas práticas | Agendar, remarcar, cancelar, iniciar e concluir aulas. Valida RN-01..RN-10 (pré-requisitos, categoria do instrutor, veículo, conflitos, clima) | admin agenda; instrutor inicia/conclui as suas; aluno consulta as suas |
| Módulo teórico | Turmas com limite de 15 (RN-09, matrícula atômica), presença, exames teóricos (aprovação calculada no main) e Licença de Aprendizagem | admin |
| Calendário | Visão mensal com aulas, turmas, manutenções e feriados nacionais | admin |
| Notificações | Lembrete 24 h antes (RN-11), aviso de remarcação e mensagem por desempenho; log completo para o admin | aluno / admin |
| Avaliações e relatório | Nota 0–10 após a aula e relatório individual imprimível (RN-12) | instrutor/admin avaliam; aluno e admin veem o relatório |
| Parâmetros | Piso federal somente leitura; parâmetros da autoescola só podem endurecer as regras; histórico de alterações | admin |

### APIs externas (ADR-005)

Todas são consumidas **somente no processo principal** (timeout de 5 s, 1 retry, cache, `User-Agent`). Falha de rede nunca derruba o fluxo.

| API | Uso | Fallback |
|---|---|---|
| Open-Meteo | Previsão do tempo na hora da aula (RN-06/RN-07) | Sem previsão: aula de moto exige confirmação explícita; demais seguem com aviso |
| ViaCEP | Preencher endereço no cadastro de aluno | Campos continuam editáveis |
| BrasilAPI FIPE | Valor de referência do veículo | Valor continua editável |
| BrasilAPI Feriados | Alerta ao criar turma teórica em feriado e calendário | Turma criada com aviso |

Opcional no `.env`: `WEATHER_LATITUDE` e `WEATHER_LONGITUDE` definem o local da previsão.

## Como rodar

Pré-requisito: Node.js 20+ e npm.

```bash
npm install
cp .env.example .env          # PowerShell: Copy-Item .env.example .env
```

Edite o `.env` com host, porta, usuário, senha e schema do MySQL. O arquivo é ignorado pelo Git.

Comandos de verificação:

```bash
npm run typecheck   # checagem TypeScript strict
npm run lint        # ESLint
npm test            # Vitest (206 testes unitários)
npm run build       # typecheck + build main/preload/renderer
npm run smoke       # build + smoke de runtime no Electron (Argon2id + login demo)
npm run start       # build + Electron
```

Comandos de banco (requer MySQL configurado no `.env`):

```bash
npm run db:migrate
npm run db:seed
npm run db:hash -- "Senha@123"   # gera hash Argon2id PHC para seeds/administração
```

## Estrutura atual

```text
src/
  main/
    domain/          # entidades, VOs, enums, erros, regras, interfaces de repositório
    application/     # serviços de caso de uso, DTOs e validadores
    infrastructure/  # MySQL, configuração, segurança (Argon2id/sessão)
    presentation/    # handlers IPC, guards RBAC, mappers de erro
    bootstrap/       # composition root
  preload/           # contextBridge com API tipada
  renderer/
    pages/           # login, shell e páginas administrativas
    components/      # componentes reutilizáveis (DOM, UI, formulários)
    services/        # adaptadores window.api
    styles/
  shared/            # contratos IPC, DTOs e Result
database/
  migrations/        # 18 migrations SQL versionadas
  seeds/             # 18 seeds idempotentes (senha demo: Demo@123)
  docs/              # DER e dicionário de dados
docs/                # visão, requisitos, backlog, arquitetura, ADRs, sprints
tests/
  unit/              # testes unitários (Vitest)
scripts/             # build, migrations, seeds, hash de senha e smoke do Electron
```

## Autoria

Trabalho individual. Histórico de commits organizado por etapa, em Conventional Commits.
