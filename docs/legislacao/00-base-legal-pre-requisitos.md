# 00 — Base legal dos pré-requisitos de agendamento (A-01)

> **Projeto:** Sistema de Autoescola (Electron + TypeScript + MySQL 8)
> **Etapa:** 1 — Arquitetura
> **Autor:** agente `legislacao`
> **Data da consulta:** 2026-11-26
> **Status:** entregue ao arquiteto. **Substitui a decisão provisória da A-01** registrada em `docs/01-requisitos.md`.
> **Complemento:** `01-parametros-configuraveis.md` — catálogo `LEG-xxx` com chaves, valores padrão, âmbito e impacto.
> **Escopo:** somente `docs/legislacao/`. Nenhum código, migration, seed ou arquivo em `src/`/`database/` foi criado ou alterado.

---

## 0. Como ler este documento

Cada afirmação relevante é classificada como:

- **Exigência legal** — decorre de norma federal ou estadual. O sistema deve bloquear ou exigir evidência.
- **Regra do cliente** — decisão da autoescola (ex.: turma de 15 alunos, não agendar moto na chuva). Pode ser **mais restritiva** que a lei, mas não pode ser apresentada como exigência legal.
- **Decisão de projeto** — escolha técnica de modelagem (ex.: como representar o status).
- **A CONFIRMAR** — ponto sem fonte localizada ou dependente da UF. Não usar como valor fixo.

Convenções de citação:

- **Res. 1.020/2025** = Resolução CONTRAN nº 1.020, de 1º/12/2025, publicada no DOU de 09/12/2025 (edição 234-B, seção 1, extra B), vigente desde a publicação (art. 142).
- **CTB** = Lei nº 9.503/1997, texto consolidado do Planalto consultado em 2026-11-26.
- **Portaria 923/2025** = Portaria SENATRAN nº 923, de 10/12/2025 (conteúdos e cargas horárias).
- **Lei 12.302/2010** = Lei do Instrutor de Trânsito.
- Quando a fonte é uma página de DETRAN, ela é usada como **evidência de implementação**, não como norma. A norma citada é sempre a federal ou a estadual identificada.

---

## 1. Resposta à A-01 (decisão)

**Critério único recomendado:** na **primeira habilitação das categorias A e/ou B**, a aula prática só pode ser agendada/confirmada quando o aluno tiver, cumulativamente:

1. **aprovação no exame teórico** registrada — mínimo de **20 acertos em 30 questões** (Res. 1.020/2025, arts. 33 e 34); **e**
2. **Licença de Aprendizagem expedida** (Res. 1.020/2025, art. 35), pois é ela que autoriza a prática em via terrestre (arts. 36 e 37).

**Não adotar como critério legal:**

| Hipótese | O que exigiria | Situação na norma vigente | Pode ser critério legal? |
|---|---|---|---|
| Carga horária teórica total | X horas-aula de curso | **Não há carga horária mínima federal** para o curso teórico (Res. 1.020/2025, art. 21; Portaria 923/2025, Anexo I, item A: “carga horária mínima: inexistente”) | **Não.** Só pode ser regra do cliente. |
| Presença em N aulas | 90% de frequência, por exemplo | A exigência de 90% por módulo da revogada Res. 789/2020 **não foi mantida**; não foi localizada exigência federal equivalente na Res. 1.020/2025 | **Não.** Só pode ser regra do cliente/estadual. |
| Aprovação em prova teórica | 20 acertos em 30 questões | **Exigência federal** (Res. 1.020/2025, arts. 33 e 34), somada à Licença de Aprendizagem (art. 35) | **Sim.** É o critério legal. |

**Exceções por tipo de processo:**

- **Adição de categoria A/B** — não há etapa teórica no processo (Res. 1.020/2025, art. 62). A RN-01 **não deve bloquear**.
- **Mudança de categoria C/D/E** — não há etapa teórica; há **curso especializado prático** de 10 h (Res. 1.020/2025, arts. 52, III, e 57). A RN-01 **não deve bloquear**.
- **ACC** — aulas práticas **dispensadas** (art. 35, § 4º); o exame de direção pode ser feito após a aprovação teórica (art. 35, § 5º).

