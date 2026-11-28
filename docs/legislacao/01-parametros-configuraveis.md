# 01 — Parâmetros configuráveis de legislação e domínio

> **Projeto:** Sistema de Autoescola (Electron + TypeScript + MySQL 8)
> **Etapa:** 1 — Arquitetura
> **Autor:** agente `legislacao`
> **Data da consulta:** 2026-11-26
> **Status:** entregue ao arquiteto. Complementa `00-base-legal-pre-requisitos.md`.
> **Escopo:** somente `docs/legislacao/`. Nenhum código, migration, seed ou arquivo em `src/`/`database/` foi criado ou alterado.
> **Regra de leitura:** toda citação foi conferida em 2026-11-26. Item marcado **A CONFIRMAR** não pode virar constante no código.

---

## 0. Para que serve este documento

O documento `00-base-legal-pre-requisitos.md` responde **o que a lei exige**. Este documento responde **como transformar a exigência em parâmetro configurável**, com:

- chave estável para o back-end (`LEG-xxx`);
- valor padrão justificado;
- unidade e tipo;
- base legal ou declaração explícita de que é regra do cliente/projeto;
- âmbito (federal, estadual, cliente, projeto);
- impacto no sistema (bloquear, alertar, registrar);
- confiança da informação;
- o que depende do DETRAN da UF.

**Princípio central:** o valor federal é **piso legal**. Estado e cliente podem **endurecer**, nunca afrouxar. O sistema não pode aceitar configuração que viole o piso.

---

## 1. Decisões que este documento assume

| # | Decisão | Consequência prática |
|---|---|---|
| D-01 | A-01 resolvida: o gate legal da aula prática na primeira habilitação A/B é **aprovação no exame teórico + Licença de Aprendizagem expedida** | Não usar carga horária nem presença como gate legal |
| D-02 | Carga horária teórica mínima federal é **inexistente** | `theory.minHours.* = 0`; carga do CFC é política do cliente |
| D-03 | Carga prática mínima: **2 h** na primeira habilitação A/B e na adição; **2 h por categoria** em A+B; **10 h** na mudança C/D/E; **0 h** em ACC | Números fixos podem existir apenas como piso legal documentado, não como “padrão de mercado” |
| D-04 | RN-01 só se aplica à **primeira habilitação A/B** | Adição e mudança C/D/E não podem ser bloqueadas por falta de teoria |
| D-05 | RN-09 (15 alunos) é **regra do cliente**, não limite federal | Não apresentar como exigência do CONTRAN; parametrizar por UF |
| D-06 | O processo de formação fica aberto por **tempo indeterminado** | Não criar expiração de 12 meses |
| D-07 | Números da Res. 789/2020 (45 h, 20 h, 90%, 12 meses) estão **revogados** | Não podem ser constantes nem textos de interface |

---

## 2. Modelo de parâmetros

### 2.1 Tipos

| Tipo | Uso | Exemplo |
|---|---|---|
| `boolean` | exige/não exige | `learningLicense.requiredForPractical` |
| `integer` | contagens | `theory.exam.questionCount` |
| `decimal` | horas, áreas, percentuais | `practical.minHours.firstHabilitation.A` |
| `enum` | escolha fechada | `theory.prerequisite.criterion` |
| `duration` | prazo em meses/dias | `process.validityMonths` |
| `json` | mapa por categoria/UF | `practical.minHours.byCategory` |
| `null` | “não definido” ou “ilimitado” | `theory.exam.maxAttempts = null` |

### 2.2 Escopos

| Escopo | Quem define | Pode afrouxar o piso federal? | Onde vive |
|---|---|---|---|
| `federal` | CTB, CONTRAN, SENATRAN | — (é o piso) | Constante de domínio + registro de referência |
| `state` | DETRAN/CETRAN da UF | **Não** | `settings` com `uf` |
| `client` | Autoescola | **Não** | `settings` do tenant |
| `project` | Decisão técnica | Não tem efeito legal | `settings` ou configuração de app |

### 2.3 Precedência e agregação

O domínio calcula o valor efetivo em duas etapas:

```text
1. Piso federal (obrigatório, não editável)
2. Aplicar estado e cliente somente se endurecerem o piso
```

Funções de agregação por tipo de parâmetro:

| Semântica | Agregação | Exemplo |
|---|---|---|
| Carga horária mínima | `max(federal, state, client)` | 2 h federal; CFC quer 4 h → 4 h |
| Capacidade máxima | `min(federal, state, client)` | 35 UF; CFC quer 15 → 15 |
| Exigência booleana | `OR` | toxicológico exigido pela UF → exigido |
| Validade máxima | `min(...)` | 12 meses federal; UF exige 6 → 6 |
| Enum restritivo | regra explícita por chave | `instructor.categoryRule` |
| Prazo indeterminado | `null` vence | processo não expira |

**Proibido:** sobrescrever `federal` com valor mais permissivo. Se o cliente tentar, o sistema rejeita a configuração com mensagem clara e registra a tentativa.

### 2.4 Efeito no sistema

| Efeito | Significado | Como o serviço trata |
|---|---|---|
| `block` | Impede a operação | Lança `BusinessRuleError` com `code` + `legalRef` |
| `warn` | Permite com confirmação | Retorna aviso; exige confirmação do administrador; registra `override` |
| `record` | Apenas registra | Grava no histórico/auditoria; não interfere |
| `info` | Texto de interface | Exibe nota explicativa; não valida |

### 2.5 Versionamento e auditoria

- Cada parâmetro tem `effective_from` e `legal_ref`.
- Toda alteração gera registro em `setting_history` com usuário, data, valor anterior, valor novo e motivo.
- O agendamento deve guardar **qual versão dos parâmetros** foi usada na decisão. Sem isso, não é possível demonstrar conformidade depois de uma mudança normativa.
- Parâmetros federais são **read-only** na interface; aparecem com o dispositivo legal ao lado.

---

## 3. Catálogo de parâmetros

> **Legenda de impacto:** `block` = bloqueia; `warn` = alerta; `record` = registra; `info` = informa.
> **Legenda de confiança:** `alta` = texto oficial conferido; `média` = texto oficial citado por fonte secundária ou numeração a confirmar; `baixa` = depende de norma estadual não localizada.

### 3.1 Processo e pré-requisitos

