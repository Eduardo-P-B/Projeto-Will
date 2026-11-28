# ADR-009 — Parametrização legal e tabelas de configuração

- **Status:** Aceita
- **Data:** 2026-11-26
- **Decisores:** arquiteto + agente `legislacao`
- **Relacionados:** ADR-002 (atualiza), ADR-007
- **Origem:** consulta que resolveu a ambiguidade A-01 (`docs/legislacao/`)

## Contexto

A consulta ao agente `legislacao` mostrou que o pré-requisito legal da aula prática **não é carga
horária**: a Res. CONTRAN 1.020/2025 revogou a Res. 789/2020 e estabeleceu que a prática, na
primeira habilitação A/B, depende de **exame teórico aprovado** (30 questões, 20 acertos) **e
Licença de Aprendizagem expedida**.

Isso cria três necessidades que o modelo de 14 tabelas não cobre:

1. **Guardar evidência** da aprovação no exame teórico (nota, tentativas, data) e da licença.
2. **Parametrizar** valores que variam por UF e por cliente, sem "cravar" números no código.
3. **Impedir** que configuração de cliente afrouxe o piso federal.

O ADR-002 definiu 14 tabelas; esta ADR o **atualiza** para 18.

## Decisão

### 1. Duas tabelas novas de evidência legal

| Tabela | Campos principais | Regra |
|---|---|---|
| `theory_exams` | `student_id`, `score`, `questions`, `attempt`, `approved_at`, `created_at` | Aprovação = `score >= settings('theory.exam.minCorrect')`; tentativas ilimitadas |
| `learning_licenses` | `student_id`, `category_id`, `issued_at`, `expires_at`, `status` | Só pode ser emitida se existir aprovação em `theory_exams` |

### 2. Duas tabelas de configuração

| Tabela | Campos principais | Uso |
|---|---|---|
| `settings` | `key`, `scope` (`federal`/`state`/`client`/`project`), `uf`, `value_type`, `value`, `updated_at` | Valor efetivo por chave e escopo |
| `setting_history` | `setting_id`, `old_value`, `new_value`, `changed_by`, `changed_at` | Auditoria de mudança de parâmetro |

### 3. Piso federal é código, não configuração

Valores federais obrigatórios ficam em `domain/legislation/federalFloor.ts` como constantes
versionadas, **não editáveis pela UI**. A tabela `settings` guarda apenas escopos `state`, `client`
e `project`.

### 4. Valor efetivo por agregação

```text
effective(key) = max(federal, state, client)   // para mínimos (horas, contagens)
effective(key) = min(federal, state, client)   // para máximos (capacidade, prazos)
```

Configuração que tente afrouxar o piso é **rejeitada** com `BUSINESS_RULE` e mensagem em pt-BR.
Exceção: chaves do tipo `enum` e `boolean`, cujo valor é validado contra o conjunto permitido.

### 5. Nenhum número revogado no código

`45 h`, `20 h`, `90%` e `12 meses` da Res. 789/2020 não podem existir como constante, texto de
interface ou seed. Os valores vigentes (2 h A/B, 10 h C/D/E, 30/20 no exame) só aparecem no
`federalFloor` e nos parâmetros.

## Alternativas consideradas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| Colunas em `students` (`theory_exam_approved_at`, `license_issued_at`) | menos tabelas | perde histórico de tentativas e não suporta reprovação | rejeitada |
| Constantes no código para tudo | simples | quebra quando o DETRAN da UF muda e impede demonstração de parametrização | rejeitada |
| Arquivo JSON de configuração | fácil de editar | sem auditoria, sem controle de acesso, não transacional | rejeitada |
| Tabela única `settings` sem histórico | menos tabelas | impossibilita auditoria de mudança de parâmetro legal | rejeitada |
| Tabela `settings` com escopo federal editável | flexível | permite afrouxar exigência legal | rejeitada |

## Consequências

**Positivas**

- Conformidade com a norma vigente, com base legal rastreável.
- UF e cliente configuráveis sem alterar código.
- Auditoria de quem mudou qual parâmetro e quando.

**Negativas / custos**

- Modelo passa de 14 para **18 tabelas** (DER e dicionário a atualizar).
- Toda regra que usa parâmetro precisa ler via `SettingsService`, não por constante solta.
- Teste obrigatório de rejeição de configuração que afrouxa o piso.

## Critérios de verificação

- `theory-prerequisite.rule.test.ts` cobre: aprovado + licença (permite), aprovado sem licença
  (bloqueia), sem aprovação (bloqueia), adição de categoria (não bloqueia).
- Tentativa de gravar `practical.minHours.firstHabilitation.A = 1` retorna `BUSINESS_RULE`.
- Alteração de `settings` grava linha em `setting_history`.
- Busca no repositório não encontra `45`, `20 h`, `90%` ou `12 meses` como regra de negócio.
