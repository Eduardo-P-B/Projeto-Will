# 00 — Visão do Produto

> Etapa 0 — Descoberta. Última atualização: 2026-11-26.

## 1. Problema

Autoescolas pequenas e médias controlam aulas práticas, turmas teóricas, manutenção de veículos e
comunicação com alunos em planilhas, cadernos e mensagens avulsas. Isso gera:

- agendamento duplicado de instrutor ou veículo no mesmo horário;
- aluno marcando aula prática sem ter concluído a teórica;
- veículo em manutenção sendo oferecido para agendamento;
- aula de moto marcada em dia de chuva, com cancelamento de última hora;
- nenhum histórico consolidado do desempenho do aluno;
- esquecimento de avisar o aluno sobre a aula do dia seguinte.

## 2. Proposta de valor

Um **aplicativo desktop offline-first** que concentra a operação da autoescola em um único lugar,
com regras de negócio validadas **no processo principal** (não na interface), banco relacional
consistente e integrações externas usadas onde realmente resolvem problema.

Em uma frase: *"a secretaria agenda sem conflito, o instrutor vê só a própria agenda e o aluno
sabe exatamente o que já cumpriu e o que falta."*

## 3. Personas

### 3.1 Administrador (dono / secretaria)

| Aspecto | Descrição |
|---|---|
| Contexto | Gerencia a operação inteira, atende telefone e balcão ao mesmo tempo |
| Objetivo | Agendar sem conflito, manter cadastros corretos, enxergar a agenda do dia e a situação de cada aluno |
| Dores | Remarcações de última hora, veículo quebrado descoberto na hora da aula, aluno sem pré-requisito |
| Permissões | Acesso total: usuários, alunos, instrutores, veículos, manutenções, turmas, aulas, relatórios, notificações |

### 3.2 Instrutor

| Aspecto | Descrição |
|---|---|
| Contexto | Passa o dia em veículo, acessa o sistema entre aulas |
| Objetivo | Ver a própria agenda, registrar realização/observação da aula |
| Dores | Descobrir a aula só no dia, não saber o desempenho prévio do aluno |
| Permissões | Lê apenas as próprias aulas e os alunos nelas inscritos; registra realização e observação; **não** cria cadastros nem altera agenda de outros |

### 3.3 Aluno

| Aspecto | Descrição |
|---|---|
| Contexto | Pouca familiaridade com software; acessa eventualmente |
| Objetivo | Ver próximas aulas, histórico, frequência na teórica e desempenho |
| Dores | Não saber se pode marcar prática, não saber quanto falta |
| Permissões | Lê apenas os próprios dados, aulas e relatório; **não** agenda por conta própria no MVP |

## 4. Escopo (dentro)

1. Autenticação e controle de acesso por perfil (administrador, instrutor, aluno).
2. CRUD de **alunos, instrutores, veículos, turmas teóricas, aulas práticas, manutenções e usuários**.
3. Vínculo instrutor ↔ categorias que pode ensinar (carro, moto, caminhão).
4. Agendamento de aula prática individual com validação de pré-requisito teórico, categoria,
   disponibilidade de instrutor e de veículo, e conflito de horário.
5. Agendamento de turma teórica com capacidade máxima de 15 e matrícula de alunos.
6. Restrições climáticas: moto não roda com chuva; chuva forte com risco de alagamento remarca todas as aulas.
7. Manutenção de veículo refletindo automaticamente na disponibilidade.
8. Notificação automática 1 dia antes da aula + notificação personalizada por desempenho.
9. Relatório individual por aluno (práticas realizadas, teóricas concluídas, desempenho, observações).
10. Registro de logs de notificações enviadas.
11. Parâmetros legais configuráveis por UF e por cliente, com piso federal não editável (ADR-009).

## 5. Fora de escopo (explícito)

| Item | Motivo |
|---|---|
| Aplicativo mobile / versão web hospedada | Requisito é aplicação desktop Electron |
| Gateway real de SMS/WhatsApp/e-mail | Notificações são registradas e exibidas no app; integração real exigiria credenciais e custo |
| Integração real com DETRAN / SENATRAN | Sem API pública disponível para o escopo da disciplina |
| Pagamento, boleto, financeiro | Não consta no briefing do cliente |
| Assinatura digital de documentos | Fora do escopo do cliente fictício |
| Multi-autoescola (multi-tenant) | Uma instalação = uma autoescola |
| Portal público de matrícula | Não solicitado |
| Uso de MCP e RAG | Avaliados em ADR-006/ADR-007; não agregam valor a um app desktop offline-first |

## 6. Premissas

1. Uma instalação atende **uma** autoescola.
2. Datas/horas persistidas em **UTC**, exibidas em `America/Sao_Paulo`.
3. MySQL 8 disponível localmente na máquina de desenvolvimento.
4. APIs externas são consumidas apenas com internet disponível; o app deve **degradar com aviso**,
   nunca quebrar, quando estiver offline.
5. O MVP usa APIs sem necessidade de chave: Open-Meteo, ViaCEP, BrasilAPI (FIPE) e BrasilAPI (Feriados).
6. Trabalho individual; sprints de 2–3 dias.
7. A UF da autoescola é **configuração obrigatória**; parâmetros estaduais marcados "A CONFIRMAR"
   pelo agente `legislacao` não são fixados no código.

## 7. Glossário

| Termo | Definição |
|---|---|
| Aula prática | Sessão individual: 1 aluno, 1 instrutor, 1 veículo |
| Turma teórica | Sessão coletiva de até 15 alunos com 1 instrutor |
| Pré-requisito teórico | Conclusão da carga teórica mínima antes de agendar prática (RN-01) |
| Categoria | Tipo de veículo: carro, moto ou caminhão |
| Conflito | Sobreposição de horário do mesmo instrutor ou do mesmo veículo |
| Remarcação | Mudança de data/hora de aula já agendada, preservando histórico |

## 8. Métricas de sucesso

| Métrica | Alvo |
|---|---|
| Agendamentos com conflito de instrutor/veículo aceitos pelo sistema | 0 |
| Aulas práticas criadas sem pré-requisito teórico | 0 |
| Aulas de moto agendadas em dia com previsão de chuva (sem bloqueio) | 0 |
| Aulas práticas criadas sem exame teórico aprovado ou sem Licença de Aprendizagem | 0 |
| Entidades com CRUD completo e funcional | 7 de 7 |
| Consumos de API distintos com uso real | 4 |
| Cobertura de testes das RN-01..RN-12 | 12 de 12 |
