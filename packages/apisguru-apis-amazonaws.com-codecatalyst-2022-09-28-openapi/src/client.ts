/**
 * Zero-dependency TypeScript SDK for the Amazon CodeCatalyst API (2022-09-28).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors one (method, path) pair of the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi.json`.
 *
 * One generic request pipeline drives every endpoint: the operation surface is
 * the table in `./endpoints`, and each method is generated from one row. The
 * transport, the routing helpers and the hostile-input guards live in
 * `@factory/core`.
 */
import {
  CodeCatalystApiError,
  CodeCatalystTransport,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/transport";
import {
  REDACTED,
  assertSafeHeaders,
  assertSafePathParam,
  assertSafePayload,
  redactSensitive,
  resolveSameOrigin,
  toQueryString,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/guards";
import {
  methodName,
  routeArgs,
  routeOptions,
  splitInput,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/route";
import type {
  CodeCatalystClientConfig,
  JsonObject,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/types";
import { OPERATIONS, OPERATION_BY_ID, SDK_ENDPOINTS } from "./endpoints";

export {
  CodeCatalystApiError,
  REDACTED,
  SDK_ENDPOINTS,
  assertSafeHeaders,
  assertSafePathParam,
  assertSafePayload,
  redactSensitive,
  resolveSameOrigin,
  toQueryString,
};

export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/types";

/** Default service endpoint of the Amazon CodeCatalyst API. */
export const DEFAULT_BASE_URL = "https://codecatalyst.global.api.aws";

/** Positional signature shared by every generated endpoint method. */
export type OperationMethod = (...args: unknown[]) => Promise<JsonObject>;

/**
 * Typed endpoint methods, one per operation of the table.
 *
 * The arguments follow the operation: one per path parameter in template
 * order, then the JSON body (or the query bag for a body-less operation that
 * takes query parameters), then the per-call options.
 */
export interface OperationMethods {
  createAccessToken: OperationMethod;
  listAccessTokens: OperationMethod;
  deleteAccessToken: OperationMethod;
  createProject: OperationMethod;
  listProjects: OperationMethod;
  deleteProject: OperationMethod;
  getProject: OperationMethod;
  updateProject: OperationMethod;
  deleteSpace: OperationMethod;
  getSpace: OperationMethod;
  updateSpace: OperationMethod;
  listSpaces: OperationMethod;
  getSubscription: OperationMethod;
  getUserDetails: OperationMethod;
  verifySession: OperationMethod;
  createDevEnvironment: OperationMethod;
  listDevEnvironments: OperationMethod;
  deleteDevEnvironment: OperationMethod;
  getDevEnvironment: OperationMethod;
  updateDevEnvironment: OperationMethod;
  listDevEnvironmentSessions: OperationMethod;
  startDevEnvironment: OperationMethod;
  startDevEnvironmentSession: OperationMethod;
  stopDevEnvironment: OperationMethod;
  stopDevEnvironmentSession: OperationMethod;
  createSourceRepository: OperationMethod;
  deleteSourceRepository: OperationMethod;
  getSourceRepository: OperationMethod;
  getSourceRepositoryCloneUrls: OperationMethod;
  createSourceRepositoryBranch: OperationMethod;
  listSourceRepositories: OperationMethod;
  listSourceRepositoryBranches: OperationMethod;
  listEventLogs: OperationMethod;
}

/** Client for the Amazon CodeCatalyst API. */
export class CodeCatalystClient extends CodeCatalystTransport {
  constructor(config: CodeCatalystClientConfig = {}) {
    super({
      baseUrl: config.baseUrl ?? DEFAULT_BASE_URL,
      headers: config.headers,
      fetch: config.fetch,
      timeoutMs: config.timeoutMs,
      maxRetries: config.maxRetries,
      signal: config.signal,
      tokenProvider: config.tokenProvider,
    });
  }

  /**
   * Invokes one operation by id with positional arguments: path parameters in
   * template order, then the payload, then the per-call options.
   */
  call(operationId: string, ...args: unknown[]): Promise<JsonObject> {
    const op = OPERATION_BY_ID.get(operationId);
    if (op === undefined) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    const { pathParams, body, query } = routeArgs(op, args);
    const options = routeOptions(op, args);
    return this.request<JsonObject>(op.method, op.path, pathParams, body, {
      ...options,
      query: { ...query, ...(options.query ?? {}) },
    });
  }

  /** Invokes one operation with one flat input object, as an MCP tool does. */
  dispatch(operationId: string, input: JsonObject): Promise<JsonObject> {
    const op = OPERATION_BY_ID.get(operationId);
    if (op === undefined) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    const { pathParams, body, query } = splitInput(op, input);
    return this.request<JsonObject>(op.method, op.path, pathParams, body, { query });
  }
}

/** Endpoint methods are installed on the prototype from the operation table. */
export interface CodeCatalystClient extends OperationMethods {}

for (const op of OPERATIONS) {
  Object.defineProperty(CodeCatalystClient.prototype, methodName(op.operationId), {
    value: function (this: CodeCatalystClient, ...args: unknown[]): Promise<JsonObject> {
      return this.call(op.operationId, ...args);
    },
    configurable: true,
    writable: true,
  });
}

/** Creates a client with the given configuration. */
export function createClient(config: CodeCatalystClientConfig = {}): CodeCatalystClient {
  return new CodeCatalystClient(config);
}