| ID | chave | descrição | valor padrão | unidade | base legal | âmbito | impacto | confiança | observação |
|---|---|---|---|---|---|---|---|---|---|
| LEG-001 | `process.validityMonths` | Validade do processo de habilitação | `null` (indeterminado) | meses | Res. 1.020/2025, art. 13, §1º | federal | block | alta | Não criar job de expiração; o processo só encerra nas hipóteses do art. 13. |
| LEG-002 | `theory.prerequisite.criterion` | Critério **adicional** do CFC para liberar aula prática | `theory_exam_approved` | enum | Res. 1.020/2025, arts. 35 a 37 | federal/cliente | block | alta | Valores: `theory_exam_approved`, `theory_exam_approved_plus_course`, `theory_exam_approved_plus_hours`. **Não permitir** `course_completed_only`. |
| LEG-003 | `theory.prerequisite.cfcExtraHours` | Carga teórica pedagógica adicional do CFC | `0` | horas | Sem exigência federal (Res. 1.020/2025, art. 21) | cliente | warn | alta | Só se aplica quando o critério for `..._plus_hours`; não é gate legal. |
| LEG-004 | `learningLicense.requiredForPractical` | Exigir Licença de Aprendizagem para aula prática | `true` | boolean | Res. 1.020/2025, arts. 35 a 37 | federal | block | alta | Não configurável para `false` na primeira habilitação A/B. |
| LEG-005 | `learningLicense.validityMode` | Validade da Licença de Aprendizagem | `until_process_end` | enum | Res. 1.020/2025, art. 35, §3º | federal | block | alta | `until_process_end` ou `cassada`; não usar prazo fixo. |
| LEG-006 | `theoryExam.resultValidityMonths` | Validade do resultado do exame teórico | `null` | meses | Res. 1.020/2025, art. 13, §1º; A CONFIRMAR por UF | federal/estadual | warn | média | A norma federal não fixa prazo; o DETRAN pode exigir exame recente. |
| LEG-007 | `practicalExam.resultValidityMonths` | Validade do resultado do exame prático | `null` | meses | Res. 1.020/2025, art. 13, §1º; A CONFIRMAR por UF | federal/estadual | warn | baixa | Confirmar regra de reaproveitamento no DETRAN. |

### 3.2 Curso teórico e turma

| ID | chave | descrição | valor padrão | unidade | base legal | âmbito | impacto | confiança | observação |
|---|---|---|---|---|---|---|---|---|---|
| LEG-008 | `theory.minHours.A` | Carga horária teórica mínima — categoria A | `0` | horas | Res. 1.020/2025, art. 21; Portaria 923/2025, Anexo I, “A” | federal | record | alta | “Carga horária mínima: inexistente”. |
| LEG-009 | `theory.minHours.B` | Carga horária teórica mínima — categoria B | `0` | horas | Res. 1.020/2025, art. 21; Portaria 923/2025, Anexo I, “A” | federal | record | alta | Idem. |
| LEG-010 | `theory.minHours.ACC` | Carga horária teórica mínima — ACC | `0` | horas | Res. 1.020/2025, art. 21; Portaria 923/2025, Anexo I, “A” | federal | record | alta | Idem. |
| LEG-011 | `theory.minHours.C_D_E` | Carga horária teórica na mudança C/D/E | `not_applicable` | enum | Res. 1.020/2025, arts. 52 e 62 | federal | record | alta | Não há etapa teórica na adição nem na mudança. |
| LEG-012 | `theory.attendanceMinPercent` | Frequência mínima na turma teórica do CFC | `0` | % | Sem exigência federal; Res. 789/2020 revogada | cliente | warn | alta | Se > 0, é política do CFC; não citar como exigência do CONTRAN. |
| LEG-013 | `theory.class.maxStudents` | Capacidade máxima da turma teórica | `15` | alunos | RN-09 (cliente); federal: Res. 1.020/2025, art. 119, I | cliente | block | alta | Não é limite federal; pode variar por UF. |
| LEG-014 | `theory.class.minAreaPerStudentM2` | Área mínima por aluno na sala | `null` (definir por UF) | m² | Estadual (ex.: Detran-MT 1,2 m²; Detran-RS 1,2 m²) | estadual | block | média | Federal só exige “salas compatíveis” (art. 119, I). |
| LEG-015 | `theory.class.maxRoomCapacity` | Capacidade máxima da sala no credenciamento | `null` (definir por UF) | alunos | Estadual (ex.: Detran-MT 35) | estadual | block | média | Confirmar portaria de credenciamento da UF. |
| LEG-016 | `theory.class.minRoomAreaM2` | Área total mínima da sala | `null` (definir por UF) | m² | Estadual (ex.: Detran-MT 24 m² para 15 alunos) | estadual | block | média | Confirmar por UF. |

### 3.3 Exame teórico

| ID | chave | descrição | valor padrão | unidade | base legal | âmbito | impacto | confiança | observação |
|---|---|---|---|---|---|---|---|---|---|
| LEG-017 | `theory.exam.questionCount` | Número de questões | `30` | questões | Res. 1.020/2025, art. 33, §1º | federal | block | alta | Questões do Banco Nacional de Questões. |
| LEG-018 | `theory.exam.minCorrect` | Acertos mínimos para aprovação | `20` | acertos | Res. 1.020/2025, art. 34 | federal | block | alta | Não usar percentual; a norma fixa 20/30. |
| LEG-019 | `theory.exam.durationMinutes` | Duração mínima | `60` | minutos | Res. 1.020/2025, art. 33, §2º | federal | block | alta | Dobrar para dislexia, TDAH ou TEA. |
| LEG-020 | `theory.exam.extraTimeMultiplier` | Multiplicador de tempo para acessibilidade | `2` | fator | Res. 1.020/2025, art. 33, §2º | federal | block | alta | Aplicar a dislexia, TDAH e TEA. |
| LEG-021 | `theory.exam.maxAttempts` | Tentativas máximas | `null` (ilimitado) | tentativas | Res. 1.020/2025, art. 34, §1º | federal | block | alta | Não limitar. |
| LEG-022 | `theory.exam.secondAttemptFree` | Segunda tentativa sem taxa adicional | `true` | boolean | Res. 1.020/2025, art. 34, §1º | federal | record | alta | — |
| LEG-023 | `theory.exam.passScorePercent` | Percentual de aprovação (derivado) | `66.67` | % | Derivado de 20/30 (art. 34) | projeto | info | alta | Apenas exibição; não substitui 20 acertos. |

### 3.4 Aulas práticas

