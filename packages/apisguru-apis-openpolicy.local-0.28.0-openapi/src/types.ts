/**
 * Types mirroring the Open Policy Agent (OPA) REST API 0.28.0 document model.
 */

/** Arbitrary JSON value, as accepted and returned by OPA documents. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonArray;

/** Arbitrary JSON object. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Arbitrary JSON array. */
export type JsonArray = unknown[];

/** An OPA error returned with a 4xx/5xx status code. */
export interface OpaError {
  code: string;
  message: string;
  errors?: OpaErrorDetail[];
}

/** A single parse/compile/installation error entry. */
export interface OpaErrorDetail {
  code: string;
  message: string;
  location?: {
    file?: string;
    row?: number;
    col?: number;
  };
}

/** Metrics block optionally returned by query-style endpoints. */
export interface OpaMetrics {
  metrics?: Record<string, number>;
}

/** Provenance block optionally returned by data endpoints. */
export interface OpaProvenance {
  provenance?: {
    version?: string;
    build_commit?: string;
    build_timestamp?: string;
    build_hostname?: string;
    bundles?: Record<string, unknown>;
  };
}

/** Explanation trace optionally returned by query-style endpoints. */
export interface OpaExplanation {
  explanation?: JsonArray;
}

/** Standard `result` envelope used by data and query endpoints. */
export interface OpaResultResponse {
  result?: unknown;
}

/** Response of `GET /v1/config`. */
export interface OpaConfigResponse {
  result?: Record<string, unknown>;
}

/** A policy module as returned by `GET /v1/policies`. */
export interface OpaPolicyModule {
  id: string;
  raw: string;
  ast?: JsonObject;
}

/** Response of `GET /v1/policies`. */
export interface OpaPoliciesResponse {
  result?: OpaPolicyModule[];
}

/** One JSON patch operation accepted by `PATCH /v1/data/{path}`. */
export interface OpaPatchOperation {
  op: "add" | "remove" | "replace" | "move" | "copy" | "test";
  path: string;
  value?: JsonObject;
}

/** Query parameters shared by the read-oriented endpoints. */
export interface OpaQueryOptions {
  pretty?: boolean;
  explain?: string;
  metrics?: boolean;
  instrument?: boolean;
  provenance?: boolean;
}
