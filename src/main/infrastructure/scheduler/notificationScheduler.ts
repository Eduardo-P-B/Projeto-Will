import type { NotificationService } from '../../application/services/engagement/NotificationService';

/**
 * Executa `runCycle` periodicamente (RN-11). O ciclo é idempotente: no máximo um lembrete por aula,
 * e quem ficou com o app fechado recebe o lembrete pendente na próxima abertura.
 */
export class NotificationScheduler {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(
    private readonly service: NotificationService,
    private readonly intervalMs: number = 5 * 60 * 1000,
    private readonly onError: (error: unknown) => void = (error) =>
      console.error('[notifications] ciclo falhou', error),
  ) {}

  start(): void {
    if (this.timer) return;
    void this.tick();
    this.timer = setInterval(() => void this.tick(), this.intervalMs);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** Um ciclo; ignora chamadas sobrepostas e nunca lança. */
  async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      await this.service.runCycle();
    } catch (error) {
      this.onError(error);
    } finally {
      this.running = false;
    }
  }
}