| ID | chave | descrição | valor padrão | unidade | base legal | âmbito | impacto | confiança | observação |
|---|---|---|---|---|---|---|---|---|---|
| LEG-024 | `practical.minHours.firstHabilitation.A` | Carga prática mínima — primeira habilitação A | `2` | horas | Res. 1.020/2025, art. 38, caput; Portaria 923/2025, Anexo I, “B” | federal | block | alta | Mínimo para o exame de direção. |
| LEG-025 | `practical.minHours.firstHabilitation.B` | Carga prática mínima — primeira habilitação B | `2` | horas | Res. 1.020/2025, art. 38, caput; Portaria 923/2025, Anexo I, “B” | federal | block | alta | Idem. |
| LEG-026 | `practical.minHours.firstHabilitation.AB` | Carga prática mínima — A e B concomitantes | `2` por categoria (total 4) | horas/categoria | Res. 1.020/2025, art. 38, §3º | federal | block | alta | Total = 4 h. |
| LEG-027 | `practical.minHours.addition` | Carga prática mínima — adição de categoria | `2` | horas | Res. 1.020/2025, art. 62, II; art. 38 | federal | block | alta | Sem etapa teórica. |
| LEG-028 | `practical.minHours.change.C` | Carga prática mínima — mudança para C | `10` | horas | Res. 1.020/2025, art. 52, III; art. 57 | federal | block | alta | Curso especializado prático, contínuo ou fracionado; conteúdo na Portaria 923/2025. |
| LEG-029 | `practical.minHours.change.D` | Carga prática mínima — mudança para D | `10` | horas | Res. 1.020/2025, art. 52, III; art. 57 | federal | block | alta | Idem. |
| LEG-030 | `practical.minHours.change.E` | Carga prática mínima — mudança para E | `10` | horas | Res. 1.020/2025, art. 52, III; art. 57 | federal | block | alta | Idem. |
| LEG-031 | `practical.minHours.ACC` | Carga prática mínima — ACC | `0` | horas | Res. 1.020/2025, art. 35, §4º | federal | record | alta | Aulas dispensadas; treinamento facultativo. |
| LEG-032 | `practical.maxHoursPerDay` | Máximo de horas práticas por dia | `null` | horas/dia | Sem regra federal localizada; Res. 789/2020 previa 3 h (revogada) | estadual/projeto | warn | baixa | A CONFIRMAR por UF; não usar 3 h como legal. |
| LEG-033 | `practical.lesson.individual` | Aula prática individual | `true` | boolean | RN-02 (cliente); arts. 36 e 37 (supervisão) | cliente | block | alta | 1 aluno, 1 instrutor, 1 veículo. |
| LEG-034 | `practical.vehicle.ownerAllowed` | Proprietário do veículo de instrução | `instructor_or_candidate` | enum | Res. 1.020/2025, art. 39 | federal | warn | alta | `cfc_fleet`, `instructor_or_candidate`; o CFC pode restringir. |
| LEG-035 | `practical.vehicle.dualControlRequired` | Exigir duplo comando | `false` | boolean | Res. 1.020/2025, art. 39; sem exigência federal de duplo comando | federal/estadual | warn | média | Federal não exige; confirmar UF. |
| LEG-036 | `practical.vehicle.identificationRequired` | Exigir faixa “AUTO-ESCOLA” | `true` | boolean | CTB, art. 154, caput e §1º | federal | block | alta | Faixa amarela/branca removível. |

### 3.5 Exame prático

| ID | chave | descrição | valor padrão | unidade | base legal | âmbito | impacto | confiança | observação |
|---|---|---|---|---|---|---|---|---|---|
| LEG-037 | `practicalExam.maxAttempts` | Tentativas máximas no exame prático | `null` (ilimitado) | tentativas | Res. 1.020/2025, art. 47, §2º | federal | block | alta | “O candidato reprovado poderá submeter-se a novas avaliações, sem limitação de tentativas.” |
| LEG-038 | `practicalExam.secondAttemptFree` | Segunda tentativa prática sem taxa | `true` | boolean | Res. 1.020/2025, art. 47, §2º | federal | record | alta | Mesma lógica do exame teórico (art. 34, §1º). |
| LEG-039 | `practicalExam.eliminatingFaults` | Usar faltas eliminatórias | `false` | boolean | Res. 1.020/2025, art. 45 (pontuação por infração) | federal | block | média | A norma teria extinguido a falta eliminatória; confirmar redação. |
| LEG-040 | `practicalExam.maxPoints` | Pontuação máxima para aprovação | `null` | pontos | Res. 1.020/2025, art. 45; A CONFIRMAR | federal | block | baixa | Confirmar critério de aprovação no texto oficial. |

### 3.6 Documentos e validade

| ID | chave | descrição | valor padrão | unidade | base legal | âmbito | impacto | confiança | observação |
|---|---|---|---|---|---|---|---|---|---|
| LEG-041 | `ppd.validityMonths` | Validade da Permissão para Dirigir | `12` | meses | CTB, art. 148, §2º; Res. 1.020/2025, art. 4º, §5º | federal | block | alta | “A validade da Permissão para Dirigir é de um ano, contado da data de sua expedição.” |
| LEG-042 | `cnh.definitiveAfterPpdMonths` | Tempo para CNH definitiva | `12` | meses | CTB, art. 148, §3º; Res. 1.020/2025, art. 49 | federal | block | média | CTB confirmado; art. 49 citado como “prazo de um ano” no art. 65, §3º, I — conferir redação no DOU. Sem infração grave/gravíssima ou reincidência em média. |
| LEG-043 | `medical.exam.validityMonths` | Validade do exame de aptidão física e mental do candidato | `null` | meses | CTB, art. 147, §2º; A CONFIRMAR para candidato | federal/estadual | warn | média | O §2º trata da renovação do condutor; confirmar regra do candidato na UF. |
| LEG-044 | `toxicological.windowDays` | Janela mínima de detecção do exame toxicológico | `90` | dias | CTB, art. 148-A, §1º | federal | record | alta | — |
| LEG-045 | `toxicological.requiredFor.C_D_E` | Exigir toxicológico para C, D e E | `true` | boolean | CTB, art. 148-A, caput | federal | block | alta | Obtenção e renovação. |
| LEG-046 | `toxicological.requiredFor.firstHabilitation.AB` | Exigir toxicológico na primeira habilitação A/B | `false` (per_uf) | boolean | CTB, art. 148-A, §10 (Lei 15.153/2025) | federal/estadual | block | média | Exigência legal, mas operacionalização depende da UF; confirmar. |
| LEG-047 | `toxicological.renewalMonths.C_D_E` | Periodicidade do toxicológico para C/D/E | `30` | meses | CTB, art. 148-A, §2º | federal | warn | alta | A cada 2 anos e 6 meses para menores de 70 anos. |

### 3.7 Instrutor