**Consequência para o domínio:** a RN-01 precisa ser **quebrada por tipo de processo**. O bloqueio legal existe apenas na primeira habilitação A/B e é composto por:

```text
theoryExamApproved == true  AND  learningLicenseIssued == true
```

— e **não** por `theoryHours >= X`.

---

## 2. Por que a decisão provisória da A-01 ficou obsoleta

`docs/01-requisitos.md` registrou a A-01 com a decisão provisória “adotar carga horária mínima parametrizável por categoria, com padrão do CONTRAN”. Essa decisão foi tomada com base na **Resolução CONTRAN nº 789/2020**, que foi **integralmente revogada** pela Resolução 1.020/2025 (art. 140, IV), com efeitos desde 09/12/2025.

| Tema | Res. 789/2020 (revogada) | Res. 1.020/2025 (vigente) |
|---|---|---|
| Curso teórico A/B | 45 horas-aula (Anexo II, item 1.5.1) | sem carga horária mínima (art. 21; Portaria 923/2025) |
| Frequência teórica | 90% por módulo (Anexo II, item 1.3) | sem exigência federal identificada |
| Aulas práticas A/B | 20 h (art. 13, IV) | **2 h** (art. 38) |
| Aulas práticas — mudança C/D/E | 20 h (Anexo II; confirmado por DETRAN-PE) | **10 h** (art. 57) |
| Validade do processo | 12 meses | **tempo indeterminado** (art. 13, § 1º) |
| Exame teórico | 15 questões / 60% (Anexo II, item 1.3) | **30 questões / 20 acertos** (arts. 33-34) |
| Licença de aprendizagem | LADV emitida no processo | **Licença de Aprendizagem digital**, após aprovação teórica (art. 35) |

**Risco de conformidade:** qualquer constante `45`, `20`, `90%` ou `12 meses` no código, na UI ou nos seeds será **norma revogada**. Esses números só podem existir como parâmetro de cliente, com rótulo explícito.

> **Ação recomendada ao arquiteto:** atualizar a linha A-01 de `docs/01-requisitos.md` para registrar que o critério legal é “aprovação no exame teórico + Licença de Aprendizagem”, e que carga horária/presença são políticas do CFC. Este documento é a evidência técnica da mudança.

---

## 3. Base legal do processo de habilitação

### 3.1 Requisitos gerais

| Requisito | Base legal | Observação |
|---|---|---|
| Ser penalmente imputável; saber ler e escrever; possuir identidade | CTB, art. 140 | O sistema deve registrar a evidência documental; não inferir. |
| Categorias A a E e gradação | CTB, art. 143 | A categoria define o veículo e o escopo do instrutor. |
| Categoria C: 1 ano na B e não mais de uma infração gravíssima nos últimos 12 meses | CTB, art. 143, § 1º | Validação **antes** de aceitar a matrícula na mudança B→C. |
| Categoria D/E: 21 anos; 2 anos de B ou 1 ano de C (D); 1 ano de C (E); não mais de uma gravíssima em 12 meses; curso especializado e prática de risco | CTB, art. 145 | O projeto oferece caminhão (C); D/E ficam documentados para completude. |
| Exames de aptidão física e mental e avaliação psicológica | CTB, art. 147, caput e § 2º; Res. 1.020/2025, art. 12 | A Lei 15.428/2026 revogou os §§ 6º e 7º do art. 147; o caput e o § 2º permanecem. |
| Exame toxicológico para C, D e E | CTB, art. 148-A, caput | Também para renovação. |
| Exame toxicológico para **primeira habilitação A e B** | CTB, art. 148-A, § 10 (Lei 15.153/2025, veto derrubado, publicado em 10/12/2025) | **Exigência legal recente**; operacionalização depende de regulamentação federal/estadual. Ver § 7.3. |
| Regulamentação do processo pelo CONTRAN | CTB, art. 141 | Base para a Res. 1.020/2025. |

### 3.2 Primeira habilitação A/B — sequência e efeitos no sistema

