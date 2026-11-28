import type { Session } from 'electron';

/**
 * Política de segurança de conteúdo aplicada pelo processo principal (ADR-004).
 *
 * A mesma política está replicada como `<meta http-equiv>` em `src/renderer/index.html`,
 * porque o renderer é carregado via `file://` e o Chromium não dispara
 * `onHeadersReceived` para esse esquema. A meta tag é o que efetivamente bloqueia
 * `unsafe-inline`, `unsafe-eval` e qualquer origem remota no documento.
 *
 * `frame-ancestors` é ignorado quando entregue por `<meta>` (spec CSP), por isso consta
 * apenas no cabeçalho HTTP.
 */
export class ContentSecurityPolicy {
  static readonly HEADER_NAME = 'Content-Security-Policy';

  static readonly VALUE = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ');

  /** Aplica o cabeçalho CSP em toda resposta HTTP(S) da sessão padrão. */
  static applyTo(target: Session): void {
    target.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          [ContentSecurityPolicy.HEADER_NAME]: [ContentSecurityPolicy.VALUE],
        },
      });
    });
  }
}
