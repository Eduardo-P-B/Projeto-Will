import type {
  InstructorCreateInputDto,
  InstructorDto,
  InstructorListQueryDto,
  InstructorUpdateInputDto,
  Paged,
} from '../../shared/dto';
import type { ApiResult } from '../../shared/result';

export class InstructorsService {
  async list(query?: InstructorListQueryDto): Promise<ApiResult<Paged<InstructorDto>>> {
    return window.api.instructors.list(query);
  }

  async get(id: string): Promise<ApiResult<InstructorDto>> {
    return window.api.instructors.get(id);
  }

  async create(input: InstructorCreateInputDto): Promise<ApiResult<InstructorDto>> {
    return window.api.instructors.create(input);
  }

  async update(input: InstructorUpdateInputDto): Promise<ApiResult<InstructorDto>> {
    return window.api.instructors.update(input);
  }

  async delete(id: string): Promise<ApiResult<void>> {
    return window.api.instructors.delete(id);
  }
}
