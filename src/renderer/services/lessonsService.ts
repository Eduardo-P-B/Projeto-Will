import type {
  Paged,
  PracticalLessonDto,
  PracticalLessonListQueryDto,
  PracticalLessonRescheduleInputDto,
  PracticalLessonScheduleInputDto,
  PracticalLessonUpdateStatusInputDto,
} from '../../shared/dto';
import type { ApiResult } from '../../shared/result';

export class LessonsService {
  async list(query?: PracticalLessonListQueryDto): Promise<ApiResult<Paged<PracticalLessonDto>>> {
    return window.api.lessons.list(query);
  }

  async get(id: string): Promise<ApiResult<PracticalLessonDto>> {
    return window.api.lessons.get(id);
  }

  async schedule(input: PracticalLessonScheduleInputDto): Promise<ApiResult<PracticalLessonDto>> {
    return window.api.lessons.schedule(input);
  }

  async reschedule(
    input: PracticalLessonRescheduleInputDto,
  ): Promise<ApiResult<PracticalLessonDto>> {
    return window.api.lessons.reschedule(input);
  }

  async updateStatus(
    input: PracticalLessonUpdateStatusInputDto,
  ): Promise<ApiResult<PracticalLessonDto>> {
    return window.api.lessons.updateStatus(input);
  }
}
