import type { Paged, UserCreateInputDto, UserDto, UserListQueryDto, UserUpdateInputDto } from '../../shared/dto';
import type { ApiResult } from '../../shared/result';

export class UsersService {
  async list(query?: UserListQueryDto): Promise<ApiResult<Paged<UserDto>>> {
    return window.api.users.list(query);
  }

  async get(id: string): Promise<ApiResult<UserDto>> {
    return window.api.users.get(id);
  }

  async create(input: UserCreateInputDto): Promise<ApiResult<UserDto>> {
    return window.api.users.create(input);
  }

  async update(input: UserUpdateInputDto): Promise<ApiResult<UserDto>> {
    return window.api.users.update(input);
  }

  async delete(id: string): Promise<ApiResult<void>> {
    return window.api.users.delete(id);
  }
}
