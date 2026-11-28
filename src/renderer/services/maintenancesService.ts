import type {
  MaintenanceCreateInputDto,
  MaintenanceDto,
  MaintenanceListQueryDto,
  MaintenanceUpdateInputDto,
  Paged,
} from '../../shared/dto';
import type { ApiResult } from '../../shared/result';

export class MaintenancesService {
  async list(query?: MaintenanceListQueryDto): Promise<ApiResult<Paged<MaintenanceDto>>> {
    return window.api.maintenances.list(query);
  }

  async get(id: string): Promise<ApiResult<MaintenanceDto>> {
    return window.api.maintenances.get(id);
  }

  async create(input: MaintenanceCreateInputDto): Promise<ApiResult<MaintenanceDto>> {
    return window.api.maintenances.create(input);
  }

  async update(input: MaintenanceUpdateInputDto): Promise<ApiResult<MaintenanceDto>> {
    return window.api.maintenances.update(input);
  }

  /** Cancelamento é a exclusão lógica da manutenção. */
  async cancel(id: string): Promise<ApiResult<MaintenanceDto>> {
    return window.api.maintenances.cancel(id);
  }
}