| # | Etapa | Exigência legal | Base legal | Efeito no sistema |
|---|---|---|---|---|
| 1 | Requerimento e dados no RENACH | Cadastro do candidato | CTB, art. 140, parágrafo único; Res. 1.020/2025, art. 12 | Registrar processo e UF. |
| 2 | Curso teórico | Sem carga horária mínima; conteúdo definido pela SENATRAN; conclusão registrada no RENACH | Res. 1.020/2025, arts. 21 e 24; Portaria 923/2025, Anexo I, item A | Registrar `theoryCourseCompletedAt` e a evidência (`RENACH_REGISTRATION` ou certificado). |
| 3 | Exames de aptidão física e mental e psicológica | Obrigatórios | CTB, art. 147; Res. 1.020/2025, art. 12 | Registrar aptidão e validade. |
| 4 | Exame teórico | 30 questões; 20 acertos; mínimo de 60 min; tentativas ilimitadas; 2ª tentativa sem taxa adicional | Res. 1.020/2025, arts. 31-34 | Registrar nota, tentativas e data de aprovação. |
| 5 | Licença de Aprendizagem | Expedida após a aprovação no exame teórico; digital; válida até o fim do processo | Res. 1.020/2025, art. 35 | Registrar `learningLicenseIssuedAt` e status. |
| 6 | Aulas práticas | Mínimo de 2 h; candidato com a licença; instrutor autorizado | Res. 1.020/2025, arts. 36-38 | **Bloquear** sem aprovação + licença; contar horas. |
| 7 | Exame de direção | Após o registro da carga prática mínima no RENACH | Res. 1.020/2025, arts. 40 e 41 | **Bloquear** se horas < mínimo. |
| 8 | Permissão para Dirigir (PPD) | Validade de 1 ano, contada da expedição | Res. 1.020/2025, art. 4º, § 5º; art. 49 | Registrar emissão e validade. |
| 9 | CNH definitiva | Expedição automática após 1 ano de PPD, sem infração impeditiva | Res. 1.020/2025, art. 49 (prazo de um ano da PPD) | Registrar transição. |

**Flexibilidade de ordem:** o curso teórico pode ser feito **antes ou depois** da abertura do processo (DETRAN-ES, 19/12/2025). A ordem rígida que importa para o sistema é: **curso concluído → exame teórico aprovado → licença → prática → exame de direção**. Não impor “abrir processo antes do curso” sem necessidade.

### 3.3 Adição de categoria A/B

| Etapa | Base legal | Observação |
|---|---|---|
| Exames de aptidão física e mental | Res. 1.020/2025, art. 62, I | Pode ser reaproveitado se apto, sem restrições e dentro da validade (art. 62, parágrafo único). |
| Aulas práticas de direção veicular | Res. 1.020/2025, art. 62, II; art. 38 | Mínimo de **2 h**; com Licença de Aprendizagem (art. 63). |
| Exame de direção veicular | Res. 1.020/2025, art. 62, III | Mesmos critérios da formação. |
| Expedição do documento | Res. 1.020/2025, art. 62, IV; art. 65 | Automática após aprovação no RENACH. |
| **Etapa teórica** | **Não existe** no art. 62 | A RN-01 **não** se aplica. |

> **Confirmado:** a Licença de Aprendizagem na adição é expedida após o registro dos exames médicos (Res. 1.020/2025, art. 63) e, na mudança C/D/E, após os exames médico e toxicológico (art. 55), aplicando-se o art. 35 por remissão. Não há exame teórico nesses fluxos; a RN-01 não deve bloquear.

### 3.4 Mudança de categoria C/D/E (ex.: B→C, caminhão)

| Etapa | Base legal | Observação |
|---|---|---|
| Exame toxicológico de larga janela | Res. 1.020/2025, art. 52, I; CTB, art. 148-A | Obrigatório. |
| Exames de aptidão física e mental | Res. 1.020/2025, art. 52, II | Reaproveitável nas condições do § 1º. |
| Curso especializado **prático** de direção veicular | Res. 1.020/2025, art. 52, III; art. 57; art. 56 | Mínimo de **10 h**, contínuas ou fracionadas (art. 57); conteúdo na Portaria 923/2025. Confirmado por Detran-DF e Portaria DETRAN/SC 14/2026, art. 9º. |
| Exame de direção veicular | Res. 1.020/2025, art. 52, IV | — |
| Expedição da CNH | Res. 1.020/2025, art. 52, V | — |
| Requisitos de entrada | CTB, art. 143, § 1º (C); art. 145 (D/E) | Validar antes de matricular. |
| **Etapa teórica** | **Não existe** no art. 52 | A RN-01 **não** se aplica. |

