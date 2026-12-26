export type DoctorStatus = "pass" | "warn" | "fail";

export interface DoctorCheckResult {
  id: string;
  label: string;
  status: DoctorStatus;
  message: string;
  detail?: Record<string, unknown>;
}

export interface DoctorOptions {
  configPath?: string;
  backendUrl?: string;
  openApiPath?: string;
  strict?: boolean;
  json?: boolean;
}

export interface DoctorReport {
  directory: string;
  passed: number;
  warnings: number;
  failures: number;
  healthy: boolean;
  checks: DoctorCheckResult[];
}