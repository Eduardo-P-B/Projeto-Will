import type { Pool, RowDataPacket } from 'mysql2/promise';
import { deriveHabilitationProcessType } from '../../../domain/legislation/federalFloor';
import type { StudentRecord, StudentRepository } from '../../../domain/repositories';

interface StudentRow extends RowDataPacket {
  id: number | string;
  full_name: string;
  desired_category_code: string | null;
  theory_approved: number;
  license_issued: number;
}

/**
 * Leitura enxuta do aluno para o agendamento (RN-01).
 * Pré-requisitos: exame teórico aprovado e Licença de Aprendizagem `issued` ainda vigente.
 */
const SELECT = `
  SELECT s.id, s.full_name, c.code AS desired_category_code,
    EXISTS (SELECT 1 FROM theory_exams te WHERE te.student_id = s.id AND te.approved = 1) AS theory_approved,
    EXISTS (
      SELECT 1 FROM learning_licenses ll
      WHERE ll.student_id = s.id AND ll.status = 'issued'
        AND (ll.expires_at IS NULL OR ll.expires_at > UTC_TIMESTAMP(3))
    ) AS license_issued
  FROM students s
  LEFT JOIN categories c ON c.id = s.desired_category_id
  WHERE s.deleted_at IS NULL`;

export class MySqlStudentRepository implements StudentRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<StudentRecord | null> {
    const [rows] = await this.pool.query<StudentRow[]>(`${SELECT} AND s.id = ? LIMIT 1`, [id]);
    return rows[0] ? this.map(rows[0]) : null;
  }

  async findByUserId(userId: string): Promise<StudentRecord | null> {
    const [rows] = await this.pool.query<StudentRow[]>(`${SELECT} AND s.user_id = ? LIMIT 1`, [
      userId,
    ]);
    return rows[0] ? this.map(rows[0]) : null;
  }

  private map(row: StudentRow): StudentRecord {
    return {
      id: String(row.id),
      name: row.full_name,
      theoryExamApproved: Number(row.theory_approved) === 1,
      learningLicenseIssued: Number(row.license_issued) === 1,
      habilitationProcessType: deriveHabilitationProcessType(row.desired_category_code),
    };
  }
}
