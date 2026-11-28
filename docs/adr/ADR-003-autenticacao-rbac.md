# ADR-003 — Autenticação, hash de senha e RBAC

- **Status:** Aceita
- **Data:** 2026-11-26
- **Atualizada em:** 2026-11-27 (biblioteca de hash — ver "Revisão 2026-11-27")
- **Decisores:** arquiteto
- **Relacionados:** ADR-004, ADR-008

## Contexto

O cliente define três perfis: **administrador**, **instrutor** e **aluno**. A disciplina exige
segurança pensada desde o início e justificada: senhas nunca em texto puro, controle de acesso
adequado ao domínio e cuidado com dados sensíveis.

O app é desktop e roda na máquina da autoescola, com banco local. Não há servidor de autenticação,
mas o risco não é zero: qualquer usuário do sistema operacional pode abrir o app, e o renderer
nunca pode ser fonte de verdade sobre permissões.

## Decisão

1. **Hash de senha:** Argon2id via **`hash-wasm`** (WASM, formato PHC `$argon2id$v=19$...`),
   parâmetros `memorySize 19 MB`, `iterations 2`, `parallelism 1`, saída de 32 bytes; salt único
   por usuário (16 bytes aleatórios). Seeds usam salt fixo documentado para permanecerem
   reproduzíveis. Ver "Revisão 2026-11-27" abaixo.
2. **Sessão:** objeto mantido **exclusivamente no processo principal** (`SessionStore` em memória),
   com `userId`, `role`, `issuedAt` e `expiresAt` (8 h de inatividade). O renderer recebe apenas
   `{ id, name, role }` — nunca token, nunca hash.
3. **RBAC no main:** cada handler IPC é registrado com o perfil mínimo exigido; o wrapper de
   autorização roda **antes** da validação de payload e do serviço. Esconder botão na UI é apenas
   conveniência, nunca controle.
4. **Matriz de permissões:**

| Recurso | admin | instructor | student |
|---|---|---|---|
| Usuários e perfis | CRUD | — | — |
| Alunos | CRUD | leitura | leitura do próprio |
| Instrutores | CRUD | leitura do próprio | — |
| Veículos / manutenções | CRUD | leitura | — |
| Turmas teóricas | CRUD | leitura das próprias | leitura das matriculadas |
| Aulas práticas | CRUD | leitura das próprias + registrar realização/observação | leitura das próprias |
| Agendamento e remarcação | sim | não | não |
| Relatórios | todos | dos próprios alunos | do próprio |
| Notificações | envio e leitura | leitura das próprias | leitura das próprias |
| Integrações (CEP, FIPE) | sim | não | não |
| Previsão do tempo / feriados | sim | leitura | — |

5. **Bloqueio por tentativas:** após 5 falhas consecutivas para o mesmo e-mail, bloqueio de 5
   minutos (contador em memória).
6. **Primeiro acesso:** usuário criado pelo admin recebe senha temporária e é obrigado a trocá-la no
   primeiro login (`must_change_password`).

## Alternativas consideradas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| `argon2` / `node:crypto` | API nativa, sem WASM | O `node:crypto` do Electron 45 (BoringSSL) **não implementa Argon2** e o login falhava em runtime | rejeitada |
| bcrypt | maduro e simples | Argon2id é o recomendado atual (OWASP) | rejeitada |
| SHA-256 + salt manual | zero dependência | inadequado para senha (rápido por design) | rejeitada |
| JWT no renderer | padrão web | expõe token ao renderer e permite replay via DevTools | rejeitada |
| Sessão persistida em arquivo | "lembrar-me" | amplia superfície de vazamento em máquina compartilhada | rejeitada |
| Permissões só na UI | menos código | viola o requisito de segurança | rejeitada |

## Consequências

**Positivas**

- Mesmo chamando `ipcRenderer.invoke` manualmente, o usuário não obtém dado fora do seu perfil.
- Senha nunca trafega nem reside no renderer.

**Negativas / custos**

- Sessão em memória exige novo login ao reiniciar o app (aceitável).
- Argon2id consome CPU no login (≈ 100–500 ms no WASM, aceitável).
- O `hash-wasm` adiciona ~11 kB (gzip) e um binário WASM embutido em base64; não há dependência
  nativa para compilar, o que simplifica o setup em Windows.
- Toda nova rota IPC precisa declarar perfil — risco de esquecimento, mitigado por teste que varre
  o registro de canais e falha se algum não tiver perfil.

## Critérios de verificação

- Teste de unidade: hash gerado difere do texto puro e `verify` retorna verdadeiro.
- Teste de integração: chamada IPC de aluno a `students:create` retorna `FORBIDDEN`.
- Teste de varredura: 100% dos canais registrados possuem política de perfil.
- **Smoke de runtime:** `npm run smoke` valida hash/verify e login demo **dentro do Electron**
  (o Vitest roda no Node/OpenSSL e não detecta a limitação do BoringSSL).

## Revisão 2026-11-27

A decisão original usava `crypto.argon2` do `node:crypto`. Os testes passavam (Vitest/Node com
OpenSSL), mas no Electron 45.5.0 (Node 24.22.3, Chromium 156, BoringSSL) a chamada lança
`Argon2 algorithm not supported`. Como `verify()` tratava qualquer exceção como senha inválida,
**todo login falhava** com "E-mail ou senha inválidos".

Decisão revista: trocar a implementação para `hash-wasm`, mantendo a interface `PasswordHasher`
e os mesmos parâmetros de custo. Hashes passam ao formato PHC padrão e os seeds foram
regenerados. Foi adicionado `npm run smoke`, que executa o fluxo dentro do Electron e falha o
build de verificação se o Argon2id voltar a quebrar.
