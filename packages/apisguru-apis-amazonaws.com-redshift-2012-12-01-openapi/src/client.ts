/**
 * Zero-dependency TypeScript SDK for the Amazon Redshift API (2012-12-01).
 *
 * The Redshift API is an AWS Query-protocol API: every operation is exposed at
 * `/#Action=<Name>` for both `GET` (parameters in the query string) and `POST`
 * (parameters form-encoded in the body). This client uses nothing but Web
 * Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and `AbortController`.
 */

export type ScalarValue = string | number | boolean;

export type QueryValue = ScalarValue | ReadonlyArray<ScalarValue> | null | undefined;

export type RedshiftActionParams = Record<string, QueryValue>;

export interface RedshiftClientConfig {
  /** Service endpoint, for example `https://redshift.us-east-1.amazonaws.com`. */
  baseUrl: string;
  /** API version sent with every request. Defaults to `2012-12-01`. */
  apiVersion?: string;
  /** Static headers merged into every request. */
  headers?: Record<string, string>;
  /** Fetch implementation. Defaults to the global `fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Optional hook returning an `Authorization` header value. */
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
  /** Retries for throttling and server errors. Defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds. Defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds. Defaults to 15000. */
  timeoutMs?: number;
}

export interface RedshiftCallOptions {
  /** Action parameters (query string for GET, form body for POST). */
  params?: RedshiftActionParams;
  /** Extra query string parameters (for example pagination `Marker`). */
  query?: RedshiftActionParams;
  /** Extra per-call headers. */
  headers?: Record<string, string>;
  /** Caller supplied abort signal. */
  signal?: AbortSignal;
}

export interface RedshiftActionResult {
  readonly status: number;
  readonly contentType: string;
  readonly text: string;
  readonly json: unknown;
}

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const API_VERSION = "2012-12-01";

export const DEFAULT_BASE_URL = "https://redshift.us-east-1.amazonaws.com";

export const API_VERSION_PARAM = "Version";

export const ACTION_PARAM = "Action";

/** Every Redshift API action implemented by this SDK. */
export const REDSHIFT_ACTIONS = [
  "AcceptReservedNodeExchange",
  "AddPartner",
  "AssociateDataShareConsumer",
  "AuthorizeClusterSecurityGroupIngress",
  "AuthorizeDataShare",
  "AuthorizeEndpointAccess",
  "AuthorizeSnapshotAccess",
  "BatchDeleteClusterSnapshots",
  "BatchModifyClusterSnapshots",
  "CancelResize",
  "CopyClusterSnapshot",
  "CreateAuthenticationProfile",
  "CreateCluster",
  "CreateClusterParameterGroup",
  "CreateClusterSecurityGroup",
  "CreateClusterSnapshot",
  "CreateClusterSubnetGroup",
  "CreateCustomDomainAssociation",
  "CreateEndpointAccess",
  "CreateEventSubscription",
  "CreateHsmClientCertificate",
  "CreateHsmConfiguration",
  "CreateScheduledAction",
  "CreateSnapshotCopyGrant",
  "CreateSnapshotSchedule",
  "CreateTags",
  "CreateUsageLimit",
  "DeauthorizeDataShare",
  "DeleteAuthenticationProfile",
  "DeleteCluster",
  "DeleteClusterParameterGroup",
  "DeleteClusterSecurityGroup",
  "DeleteClusterSnapshot",
  "DeleteClusterSubnetGroup",
  "DeleteCustomDomainAssociation",
  "DeleteEndpointAccess",
  "DeleteEventSubscription",
  "DeleteHsmClientCertificate",
  "DeleteHsmConfiguration",
  "DeletePartner",
  "DeleteScheduledAction",
  "DeleteSnapshotCopyGrant",
  "DeleteSnapshotSchedule",
  "DeleteTags",
  "DeleteUsageLimit",
  "DescribeAccountAttributes",
  "DescribeAuthenticationProfiles",
  "DescribeClusterDbRevisions",
  "DescribeClusterParameterGroups",
  "DescribeClusterParameters",
  "DescribeClusterSecurityGroups",
  "DescribeClusterSnapshots",
  "DescribeClusterSubnetGroups",
  "DescribeClusterTracks",
  "DescribeClusterVersions",
  "DescribeClusters",
  "DescribeCustomDomainAssociations",
  "DescribeDataShares",
  "DescribeDataSharesForConsumer",
  "DescribeDataSharesForProducer",
  "DescribeDefaultClusterParameters",
  "DescribeEndpointAccess",
  "DescribeEndpointAuthorization",
  "DescribeEventCategories",
  "DescribeEventSubscriptions",
  "DescribeEvents",
  "DescribeHsmClientCertificates",
  "DescribeHsmConfigurations",
  "DescribeLoggingStatus",
  "DescribeNodeConfigurationOptions",
  "DescribeOrderableClusterOptions",
  "DescribePartners",
  "DescribeReservedNodeExchangeStatus",
  "DescribeReservedNodeOfferings",
  "DescribeReservedNodes",
  "DescribeResize",
  "DescribeScheduledActions",
  "DescribeSnapshotCopyGrants",
  "DescribeSnapshotSchedules",
  "DescribeStorage",
  "DescribeTableRestoreStatus",
  "DescribeTags",
  "DescribeUsageLimits",
  "DisableLogging",
  "DisableSnapshotCopy",
  "DisassociateDataShareConsumer",
  "EnableLogging",
  "EnableSnapshotCopy",
  "GetClusterCredentials",
  "GetClusterCredentialsWithIAM",
  "GetReservedNodeExchangeConfigurationOptions",
  "GetReservedNodeExchangeOfferings",
  "ModifyAquaConfiguration",
  "ModifyAuthenticationProfile",
  "ModifyCluster",
  "ModifyClusterDbRevision",
  "ModifyClusterIamRoles",
  "ModifyClusterMaintenance",
  "ModifyClusterParameterGroup",
  "ModifyClusterSnapshot",
  "ModifyClusterSnapshotSchedule",
  "ModifyClusterSubnetGroup",
  "ModifyCustomDomainAssociation",
  "ModifyEndpointAccess",
  "ModifyEventSubscription",
  "ModifyScheduledAction",
  "ModifySnapshotCopyRetentionPeriod",
  "ModifySnapshotSchedule",
  "ModifyUsageLimit",
  "PauseCluster",
  "PurchaseReservedNodeOffering",
  "RebootCluster",
  "RejectDataShare",
  "ResetClusterParameterGroup",
  "ResizeCluster",
  "RestoreFromClusterSnapshot",
  "RestoreTableFromClusterSnapshot",
  "ResumeCluster",
  "RevokeClusterSecurityGroupIngress",
  "RevokeEndpointAccess",
  "RevokeSnapshotAccess",
  "RotateEncryptionKey",
  "UpdatePartnerStatus",
] as const;

