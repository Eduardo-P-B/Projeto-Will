# ADR-001 — Stack e estrutura de pastas

- **Status:** Aceita
- **Data:** 2026-11-26
- **Decisores:** arquiteto
- **Relacionados:** ADR-004, ADR-002

## Contexto

A disciplina exige aplicação **desktop em Electron** com **toda a lógica em TypeScript** (sem `.js`
de lógica), código **modularizado em classes** e interface com **Bootstrap 5** funcionando offline.
O cliente pede três perfis de acesso, banco relacional e integrações HTTP.

Precisamos de uma estrutura que deixe as regras de negócio testáveis sem Electron e sem banco, e
que impeça que a lógica "vaze" para handlers IPC ou para o renderer.

## Decisão

1. **Stack:** Node.js + Electron + TypeScript `strict`, MySQL 8 com `mysql2/promise`, HTML +
   Bootstrap 5 instalado via npm, sem framework SPA.
2. **Arquitetura em camadas** dentro do processo principal:
   `domain → application → infrastructure`, com `presentation` (IPC) e `bootstrap` (composition root).
3. **Build:** `tsc` para `main` e `preload` (CommonJS) e `esbuild` para empacotar o renderer;
   `tsc --noEmit` como typecheck no `npm run build`. `dist/` fora do versionamento.
4. **Validação de entrada:** `zod` nos validadores da camada `application`.
5. **Testes:** Vitest para unidade e integração.
6. **Pastas:** conforme `docs/03-arquitetura.md`, seção 3.

## Alternativas consideradas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| TypeScript puro sem bundler no renderer | menos dependências | `import` de Bootstrap e resolução de módulos no Chromium ficam frágeis | rejeitada |
| React/Vue no renderer | produtividade | contraria "sem framework SPA" do AGENTS.md e esconde a fronteira | rejeitada |
| `webpack` em vez de `esbuild` | ecossistema maduro | configuração pesada para um app pequeno | rejeitada |
| Validação manual sem `zod` | zero dependência | duplicação e erros silenciosos | rejeitada |
| Jest em vez de Vitest | maturidade | configuração ESM/TS mais lenta | rejeitada |
| Estrutura "por tipo de arquivo" (todos os serviços juntos) | simples no começo | não sustenta 7 agregados e 12 RNs | rejeitada |

## Consequências

**Positivas**

- Regras testáveis sem Electron e sem MySQL.
- Fronteira renderer/main explícita e auditável.
- Build rápido e determinístico.

**Negativas / custos**

- Duas ferramentas de build (`tsc` + `esbuild`) exigem script bem documentado.
- `zod` adiciona uma dependência de runtime no main.
- Disciplina manual para não importar `electron` dentro do domínio (mitigada por lint de import).

## Critérios de verificação

- `npm run build` gera `dist/` sem `.js` em `src/`.
- `src/main/domain` não importa `electron`, `mysql2` nem `node:http`.
- Todo serviço é uma classe com dependências recebidas no construtor.
