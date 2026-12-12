/**
 * Shared types of the Opto 22 PAC Control SDK: response envelopes, client
 * options and the per-call request options.
 */

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Controller identity, firmware and uptime. */
export interface ControllerResponse {
  readonly controllerType?: string;
  readonly firmwareDate?: string;
  readonly firmwareTime?: string;
  readonly firmwareVersion?: string;
  readonly mac1?: string;
  readonly mac2?: string;
  readonly upTimeSeconds?: number;
}

/** Currently loaded strategy metadata. */
export interface StrategyResponse {
  readonly crc?: string;
  readonly date?: string;
  readonly runningCharts?: number;
  readonly strategyName?: string;
  readonly time?: string;
}

/** A named float value (variable, timer or analog point). */
export interface FloatVar {
  readonly name?: string;
  readonly value?: number;
}

/** A named integer32 value. */
export interface Int32Var {
  readonly name?: string;
  readonly value?: number;
}

/** A named integer64 value. */
export interface Int64Var {
  readonly name?: string;
  readonly value?: number;
}

/** A named integer64 value expressed as a decimal string. */
export interface Int64VarAsString {
  readonly name?: string;
  readonly value?: string;
}

/** A named string value. */
export interface StringVar {
  readonly name?: string;
  readonly value?: string;
}

/** A named digital point state. */
export interface DigitalPointStateVar {
  readonly name?: string;
  readonly value?: boolean;
}

/** Table name and element count. */
export interface TableDef {
  readonly length?: number;
  readonly name?: string;
}

/** Single float value envelope. */
export interface FloatValueObject {
  readonly value?: number;
}

/** Single integer32 value envelope. */
export interface Int32ValueObject {
  readonly value?: number;
}

/** Single integer64 value envelope. */
export interface Int64ValueObject {
  readonly value?: number;
}

/** Single integer64 value envelope expressed as a decimal string. */
export interface Int64StringValueObject {
  readonly value?: string;
}

/** Single string value envelope. */
export interface StringValueObject {
  readonly value?: string;
}

/** Single digital point state envelope. */
export interface DigitalPointStateObject {
  readonly value?: boolean;
}

/** Error payload returned for 4xx responses. */
export interface ErrorResponse {
  readonly errorCode?: number;
  readonly message?: string;
}

/** Constructor options for the SDK client. */
export interface ClientOptions {
  /** API root, defaults to `https://localhost/api/v1` (the document's relative server). */
  baseUrl?: string;
  /** API key ID, sent as the Basic Authentication userid. */
  keyId?: string;
  /** API key value, sent as the Basic Authentication password. */
  keyValue?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Pagination for table reads and starting index for table writes. */
export interface TableRange {
  startIndex?: number;
  numElements?: number;
}