| ID | chave | descrição | valor padrão | unidade | base legal | âmbito | impacto | confiança | observação |
|---|---|---|---|---|---|---|---|---|---|
| LEG-048 | `instructor.minAge` | Idade mínima | `21` | anos | Lei 12.302/2010, art. 4º, I | federal | block | alta | — |
| LEG-049 | `instructor.minLicensedYears` | Tempo mínimo de habilitação | `2` | anos | Lei 12.302/2010, art. 4º, II | federal | block | alta | — |
| LEG-050 | `instructor.gravissimaWindowDays` | Janela de verificação de infração gravíssima | `60` | dias | Lei 12.302/2010, art. 4º, III | federal | block | alta | — |
| LEG-051 | `instructor.maxGravissimaInWindow` | Máximo de infrações gravíssimas na janela | `0` | infrações | Lei 12.302/2010, art. 4º, III | federal | block | alta | — |
| LEG-052 | `instructor.requiresHighSchool` | Exigir ensino médio | `true` | boolean | Lei 12.302/2010, art. 4º, IV | federal | block | alta | — |
| LEG-053 | `instructor.requiresSpecificCourse` | Exigir curso específico do órgão executivo | `true` | boolean | Lei 12.302/2010, art. 4º, V | federal | block | alta | — |
| LEG-054 | `instructor.categoryRule` | Regra de categoria que o instrutor pode ensinar | `equal_or_lower` | enum | Lei 12.302/2010, art. 3º, parágrafo único; Res. 1.020/2025, arts. 109 e 110 | federal | block | alta | “O instrutor somente poderá instruir candidato à habilitação para categoria igual ou inferior àquela em que esteja habilitado.” |
| LEG-055 | `instructor.autonomousAllowed` | Permitir instrutor autônomo | `per_uf` | enum | Res. 1.020/2025, art. 36, I | federal/estadual | block | média | `true`, `false`, `per_uf`; nem toda UF implantou. |
| LEG-073 | `instructor.requiresNoCassation` | Impedir instrutor que sofreu cassação da CNH | `true` | boolean | Lei 12.302/2010, art. 4º, VI | federal | block | alta | Verificar histórico no prontuário, quando disponível. |
| LEG-074 | `instructor.requiresDefensiveDrivingCourse` | Exigir curso de direção defensiva e primeiros socorros | `true` | boolean | Lei 12.302/2010, art. 4º, VII | federal | block | alta | — |

### 3.8 Veículo de instrução

| ID | chave | descrição | valor padrão | unidade | base legal | âmbito | impacto | confiança | observação |
|---|---|---|---|---|---|---|---|---|---|
| LEG-056 | `vehicle.maxAgeYears.A` | Idade máxima do veículo — categoria A | `8` | anos | CTB, art. 154, §2º, I | federal | block | alta | Não conta o ano de fabricação. |
| LEG-057 | `vehicle.maxAgeYears.B` | Idade máxima do veículo — categoria B | `12` | anos | CTB, art. 154, §2º, II | federal | block | alta | — |
| LEG-058 | `vehicle.maxAgeYears.C_D_E` | Idade máxima do veículo — categorias C, D e E | `20` | anos | CTB, art. 154, §2º, III | federal | block | alta | — |
| LEG-059 | `vehicle.inspection.required` | Exigir vistoria/credenciamento do veículo | `per_uf` | enum | Estadual (credenciamento e vistoria) | estadual | block | média | Confirmar UF. |
| LEG-060 | `vehicle.categoryMatch` | Exigir veículo da categoria da aula | `true` | boolean | RN-03 (cliente); CTB, art. 143 | cliente/legal | block | alta | — |

### 3.9 Agendamento, clima e notificações

| ID | chave | descrição | valor padrão | unidade | base legal | âmbito | impacto | confiança | observação |
|---|---|---|---|---|---|---|---|---|---|
| LEG-061 | `scheduling.advanceMaxDays` | Antecedência máxima de agendamento | `90` | dias | Sem norma; decisão de projeto | projeto | warn | alta | Ajustável por operação. |
| LEG-062 | `scheduling.cancelMinHours` | Antecedência mínima para cancelamento | `24` | horas | Sem norma; política do cliente | cliente | warn | alta | — |
| LEG-063 | `weather.motoRainBlock` | Bloquear aula de moto com chuva | `true` | boolean | RN-06 (cliente) | cliente | warn | alta | Não é proibição legal; é política de segurança. |
| LEG-064 | `weather.rainProbabilityThresholdPercent` | Probabilidade de chuva que aciona o bloqueio | `50` | % | RN-06 (cliente) | cliente | warn | média | Definição operacional; calibrar com o cliente. |
| LEG-065 | `weather.floodRescheduleAll` | Remarcar todas as aulas em risco de alagamento | `true` | boolean | RN-07 (cliente) | cliente | warn | alta | Não é exigência legal. |
| LEG-066 | `notification.reminderHoursBefore` | Antecedência da notificação | `24` | horas | RN-11 (cliente) | cliente | record | alta | — |
| LEG-067 | `notification.channels` | Canais de notificação | `in_app` | enum | Sem norma; decisão de projeto | projeto | record | alta | Sem gateway externo no MVP. |

### 3.10 Segurança e LGPD

| ID | chave | descrição | valor padrão | unidade | base legal | âmbito | impacto | confiança | observação |
|---|---|---|---|---|---|---|---|---|---|
| LEG-068 | `lgpd.logMasking.enabled` | Mascarar dados pessoais em logs | `true` | boolean | LGPD, art. 46; RNF-09 | federal/projeto | block | alta | CPF, CNH, telefone, endereço. |
| LEG-069 | `lgpd.retentionMonths` | Prazo de retenção de dados pessoais | `null` | meses | LGPD, art. 16 | federal/projeto | warn | baixa | Definir por tipo de dado no ADR-008; A CONFIRMAR. |
| LEG-070 | `audit.retentionMonths` | Retenção de trilha de auditoria | `60` | meses | Sem norma específica; decisão de projeto | projeto | record | baixa | A CONFIRMAR com o cliente. |

### 3.11 Processos especiais

| ID | chave | descrição | valor padrão | unidade | base legal | âmbito | impacto | confiança | observação |
|---|---|---|---|---|---|---|---|---|---|
| LEG-071 | `practical.minHours.downgrade` | Carga prática mínima no rebaixamento de categoria | `0` | horas | Res. 1.020/2025, art. 54, §1º | federal | block | alta | O rebaixamento dispensa as etapas dos incisos II a IV do art. 52 (exame médico, curso prático e exame de direção). Não criar cobrança de horas. |
| LEG-072 | `toxicological.requiredFor.downgradeToB` | Exigir toxicológico no rebaixamento para a categoria B | `false` | boolean | Res. 1.020/2025, art. 54, §2º | federal | block | alta | Só o rebaixamento **para B** dispensa o exame do art. 52, I. Rebaixamento E→D ou D→C continua exigindo toxicológico. |