> **A CONFIRMAR:** se o curso prático de mudança pode ser feito com instrutor autônomo. A Portaria DETRAN/SC 14/2026, art. 9º, parágrafo único, exige vínculo com autoescola/SENAT/Escola Pública/órgão; a regra federal não foi localizada com esse detalhe. Parametrizar por UF.

### 3.5 ACC (ciclomotor)

- Aulas práticas **dispensadas** (Res. 1.020/2025, art. 35, § 4º).
- O candidato pode realizar o exame de direção após o registro da aprovação teórica no RENACH (art. 35, § 5º).
- O sistema não deve exigir horas práticas para ACC; pode registrar treinamento facultativo.

---

## 4. Análise detalhada da A-01

### 4.1 O que a lei exige, em ordem

```text
[1] Curso teórico concluído  →  registro no RENACH (art. 24)
        ↓
[2] Exame teórico aprovado   →  20/30 acertos (arts. 33-34)
        ↓
[3] Licença de Aprendizagem  →  expedida após a aprovação (art. 35)
        ↓
[4] Aula prática permitida   →  com licença e instrutor autorizado (arts. 36-37)
        ↓
[5] Exame de direção         →  após a carga prática mínima registrada (arts. 40-41)
```

O curso teórico é pré-requisito **do exame**, não diretamente da prática. A prática é liberada pela **aprovação + licença**. Por isso, “conclusão do curso” isolada não é suficiente para o agendamento da prática.

### 4.2 Critério recomendado para o sistema

**Gate legal (imutável):**

```text
para processType em { FIRST_HABILITATION_A, FIRST_HABILITATION_B, FIRST_HABILITATION_AB }:
    exigir theoryExamApprovedAt != null
    exigir learningLicenseStatus == ISSUED
```

**Gate adicional do cliente (opcional, só pode endurecer):**

```text
clientExtraCriterion = NONE | COURSE_COMPLETED | MIN_HOURS
```

- `NONE` — padrão; o sistema aplica apenas o gate legal.
- `COURSE_COMPLETED` — exige também a conclusão do curso teórico **do CFC** antes da prática. É mais restritivo; não substitui o gate legal.
- `MIN_HOURS` — exige também uma carga horária pedagógica definida pelo CFC. É mais restritivo; não é exigência legal.

**Nunca permitir** relaxar o gate legal para `COURSE_COMPLETED` ou `MIN_HOURS` isolados. Isso permitiria prática sem aprovação no exame, em desacordo com os arts. 35-37.

### 4.3 Por que não “carga horária total”

- A Res. 1.020/2025 retirou a carga horária mínima do curso teórico (art. 21).
- A Portaria 923/2025, Anexo I, item A, é expressa: “Carga horária mínima: **inexistente**”.
- O candidato pode fazer o curso gratuito no aplicativo CNH do Brasil, com duração livre. Se o sistema exigisse 45 h, bloquearia candidatos legalmente aptos e criaria uma exigência que o CFC não pode impor a quem fez o curso por outra via.
- Se o CFC quiser 45 h como **política pedagógica interna**, isso é legítimo — mas é regra do cliente, não requisito legal, e não pode ser a única condição.

### 4.4 Por que não “presença em N aulas”

- A frequência mínima de 90% por módulo era da Res. 789/2020 (Anexo II, item 1.3), **revogada**.
- Não foi localizada exigência federal de frequência na Res. 1.020/2025.
- O CFC pode exigir frequência na **sua** turma (regra do cliente), mas isso não pode ser apresentado como exigência do CONTRAN nem usado como gate legal.

### 4.5 Escopo por tipo de processo