export type RedshiftActionName = (typeof REDSHIFT_ACTIONS)[number];

/** Builds the canonical OpenAPI path for an action: `/#Action=<Name>`. */
export function actionPath(action: string): string {
  return `/#Action=${action}`;
}

/** 100% OpenAPI endpoint manifest: one entry per (method, path) pair. */
export const SDK_ENDPOINTS: Array<EndpointSpec> = REDSHIFT_ACTIONS.flatMap((action) => [
  { method: "GET", path: actionPath(action), operationId: `GET_${action}` },
  { method: "POST", path: actionPath(action), operationId: `POST_${action}` },
]);

/** Error raised for non-2xx Redshift responses. */
export class RedshiftApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly requestId: string | undefined;
  readonly text: string;

  constructor(status: number, text: string, code?: string, requestId?: string) {
    super(`Redshift API error ${status}${code ? ` (${code})` : ""}`);
    this.name = "RedshiftApiError";
    this.status = status;
    this.text = text;
    this.code = code;
    this.requestId = requestId;
  }
}

/** Rejects header values containing CR/LF (header injection guard). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encodes query-protocol parameters, expanding arrays as `Key.member.N`. */
export function appendParams(target: URLSearchParams, params: RedshiftActionParams | undefined): void {
  if (!params) {
    return;
  }
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        target.append(`${key}.member.${index + 1}`, String(item));
      });
    } else {
      target.append(key, String(value));
    }
  }
}

