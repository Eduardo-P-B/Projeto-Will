import type { IpcMain } from 'electron';
import { IpcChannels } from '../../../shared/ipc';
import type { SettingDto, SettingUpdateInputDto } from '../../../shared/dto';
import { ok } from '../../../shared/result';
import type { AuthService } from '../../application/services/auth/AuthService';
import type { SettingsService } from '../../application/services/settings/SettingsService';
import { toApiError } from '../mappers/errorMapper';
import { withIpcGuard } from './authGuard';

/** Parâmetros legais e de negócio (somente admin). O piso federal é só leitura. */
export class SettingsIpcHandlers {
  constructor(
    private readonly ipc: IpcMain,
    private readonly auth: AuthService,
    private readonly settings: SettingsService,
  ) {}

  register(): void {
    this.ipc.handle(
      IpcChannels.settingsList,
      withIpcGuard(this.auth, { roles: ['admin'] }, async () => {
        try {
          return ok<readonly SettingDto[]>(await this.settings.list());
        } catch (error) {
          return toApiError<readonly SettingDto[]>(error);
        }
      }),
    );
    this.ipc.handle(
      IpcChannels.settingsUpdate,
      withIpcGuard(
        this.auth,
        { roles: ['admin'] },
        async (input: SettingUpdateInputDto, session) => {
          try {
            return ok<SettingDto>(await this.settings.update(session.user, input));
          } catch (error) {
            return toApiError<SettingDto>(error);
          }
        },
      ),
    );
  }
}