### 3.12 Resumo dos gates que bloqueiam

| Gate | Parâmetros | Quando aplica |
|---|---|---|
| Teoria aprovada | Fato `theoryExamApprovedAt` + LEG-002 | Primeira habilitação A/B |
| Licença de Aprendizagem | Fato `learningLicenseStatus` + LEG-004, LEG-005 | Primeira habilitação A/B, adição e mudança |
| Carga prática mínima | LEG-024 a LEG-031 | Antes do exame de direção |
| Categoria do instrutor | LEG-054 | Toda aula prática |
| Categoria do veículo | LEG-060 | Toda aula prática |
| Idade do veículo | LEG-056 a LEG-058 | Cadastro/agendamento |
| Toxicológico C/D/E | LEG-045 | Mudança e renovação |
| Toxicológico A/B | LEG-046 | Primeira habilitação, se a UF exigir |
| Rebaixamento | LEG-071, LEG-072 | Rebaixamento de categoria |
| Capacidade da turma | LEG-013 a LEG-015 | Matrícula em turma teórica |

---

## 4. A-01 em detalhe

### 4.1 O que a lei exige

```text
[1] Curso teórico concluído  →  registro no RENACH (Res. 1.020/2025, art. 24)
        ↓
[2] Exame teórico aprovado   →  20/30 acertos (arts. 33 e 34)
        ↓
[3] Licença de Aprendizagem  →  expedida após a aprovação (art. 35)
        ↓
[4] Aula prática permitida   →  com licença e instrutor autorizado (arts. 36 e 37)
        ↓
[5] Exame de direção         →  após a carga prática mínima (art. 38)
```

O curso teórico é pré-requisito **do exame**, não diretamente da prática. A prática é liberada pela **aprovação + licença**.

### 4.2 Critério efetivo

```text
para processType em {FIRST_HABILITATION_A, FIRST_HABILITATION_B, FIRST_HABILITATION_AB}:
    exigir theoryExamApprovedAt != null
    exigir learningLicenseStatus == ISSUED
    exigir theoryExamScore >= 20 (quando a nota estiver disponível)
```

O parâmetro `theory.prerequisite.criterion` só pode **adicionar** exigências:

| Valor | Efeito | Pode substituir o gate legal? |
|---|---|---|
| `theory_exam_approved` | Nenhuma exigência adicional | É o próprio gate legal |
| `theory_exam_approved_plus_course` | Exige também a conclusão do curso do CFC | Não; adiciona |
| `theory_exam_approved_plus_hours` | Exige também a carga pedagógica do CFC | Não; adiciona |
| `course_completed_only` | **Proibido** | Relaxaria o gate legal; viola arts. 35 a 37 |

### 4.3 Decisão por tipo de processo

| `processType` | Teoria obrigatória? | Gate para aula prática | Gate para exame prático |
|---|---|---|---|
| `FIRST_HABILITATION_A` | Sim | Exame aprovado + Licença de Aprendizagem | 2 h práticas |
| `FIRST_HABILITATION_B` | Sim | Exame aprovado + Licença de Aprendizagem | 2 h práticas |
| `FIRST_HABILITATION_AB` | Sim | Exame aprovado + Licença de Aprendizagem | 2 h por categoria (4 h) |
| `ADDITION_A` / `ADDITION_B` | **Não** (art. 62) | Licença de Aprendizagem após exame médico (art. 63) | 2 h práticas |
| `CHANGE_C` / `CHANGE_D` / `CHANGE_E` | **Não** (art. 52) | Licença de Aprendizagem após médico + toxicológico (art. 55) | 10 h práticas |
| `ACC` | Sim (exame teórico) | Aulas práticas dispensadas (art. 35, §4º) | Exame após aprovação teórica (art. 35, §5º) |
| `DOWNGRADE_*` (rebaixamento) | **Não** (art. 54) | Não há curso prático | Dispensado (art. 54, §1º) |

### 4.4 Por que não carga horária nem presença

- A Res. 1.020/2025 retirou a carga horária mínima do curso teórico (art. 21).
- A Portaria 923/2025, Anexo I, “A”, é expressa: “Carga horária mínima: **inexistente**”.
- A frequência mínima de 90% por módulo era da Res. 789/2020, revogada.
- Se o CFC quiser 45 h ou 90% de presença, isso é legítimo como **política pedagógica interna**, mas não pode ser apresentado como exigência do CONTRAN nem ser a única condição para a prática.

---

## 5. Cruzamento com as RN-01..RN-12

| RN | Texto atual | Classificação | Base legal | Ajuste recomendado |
|---|---|---|---|---|
| RN-01 | Teoria é pré-requisito da prática | **Parcialmente legal** | Res. 1.020/2025, arts. 35 a 37 | Aplicar só em `FIRST_HABILITATION_A/B/AB`; gate = exame + licença; não usar horas/presença como gate legal. |
| RN-02 | Aula prática individual | Cliente | — | Manter; a lei exige supervisão, não necessariamente 1:1, mas 1:1 é política. |
| RN-03 | Instrutor só na categoria habilitada | Legal | Lei 12.302/2010, art. 3º, parágrafo único; Res. 1.020/2025, arts. 109 e 110 | Validar categoria igual ou inferior. A regra federal é nacional; a UF só detalha credenciamento. |
| RN-04 | Veículo disponível (não em manutenção) | Cliente | — | Manter; complementa requisitos legais do veículo. |
| RN-05 | Sem conflito de horário | Cliente/projeto | — | Manter. |
| RN-06 | Moto não pode na chuva | **Cliente** | — | Não apresentar como proibição legal; mensagem de política de segurança. |
| RN-07 | Alagamento remarca todas | **Cliente** | — | Idem. |
| RN-08 | Consulta previsão do tempo | Projeto | — | Manter. |
| RN-09 | Turma de 15 alunos | **Cliente** | Federal: art. 119, I (salas compatíveis), sem número | Não chamar de limite legal; parametrizar por UF. |
| RN-10 | Manutenção reflete disponibilidade | Cliente/projeto | — | Manter. |
| RN-11 | Notificação 1 dia antes | Cliente | — | Manter. |
| RN-12 | Relatório individual | Cliente | — | Manter. |

