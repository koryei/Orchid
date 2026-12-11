import { TokenSource, type TokenProvider } from "./_auth";
import type { FetchLike, QueryValue, RequestBody } from "./_body";
import { assertHeaderName } from "./_headers";
import { resolveBaseUrl } from "./_imports";
import {
  compact,
  encodePath,
  encodeSegment,
  headerRecord,
  redact,
  sanitizeHeaderValue,
  sleep,
} from "./_scratch";

export type { FetchLike, QueryValue, RequestBody } from "./_body";
export type { TokenProvider } from "./_auth";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/", operationId: "Filesystem_List" },
  { method: "DELETE", path: "/{filesystem}", operationId: "Filesystem_Delete" },
  { method: "GET", path: "/{filesystem}", operationId: "Path_List" },
  { method: "HEAD", path: "/{filesystem}", operationId: "Filesystem_GetProperties" },
  { method: "PATCH", path: "/{filesystem}", operationId: "Filesystem_SetProperties" },
  { method: "PUT", path: "/{filesystem}", operationId: "Filesystem_Create" },
  { method: "DELETE", path: "/{filesystem}/{path}", operationId: "Path_Delete" },
  { method: "GET", path: "/{filesystem}/{path}", operationId: "Path_Read" },
  { method: "HEAD", path: "/{filesystem}/{path}", operationId: "Path_GetProperties" },
  { method: "PATCH", path: "/{filesystem}/{path}", operationId: "Path_Update" },
  { method: "POST", path: "/{filesystem}/{path}", operationId: "Path_Lease" },
  { method: "PUT", path: "/{filesystem}/{path}", operationId: "Path_Create" },
];

/** A filesystem entry returned by the account listing. */
export interface Filesystem {
  readonly name?: string;
  readonly eTag?: string;
  readonly lastModified?: string;
}

/** The result of a filesystem list request. */
export interface FilesystemList {
  readonly filesystems?: readonly Filesystem[];
}

/** A file or directory entry returned by the path listing. */
export interface PathItem {
  readonly name?: string;
  readonly isDirectory?: boolean;
  readonly lastModified?: string;
  readonly eTag?: string;
  readonly contentLength?: number;
  readonly owner?: string;
  readonly group?: string;
  readonly permissions?: string;
}

/** The result of a path list request. */
export interface PathList {
  readonly paths?: readonly PathItem[];
}

/** Azure Data Lake Storage error payload. */
export interface DataLakeStorageError {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** Status and headers returned by a HEAD operation. */
export interface HeadResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
}

/** Status, headers and raw bytes returned by a file read. */
export interface BinaryResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly content: ArrayBuffer;
}

/** Constructor options for {@link DataLakeStorageClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `x-ms-version` header (defaults to the spec version). */
  version?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** OAuth refresh used when no token is available or the token was rejected. */
  tokenProvider?: TokenProvider;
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `x-ms-version`. */
  version?: string;
  /** `x-ms-client-request-id` header used for log correlation. */
  clientRequestId?: string;
  /** `x-ms-date` header (required for shared key authorization). */
  xMsDate?: string;
  /** Optional operation timeout in seconds. */
  timeout?: number;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}
