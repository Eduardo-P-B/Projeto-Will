# ADR-004 — Contratos IPC e isolamento renderer/main

- **Status:** Aceita
- **Data:** 2026-11-26
- **Decisores:** arquiteto
- **Relacionados:** ADR-001, ADR-003

## Contexto

Em Electron, a fronteira entre renderer e main é a principal superfície de ataque. Expor
`ipcRenderer` inteiro, usar `nodeIntegration: true` ou aceitar payload sem validação transforma a
interface em um caminho direto para o banco. A disciplina exige segurança justificada e o AGENTS.md
exige API tipada via `contextBridge`.

## Decisão

1. **Janela:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`,
   `webSecurity: true`, `preload` único.
2. **Preload:** expõe um objeto **por recurso**, com métodos nomeados e tipados. Nunca
   `ipcRenderer`, nunca `invoke(canal, ...)` genérico, nunca `require`.

```ts
// assinatura ilustrativa — implementação na Etapa 2
contextBridge.exposeInMainWorld('api', {
  auth: { login, logout, session },
  students: { list, get, create, update, remove },
  practicalLessons: { list, create, reschedule, cancel },
  // ...
} satisfies PreloadApi);
```

3. **Canais:** nomenclatura `<recurso>:<ação>` (`students:create`), declarados em `src/shared/ipc.ts`
   como constantes — sem string solta no código.
4. **Envelope único:** todo handler devolve `ApiResult<T>`
   (`{ ok: true, data }` | `{ ok: false, error: { code, message, details? } }`).
   Nunca se lança exceção através do IPC: o `errorMapper` converte erro de domínio em código + mensagem pt-BR.
5. **Validação:** payload validado por schema `zod` no main antes de tocar no serviço.
   `details` de validação contém campo e motivo, nunca stack trace.
6. **CSP:** `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:;
   connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'`.
   O renderer **não** faz HTTP: toda chamada externa passa pelo main.
7. **Sem `innerHTML` com dado de usuário:** renderização por `textContent` e `document.createElement`.

## Alternativas consideradas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| Expor `ipcRenderer.invoke` genérico | menos código no preload | permite chamar qualquer canal, anula RBAC de superfície | rejeitada |
| `nodeIntegration: true` | acesso direto a módulos | renderer comprometido = acesso total ao sistema | rejeitada |
| REST local (Express no main) | reuso de conhecimento web | porta aberta, CORS, mais superfície que IPC | rejeitada |
| Chamadas HTTP direto do renderer | simples | exige afrouxar CSP e expõe chaves de API | rejeitada |
| `throw` através do IPC | mensagens prontas | perde o tipo do erro e vaza stack | rejeitada |

## Consequências

**Positivas**

- Superfície de ataque mínima e enumerável (uma lista de canais).
- Erros consistentes e traduzíveis na UI.
- Testável: o `PreloadApi` é uma interface TypeScript.

**Negativas / custos**

- Cada novo caso de uso exige três edições (canal, preload, handler).
- Envelope de resultado obriga checagem de `ok` em todo consumo no renderer.
- CSP restritiva impede bibliotecas que usam `eval` (nenhuma é necessária).

## Critérios de verificação

- `window.api` não contém `invoke`, `send` nem `ipcRenderer`.
- Requisição a canal sem perfil declarado falha na inicialização.
- Payload inválido retorna `VALIDATION_ERROR` sem stack trace.
- Nenhuma chamada `fetch` no bundle do renderer.
