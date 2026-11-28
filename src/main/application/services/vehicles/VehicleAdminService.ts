import { ConflictError, NotFoundError, ValidationError } from '../../../domain/errors';
import type {
  CreateVehicleRecord,
  PagedResult,
  UpdateVehicleRecord,
  VehicleAdminRecord,
  VehicleAdminRepository,
} from '../../../domain/repositories/admin';
import type {
  VehicleCreateInputDto,
  VehicleDto,
  VehicleListQueryDto,
  VehicleUpdateInputDto,
} from '../../../../shared/dto';
import {
  optionalFipeValue,
  optionalModelYear,
  optionalPlate,
  optionalString,
  optionalVehicleStatus,
  parsePagedQuery,
  requireId,
  requireModelYear,
  requirePlate,
  requireString,
} from '../../validators/adminValidators';

export class VehicleAdminService {
  constructor(private readonly vehicles: VehicleAdminRepository) {}

  async list(input: VehicleListQueryDto | undefined): Promise<PagedResult<VehicleDto>> {
    const query = parsePagedQuery(input);
    const result = await this.vehicles.list(query);
    return { ...result, items: result.items.map(toVehicleDto) };
  }

  async getById(id: unknown): Promise<VehicleDto> {
    const vehicleId = requireId(id);
    const vehicle = await this.vehicles.findById(vehicleId);
    if (!vehicle) throw new NotFoundError('Veículo não encontrado.', { id: vehicleId });
    return toVehicleDto(vehicle);
  }

  async create(input: VehicleCreateInputDto): Promise<VehicleDto> {
    const categoryId = requireId(input?.categoryId, 'categoryId');
    const plate = requirePlate(input?.plate, 'plate');
    const brand = requireString(input?.brand, 'brand', 80);
    const model = requireString(input?.model, 'model', 80);
    const modelYear = requireModelYear(input?.modelYear, 'modelYear');
    const color = optionalString(input?.color, 'color', 40) ?? null;
    const status = optionalVehicleStatus(input?.status, 'status') ?? 'available';
    const fipeCode = optionalString(input?.fipeCode, 'fipeCode', 20) ?? null;
    const fipeValue = optionalFipeValue(input?.fipeValue, 'fipeValue') ?? null;

    await this.assertCategoryExists(categoryId);
    await this.assertPlateUnique(plate);

    const created = await this.vehicles.create({
      categoryId, plate, brand, model, modelYear, color, status, fipeCode, fipeValue,
    } satisfies CreateVehicleRecord);
    return toVehicleDto(created);
  }

  async update(input: VehicleUpdateInputDto): Promise<VehicleDto> {
    const id = requireId(input?.id);
    const current = await this.vehicles.findById(id);
    if (!current) throw new NotFoundError('Veículo não encontrado.', { id });

    const categoryId = input?.categoryId !== undefined ? requireId(input.categoryId, 'categoryId') : undefined;
    const plate = optionalPlate(input?.plate, 'plate');
    const brand = input?.brand !== undefined ? requireString(input.brand, 'brand', 80) : undefined;
    const model = input?.model !== undefined ? requireString(input.model, 'model', 80) : undefined;
    const modelYear = optionalModelYear(input?.modelYear, 'modelYear');
    const color = input?.color !== undefined ? optionalString(input.color, 'color', 40) ?? null : undefined;
    const status = optionalVehicleStatus(input?.status, 'status');
    const fipeCode = input?.fipeCode !== undefined ? optionalString(input.fipeCode, 'fipeCode', 20) ?? null : undefined;
    const fipeValue = input?.fipeValue !== undefined ? optionalFipeValue(input.fipeValue, 'fipeValue') ?? null : undefined;

    if (categoryId && categoryId !== current.categoryId) await this.assertCategoryExists(categoryId);
    if (plate && plate !== current.plate) await this.assertPlateUnique(plate, id);

    const patch: UpdateVehicleRecord = {
      id,
      ...(categoryId !== undefined ? { categoryId } : {}),
      ...(plate !== undefined ? { plate } : {}),
      ...(brand !== undefined ? { brand } : {}),
      ...(model !== undefined ? { model } : {}),
      ...(modelYear !== undefined ? { modelYear } : {}),
      ...(color !== undefined ? { color } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(fipeCode !== undefined ? { fipeCode } : {}),
      ...(fipeValue !== undefined ? { fipeValue } : {}),
    };

    if (Object.keys(patch).length === 1) {
      throw new ValidationError('Informe ao menos um campo para atualizar.');
    }

    const updated = await this.vehicles.update(patch);
    if (!updated) throw new NotFoundError('Veículo não encontrado.', { id });
    return toVehicleDto(updated);
  }

  async delete(id: unknown): Promise<void> {
    const vehicleId = requireId(id);
    const current = await this.vehicles.findById(vehicleId);
    if (!current) throw new NotFoundError('Veículo não encontrado.', { id: vehicleId });
    const deleted = await this.vehicles.softDelete(vehicleId);
    if (!deleted) throw new NotFoundError('Veículo não encontrado.', { id: vehicleId });
  }

  private async assertCategoryExists(categoryId: string): Promise<void> {
    const exists = await this.vehicles.categoryExists(categoryId);
    if (!exists) {
      throw new ValidationError('Categoria informada não existe.', { field: 'categoryId' });
    }
  }

  private async assertPlateUnique(plate: string, ignoreId?: string): Promise<void> {
    const existing = await this.vehicles.findByPlate(plate);
    if (existing && existing.id !== ignoreId) {
      throw new ConflictError('Já existe um veículo com esta placa.', { field: 'plate' });
    }
  }
}

export function toVehicleDto(record: VehicleAdminRecord): VehicleDto {
  return {
    id: record.id,
    categoryId: record.categoryId,
    plate: record.plate,
    brand: record.brand,
    model: record.model,
    modelYear: record.modelYear,
    color: record.color,
    status: record.status,
    fipeCode: record.fipeCode,
    fipeValue: record.fipeValue,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
