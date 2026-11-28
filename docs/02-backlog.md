# 02 — Product Backlog

> Etapa 0 — Descoberta. Última atualização: 2026-11-26.
> Trabalho individual · Sprints de 2–3 dias · Estimativas em story points (Fibonacci).

## 1. Cadência

| Cerimônia | Quando | Duração |
|---|---|---|
| Planning | Início de cada sprint | 15 min |
| Review | Fim do sprint, com demonstração funcional | 15 min |
| Retrospectiva | Após a review | 10 min, 1 melhoria acionável |

Registro em `docs/04-sprints/sprint-XX.md`.

## 2. Definition of Ready (DoR)

Uma história só entra no sprint se tiver:

- valor de negócio explícito e persona;
- critérios de aceite em Gherkin;
- regra de negócio associada por ID (RN-xx), quando aplicável;
- dependências técnicas identificadas;
- contrato/dados de entrada definidos (DTO, schema ou tabela);
- estimativa em story points.

## 3. Definition of Done (DoD)

- Critérios de aceite atendidos e demonstráveis na Review.
- TypeScript tipado, sem `any` injustificado, respeitando as camadas.
- Regra de negócio coberta por teste de unidade.
- Entrada validada no processo principal; erros com mensagem em pt-BR.
- Sem segredo no código; `.env` fora do versionamento.
- Migration versionada quando houver mudança de banco.
- `npm run build` (e lint/testes quando existirem) passando.
- Documentação/ADR atualizado quando houver decisão relevante.

## 4. Épicos

| Épico | Descrição | Pontos | Sprint |
|---|---|---|---|
| E1 | Fundação Electron + TypeScript + build | 11 | 1 |
| E2 | Modelo de dados MySQL (18 tabelas) | 18 | 2 |
| E3 | Núcleo de domínio e RN-01..RN-12 | 23 | 3–4 |
| E4 | Autenticação e RBAC | 13 | 5 |
| E5 | CRUDs administrativos | 31 | 6–7 |
| E6 | Agendamento de aulas | 21 | 8–9 |
| E7 | 4 integrações de API | 14 | 10 |
| E8 | Notificações e relatórios | 15 | 11 |
| E9 | Segurança, testes e hardening | 12 | 12 |
| E10 | Documentação e entrega | 5 | 12 |

**Total estimado: 160 pontos.**

## 5. Histórias

### E1 — Fundação (Sprint 1 · 11 pts)

**US-01 · 5 pts** — Como desenvolvedor, quero um projeto Electron com TypeScript strict e scripts
de build para começar a codar sem configuração manual.

```gherkin
Dado que o repositório foi clonado
Quando executo "npm install" e "npm run build"
Então o TypeScript compila sem erros e sem gerar arquivos .js versionados em src/
E "npm start" abre a janela do Electron
```

**US-02 · 3 pts** — Como desenvolvedor, quero a estrutura de camadas (`domain`, `application`,
`infrastructure`, `presentation`, `bootstrap`) criada com lint configurado, para manter o código
organizado desde o início.

```gherkin
Dado o projeto compilado
Quando executo "npm run lint"
Então não há erros de lint
E as pastas de camada existem com pelo menos um arquivo índice tipado
```

**US-03 · 3 pts** — Como desenvolvedor, quero um runner de migrations que aplique os arquivos SQL
em ordem e registre o que já foi aplicado.

```gherkin
Dado um banco vazio e a migration 001 disponível
Quando executo "npm run db:migrate"
Então a migration é aplicada e registrada em schema_migrations
E ao executar novamente nada é reaplicado
```

### E2 — Modelo de dados (Sprint 2 · 18 pts)

**US-04 · 8 pts** — Como administrador, quero que o banco tenha todas as tabelas relacionadas para
que nenhum dado fique solto.

```gherkin
Dado o banco recém-migrado
Quando inspeciono o schema
Então existem no mínimo 6 tabelas com chaves estrangeiras reais
E as 18 tabelas previstas estão presentes com índices e constraints
```

