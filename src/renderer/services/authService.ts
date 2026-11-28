import type { LoginInputDto, SessionDto } from '../../shared/dto';
import type { ApiResult } from '../../shared/result';

export class AuthService {
  async login(input: LoginInputDto): Promise<ApiResult<SessionDto>> {
    return window.api.auth.login(input);
  }

  async logout(): Promise<ApiResult<void>> {
    return window.api.auth.logout();
  }

  async session(): Promise<ApiResult<SessionDto | null>> {
    return window.api.auth.session();
  }
}