**Resumo:** apenas RN-01 (parcialmente), RN-03 (parcialmente) e RN-04 (indiretamente) tocam exigência legal. As demais são regras do cliente ou decisões de projeto. Nenhuma RN pode ser descrita na interface como “exigência do CONTRAN” sem base no quadro acima.

---

## 6. O que depende do DETRAN da UF

| Tema | Regra federal | O que a UF define | Parâmetro | Ação |
|---|---|---|---|---|
| Capacidade da sala teórica | Art. 119, I: “salas compatíveis”, sem número | m²/aluno, área mínima, máximo de alunos | LEG-014 a LEG-016 | Consultar portaria de credenciamento |
| Toxicológico A/B | Art. 148-A, §10: exigência legal | Implantação, clínicas, fluxo | LEG-046 | Confirmar no DETRAN |
| Instrutor autônomo | Art. 36, I: permitido | Credenciamento e autorização | LEG-055 | Confirmar no DETRAN |
| Registro das aulas práticas | Arts. 36 a 40: RENACH | Sistemas, rastreabilidade, prazos | — | Integrar ou registrar evidência |
| Veículo | Art. 39 e CTB, art. 154 | Vistoria, duplo comando, identificação | LEG-035, LEG-059 | Confirmar no DETRAN |
| Exame teórico/prático | Arts. 31 a 47 | Agendamento, local, taxa, aplicação | LEG-019, LEG-020 | Configurar por UF |
| Curso de mudança C/D/E | Art. 52 | Vínculo com autoescola/SENAT | LEG-028 a LEG-030 | Confirmar no DETRAN |
| Validade do processo | Art. 13, §1º: indeterminado | Não pode encurtar | LEG-001 | Manter indeterminado |
| Validade do exame médico | CTB, art. 147, §2º (renovação) | Regra do candidato | LEG-043 | Confirmar no DETRAN |
| Limite diário de aulas | Sem regra federal localizada | Pode haver regra estadual | LEG-032 | Confirmar no DETRAN |

**Regra:** a UF pode detalhar **procedimento** e **credenciamento**. Não pode reduzir piso federal nem criar exigência federal inexistente sem base local. Quando a UF exigir algo a mais, o sistema deve mostrar a norma estadual e o parâmetro correspondente.

---

## 7. Modelo de dados proposto

> **Isto é uma proposta para o arquiteto e o agente `mysql`; não é migration e não foi executado.**
> O ADR-002 hoje lista 14 tabelas. A inclusão de `settings` e `setting_history` levaria a 16, ainda acima do mínimo de 6 exigido pela disciplina. A decisão precisa de ADR.

### 7.1 Tabela `settings`

```sql
-- Proposta conceitual. Não executar sem ADR.
CREATE TABLE settings (
  id              BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  setting_key     VARCHAR(80)  NOT NULL,
  uf              CHAR(2)      NULL,
  value_json      JSON         NOT NULL,
  value_type      ENUM('boolean','integer','decimal','string','enum','duration','json') NOT NULL,
  scope           ENUM('federal','state','client','project') NOT NULL,
  enforcement     ENUM('block','warn','record','info') NOT NULL,
  legal_ref       VARCHAR(200) NULL,
  description     VARCHAR(500) NOT NULL,
  editable        BOOLEAN      NOT NULL DEFAULT TRUE,
  effective_from  DATETIME     NULL,
  created_at      DATETIME     NOT NULL,
  updated_at      DATETIME     NOT NULL,
  UNIQUE KEY uq_settings_key_uf (setting_key, uf)
);
```

> **Atenção (MySQL):** `UNIQUE (setting_key, uf)` permite múltiplas linhas com `uf IS NULL`. Para o escopo nacional, usar `uf = ''` (string vazia) ou um índice funcional; não confiar em `NULL` para unicidade.

### 7.2 Tabela `setting_history`

```sql
-- Proposta conceitual. Não executar sem ADR.
CREATE TABLE setting_history (
  id                 BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  setting_id         BIGINT UNSIGNED NOT NULL,
  old_value_json     JSON         NULL,
  new_value_json     JSON         NOT NULL,
  changed_by_user_id BIGINT UNSIGNED NOT NULL,
  changed_at         DATETIME     NOT NULL,
  reason             VARCHAR(255) NULL,
  CONSTRAINT fk_setting_history_setting FOREIGN KEY (setting_id) REFERENCES settings(id),
  CONSTRAINT fk_setting_history_user    FOREIGN KEY (changed_by_user_id) REFERENCES users(id)
);
```

### 7.3 Regras de seed

- Seed inicial com **todos os parâmetros federais** (`scope='federal'`, `editable=false`) e os valores padrão deste documento.
- Seed por UF somente para parâmetros `state` confirmados; não inventar valores estaduais.
- Seed de cliente com os valores da RN-09 e das políticas da autoescola, marcados `scope='client'`.
- Nenhum seed pode gravar valor federal mais permissivo que o texto legal.

### 7.4 Consulta do valor efetivo

```text
1. Ler o parâmetro federal (obrigatório).
2. Se existir linha com uf = UF atual, aplicar somente se endurecer.
3. Se existir linha de cliente, aplicar somente se endurecer.
4. Se existir linha de projeto, usar apenas para UI/operacional.
5. Registrar a versão usada no agendamento.
```

---

## 8. Validação no domínio e mensagens

### 8.1 Pseudocódigo da regra de pré-requisito

```ts
// Ilustrativo. A implementação é do agente backend.
const gate = theoryPrerequisiteRule.evaluate({
  processType,
  theoryExamApprovedAt,
  theoryExamScore,
  learningLicenseStatus,
  cfcCourseCompletedAt,
  cfcHours,
  settings,
});

if (gate.blocked) {
  throw new BusinessRuleError(gate.code, gate.message, { legalRef: gate.legalRef });
}
```

### 8.2 Códigos de erro sugeridos