| `processType` | Gate teórico legal? | Gate de horas práticas | Observação |
|---|---|---|---|
| `FIRST_HABILITATION_A` | **Sim** — exame + licença | 2 h para o exame de direção | Aplica a RN-01. |
| `FIRST_HABILITATION_B` | **Sim** — exame + licença | 2 h para o exame de direção | Aplica a RN-01. |
| `FIRST_HABILITATION_AB` | **Sim** — exame + licença | 2 h por categoria (4 h no total) | Art. 38, § 3º. |
| `ADDITION_A` / `ADDITION_B` | **Não** — art. 62 não tem teoria | 2 h para o exame de direção | Não bloquear por teoria. |
| `CHANGE_C` / `CHANGE_D` / `CHANGE_E` | **Não** — art. 52 não tem teoria | 10 h para o exame de direção (art. 57) | Não bloquear por teoria. |
| `ACC` | **Sim** — exame teórico | 0 h (dispensadas) | Exame de direção após a teoria (art. 35, § 5º). |

---

## 5. O que é federal, o que é estadual e o que é do cliente

| Bloco | Federal (não parametrizar para “menos”) | Estadual/DETRAN (parametrizar por UF) | Cliente (política da autoescola) |
|---|---|---|---|
| Carga teórica | Sem mínimo (art. 21) | Regras de oferta/credenciamento | Carga pedagógica própria (ex.: 45 h) |
| Carga prática | 2 h (A/B e adição); 10 h (mudança C/D/E) | Registro/rastreabilidade das aulas | Quantidade acima do mínimo |
| Exame teórico | 30 questões / 20 acertos / 60 min / ilimitado | Agendamento, local, taxa, aplicação | Simulados internos |
| Licença de Aprendizagem | Após aprovação; digital; até o fim do processo | Integração com o app CNH do Brasil | Controle de evidência |
| Validade do processo | Indeterminada (art. 13, § 1º) | Fluxo de encerramento | — |
| Turma teórica | Sem número fixo; sala compatível (art. 119, I) | Área/capacidade por credenciamento (ex.: 1,2 m²/aluno; 15/35) | **15 alunos (RN-09)** |
| Instrutor | Requisitos da Lei 12.302/2010; categoria igual ou inferior | Credencial, renovação, autonomia | Escala e alocação |
| Veículo | Idade máxima (art. 154, § 2º) e identificação por faixa (art. 154, caput e § 1º) | Vistoria/documentação | Frota e manutenção |
| Toxicológico | Exigência para C/D/E e, desde 2025, primeira habilitação A/B | Operacionalização e clínicas | Coleta de evidência |

**Regra de ouro para o código:** o valor federal é o **piso**. O cliente pode subir, nunca descer. O estadual pode detalhar o procedimento, nunca criar exigência federal inexistente sem base local.

---

## 6. Impacto no domínio (sem código)

### 6.1 Conceitos que o domínio precisa representar

| Conceito | Tipo sugerido | Por quê |
|---|---|---|
| `processType` | enum | Separa primeira habilitação, adição, mudança e ACC. É o que permite quebrar a RN-01. |
| `theoryCourseCompletedAt` | data/nulo | Conclusão do curso teórico (art. 24). |
| `theoryCourseEvidence` | enum | `RENACH_REGISTRATION`, `CERTIFICATE`, `NONE`. Evita inferência sem prova. |
| `theoryExamApprovedAt` | data/nulo | Gate legal da prática. |
| `theoryExamScore` | inteiro/nulo | 0-30; aprovação a partir de 20. |
| `theoryExamAttempts` | inteiro | Tentativas ilimitadas; 2ª sem taxa. |
| `learningLicenseIssuedAt` | data/nulo | Gate legal da prática. |
| `learningLicenseStatus` | enum | `NOT_ISSUED`, `ISSUED`, `CASSED`. |
| `practicalHoursCompleted` | decimal | Soma das aulas práticas válidas. |
| `practicalHoursRequired` | decimal derivado | Lido dos parâmetros por categoria/processo. |
| `uf` | string(2) | Necessário para regras estaduais e para o toxicológico. |

### 6.2 Duas validações distintas

**A. Agendar aula prática**

```text
se processType ∈ {FIRST_HABILITATION_A, FIRST_HABILITATION_B, FIRST_HABILITATION_AB}:
    bloquear se theoryExamApprovedAt == null
    bloquear se learningLicenseStatus != ISSUED
se processType ∈ {ADDITION_*, CHANGE_*}:
    não bloquear por teoria
se processType == ACC:
    não exigir aula prática
```

**B. Agendar exame de direção**

