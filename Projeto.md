# Sistema de Autoescola — Especificação de Requisitos

## Objetivo
Desenvolver um sistema de gestão para autoescola que oferece aulas práticas de carro, moto e caminhão, além de aulas teóricas em turmas.

---

## Entidades e Cadastros

### 1. Aluno
- Cadastro completo: dados pessoais, contato, documentos, categoria desejada.
- Consulta de histórico: aulas práticas, aulas teóricas, frequência e desempenho.

### 2. Instrutor
- Cadastro com dados pessoais.
- Lista de categorias de veículos que está habilitado a ensinar (carro, moto, caminhão).

### 3. Veículo
- Cadastro com tipo (carro, moto, caminhão), placa.
- Status de disponibilidade.
- Histórico de manutenção.

### 4. Aula Prática
- Agendamento individual: 1 aluno, 1 instrutor, 1 veículo.
- Registro de data, hora, tipo de veículo e status (agendada, realizada, cancelada, remarcada).

### 5. Aula Teórica
- Agendamento em turma com capacidade máxima de 15 alunos.
- Registro de data, hora, instrutor responsável e lista de alunos.

### 6. Manutenção de Veículo
- Registro de manutenções preventivas e corretivas.
- Campos: data, descrição e status (em manutenção ou disponível).

---

## Regras de Negócio

1. Aulas teóricas são pré-requisito para aulas práticas (o sistema deve impedir o agendamento de prática sem o cumprimento do requisito).
2. Cada aula prática é individual (1 aluno, 1 instrutor, 1 veículo).
3. O instrutor só pode ser alocado em aulas práticas de veículos que ele está habilitado a ensinar.
4. O veículo só pode ser agendado se estiver disponível (não em manutenção).
5. Podem existir múltiplas aulas práticas no mesmo dia, limitadas pela disponibilidade de instrutores e veículos.
6. Aulas de moto não podem ocorrer em caso de chuva.
7. Em caso de chuva forte com risco de alagamento, todas as aulas devem ser remarcadas.
8. O sistema deve consultar a previsão do tempo para validar as condições acima.

---

## Requisitos Funcionais

- Gerar relatório individual por aluno com: aulas práticas realizadas, aulas teóricas concluídas, desempenho e observações.
- Com base no desempenho do aluno, permitir o envio de notificações personalizadas (ex.: "Vamos fazer mais aulas").
- Enviar notificações automáticas um dia antes da aula agendada.
- Controlar manutenção de veículos e refletir automaticamente na disponibilidade para agendamento.
- Consultar previsão do tempo e aplicar as restrições de chuva para aulas de moto e de alagamento para todas as aulas.

---

## Requisitos Não Funcionais (sugestão)

- Interface para administrador, instrutor e aluno (acesso conforme perfil).
- Persistência de dados em banco de dados relacional.
- Integração com API de previsão do tempo.
- Registro de logs de notificações enviadas.

---

## Prompt Consolidado (pronto para uso em IA)

> Crie o projeto de um sistema de autoescola com aulas práticas de carro, moto e caminhão, e aulas teóricas em turmas. O sistema deve permitir o cadastro de alunos (com dados pessoais, contato, documentos e categoria desejada), instrutores (com a lista de categorias de veículos que sabem dirigir) e veículos (tipo, placa, disponibilidade e histórico de manutenção).
>
> Aulas práticas são individuais (1 aluno, 1 instrutor, 1 veículo) e as teóricas têm turmas de até 15 alunos. Aulas teóricas são pré-requisito para as práticas. O instrutor só pode ser alocado em veículos que está habilitado a ensinar e o veículo só pode ser agendado se estiver disponível. Podem existir várias aulas práticas no mesmo dia, limitadas pela disponibilidade de instrutores e veículos.
>
> O sistema deve consultar a previsão do tempo: se estiver chovendo, não pode haver aula de moto; se houver chuva forte com risco de alagamento, todas as aulas devem ser remarcadas.
>
> Gerar relatório individual por aluno (aulas práticas, teóricas, desempenho e observações) e, conforme o desempenho, enviar notificações personalizadas (ex.: "Vamos fazer mais aulas"). Enviar também notificação automática um dia antes da aula agendada. Controlar a manutenção dos veículos, refletindo na disponibilidade para agendamento.
>
> Perfis de acesso: administrador, instrutor e aluno. Usar banco de dados relacional, integrar com API de previsão do tempo e registrar logs de notificações enviadas.

---

*Arquivo gerado como especificação de requisitos do sistema de autoescola.*