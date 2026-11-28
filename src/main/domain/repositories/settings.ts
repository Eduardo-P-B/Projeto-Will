export type SettingScope = 'federal' | 'state' | 'client' | 'project';
export type SettingValueType =
  'boolean' | 'integer' | 'decimal' | 'string' | 'enum' | 'duration' | 'json';

export interface SettingRecord {
  readonly id: string;
  readonly key: string;
  readonly scope: SettingScope;
  readonly uf: string | null;
  readonly valueType: SettingValueType;
  readonly value: string;
  readonly description: string | null;
  readonly legalReference: string | null;
  /** Piso federal nunca é editável pela UI (ADR-009). */
  readonly editable: boolean;
  readonly updatedAt: Date;
}

export interface SettingChange {
  readonly id: string;
  readonly newValue: string;
  readonly changedByUserId: string;
  readonly reason: string | null;
  readonly changedAt: Date;
}

export interface SettingsRepository {
  list(): Promise<readonly SettingRecord[]>;
  findById(id: string): Promise<SettingRecord | null>;
  findByKey(key: string): Promise<SettingRecord | null>;
  /** Atualiza o valor e grava o histórico (`setting_history`) na mesma transação. */
  update(change: SettingChange): Promise<SettingRecord | null>;
}
