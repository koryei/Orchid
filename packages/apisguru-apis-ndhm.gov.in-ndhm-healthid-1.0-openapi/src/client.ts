/**
 * Zero-dependency TypeScript SDK for the Health ID Service
 * (`apisguru-apis-ndhm.gov.in-ndhm-healthid-1.0-openapi`).
 *
 * Only Web Standards are used: `fetch`, `URL`, `Headers`, `AbortController`.
 * The endpoint surface is table-driven ({@link ROUTES}) and the transport lives
 * in `./transport`, so the plumbing exists exactly once.
 */
import { ROUTES } from "./endpoints";
import type { EndpointSpec } from "./types";

export { ApiError, HealthIdClient, createClient, retryAfterMs } from "./transport";
export type { RetryOptions } from "./transport";
export type * from "./types";

/** 100% of the operations defined in the OpenAPI document, in spec order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((r) => ({
  method: r.method,
  path: r.path,
  operationId: r.operationId,
}));
