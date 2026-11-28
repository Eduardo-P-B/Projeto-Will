import type {
  Paged,
  VehicleCreateInputDto,
  VehicleDto,
  VehicleListQueryDto,
  VehicleUpdateInputDto,
} from '../../shared/dto';
import type { ApiResult } from '../../shared/result';

export class VehiclesService {
  async list(query?: VehicleListQueryDto): Promise<ApiResult<Paged<VehicleDto>>> {
    return window.api.vehicles.list(query);
  }

  async get(id: string): Promise<ApiResult<VehicleDto>> {
    return window.api.vehicles.get(id);
  }

  async create(input: VehicleCreateInputDto): Promise<ApiResult<VehicleDto>> {
    return window.api.vehicles.create(input);
  }

  async update(input: VehicleUpdateInputDto): Promise<ApiResult<VehicleDto>> {
    return window.api.vehicles.update(input);
  }

  async delete(id: string): Promise<ApiResult<void>> {
    return window.api.vehicles.delete(id);
  }
}
