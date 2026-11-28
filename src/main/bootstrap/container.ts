import type { Pool } from 'mysql2/promise';
import type { AuthenticatedUserRecord, UserAuthRepository } from '../domain/auth';
import type {
  InstructorAdminRepository,
  StudentAdminRepository,
  UserAdminRepository,
  VehicleAdminRepository,
} from '../domain/repositories/admin';
import type { CepGateway, FipeGateway, HolidayGateway, WeatherGateway } from '../domain/gateways';
import type {
  EvaluationAdminRepository,
  InstructorRepository,
  NotificationRepository,
  SettingsRepository,
  StudentEvaluationRepository,
  PracticalLessonRepository,
  StudentRepository,
  TheoryAdminRepository,
  VehicleRepository,
} from '../domain/repositories';
import type { CategoryAdminRepository } from '../domain/repositories/categories';
import type { MaintenanceAdminRepository } from '../domain/repositories/maintenances';
import { SchedulePracticalLessonService, StudentReportService } from '../application/services';
import { EvaluationService } from '../application/services/engagement/EvaluationService';
import { NotificationService } from '../application/services/engagement/NotificationService';
import { AuthService } from '../application/services/auth/AuthService';
import { PracticalLessonService } from '../application/services/lessons/PracticalLessonService';
import { SettingsService } from '../application/services/settings/SettingsService';
import { LookupService } from '../application/services/lookups/LookupService';
import { TheoryAdminService } from '../application/services/theory/TheoryAdminService';
import { CategoryAdminService } from '../application/services/categories/CategoryAdminService';
import { InstructorAdminService } from '../application/services/instructors/InstructorAdminService';
import { MaintenanceAdminService } from '../application/services/maintenances/MaintenanceAdminService';
import { StudentAdminService } from '../application/services/students/StudentAdminService';
import { UserAdminService } from '../application/services/users/UserAdminService';
import { VehicleAdminService } from '../application/services/vehicles/VehicleAdminService';
import { MySqlCategoryAdminRepository } from '../infrastructure/database/repositories/MySqlCategoryAdminRepository';
import { MySqlInstructorAdminRepository } from '../infrastructure/database/repositories/MySqlInstructorAdminRepository';
import { MySqlMaintenanceAdminRepository } from '../infrastructure/database/repositories/MySqlMaintenanceAdminRepository';
import { MySqlStudentAdminRepository } from '../infrastructure/database/repositories/MySqlStudentAdminRepository';
import { MySqlUserAdminRepository } from '../infrastructure/database/repositories/MySqlUserAdminRepository';
import { MySqlUserAuthRepository } from '../infrastructure/database/repositories/MySqlUserAuthRepository';
import { MySqlVehicleAdminRepository } from '../infrastructure/database/repositories/MySqlVehicleAdminRepository';
import { MySqlEvaluationRepository } from '../infrastructure/database/repositories/MySqlEvaluationRepository';
import { MySqlInstructorRepository } from '../infrastructure/database/repositories/MySqlInstructorRepository';
import { MySqlNotificationRepository } from '../infrastructure/database/repositories/MySqlNotificationRepository';
import { MySqlPracticalLessonRepository } from '../infrastructure/database/repositories/MySqlPracticalLessonRepository';
import { MySqlSettingsRepository } from '../infrastructure/database/repositories/MySqlSettingsRepository';
import { MySqlStudentRepository } from '../infrastructure/database/repositories/MySqlStudentRepository';
import { MySqlTheoryAdminRepository } from '../infrastructure/database/repositories/MySqlTheoryAdminRepository';
import { MySqlVehicleRepository } from '../infrastructure/database/repositories/MySqlVehicleRepository';
import { BrasilApiFipeGateway } from '../infrastructure/external/brasilApiFipeGateway';
import { BrasilApiHolidayGateway } from '../infrastructure/external/brasilApiHolidayGateway';
import { ViaCepGateway } from '../infrastructure/external/viaCepGateway';
import { OpenMeteoWeatherGateway, type WeatherLocation } from '../infrastructure/external/openMeteoWeatherGateway';
import { Argon2PasswordHasher } from '../infrastructure/security/argon2PasswordHasher';
import { InMemorySessionStore } from '../infrastructure/security/inMemorySessionStore';

/**
 * Composition root único (arquitetura, seção 7).
 * Monta dependências sem `new` espalhado pelo resto do código.
 */
export interface AppMetadata {
  readonly name: string;
  readonly version: string;
  readonly isPackaged: boolean;
}

