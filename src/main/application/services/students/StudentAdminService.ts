import { ConflictError, NotFoundError, ValidationError } from '../../../domain/errors';
import type {
  CreateStudentRecord,
  PagedResult,
  StudentAdminRecord,
  StudentAdminRepository,
  UpdateStudentRecord,
} from '../../../domain/repositories/admin';
import type {
  StudentCreateInputDto,
  StudentDto,
  StudentListQueryDto,
  StudentUpdateInputDto,
} from '../../../../shared/dto';
import {
  optionalCep,
  optionalCpf,
  optionalDate,
  optionalEmail,
  optionalId,
  optionalPhone,
  optionalState,
  optionalString,
  optionalStudentStatus,
  parsePagedQuery,
  requireCpf,
  requireId,
  requireString,
} from '../../validators/adminValidators';

export class StudentAdminService {
  constructor(private readonly students: StudentAdminRepository) {}

  async list(input: StudentListQueryDto | undefined): Promise<PagedResult<StudentDto>> {
    const query = parsePagedQuery(input);
    const result = await this.students.list(query);
    return { ...result, items: result.items.map(toStudentDto) };
  }

  async getById(id: unknown): Promise<StudentDto> {
    const studentId = requireId(id);
    const student = await this.students.findById(studentId);
    if (!student) throw new NotFoundError('Aluno não encontrado.', { id: studentId });
    return toStudentDto(student);
  }

  async create(input: StudentCreateInputDto): Promise<StudentDto> {
    const fullName = requireString(input?.fullName, 'fullName', 120);
    const cpf = requireCpf(input?.cpf, 'cpf');
    const existing = await this.students.findByCpf(cpf);
    if (existing) {
      throw new ConflictError('Já existe um aluno com este CPF.', { field: 'cpf' });
    }

    const record: CreateStudentRecord = {
      userId: optionalId(input?.userId, 'userId') ?? null,
      fullName,
      cpf,
      birthDate: optionalDate(input?.birthDate, 'birthDate') ?? null,
      email: optionalEmail(input?.email, 'email') ?? null,
      phone: optionalPhone(input?.phone, 'phone') ?? null,
      cep: optionalCep(input?.cep, 'cep') ?? null,
      street: optionalString(input?.street, 'street', 120) ?? null,
      number: optionalString(input?.number, 'number', 20) ?? null,
      complement: optionalString(input?.complement, 'complement', 80) ?? null,
      neighborhood: optionalString(input?.neighborhood, 'neighborhood', 80) ?? null,
      city: optionalString(input?.city, 'city', 80) ?? null,
      state: optionalState(input?.state, 'state') ?? null,
      desiredCategoryId: optionalId(input?.desiredCategoryId, 'desiredCategoryId') ?? null,
      status: optionalStudentStatus(input?.status, 'status') ?? 'active',
      notes: optionalString(input?.notes, 'notes', 2000) ?? null,
    };

    const created = await this.students.create(record);
    return toStudentDto(created);
  }

  async update(input: StudentUpdateInputDto): Promise<StudentDto> {
    const id = requireId(input?.id);
    const current = await this.students.findById(id);
    if (!current) throw new NotFoundError('Aluno não encontrado.', { id });

    const cpf = optionalCpf(input?.cpf, 'cpf');
    if (cpf && cpf !== current.cpf) {
      const existing = await this.students.findByCpf(cpf);
      if (existing && existing.id !== id) {
        throw new ConflictError('Já existe um aluno com este CPF.', { field: 'cpf' });
      }
    }

    const patch: UpdateStudentRecord = {
      id,
      ...(input?.userId !== undefined ? { userId: optionalId(input.userId, 'userId') ?? null } : {}),
      ...(input?.fullName !== undefined ? { fullName: requireString(input.fullName, 'fullName', 120) } : {}),
      ...(cpf !== undefined ? { cpf } : {}),
      ...(input?.birthDate !== undefined ? { birthDate: optionalDate(input.birthDate, 'birthDate') ?? null } : {}),
      ...(input?.email !== undefined ? { email: optionalEmail(input.email, 'email') ?? null } : {}),
      ...(input?.phone !== undefined ? { phone: optionalPhone(input.phone, 'phone') ?? null } : {}),
      ...(input?.cep !== undefined ? { cep: optionalCep(input.cep, 'cep') ?? null } : {}),
      ...(input?.street !== undefined ? { street: optionalString(input.street, 'street', 120) ?? null } : {}),
      ...(input?.number !== undefined ? { number: optionalString(input.number, 'number', 20) ?? null } : {}),
      ...(input?.complement !== undefined ? { complement: optionalString(input.complement, 'complement', 80) ?? null } : {}),
      ...(input?.neighborhood !== undefined ? { neighborhood: optionalString(input.neighborhood, 'neighborhood', 80) ?? null } : {}),
      ...(input?.city !== undefined ? { city: optionalString(input.city, 'city', 80) ?? null } : {}),
      ...(input?.state !== undefined ? { state: optionalState(input.state, 'state') ?? null } : {}),
      ...(input?.desiredCategoryId !== undefined ? { desiredCategoryId: optionalId(input.desiredCategoryId, 'desiredCategoryId') ?? null } : {}),
      ...(input?.status !== undefined ? { status: optionalStudentStatus(input.status, 'status') ?? current.status } : {}),
      ...(input?.notes !== undefined ? { notes: optionalString(input.notes, 'notes', 2000) ?? null } : {}),
    };

    if (Object.keys(patch).length === 1) {
      throw new ValidationError('Informe ao menos um campo para atualizar.');
    }

    const updated = await this.students.update(patch);
    if (!updated) throw new NotFoundError('Aluno não encontrado.', { id });
    return toStudentDto(updated);
  }

  async delete(id: unknown): Promise<void> {
    const studentId = requireId(id);
    const current = await this.students.findById(studentId);
    if (!current) throw new NotFoundError('Aluno não encontrado.', { id: studentId });
    const deleted = await this.students.softDelete(studentId);
    if (!deleted) throw new NotFoundError('Aluno não encontrado.', { id: studentId });
  }
}

export function toStudentDto(student: StudentAdminRecord): StudentDto {
  return {
    id: student.id,
    userId: student.userId,
    fullName: student.fullName,
    cpf: student.cpf,
    birthDate: student.birthDate ? student.birthDate.toISOString().slice(0, 10) : null,
    email: student.email,
    phone: student.phone,
    cep: student.cep,
    street: student.street,
    number: student.number,
    complement: student.complement,
    neighborhood: student.neighborhood,
    city: student.city,
    state: student.state,
    desiredCategoryId: student.desiredCategoryId,
    status: student.status,
    notes: student.notes,
    createdAt: student.createdAt.toISOString(),
    updatedAt: student.updatedAt.toISOString(),
  };
}