function parseJsonBody(contentType: string, text: string): unknown {
  if (!contentType.toLowerCase().includes("json") || text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function extractXmlTag(text: string, tag: string): string | undefined {
  const match = new RegExp(`<${tag}>([^<]*)</${tag}>`).exec(text);
  return match && typeof match[1] === "string" ? match[1] : undefined;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function retryAfterMs(headers: Headers, attempt: number, baseDelayMs: number): number {
  const raw = Number(headers.get("Retry-After") ?? "");
  if (Number.isFinite(raw) && raw > 0) {
    return Math.min(raw * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

export interface ActionMethods {
  readonly get: (params?: RedshiftActionParams, options?: RedshiftCallOptions) => Promise<RedshiftActionResult>;
  readonly post: (params?: RedshiftActionParams, options?: RedshiftCallOptions) => Promise<RedshiftActionResult>;
}

export type RedshiftActions = { readonly [K in RedshiftActionName]: ActionMethods };

/** Builds the typed action facade for a client instance. */
export function createActions(client: RedshiftClient): RedshiftActions {
  const entries: Array<[RedshiftActionName, ActionMethods]> = REDSHIFT_ACTIONS.map((action) => [
    action,
    {
      get: (params?: RedshiftActionParams, options?: RedshiftCallOptions) =>
        client.call("GET", action, { ...options, params }),
      post: (params?: RedshiftActionParams, options?: RedshiftCallOptions) =>
        client.call("POST", action, { ...options, params }),
    },
  ]);
  return Object.fromEntries(entries) as RedshiftActions;
}

/** Redshift query-protocol client over `fetch`. */
export class RedshiftClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly actions: RedshiftActions;

  private readonly fetchFn: typeof globalThis.fetch;
  private readonly staticHeaders: Record<string, string>;
  private readonly getAuthHeader: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(config: RedshiftClientConfig) {
    const parsed = new URL(config.baseUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${parsed.protocol}`);
    }
    this.baseUrl = config.baseUrl;
    this.apiVersion = config.apiVersion ?? API_VERSION;
    this.fetchFn = config.fetch ?? globalThis.fetch;
    this.staticHeaders = config.headers ?? {};
    this.getAuthHeader = config.getAuthHeader;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.actions = createActions(this);
  }

  /** Builds the request URL for an action (query string included). */
  buildUrl(action: string, params?: RedshiftActionParams, query?: RedshiftActionParams): URL {
    const url = new URL(this.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    url.searchParams.set(ACTION_PARAM, action);
    url.searchParams.set(API_VERSION_PARAM, this.apiVersion);
    appendParams(url.searchParams, params);
    appendParams(url.searchParams, query);
    return url;
  }

  /** Executes a single Redshift action over `GET` or `POST`. */
  async call(method: string, action: string, options: RedshiftCallOptions = {}): Promise<RedshiftActionResult> {
    const httpMethod = method.toUpperCase();
    if (httpMethod !== "GET" && httpMethod !== "POST") {
      throw new Error(`Unsupported method: ${method}`);
    }
    const url = this.buildUrl(action, httpMethod === "GET" ? options.params : undefined, options.query);
    let body: string | undefined;
    if (httpMethod === "POST") {
      const form = new URLSearchParams();
      form.set(ACTION_PARAM, action);
      form.set(API_VERSION_PARAM, this.apiVersion);
      appendParams(form, options.params);
      body = form.toString();
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(new Error("Redshift request timed out"));
    }, this.timeoutMs);
    const onAbort = (): void => {
      controller.abort();
    };
    options.signal?.addEventListener("abort", onAbort);

    let lastError: unknown;
    try {
      for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
        const headers = await this.buildHeaders(httpMethod, options.headers);
        try {
          const response = await this.fetchFn(url.toString(), {
            method: httpMethod,
            headers,
            body,
            signal: controller.signal,
          });
          const text = await response.text();
          const contentType = response.headers.get("content-type") ?? "";
          if (response.ok) {
            return { status: response.status, contentType, text, json: parseJsonBody(contentType, text) };
          }
          const error = new RedshiftApiError(
            response.status,
            text,
            extractXmlTag(text, "Code"),
            extractXmlTag(text, "RequestId")
          );
          const retryable = response.status === 429 || response.status >= 500;
          if (retryable && attempt < this.maxRetries) {
            await delay(retryAfterMs(response.headers, attempt, this.baseDelayMs));
            continue;
          }
          throw error;
        } catch (error) {
          if (error instanceof RedshiftApiError) {
            throw error;
          }
          lastError = error;
          if (controller.signal.aborted || attempt >= this.maxRetries) {
            throw error;
          }
          await delay(this.baseDelayMs * (attempt + 1));
        }
      }
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
    }
    throw lastError;
  }

  private async buildHeaders(method: string, extra?: Record<string, string>): Promise<Headers> {
    const headers = new Headers();
    headers.set("Accept", "text/xml, application/json");
    if (method === "POST") {
      headers.set("Content-Type", "application/x-www-form-urlencoded; charset=utf-8");
    }
    for (const [key, value] of Object.entries(this.staticHeaders)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (extra) {
      for (const [key, value] of Object.entries(extra)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
    }
    if (this.getAuthHeader) {
      const auth = await this.getAuthHeader();
      if (auth) {
        headers.set("Authorization", sanitizeHeaderValue(auth));
      }
    }
    return headers;
  }
}