export interface ContainerOptions {
  readonly pool?: Pool;
  readonly userAuthRepository?: UserAuthRepository;
  readonly userAdminRepository?: UserAdminRepository;
  readonly studentAdminRepository?: StudentAdminRepository;
  readonly instructorAdminRepository?: InstructorAdminRepository;
  readonly vehicleAdminRepository?: VehicleAdminRepository;
  readonly categoryAdminRepository?: CategoryAdminRepository;
  readonly maintenanceAdminRepository?: MaintenanceAdminRepository;
  readonly studentRepository?: StudentRepository;
  readonly instructorRepository?: InstructorRepository;
  readonly vehicleRepository?: VehicleRepository;
  readonly practicalLessonRepository?: PracticalLessonRepository;
  readonly theoryAdminRepository?: TheoryAdminRepository;
  readonly notificationRepository?: NotificationRepository;
  readonly settingsRepository?: SettingsRepository;
  readonly evaluationRepository?: EvaluationAdminRepository & StudentEvaluationRepository;
  readonly weatherGateway?: WeatherGateway;
  readonly holidayGateway?: HolidayGateway;
  readonly cepGateway?: CepGateway;
  readonly fipeGateway?: FipeGateway;
  readonly weatherLocation?: WeatherLocation;
  readonly now?: () => Date;
}

/** Porta indisponível (app sem banco configurado): qualquer método lança erro claro ao ser chamado. */
function unavailable<T extends object>(): T {
  return new Proxy({} as T, {
    get: () => async (): Promise<never> => {
      throw new Error('Banco de dados não configurado.');
    },
  });
}

class UnavailableUserAuthRepository implements UserAuthRepository {
  async findByEmail(_email: string): Promise<AuthenticatedUserRecord | null> {
    return null;
  }
  async updateLastLoginAt(_userId: string, _at: Date): Promise<void> {
    // Sem banco configurado; login falhará de forma neutra.
  }
}