```text
bloquear se practicalHoursCompleted < practicalHoursRequired(processType)
se processType ∈ {FIRST_HABILITATION_*, ACC}:
    bloquear se theoryExamApprovedAt == null
```

### 6.3 Mensagens de interface (pt-BR, com base legal)

- “Agendamento bloqueado: é necessário ter aprovação no exame teórico e Licença de Aprendizagem válida (Res. CONTRAN 1.020/2025, arts. 35 a 37).”
- “O curso teórico foi concluído, mas o exame teórico ainda não foi aprovado. O aluno pode agendar o exame, não a aula prática.”
- “Para a mudança de categoria C, não há etapa teórica. O processo exige 10 horas de curso prático e aprovação no exame de direção (Res. CONTRAN 1.020/2025, art. 52).”
- “A carga horária teórica de 45 horas é uma política interna da autoescola; não é exigência do CONTRAN (Res. CONTRAN 1.020/2025, art. 21).”

### 6.4 Evidência, não inferência

O sistema **não deve** deduzir aprovação no exame a partir da presença ou da conclusão do curso. Se não houver integração com o RENACH/app CNH do Brasil, o CFC deve registrar a evidência (certificado, protocolo, consulta) com data e responsável. Isso protege o CFC em fiscalização e evita que o aluno seja liberado indevidamente.

---

## 7. Riscos e alertas

### 7.1 Riscos de conformidade

| # | Risco | Severidade | Mitigação |
|---|---|---|---|
| R-01 | Código/UI/seeds com `45 h`, `20 h`, `90%` ou `12 meses` da Res. 789/2020, revogada | **Alta** | Substituir por parâmetros; citar a norma vigente; teste que falha se constante antiga reaparecer. |
| R-02 | Tratar “conclusão do curso” como suficiente para a prática | **Alta** | Gate `examApproved && licenseIssued`; teste de unidade com aluno só com curso concluído. |
| R-03 | Bloquear adição/mudança por falta de teoria | **Alta** | `processType` no motor de regras; testes para `ADDITION_*` e `CHANGE_*`. |
| R-04 | Implementar expiração de 12 meses | **Média** | `process.validityMonths = null`; não agendar job de expiração. |
| R-05 | Fixar 15 alunos como limite legal | **Média** | Rotular RN-09 como cliente; parametrizar capacidade por UF. |
| R-06 | Exigir toxicológico de primeira habilitação A/B antes da implantação estadual | **Média** | Parâmetro `toxicological.enforcedInUF`; default conservador; registrar pendência. |
| R-07 | Ignorar que o instrutor autônomo ainda não está operacional em algumas UFs | **Média** | `instructor.autonomousAllowed = per_uf`; não prometer na UI. |
| R-08 | Vazar CPF, CNH, resultado psicológico ou toxicológico em logs | **Alta (LGPD)** | Mascaramento, RBAC no main, minimização, retenção definida em ADR. |
| R-09 | A-01 desatualizada em `docs/01-requisitos.md` | **Média** | Arquiteto atualiza a linha; este documento é a evidência. |

### 7.2 Mudanças recentes que exigem monitoramento

- **Res. 1.020/2025** (09/12/2025): revogou a 789/2020 e reescreveu o processo. É a norma central deste documento.
- **Lei 15.153/2025** (26/06/2025; veto derrubado em 10/12/2025): incluiu o exame toxicológico na primeira habilitação A/B (CTB, art. 148-A, § 10).
- **Lei 15.428/2026** (05/06/2026): renovação automática para cadastrados no RNPC, com exame médico obrigatório (CTB, art. 268-A, § 7º); nova redação do art. 159 (CNH física ou digital).
- **Lei 15.503/2026** (14/09/2026): incluiu o § 2º-A no art. 143 do CTB (categoria B pode conduzir elétrico/híbrido até 4.250 kg).
- **MP 1.360/2026** (19/05/2026): alterou o art. 139-A do CTB; não afeta diretamente o pré-requisito teórico, mas o monitoramento normativo deve continuar.

### 7.3 Alerta específico: toxicológico na primeira habilitação A/B

A exigência existe no texto legal (CTB, art. 148-A, § 10), mas a **operacionalização** depende de regulamentação da SENATRAN e de cada DETRAN. O Detran-SP informou, em dezembro de 2025, que a implementação dependia de regulamentação específica. Portanto:

