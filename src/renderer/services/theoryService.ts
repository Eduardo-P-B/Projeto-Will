import type {
  LearningLicenseCreateInputDto,
  LearningLicenseDto,
  LearningLicenseListQueryDto,
  LearningLicenseUpdateInputDto,
  Paged,
  TheoryAttendanceInputDto,
  TheoryClassCreateInputDto,
  TheoryClassDto,
  TheoryClassListQueryDto,
  TheoryClassUpdateInputDto,
  TheoryEnrollInputDto,
  TheoryEnrollmentDto,
  TheoryExamCreateInputDto,
  TheoryExamDto,
  TheoryExamListQueryDto,
  TheoryExamUpdateInputDto,
} from '../../shared/dto';
import type { ApiResult } from '../../shared/result';

/** Fachada fina sobre `window.api` para o módulo teórico (turmas, matrículas, exames, licenças). */
export class TheoryService {
  listClasses(q?: TheoryClassListQueryDto): Promise<ApiResult<Paged<TheoryClassDto>>> {
    return window.api.theoryClasses.list(q);
  }
  createClass(i: TheoryClassCreateInputDto): Promise<ApiResult<TheoryClassDto>> {
    return window.api.theoryClasses.create(i);
  }
  updateClass(i: TheoryClassUpdateInputDto): Promise<ApiResult<TheoryClassDto>> {
    return window.api.theoryClasses.update(i);
  }
  cancelClass(id: string): Promise<ApiResult<TheoryClassDto>> {
    return window.api.theoryClasses.cancel(id);
  }

  listEnrollments(classId: string): Promise<ApiResult<readonly TheoryEnrollmentDto[]>> {
    return window.api.theoryEnrollments.list(classId);
  }
  enroll(i: TheoryEnrollInputDto): Promise<ApiResult<TheoryEnrollmentDto>> {
    return window.api.theoryEnrollments.enroll(i);
  }
  unenroll(i: TheoryEnrollInputDto): Promise<ApiResult<void>> {
    return window.api.theoryEnrollments.unenroll(i);
  }
  setAttendance(i: TheoryAttendanceInputDto): Promise<ApiResult<TheoryEnrollmentDto>> {
    return window.api.theoryEnrollments.setAttendance(i);
  }

  listExams(q?: TheoryExamListQueryDto): Promise<ApiResult<Paged<TheoryExamDto>>> {
    return window.api.theoryExams.list(q);
  }
  createExam(i: TheoryExamCreateInputDto): Promise<ApiResult<TheoryExamDto>> {
    return window.api.theoryExams.create(i);
  }
  updateExam(i: TheoryExamUpdateInputDto): Promise<ApiResult<TheoryExamDto>> {
    return window.api.theoryExams.update(i);
  }
  deleteExam(id: string): Promise<ApiResult<void>> {
    return window.api.theoryExams.delete(id);
  }

  listLicenses(q?: LearningLicenseListQueryDto): Promise<ApiResult<Paged<LearningLicenseDto>>> {
    return window.api.learningLicenses.list(q);
  }
  createLicense(i: LearningLicenseCreateInputDto): Promise<ApiResult<LearningLicenseDto>> {
    return window.api.learningLicenses.create(i);
  }
  updateLicense(i: LearningLicenseUpdateInputDto): Promise<ApiResult<LearningLicenseDto>> {
    return window.api.learningLicenses.update(i);
  }
  cancelLicense(id: string): Promise<ApiResult<LearningLicenseDto>> {
    return window.api.learningLicenses.cancel(id);
  }
}