class UnavailableUserAdminRepository implements UserAdminRepository {
  async list(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findById(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findByEmail(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async create(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async update(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async softDelete(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
}

class UnavailableStudentAdminRepository implements StudentAdminRepository {
  async list(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findById(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findByCpf(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async create(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async update(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async softDelete(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
}

class UnavailableInstructorAdminRepository implements InstructorAdminRepository {
  async list(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findById(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findByCpf(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findByCnhNumber(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async create(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async update(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async softDelete(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findExistingCategoryIds(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
}

class UnavailableVehicleAdminRepository implements VehicleAdminRepository {
  async list(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findById(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findByPlate(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async create(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async update(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async softDelete(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async categoryExists(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
}

class UnavailableCategoryAdminRepository implements CategoryAdminRepository {
  async list(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findById(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findByCode(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async create(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async update(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async deactivate(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
}

class UnavailableMaintenanceAdminRepository implements MaintenanceAdminRepository {
  async list(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findById(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async create(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async update(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async cancel(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async countOpenByVehicle(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async findVehicleStatus(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
  async listOpenByVehicle(): Promise<never> { throw new Error('Banco de dados não configurado.'); }
}

export class Container {
  readonly authService: AuthService;
  readonly userAdminService: UserAdminService;
  readonly studentAdminService: StudentAdminService;
  readonly instructorAdminService: InstructorAdminService;
  readonly vehicleAdminService: VehicleAdminService;
  readonly categoryAdminService: CategoryAdminService;
  readonly maintenanceAdminService: MaintenanceAdminService;
  readonly practicalLessonService: PracticalLessonService;
  readonly theoryAdminService: TheoryAdminService;
  readonly lookupService: LookupService;
  readonly notificationService: NotificationService;
  readonly settingsService: SettingsService;
  readonly evaluationService: EvaluationService;

  private constructor(
    readonly appMetadata: AppMetadata,
    options: ContainerOptions = {},
  ) {
    const hasher = new Argon2PasswordHasher();
    const users =
      options.userAuthRepository ??
      (options.pool ? new MySqlUserAuthRepository(options.pool) : new UnavailableUserAuthRepository());
    const userAdminRepo =
      options.userAdminRepository ??
      (options.pool ? new MySqlUserAdminRepository(options.pool) : new UnavailableUserAdminRepository());
    const studentAdminRepo =
      options.studentAdminRepository ??
      (options.pool ? new MySqlStudentAdminRepository(options.pool) : new UnavailableStudentAdminRepository());
    const instructorAdminRepo =
      options.instructorAdminRepository ??
      (options.pool ? new MySqlInstructorAdminRepository(options.pool) : new UnavailableInstructorAdminRepository());
    const vehicleAdminRepo =
      options.vehicleAdminRepository ??
      (options.pool ? new MySqlVehicleAdminRepository(options.pool) : new UnavailableVehicleAdminRepository());
    const categoryAdminRepo =
      options.categoryAdminRepository ??
      (options.pool ? new MySqlCategoryAdminRepository(options.pool) : new UnavailableCategoryAdminRepository());
    const maintenanceAdminRepo =
      options.maintenanceAdminRepository ??
      (options.pool ? new MySqlMaintenanceAdminRepository(options.pool) : new UnavailableMaintenanceAdminRepository());

    const studentRepo =
      options.studentRepository ?? (options.pool ? new MySqlStudentRepository(options.pool) : unavailable<StudentRepository>());
    const instructorRepo =
      options.instructorRepository ??
      (options.pool ? new MySqlInstructorRepository(options.pool) : unavailable<InstructorRepository>());
    const vehicleRepo =
      options.vehicleRepository ?? (options.pool ? new MySqlVehicleRepository(options.pool) : unavailable<VehicleRepository>());
    const lessonRepo =
      options.practicalLessonRepository ??
      (options.pool ? new MySqlPracticalLessonRepository(options.pool) : unavailable<PracticalLessonRepository>());
    const weather =
      options.weatherGateway ??
      new OpenMeteoWeatherGateway({
        ...(options.weatherLocation !== undefined ? { location: options.weatherLocation } : {}),
        ...(options.now !== undefined ? { now: options.now } : {}),
      });

    const theoryRepo =
      options.theoryAdminRepository ??
      (options.pool ? new MySqlTheoryAdminRepository(options.pool) : unavailable<TheoryAdminRepository>());

    this.authService = new AuthService(users, hasher, new InMemorySessionStore(), options.now);
    this.userAdminService = new UserAdminService(userAdminRepo, hasher);
    this.studentAdminService = new StudentAdminService(studentAdminRepo);
    this.instructorAdminService = new InstructorAdminService(instructorAdminRepo);
    this.vehicleAdminService = new VehicleAdminService(vehicleAdminRepo);
    this.categoryAdminService = new CategoryAdminService(categoryAdminRepo);
    this.maintenanceAdminService = new MaintenanceAdminService(
      maintenanceAdminRepo,
      options.now ?? (() => new Date()),
    );
    const notificationRepo =
      options.notificationRepository ??
      (options.pool ? new MySqlNotificationRepository(options.pool) : unavailable<NotificationRepository>());
    const evaluationRepo =
      options.evaluationRepository ??
      (options.pool
        ? new MySqlEvaluationRepository(options.pool)
        : unavailable<EvaluationAdminRepository & StudentEvaluationRepository>());
    this.settingsService = new SettingsService(
      options.settingsRepository ??
        (options.pool ? new MySqlSettingsRepository(options.pool) : unavailable<SettingsRepository>()),
      options.now,
    );
    this.notificationService = new NotificationService(
      { notifications: notificationRepo, lessons: lessonRepo, students: studentRepo, settings: this.settingsService },
      options.now,
    );
    const scheduler = new SchedulePracticalLessonService(
      {
        students: studentRepo,
        instructors: instructorRepo,
        vehicles: vehicleRepo,
        lessons: lessonRepo,
        maintenances: maintenanceAdminRepo,
        weather,
        rainProbabilityBlockMotorcycle: () => this.settingsService.getInteger('weather.rainProbabilityBlockMotorcycle', 70),
        onLessonsRescheduled: (lessons, reason) => this.notificationService.notifyBatchRescheduled(lessons, reason),
      },
      options.now,
    );
    this.practicalLessonService = new PracticalLessonService(
      {
        scheduler,
        lessons: lessonRepo,
        students: studentRepo,
        instructors: instructorRepo,
        categories: categoryAdminRepo,
        notifier: this.notificationService,
      },
      options.now,
    );
    const holidayGateway = options.holidayGateway ?? new BrasilApiHolidayGateway();
    this.theoryAdminService = new TheoryAdminService(
      {
        repository: theoryRepo,
        students: studentRepo,
        instructors: instructorRepo,
        categories: categoryAdminRepo,
        holidays: holidayGateway,
        settings: this.settingsService,
      },
      options.now,
    );
    this.evaluationService = new EvaluationService(
      {
        evaluations: evaluationRepo,
        lessons: lessonRepo,
        students: studentRepo,
        instructors: instructorRepo,
        report: new StudentReportService({
          students: studentRepo,
          lessons: lessonRepo,
          evaluations: evaluationRepo,
          theoryClasses: {
            findById: async () => null,
            save: async () => undefined,
            countEnrollmentsByStudent: (studentId) => theoryRepo.countEnrollmentsByStudent(studentId),
          },
        }),
        onEvaluated: (studentId, lessonId, level, score) =>
          this.notificationService.notifyPerformance(studentId, lessonId, level, score),
      },
      options.now,
    );
    this.lookupService = new LookupService({
      cep: options.cepGateway ?? new ViaCepGateway(),
      fipe: options.fipeGateway ?? new BrasilApiFipeGateway(),
      holidays: holidayGateway,
    });
  }

  static create(appMetadata: AppMetadata, options: ContainerOptions = {}): Container {
    return new Container(appMetadata, options);
  }
}
