import type { WsMonitorConfig } from "./types.js";

export function buildLiveSyncUrl(
  config: Pick<WsMonitorConfig, "url" | "roomId" | "clientId" | "role" | "token">
): string {
  const target = new URL(config.url);
  target.searchParams.set("roomId", config.roomId);
  if (config.clientId) target.searchParams.set("clientId", config.clientId);
  if (config.role) target.searchParams.set("role", config.role);
  if (config.token) target.searchParams.set("token", config.token);
  return target.toString();
}