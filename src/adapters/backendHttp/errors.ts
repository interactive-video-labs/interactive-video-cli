import type { BackendAdapterKind } from "./types.js";

export class BackendHttpError extends Error {
  readonly status: number;
  readonly url: string;
  readonly adapter: BackendAdapterKind;
  readonly details?: unknown;

  constructor(
    message: string,
    status: number,
    url: string,
    adapter: BackendAdapterKind,
    details?: unknown
  ) {
    super(message);
    this.name = "BackendHttpError";
    this.status = status;
    this.url = url;
    this.adapter = adapter;
    this.details = details;
  }
}