- **Não** hardcodar “todo aluno A/B precisa de toxicológico” sem checar a UF.
- Parametrizar `toxicological.enforcedInUF` e manter o padrão `false` até confirmação documental da UF do cliente.
- Registrar a exigência legal no domínio para não perder o requisito quando a UF implantar.

### 7.4 Alerta específico: RN-06 (moto na chuva)

A RN-06 é **regra do cliente**, não exigência legal. A norma não proíbe aula prática em condições adversas; ao contrário, o conteúdo de direção defensiva inclui conduzir em condições adversas. O CFC pode remarcar por segurança, mas o sistema não deve afirmar que “a lei proíbe moto na chuva”. A mensagem deve ser: “Remarcação por política de segurança da autoescola”.

---

## 8. Itens A CONFIRMAR

| # | Item | Por que | Como verificar |
|---|---|---|---|
| C-01 | UF do cliente | Regras de credenciamento, capacidade de sala, toxicológico e autonomia de instrutor variam por UF | Perguntar ao arquiteto/cliente; criar `uf` na configuração |
| C-02 | ~~Fluxo da Licença de Aprendizagem na adição e na mudança~~ **Resolvido** | Confirmado: art. 63 (adição) e art. 55 (mudança) expedem a licença após os exames médicos/toxicológicos, por remissão ao art. 35 | — |
| C-03 | Prazo de validade do exame teórico e dos exames médicos no processo | O art. 13, § 1º, mantém o processo aberto, mas não detalha a validade de cada resultado | Consultar o DETRAN da UF e o manual de exames |
| C-04 | Limite diário de aulas práticas | A Res. 789/2020 previa 3 h/dia; não foi localizada regra equivalente na 1.020/2025 | Ler o texto integral da 1.020/2025 e a norma estadual |
| C-05 | Capacidade/área da sala teórica na UF | O art. 119, I, exige apenas “salas compatíveis”; os números de 15/35/1,2 m² são estaduais | Consultar a portaria de credenciamento de CFC da UF |
| C-06 | Status operacional do toxicológico A/B na UF | Exigência legal, implementação gradual | Consultar o DETRAN da UF |
| C-07 | Integração com RENACH/app CNH do Brasil | Define se o sistema registra evidência ou consulta automaticamente | Decisão de arquitetura (fora do escopo deste documento) |
| C-08 | Se o CFC oferecerá curso teórico próprio e com qual carga | A carga é política do cliente, não legal | Perguntar ao arquiteto/cliente |
| C-09 | Regra estadual de instrutor autônomo | Algumas UFs ainda não operacionalizaram | Consultar o DETRAN da UF |
| C-10 | Regra estadual de registro das aulas práticas | Ex.: Portaria DETRAN/SC 14/2026; pode exigir rastreabilidade | Consultar a UF |

---

## 9. Fontes consultadas (2026-11-26)

### 9.1 Normas federais

| Norma | Link | Uso neste documento |
|---|---|---|
| Resolução CONTRAN nº 1.020/2025 (DOU 09/12/2025) | https://www.in.gov.br/en/web/dou/-/resolucao-contran-n-1-020-de-1-de-dezembro-de-2025-674131330 | Arts. 4º, 13, 21, 24, 31-41, 47, 49, 52, 54, 55, 57, 62, 63, 109-110, 119, 140, 142 |
| Resolução CONTRAN nº 1.020/2025 (PDF gov.br) | https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-contran/resolucoes/Resolucao10202025.pdf | Conferência do texto |
| Portaria SENATRAN nº 923/2025 (DOU 11/12/2025) | https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2025/Portaria9232025.pdf | Anexo I, itens A e B: carga teórica inexistente; 2 h práticas (obtenção e adição); conteúdo dos cursos |
| CTB — Lei nº 9.503/1997 (texto consolidado) | https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm | Arts. 140, 141, 143, 145, 147, 148-A, 154 |
| Lei nº 12.302/2010 (Instrutor de Trânsito) | https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2010/lei/l12302.htm | Arts. 3º e 4º |
| Lei nº 14.921/2024 (idade máxima dos veículos) | https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/lei/l14921.htm | Art. 154, § 2º |
| Lei nº 15.153/2025 (toxicológico A/B; baixa renda) | https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15153.htm | Art. 148-A, § 10 |
| Lei nº 15.428/2026 (renovação automática) | https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/l15428.htm | Art. 268-A, § 7º; art. 159 |
| Lei nº 15.503/2026 (categoria B — elétrico/híbrido) | Consulta ao CTB consolidado (Planalto) | Art. 143, § 2º-A |
| Resolução CONTRAN nº 789/2020 (revogada) | https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-contran/resolucoes/resolucao7892020_consolidada2.pdf | Comparação histórica (45 h, 90%, 20 h) |