| Código | Quando | Mensagem pt-BR |
|---|---|---|
| `THEORY_EXAM_NOT_APPROVED` | Falta aprovação no exame teórico | “Agendamento bloqueado: aprovação no exame teórico não registrada (Res. CONTRAN 1.020/2025, arts. 33 e 34).” |
| `LEARNING_LICENSE_NOT_ISSUED` | Falta Licença de Aprendizagem | “Agendamento bloqueado: Licença de Aprendizagem não expedida (Res. CONTRAN 1.020/2025, art. 35).” |
| `PRACTICAL_HOURS_INSUFFICIENT` | Carga prática abaixo do mínimo | “Agendamento bloqueado: carga prática mínima de 2 h não cumprida (Res. CONTRAN 1.020/2025, art. 38).” |
| `THEORY_NOT_REQUIRED` | Adição/mudança sem teoria | “Este processo não tem etapa teórica; o sistema não deve bloquear por teoria (Res. CONTRAN 1.020/2025, arts. 52 e 62).” |
| `CLASS_CAPACITY_EXCEEDED` | Turma acima do limite | “Turma lotada: capacidade máxima de 15 alunos (regra da autoescola, RN-09).” |
| `VEHICLE_AGE_EXCEEDED` | Veículo acima da idade máxima | “Veículo incompatível: idade máxima de 12 anos para a categoria B (CTB, art. 154, §2º, II).” |
| `INSTRUCTOR_CATEGORY_MISMATCH` | Instrutor sem categoria | “Instrutor não habilitado para a categoria desta aula (Lei 12.302/2010, art. 3º, parágrafo único; Res. CONTRAN 1.020/2025, arts. 109 e 110).” |
| `TOXICOLOGICAL_REQUIRED` | Falta toxicológico | “Exame toxicológico obrigatório para a categoria C (CTB, art. 148-A).” |

### 8.3 Mensagens que **não** podem ser usadas

| Mensagem proibida | Por quê | Substituta |
|---|---|---|
| “Exigência do CONTRAN: 45 horas de curso teórico” | A carga mínima foi extinta (art. 21) | “Política interna da autoescola: 45 horas de curso teórico.” |
| “A lei proíbe aula de moto na chuva” | RN-06 é regra do cliente | “Remarcação por política de segurança da autoescola (RN-06).” |
| “Limite legal de 15 alunos por turma” | RN-09 é regra do cliente; federal só exige sala compatível | “Capacidade definida pela autoescola (RN-09).” |
| “O processo vence em 12 meses” | O processo é indeterminado (art. 13, §1º) | “O processo permanece aberto até o encerramento previsto no art. 13.” |
| “Curso concluído libera a aula prática” | Falta o exame e a licença | “Curso concluído habilita ao exame teórico; a prática exige aprovação e Licença de Aprendizagem.” |

---

## 9. Testes recomendados

### 9.1 Pré-requisito teórico

- `FIRST_HABILITATION_B` com `theoryExamApprovedAt = null` → `THEORY_EXAM_NOT_APPROVED`.
- `FIRST_HABILITATION_B` com exame aprovado e `learningLicenseStatus = NOT_ISSUED` → `LEARNING_LICENSE_NOT_ISSUED`.
- `FIRST_HABILITATION_B` com exame aprovado e licença `ISSUED` → permitido.
- `FIRST_HABILITATION_B` com curso concluído, mas sem exame → bloqueado.
- `ADDITION_B` sem teoria → permitido (desde que médico e licença).
- `CHANGE_C` sem teoria → permitido (desde que toxicológico, médico e licença).
- `ACC` sem horas práticas → permitido para o exame prático após a teoria.

### 9.2 Carga prática

- `FIRST_HABILITATION_A` com 1,9 h → bloqueado; com 2,0 h → permitido.
- `FIRST_HABILITATION_AB` com 2 h totais → bloqueado; com 4 h → permitido.
- `CHANGE_C` com 9,9 h → bloqueado; com 10 h → permitido.
- `ACC` com 0 h → permitido.
- `DOWNGRADE_E_TO_C` com 0 h → permitido (art. 54, §1º).
- `DOWNGRADE_E_TO_B` sem toxicológico → permitido (art. 54, §2º).
- `DOWNGRADE_E_TO_D` sem toxicológico → bloqueado (art. 54, §2º só dispensa para B).

### 9.3 Turma teórica

- 15 alunos → permitido pela RN-09.
- 16 alunos → bloqueado pela RN-09.
- UF com máximo 35 e cliente com 15 → 16 bloqueado pelo cliente.
- UF com área mínima 1,2 m² e sala de 18 m² → 15 alunos bloqueados por área.

### 9.4 Processo

- Processo aberto há 5 anos, sem encerramento → continua aberto; nenhum job de expiração.
- Processo com CNH expedida → encerrado.
- Processo com óbito → encerrado.

### 9.5 Instrutor e veículo

- Instrutor categoria B tentando aula C → bloqueado.
- Instrutor categoria C tentando aula B → permitido (igual ou inferior).
- Veículo A com 8 anos e 1 dia → bloqueado.
- Veículo B com 12 anos e 1 dia → bloqueado.
- Veículo C com 20 anos e 1 dia → bloqueado.

### 9.6 Precedência de parâmetros

- Cliente tenta reduzir carga prática de 2 h para 1 h → configuração rejeitada.
- UF exige 4 h e cliente 2 h → efetivo 4 h.
- UF não exige toxicológico A/B e cliente exige → efetivo exigido (cliente endureceu).
- Parâmetro federal alterado pela UI → botão desabilitado; API rejeita.

### 9.7 LGPD

- Log com CPF, CNH ou telefone → mascarado.
- Acesso de instrutor a aluno não vinculado → negado.
- Alteração de parâmetro → registro em `setting_history` com usuário e motivo.

---

## 10. Itens A CONFIRMAR

| # | Item | Por que | Como verificar | Impacto |
|---|---|---|---|---|
| C-01 | UF do cliente | Capacidade de sala, toxicológico, instrutor autônomo e vistoria variam | Perguntar ao arquiteto/cliente | Define os parâmetros `state` |
| C-02 | Capacidade/área da sala na UF | Federal só exige “salas compatíveis” | Portaria de credenciamento da UF | LEG-014 a LEG-016 |
| C-03 | Toxicológico A/B na UF | Exigência legal, implantação gradual | Consultar DETRAN da UF | LEG-046 |
| C-04 | Instrutor autônomo na UF | Nem toda UF credenciou | Consultar DETRAN da UF | LEG-055 |
| C-05 | Duplo comando/vistoria do veículo na UF | Federal não exige duplo comando | Consultar DETRAN da UF | LEG-035, LEG-059 |
| C-06 | Validade do exame médico do candidato | Art. 147, §2º trata da renovação do condutor | Consultar DETRAN da UF | LEG-043 |
| C-07 | Validade do resultado do exame teórico/prático | A norma federal não fixa prazo | Consultar DETRAN da UF | LEG-006, LEG-007 |
| C-08 | Limite diário de aulas práticas | Res. 789/2020 previa 3 h; não localizada regra equivalente | Consultar DETRAN da UF | LEG-032 |
| C-09 | Vínculo do instrutor no curso de mudança C/D/E | Portaria SC 14/2026 exige vínculo; regra federal não detalha | Consultar DETRAN da UF | LEG-028 a LEG-030 |
| C-10 | Registro/rastreabilidade das aulas práticas | Cada UF tem sistema e portaria | Consultar DETRAN da UF | Integração/evidência |
| C-11 | Aceitação de evidência manual | Define se o CFC registra certificado ou consulta RENACH | Decisão de arquitetura | Modelo de evidência |
| C-12 | Retenção de dados LGPD | Não há prazo único na LGPD | ADR-008 + cliente | LEG-069 |
| C-13 | ~~Texto do art. 47, §2º (tentativas práticas)~~ **Resolvido** | Confirmado no DOU: “sem limitação de tentativas” e 2ª tentativa sem taxa adicional | — | LEG-037, LEG-038 |
| C-14 | Critério de aprovação no exame prático | Art. 45 mudou a lógica de faltas | Conferir no DOU | LEG-039, LEG-040 |

