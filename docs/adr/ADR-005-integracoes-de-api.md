# ADR-005 — As 4 integrações de API e seus propósitos

- **Status:** Aceita
- **Data:** 2026-11-26
- **Decisores:** arquiteto
- **Relacionados:** ADR-001, ADR-004

## Contexto

A disciplina exige **4 situações distintas de consumo de API**, com fontes/finalidades diferentes e
**propósito real** no fluxo — não podem existir só para cumprir requisito. O cliente já exige, por
conta própria, a consulta de previsão do tempo (RN-08).

Restrições: o app deve funcionar offline (com degradação), não pode depender de chave paga e a
demonstração precisa ser reproduzível.

## Decisão

| # | Integração | Provedor | Finalidade real no fluxo | Onde entra |
|---|---|---|---|---|
| 1 | Previsão do tempo | **Open-Meteo** | Bloquear aula de moto com chuva (RN-06) e remarcar tudo em risco de alagamento (RN-07) | Agendamento de aula prática e painel do dia |
| 2 | CEP | **ViaCEP** | Autopreencher logradouro, bairro, cidade e UF no cadastro de aluno, reduzindo erro de digitação | Cadastro/edição de aluno |
| 3 | Valor FIPE | **BrasilAPI FIPE** | Registrar valor de referência do veículo no cadastro (base para seguro e relatório de frota) | Cadastro/edição de veículo |
| 4 | Feriados nacionais | **BrasilAPI Feriados** | Marcar feriados no calendário e impedir/alertar agendamento de turma teórica em feriado | Calendário de aulas e criação de turma |

**Justificativa de serem genuinamente distintas:** fontes diferentes, momentos diferentes do fluxo
(agendamento × cadastro de aluno × cadastro de veículo × calendário), dados de naturezas diferentes
(clima, endereço, preço, calendário) e consumidores diferentes (regra de negócio, formulário,
formulário, visualização).

**Padrão técnico comum**

- Interface de gateway no `domain` (`WeatherGateway`, `CepGateway`, `FipeGateway`, `HolidayGateway`).
- Implementação em `infrastructure/external`, usando `fetch` nativo do Node no **main**.
- Timeout de 5 s, 1 retry com backoff curto, `User-Agent` identificando o app.
- Cache em memória por sessão (tempo: 30 min por data; feriados: 24 h por ano; CEP e FIPE: por chave).
- Erro externo **não derruba o fluxo**: vira `EXTERNAL_API_ERROR` com mensagem pt-BR e o serviço
  decide o fallback.
- Nenhuma chave de API necessária → `.env` só com credenciais de banco.

**Regras de fallback**

| Integração | Offline / falha |
|---|---|
| Tempo | Aviso "previsão indisponível"; agendamento de **moto** exige confirmação explícita do admin; demais categorias seguem |
| CEP | Campos de endereço permanecem editáveis manualmente |
| FIPE | Campo de valor fica livre; selo "valor não consultado" |
| Feriados | Calendário funciona sem marcação; aviso de indisponibilidade |

## Alternativas consideradas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| OpenWeatherMap | mais conhecido | exige chave e cota gratuita limitada | rejeitada |
| API própria (backend do grupo) | cumpre "API própria" | exige hospedagem, e não é o problema do domínio | rejeitada |
| BrasilAPI CEP em vez de ViaCEP | fonte única | ViaCEP é o padrão de fato e tem contrato estável | rejeitada (mantida ViaCEP) |
| Quatro integrações todas de clima | menos esforço | violaria "fontes/finalidades diferentes" | rejeitada |
| Integração síncrona bloqueante sem timeout | código simples | app congela sem internet | rejeitada |

## Consequências

**Positivas**

- Requisito da disciplina atendido com uso real e demonstrável.
- Zero custo e zero chave de API.
- Degradação controlada mantém o app utilizável offline.

**Negativas / custos**

- Dependência de disponibilidade de serviços públicos.
- Cache precisa de invalidação pensada (por data/ano).
- 4 gateways = 4 conjuntos de testes com mock.

## Critérios de verificação

- Cada integração aparece em pelo menos um fluxo demonstrável na Review.
- Teste com mock simula timeout e confirma mensagem de fallback.
- Nenhuma chamada HTTP parte do renderer.