### 9.2 Evidências de implementação por DETRAN (não são normas)

| Órgão | Link | Uso |
|---|---|---|
| Detran-DF | https://www.detran.df.gov.br/w/detran-df-avanca-na-implementacao-das-novas-regras-de-habilitacao | 2 h/2 h/10 h; processo indeterminado; exame 30/20 |
| Detran-ES | https://detran.es.gov.br/Not%C3%ADcia/detran-es-comeca-a-atender-medidas-da-cnh-do-brasil | Curso antes/depois; Licença de Aprendizagem após aprovação |
| Detran-PR | https://www.detran.pr.gov.br/Noticia/Informacoes-sobre-mudancas-no-processo-de-habilitacao-Resolucao-Contran-10202025 | 60 min; 20 acertos; transição |
| Detran-RS | https://www.detran.rs.gov.br/cnh-do-brasil-novas-regras-entram-em-vigor-no-rs-nesta-segunda-05 | Implementação; instrutor autônomo pendente |
| Detran-GO | https://goias.gov.br/detran/detran-go-simplifica-prova-pratica-de-direcao-e-reduz-custos-para-novos-condutores/ | 2 h A/B; 10 h C/D/E; 20 acertos |
| Detran-MT | https://www.detran.mt.gov.br/documents/d/detran/4-check-list-credenciamento-inicial-cfc-1-pdf | Sala: 1,2 m²/aluno; 15; máximo 35 |
| Detran-RS (Portaria 181/2016, atualizada pela 191/2026) | https://admin.detran.rs.gov.br/upload/arquivos/202604/30190825-portaria-181-2016-regulamento-dos-cfcs-atualizada-ate-191-2026.pdf | Sala: 6 m² para 1 aluno + 1,2 m² por aluno adicional |
| Detran-SC (Portaria 14/2026) | https://mtsp.detran.sc.gov.br/portarias_web/uploads/portarias_normativas/2026/1791893861_Portaria%20Normativa%2014_26%20-%20Regulamenta%C3%A7%C3%A3o%20do%20Registro%20e%20Controle%20das%20Aulas%20Pr%C3%A1ticas%20de%20Dire%C3%A7%C3%A3o%20Veicular%20em%20Santa%20Catarina.pdf | 10 h mudança; vínculo do instrutor |
| Detran-SP (transição) | https://www.detran.sp.gov.br/ | Consulta ao portal oficial; em dez/2025 a operacionalização do toxicológico A/B dependia de regulamentação. Não foi localizada norma local específica. |

> **Nota metodológica:** páginas de DETRAN e portais jurídicos foram usados para **localizar** o texto oficial e confirmar a implementação. Em caso de divergência, prevalece a norma federal publicada no DOU/Planalto.

---

## 10. Resumo para o arquiteto

1. **A-01 está resolvida:** o critério legal é **aprovação no exame teórico + Licença de Aprendizagem**, não carga horária nem presença.
2. **A decisão provisória de `docs/01-requisitos.md` está superada** pela revogação da Res. 789/2020. A linha A-01 deve ser atualizada.
3. **A RN-01 deve ser quebrada por `processType`:** só se aplica à primeira habilitação A/B; não se aplica à adição nem à mudança C/D/E.
4. **Os números antigos (45 h, 20 h, 90%, 12 meses) não podem ser constantes.** Só podem existir como parâmetro de cliente, com rótulo explícito.
5. **O que depende da UF:** capacidade/área da sala, credencial de instrutor, autonomia, toxicológico e registro das aulas práticas. O documento `01-parametros-configuraveis.md` traz as chaves e os padrões.
