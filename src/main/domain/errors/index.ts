export type DomainErrorCode =
  | 'VALIDATION_ERROR'
  | 'BUSINESS_RULE'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'FORBIDDEN'
  | 'EXTERNAL_API_ERROR';

export interface DomainErrorDetails {
  readonly [key: string]: unknown;
}

export class DomainError extends Error {
  readonly code: DomainErrorCode;
  readonly details?: DomainErrorDetails;

  constructor(code: DomainErrorCode, message: string, details?: DomainErrorDetails) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.details = details;
  }
}

export class ValidationError extends DomainError {
  constructor(message: string, details?: DomainErrorDetails) {
    super('VALIDATION_ERROR', message, details);
  }
}

export class BusinessRuleError extends DomainError {
  constructor(message: string, details?: DomainErrorDetails) {
    super('BUSINESS_RULE', message, details);
  }
}

export class NotFoundError extends DomainError {
  constructor(message: string, details?: DomainErrorDetails) {
    super('NOT_FOUND', message, details);
  }
}

export class ConflictError extends DomainError {
  constructor(message: string, details?: DomainErrorDetails) {
    super('CONFLICT', message, details);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message: string, details?: DomainErrorDetails) {
    super('FORBIDDEN', message, details);
  }
}

/** Falha ao consumir uma API externa (timeout, rede, resposta inválida). Nunca derruba o fluxo sozinha. */
export class ExternalApiError extends DomainError {
  constructor(message: string, details?: DomainErrorDetails) {
    super('EXTERNAL_API_ERROR', message, details);
  }
}