**US-05 · 3 pts** — Como desenvolvedor, quero seeds de demonstração para testar a aplicação sem
digitar dados manualmente.

```gherkin
Dado o banco migrado
Quando executo "npm run db:seed"
Então existem usuários dos 3 perfis, alunos, instrutores, veículos e aulas de exemplo
E o comando pode ser reexecutado sem duplicar registros
```

**US-06 · 2 pts** — Como arquiteto, quero DER e dicionário de dados documentados para sustentar a
apresentação.

```gherkin
Dado o schema final
Quando abro "database/docs/DER.md"
Então vejo o diagrama, as FKs e a descrição de cada coluna
```

**US-36 · 5 pts** — Como administrador, quero registrar exame teórico e Licença de Aprendizagem e
ter os parâmetros legais versionados, para que a RN-01 reflita a norma vigente.

```gherkin
Dado um aluno sem aprovação no exame teórico
Quando tento registrar a Licença de Aprendizagem
Então o sistema recusa com "Licença exige aprovação no exame teórico"
E ao registrar a aprovação com 20 acertos em 30 questões a licença é aceita
E a alteração de qualquer parâmetro grava uma linha em setting_history
```

### E3 — Núcleo de domínio (Sprints 3–4 · 23 pts)

**US-07 · 5 pts** — Como desenvolvedor, quero entidades e value objects (CPF, Placa, Email, Categoria)
com validação própria, para que regras não fiquem espalhadas.

```gherkin
Dado um CPF inválido
Quando tento construir o value object Cpf
Então recebo um erro de domínio em pt-BR
```

**US-08 · 8 pts** — Como administrador, quero que o sistema impeça agendamento inválido por
pré-requisito, categoria, disponibilidade e conflito (RN-01..RN-05).

```gherkin
Dado um aluno de primeira habilitação B sem aprovação no exame teórico
Quando tento agendar uma aula prática
Então o sistema recusa com "Aluno sem exame teórico aprovado"
E nenhum registro é criado no banco
E um aluno aprovado no exame, mas sem Licença de Aprendizagem, recebe "Licença de Aprendizagem não expedida"
E um aluno em adição de categoria não é bloqueado por falta de etapa teórica
```

**US-09 · 5 pts** — Como administrador, quero que as restrições climáticas sejam aplicadas
(RN-06..RN-08) com base na previsão do tempo.

```gherkin
Dado previsão de chuva para o horário da aula de moto
Quando tento confirmar o agendamento
Então o sistema bloqueia e sugere remarcação
```

**US-10 · 5 pts** — Como administrador, quero que capacidade de turma, manutenção, lembrete e
relatório sejam regras de domínio (RN-09..RN-12).

```gherkin
Dada uma turma teórica com 15 alunos
Quando tento matricular o 16º
Então o sistema recusa com "Turma lotada (máximo 15 alunos)"
```

### E4 — Autenticação e RBAC (Sprint 5 · 13 pts)

**US-11 · 8 pts** — Como usuário, quero entrar com e-mail e senha e ter meu perfil respeitado.

```gherkin
Dado um usuário cadastrado com senha com hash Argon2id
Quando informo credenciais corretas
Então recebo uma sessão com meu perfil
E um instrutor não consegue executar ação de administrador, mesmo chamando o canal IPC direto
```

**US-12 · 5 pts** — Como usuário, quero telas de login e de "acesso negado" claras.

```gherkin
Dado que estou sem sessão
Quando abro qualquer tela interna
Então sou redirecionado ao login
```

### E5 — CRUDs administrativos (Sprints 6–7 · 28 pts)

Histórias equivalentes para **alunos (US-13 · 5)**, **instrutores (US-14 · 5)**, **veículos
(US-15 · 5)**, **turmas teóricas (US-16 · 5)**, **manutenções (US-17 · 5)**, **usuários (US-18 · 3)**
e **parâmetros legais (US-37 · 3)**.

**US-13 · 5 pts** — Como administrador, quero cadastrar, listar, editar e excluir alunos.