---

## 11. Fontes consultadas (2026-11-26)

### 11.1 Normas federais

| Norma | Link | Uso neste documento |
|---|---|---|
| CTB — Lei nº 9.503/1997 (texto consolidado) | https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm | Arts. 140, 143, 145, 147, 148, 148-A, 154 |
| Resolução CONTRAN nº 1.020/2025 (DOU 09/12/2025) | https://www.in.gov.br/en/web/dou/-/resolucao-contran-n-1-020-de-1-de-dezembro-de-2025-674131330 | Arts. 4º, 13, 21, 24, 31 a 41, 45, 47, 49, 52, 54, 55, 57, 62, 63, 109, 110, 119 |
| Resolução CONTRAN nº 1.020/2025 (PDF gov.br) | https://www.gov.br/transportes/pt-br/assuntos/transito/conteudo-contran/resolucoes/Resolucao10202025.pdf | Conferência do texto |
| Portaria SENATRAN nº 923/2025 (DOU 11/12/2025) | https://www.gov.br/transportes/pt-br/assuntos/transito/arquivos-senatran/portarias/2025/Portaria9232025.pdf | Anexo I: teoria inexistente; 2 h práticas; 2 h adição |
| Lei nº 12.302/2010 (Instrutor de Trânsito) | https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2010/lei/l12302.htm | Arts. 3º e 4º, I a VII |
| Lei nº 14.921/2024 (idade máxima dos veículos) | https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2024/lei/l14921.htm | CTB, art. 154, §2º |
| Lei nº 15.153/2025 (toxicológico A/B) | https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2025/lei/l15153.htm | CTB, art. 148-A, §10 |
| Lei nº 15.428/2026 (renovação e CNH digital) | https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2026/lei/l15428.htm | CTB, art. 148, §§6º e 7º; art. 159 |
| LGPD — Lei nº 13.709/2018 | https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm | Arts. 16 e 46 |

### 11.2 Evidências de implementação por DETRAN (não são normas)

| Órgão | Link | Uso |
|---|---|---|
| Detran-DF | https://www.detran.df.gov.br/w/detran-df-avanca-na-implementacao-das-novas-regras-de-habilitacao | 2 h/2 h/10 h; processo indeterminado; 30/20 |
| Detran-ES | https://detran.es.gov.br/Not%C3%ADcia/detran-es-comeca-a-atender-medidas-da-cnh-do-brasil | Curso antes/depois; LA após aprovação |
| Detran-PR | https://www.detran.pr.gov.br/Noticia/Informacoes-sobre-mudancas-no-processo-de-habilitacao-Resolucao-Contran-10202025 | 60 min; 20 acertos; transição |
| Detran-RS | https://www.detran.rs.gov.br/cnh-do-brasil-novas-regras-entram-em-vigor-no-rs-nesta-segunda-05 | Implementação; instrutor autônomo pendente |
| Detran-GO | https://goias.gov.br/detran/detran-go-simplifica-prova-pratica-de-direcao-e-reduz-custos-para-novos-condutores/ | 2 h A/B; 10 h C/D/E; 20 acertos |
| Detran-MT | https://www.detran.mt.gov.br/documents/d/detran/4-check-list-credenciamento-inicial-cfc-1-pdf | Sala: 1,2 m²/aluno; 15; máximo 35 |
| Detran-RS (Portaria 181/2016, atualizada pela 191/2026) | https://admin.detran.rs.gov.br/upload/arquivos/202604/30190825-portaria-181-2016-regulamento-dos-cfcs-atualizada-ate-191-2026.pdf | Sala: 6 m² para 1 aluno + 1,2 m² por aluno adicional |
| Detran-SC (Portaria 14/2026) | https://mtsp.detran.sc.gov.br/portarias_web/uploads/portarias_normativas/2026/1791893861_Portaria%20Normativa%2014_26%20-%20Regulamenta%C3%A7%C3%A3o%20do%20Registro%20e%20Controle%20das%20Aulas%20Pr%C3%A1ticas%20de%20Dire%C3%A7%C3%A3o%20Veicular%20em%20Santa%20Catarina.pdf | 10 h mudança; vínculo do instrutor |
| Detran-SP (transição) | https://www.detran.sp.gov.br/ | Toxicológico pendente de regulamentação em 2025 |

> **Nota metodológica:** páginas de DETRAN e portais jurídicos foram usados para **localizar** o texto oficial e confirmar a implementação. Em caso de divergência, prevalece a norma federal publicada no DOU/Planalto.

---

## 12. Resumo para o arquiteto

1. **A-01 está resolvida:** o gate legal é `exame teórico aprovado + Licença de Aprendizagem`, não carga horária nem presença.
2. **A carga teórica mínima federal é zero:** `theory.minHours.* = 0`; qualquer 45 h é política do CFC.
3. **A carga prática mínima é 2 h / 2 h por categoria / 10 h / 0 h:** são pisos legais, não “padrões de mercado”.
4. **A RN-01 só se aplica à primeira habilitação A/B:** adição e mudança C/D/E não têm etapa teórica.
5. **A RN-09 é regra do cliente:** o federal só exige sala compatível; a capacidade de 15 alunos é da autoescola.
6. **O processo é indeterminado:** não criar expiração de 12 meses.
7. **A categoria do instrutor é regra federal:** categoria igual ou inferior (Lei 12.302/2010, art. 3º, parágrafo único). Não é apenas estadual.
8. **Rebaixamento não tem curso prático nem exame de direção:** art. 54, §1º; para B, dispensa também o toxicológico (§2º).
9. **O que depende da UF:** capacidade de sala, toxicológico A/B, instrutor autônomo, vistoria/duplo comando e validade de exames. O catálogo tem os parâmetros e os itens `A CONFIRMAR`.
