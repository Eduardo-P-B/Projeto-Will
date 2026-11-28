import type {
  Paged,
  StudentCreateInputDto,
  StudentDto,
  StudentListQueryDto,
  StudentUpdateInputDto,
} from '../../shared/dto';
import type { ApiResult } from '../../shared/result';

export class StudentsService {
  async list(query?: StudentListQueryDto): Promise<ApiResult<Paged<StudentDto>>> {
    return window.api.students.list(query);
  }

  async get(id: string): Promise<ApiResult<StudentDto>> {
    return window.api.students.get(id);
  }

  async create(input: StudentCreateInputDto): Promise<ApiResult<StudentDto>> {
    return window.api.students.create(input);
  }

  async update(input: StudentUpdateInputDto): Promise<ApiResult<StudentDto>> {
    return window.api.students.update(input);
  }

  async delete(id: string): Promise<ApiResult<void>> {
    return window.api.students.delete(id);
  }
}
