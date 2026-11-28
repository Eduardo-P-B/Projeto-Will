# Sistema de Autoescola — Contexto compartilhado do projeto

> Este arquivo é lido por todos os agentes do projeto. Ele resume o que foi pedido pelo
> cliente fictício (`Projeto.md`) e os requisitos obrigatórios da disciplina
> (`requisitos-projeto-final.pdf`). Em caso de dúvida, os dois arquivos originais mandam.

## 1. Visão do produto

Aplicação **desktop** de gestão para uma autoescola que oferece:

- aulas práticas individuais de **carro, moto e caminhão**;
- aulas teóricas em **turmas de até 15 alunos**;
- gestão de alunos, instrutores, veículos, manutenções, notificações e relatórios.

Perfis de acesso: **administrador**, **instrutor** e **aluno**.

## 2. Requisitos obrigatórios da disciplina (não são sugestões)

| # | Requisito | Como o projeto atende |
|---|-----------|-----------------------|
| 1 | Banco relacional com **no mínimo 6 tabelas relacionadas** (FKs reais) | Modelo com ~14 tabelas, FKs e integridade referencial |
| 2 | **CRUD completo para todas as entidades** | Telas + serviços + repositórios para cada entidade |
| 3 | **4 situações distintas de consumo de API**, com propósito real | Previsão do tempo, CEP (ViaCEP), valor FIPE do veículo, feriados/calendário (ver ADR) |
| 4 | **Segurança** pensada desde o início e justificada | Hash de senha, validação, RBAC, queries parametrizadas, proteção de dados pessoais |
| 5 | **Código modularizado em classes (POO)** | Camadas de domínio/aplicação/infraestrutura, injeção de dependência |
| 6 | **Electron + TypeScript**, sem `.js` de lógica | `strict: true`, build via `tsc`/bundler, zero JS de aplicação |

Regras de entrega:

- repositório no GitHub com o usuário **`willcotil`** adicionado como colaborador **desde o início**;
- histórico de commits por etapa (nada de um commit único no final);
- **cada integrante** precisa ter commits próprios identificáveis.

## 3. Stack e restrições técnicas

- **Electron** (processo principal + preload + renderer).
- **TypeScript** em toda a lógica (`strict`, sem `any` implícito, sem arquivos `.js` de lógica).
- **HTML + Bootstrap 5** no renderer (Bootstrap instalado localmente via npm — o app deve
  funcionar offline; não depender de CDN).
- **MySQL 8** com driver `mysql2/promise`.
- Sem framework SPA: TypeScript puro + classes de componente.
- Node/npm para scripts de build, lint e execução.

## 4. Estrutura de pastas (proposta inicial, sujeita a ADR)

```text
src/
  main/                 # processo principal do Electron
    domain/             # entidades, value objects, enums, erros, interfaces de repositório
    application/        # serviços de caso de uso, DTOs, validadores, regras de negócio
    infrastructure/     # MySQL, APIs externas, logging, configuração, segurança
    presentation/       # handlers IPC, controllers, mapeamento de erros
    bootstrap/          # composition root / container de dependências
  preload/              # contextBridge + API tipada exposta ao renderer
  renderer/             # HTML, Bootstrap, TypeScript da interface
    pages/ components/ services/ styles/ assets/
  shared/               # contratos e tipos compartilhados (IPC, DTOs públicos, enums)
database/
  migrations/           # SQL versionado
  seeds/                # dados de demonstração
  docs/                 # DER, dicionário de dados
docs/                   # visão, backlog, arquitetura, ADRs, sprints, legislação
tests/
```

## 5. Regras de negócio do sistema (RN)

| ID | Regra |
|----|-------|
| RN-01 | Aula teórica é pré-requisito para aula prática; o sistema deve **impedir** agendamento sem o requisito cumprido. |
| RN-02 | Aula prática é individual: 1 aluno, 1 instrutor, 1 veículo. |
| RN-03 | Instrutor só pode ser alocado em aula prática de categoria que está habilitado a ensinar. |
| RN-04 | Veículo só pode ser agendado se estiver disponível (não em manutenção). |
| RN-05 | Várias aulas práticas no mesmo dia, limitadas pela disponibilidade de instrutores e veículos (sem conflito de horário). |
| RN-06 | Aula de moto não pode ocorrer em caso de chuva. |
| RN-07 | Chuva forte com risco de alagamento → todas as aulas devem ser remarcadas. |
| RN-08 | O sistema consulta previsão do tempo para validar RN-06 e RN-07. |
| RN-09 | Aula teórica tem capacidade máxima de 15 alunos. |
| RN-10 | Manutenção de veículo reflete automaticamente na disponibilidade para agendamento. |
| RN-11 | Notificação automática 1 dia antes da aula agendada. |
| RN-12 | Relatório individual por aluno: práticas realizadas, teóricas concluídas, desempenho e observações. |

## 6. Convenções

- **Código** (classes, métodos, variáveis, tabelas, colunas): **inglês**, `camelCase` no TS e
  `snake_case` no SQL.
- **Interface, mensagens, documentação e commits**: **português (pt-BR)**.
- Datas/horas persistidas em **UTC**; exibição no fuso local (`America/Sao_Paulo`).
- Dinheiro em `DECIMAL`, nunca `float`.
- Toda entrada vinda do renderer é **não confiável** e deve ser validada no processo principal.
- Nenhuma regra de negócio em handlers IPC, componentes visuais ou SQL solto.

## 7. Segurança — baseline obrigatório

- Senhas com **Argon2id** (ou bcrypt como alternativa) + salt; nunca texto puro, nunca no renderer.
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; renderer **não** acessa banco.
- API exposta via `contextBridge` com canais explícitos e tipados.
- Validação de entrada no main (schema) + queries **parametrizadas** (sem concatenação).
- RBAC validado no **main**, não só escondendo botões na UI.
- Dados pessoais (CPF, CNH, endereço, telefone) com minimização, mascaramento em logs e
  controle de acesso; registrar a justificativa (LGPD) em ADR.
- CSP restritiva, sem `innerHTML` com dados de usuário, sem carregar conteúdo remoto arbitrário.

## 8. Fluxo de trabalho com agentes

1. O **arquiteto** é o ponto único de contato e orquestração.
2. Nenhuma etapa começa sem **aprovação explícita** do usuário.
3. O arquiteto delega para **frontend**, **backend**, **mysql** ou **legislacao** com um handoff
   contendo contexto, escopo, critérios de aceite e formato de relatório.
4. Especialistas **não** mudam escopo nem iniciam novas etapas por conta própria: reportam ao arquiteto.
5. Toda entrega passa pelo **Definition of Done** abaixo.

## 9. Definition of Done (DoD)

- Critérios de aceite da história atendidos e demonstráveis.
- Código em TypeScript, tipado, sem `any` injustificado, seguindo as camadas definidas.
- Regras de negócio cobertas por testes de unidade (serviços de domínio).
- Entrada validada e erros tratados com mensagens claras em pt-BR.
- Sem segredos no código; `.env` fora do versionamento.
- Migração SQL versionada quando houver mudança de banco.
- Documentação/ADR atualizado quando houver decisão relevante.
- `npm run build` (e lint/testes, quando existirem) passando.
