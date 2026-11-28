# ADR-007 — RAG: o projeto precisa?

- **Status:** Aceita
- **Data:** 2026-11-26
- **Decisores:** arquiteto
- **Relacionados:** ADR-006, ADR-005

## Contexto

O PDF da disciplina pede avaliação explícita de **RAG (Retrieval-Augmented Generation)** — se o
projeto precisa que uma IA consulte documentos específicos do domínio.

O domínio da autoescola tem, sim, conhecimento documental: CTB, resoluções do CONTRAN, normas do
DETRAN estadual, regras de carga horária. A pergunta é se esse conhecimento deve ser recuperado por
busca semântica em tempo de execução.

## Análise

| Critério | Situação no projeto |
|---|---|
| Volume de conhecimento | Pequeno e estável (poucas dezenas de parâmetros: carga horária, capacidade, validade) |
| Necessidade de resposta em linguagem natural | Nenhuma; o sistema precisa de **valores numéricos** para validar agendamento |
| Determinismo | Obrigatório — uma regra que impede agendamento não pode variar entre execuções |
| Auditabilidade | Obrigatória — cada bloqueio precisa citar o parâmetro e a base legal |
| Infraestrutura necessária | Banco vetorial, embeddings, chunking, custo de API, avaliação de qualidade |
| Alternativa direta | Tabela de parâmetros + documento de legislação curado (`docs/legislacao/`) |

Uma resposta gerada por LLM com RAG pode alucinar um valor de carga horária. Um `SELECT` em
`parameters` não alucina.

## Decisão

**Não adotar RAG na aplicação.**

O conhecimento legal entra no sistema como **parâmetros configuráveis com base legal citada**,
produzidos pelo agente `legislacao` e persistidos no banco. A consulta é determinística, testável e
explicável na apresentação.

## Alternativas consideradas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| RAG sobre PDFs do CTB | responderia perguntas em linguagem natural | não serve para validar agendamento; custo e risco de alucinação | rejeitada |
| Chatbot de dúvidas do aluno com RAG | diferencial de produto | fora do escopo do cliente e do prazo | rejeitada |
| Base de conhecimento em markdown + busca por palavra-chave | simples | ainda não é requisito do produto | rejeitada |
| Parâmetros no banco + doc curado | determinístico, auditável, barato | exige curadoria inicial | **adotada** |

## Consequências

**Positivas**

- Regras determinísticas e auditáveis, com base legal rastreável.
- Nenhuma dependência de embeddings, vetor DB ou custo por token.
- Testes de unidade cobrem exatamente os valores usados.

**Negativas / custos**

- Sem resposta em linguagem natural para dúvidas legais (não é requisito).
- Parâmetros precisam ser revisados quando a legislação mudar — registrado como risco no documento
  de legislação.

## Gatilho de revisão

Reavaliar se surgir requisito de: (a) assistente que responda dúvidas de alunos sobre legislação;
(b) base documental grande e mutável; (c) exigência explícita do professor de demonstrar RAG.