```gherkin
Dado que estou autenticado como administrador
Quando cadastro um aluno com CPF duplicado
Então o sistema recusa com mensagem clara
E ao editar e excluir o registro as alterações aparecem na listagem
```

### E6 — Agendamento (Sprints 8–9 · 21 pts)

**US-19 · 8 pts** — Como administrador, quero agendar aula prática escolhendo aluno, instrutor,
veículo e horário, com todas as validações.

```gherkin
Dado um aluno com teórica concluída, instrutor habilitado e veículo disponível
Quando confirmo o agendamento
Então a aula é criada com status "agendada"
E aparece na agenda do dia
```

**US-20 · 5 pts** — Como administrador, quero criar turma teórica e matricular alunos respeitando o limite.

**US-21 · 5 pts** — Como administrador, quero ver conflitos de agenda antes de confirmar.

**US-22 · 3 pts** — Como administrador, quero um calendário com aulas, turmas, manutenções e feriados.

### E7 — Integrações de API (Sprint 10 · 14 pts)

**US-23 · 5 pts** — Previsão do tempo (Open-Meteo) para validar RN-06/RN-07.
**US-24 · 3 pts** — ViaCEP para autopreencher endereço no cadastro de aluno.
**US-25 · 3 pts** — FIPE (BrasilAPI) para valor de referência do veículo.
**US-26 · 3 pts** — Feriados nacionais (BrasilAPI) para o calendário de aulas.

```gherkin
Dado que estou sem internet
Quando tento consultar a previsão do tempo
Então o sistema informa "Sem conexão: previsão indisponível"
E permite seguir com aviso explícito, sem quebrar a tela
```

### E8 — Notificações e relatórios (Sprint 11 · 15 pts)

**US-27 · 5 pts** — Lembrete automático 1 dia antes da aula (RN-11).
**US-28 · 3 pts** — Notificação personalizada conforme desempenho.
**US-29 · 5 pts** — Relatório individual por aluno (RN-12), imprimível.
**US-30 · 2 pts** — Log de notificações enviadas com data, destinatário e tipo.

### E9 — Segurança e testes (Sprint 12 · 12 pts)

**US-31 · 5 pts** — Hardening: CSP, `contextIsolation`, `sandbox`, validação de schema em todo IPC.
**US-32 · 5 pts** — Testes de unidade cobrindo RN-01..RN-12.
**US-33 · 2 pts** — Revisão de LGPD e mascaramento de dados sensíveis em logs.

### E10 — Documentação e entrega (Sprint 12 · 5 pts)

**US-34 · 3 pts** — README final, roteiro de apresentação e checklist de entrega.
**US-35 · 2 pts** — Revisão do histórico de commits e das branches por etapa.

## 6. Velocidade

| Sprint | Planejado | Concluído | Observação |
|---|---|---|---|
| 00 | 0 | 0 | Sprint de descoberta, apenas documentação |
| 01 | 11 | 11 | Fundação técnica fechada (build/lint/test ok, estrutura mínima, smoke tests) |
| 02 | 18 | 18 | E2 modelo de dados entregue (18 migrations/seeds, DER/dicionário, migrate+seed idempotentes validados) |
| 03 | 23 | 23 | E3 núcleo de domínio entregue (RN-01..RN-12, 47 testes, typecheck/lint/test/build ok) |
| 04 | 13 | 13 | E4 auth/RBAC entregue (US-11/US-12, Argon2id, sessão main, login/acesso negado, Bootstrap local) |
| 05 | 31 | — | Planejado: E5 CRUDs administrativos (US-13..US-18, US-37) |
| 06 | — | — | E6 agendamento de aulas práticas entregue (repositórios MySQL, Open-Meteo, IPC `lessons:*`, tela Agenda) |
| 07 | — | — | Fechamento: módulo teórico, ViaCEP/FIPE/feriados, notificações, avaliações, relatório, calendário e parâmetros legais (ver `sprint-07-fechamento.md`) |
