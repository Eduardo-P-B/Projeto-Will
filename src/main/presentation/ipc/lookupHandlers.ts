import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import type {
  AddressLookupDto,
  FipeLookupInputDto,
  FipeQuoteDto,
  HolidayDto,
} from '../../../shared/dto';
import { ok } from '../../../shared/result';
import type { AuthService } from '../../application/services/auth/AuthService';
import type { LookupService } from '../../application/services/lookups/LookupService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

/** Consultas CEP/FIPE: partem sempre do main (nunca do renderer) e exigem sessão de administrador. */
export class LookupIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
    private readonly lookups: LookupService,
  ) {}

  register(): void {
    this.ipc.handle(
      IpcChannels.lookupsCep,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { cep: string }) => {
        try {
          return ok<AddressLookupDto>(await this.lookups.lookupCep(input));
        } catch (error) {
          return toApiError<AddressLookupDto>(error);
        }
      }),
    );
    this.ipc.handle(
      IpcChannels.lookupsHolidays,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: { year: number }) => {
        try {
          return ok<readonly HolidayDto[]>(await this.lookups.listHolidays(input));
        } catch (error) {
          return toApiError<readonly HolidayDto[]>(error);
        }
      }),
    );
    this.ipc.handle(
      IpcChannels.lookupsFipe,
      withIpcGuard(this.auth, { roles: ['admin'] }, async (input: FipeLookupInputDto) => {
        try {
          return ok<FipeQuoteDto>(await this.lookups.lookupFipe(input));
        } catch (error) {
          return toApiError<FipeQuoteDto>(error);
        }
      }),
    );
  }
}
