/**
 * Zero-dependency TypeScript SDK for the AWS CloudFormation API
 * (`apisguru-apis-amazonaws.com-cloudformation-2010-05-15-openapi`).
 *
 * Every operation of the OpenAPI document is a CloudFormation "Action": the
 * path is `/#Action=<Name>` and each action is exposed for both `GET` and
 * `POST`. Pure Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One CloudFormation action (a single OpenAPI path item). */
export interface ActionSpec {
  readonly name: string;
  readonly summary: string;
}

/** The two HTTP verbs CloudFormation exposes for every action. */
export const HTTP_METHODS = ["GET", "POST"] as const;

/** An HTTP verb supported by this SDK. */
export type HttpMethod = (typeof HTTP_METHODS)[number];

/** CloudFormation API version used by every request. */
export const API_VERSION = "2010-05-15";

/** 100% of the actions defined in the OpenAPI document. */
export const ACTIONS = [
  { name: "ActivateOrganizationsAccess", summary: "Activate trusted access between StackSets and Organizations." },
  { name: "ActivateType", summary: "Activate a public third-party extension for use in stack templates." },
  { name: "BatchDescribeTypeConfigurations", summary: "Return configuration data for extension configurations." },
  { name: "CancelUpdateStack", summary: "Cancel an update on a stack in UPDATE_IN_PROGRESS." },
  { name: "ContinueUpdateRollback", summary: "Continue rolling back a stack stuck in UPDATE_ROLLBACK_FAILED." },
  { name: "CreateChangeSet", summary: "Create a change set listing changes to apply to a stack." },
  { name: "CreateStack", summary: "Create a stack from a template." },
  { name: "CreateStackInstances", summary: "Create stack instances for accounts and Regions in a stack set." },
  { name: "CreateStackSet", summary: "Create a stack set." },
  { name: "DeactivateOrganizationsAccess", summary: "Deactivate trusted access between StackSets and Organizations." },
  { name: "DeactivateType", summary: "Deactivate a public extension activated in this account and Region." },
  { name: "DeleteChangeSet", summary: "Delete a change set so that it can no longer be executed." },
  { name: "DeleteStack", summary: "Delete a stack and start the deletion process." },
  { name: "DeleteStackInstances", summary: "Delete stack instances for accounts and Regions." },
  { name: "DeleteStackSet", summary: "Delete a stack set once its stack instances are gone." },
  { name: "DeregisterType", summary: "Mark an extension or extension version as deprecated." },
  { name: "DescribeAccountLimits", summary: "Retrieve the account's CloudFormation limits." },
  { name: "DescribeChangeSet", summary: "Return the inputs and changes of a change set." },
  { name: "DescribeChangeSetHooks", summary: "Return hook-related information for a change set." },
  { name: "DescribeOrganizationsAccess", summary: "Retrieve the account's OrganizationAccess status." },
  { name: "DescribePublisher", summary: "Return information about an extension publisher." },
  { name: "DescribeStackDriftDetectionStatus", summary: "Return information about a drift detection operation." },
  { name: "DescribeStackEvents", summary: "Return stack events in reverse chronological order." },
  { name: "DescribeStackInstance", summary: "Return the stack instance for a StackSet, account and Region." },
  { name: "DescribeStackResource", summary: "Return a description of one resource in a stack." },
  { name: "DescribeStackResourceDrifts", summary: "Return drift information for resources of a stack." },
  { name: "DescribeStackResources", summary: "Return resource descriptions for stacks." },
  { name: "DescribeStackSet", summary: "Return the description of a stack set." },
  { name: "DescribeStackSetOperation", summary: "Return the description of a stack set operation." },
  { name: "DescribeStacks", summary: "Return the description of one or all stacks." },
  { name: "DescribeType", summary: "Return detailed information about a registered extension." },
  { name: "DescribeTypeRegistration", summary: "Return the status of an extension registration." },
  { name: "DetectStackDrift", summary: "Detect drift on all supported resources of a stack." },
  { name: "DetectStackResourceDrift", summary: "Detect drift on a single resource of a stack." },
  { name: "DetectStackSetDrift", summary: "Detect drift across the stack instances of a stack set." },
  { name: "EstimateTemplateCost", summary: "Estimate the monthly cost of a template." },
  { name: "ExecuteChangeSet", summary: "Execute a change set to update or create a stack." },
  { name: "GetStackPolicy", summary: "Return the stack policy of a stack." },
  { name: "GetTemplate", summary: "Return the template body of a stack or change set." },
  { name: "GetTemplateSummary", summary: "Return information about a template." },
  { name: "ImportStacksToStackSet", summary: "Import existing stacks into a stack set." },
  { name: "ListChangeSets", summary: "List the ID and status of each change set of a stack." },
  { name: "ListExports", summary: "List the exports of the account and Region." },
  { name: "ListImports", summary: "List the stacks importing an exported output value." },
  { name: "ListStackInstanceResourceDrifts", summary: "List resource drift information for stack instances." },
  { name: "ListStackInstances", summary: "List the stack instances of a stack set." },
  { name: "ListStackResources", summary: "List the resources of a stack." },
  { name: "ListStackSetOperationResults", summary: "List the results of a stack set operation." },
  { name: "ListStackSetOperations", summary: "List the operations of a stack set." },
  { name: "ListStackSets", summary: "List the stack sets of the account and Region." },
  { name: "ListStacks", summary: "List the stacks of the account and Region." },
  { name: "ListTypeRegistrations", summary: "List registration tokens for the specified extensions." },
  { name: "ListTypeVersions", summary: "List summary information about extension versions." },
  { name: "ListTypes", summary: "List summary information about registered extensions." },
  { name: "PublishType", summary: "Publish an extension to the registry as a public extension." },
  { name: "RecordHandlerProgress", summary: "Report the progress of a resource handler." },
  { name: "RegisterPublisher", summary: "Register the account as a publisher of public extensions." },
  { name: "RegisterType", summary: "Register an extension with the registry." },
  { name: "RollbackStack", summary: "Roll a stack back to its last known stable state." },
  { name: "SetStackPolicy", summary: "Set the stack policy of a stack." },
  { name: "SetTypeConfiguration", summary: "Set the account-level configuration of an extension." },
  { name: "SetTypeDefaultVersion", summary: "Set the default version of an extension." },
  { name: "SignalResource", summary: "Send a SUCCESS or FAILURE signal to a stack resource." },
  { name: "StopStackSetOperation", summary: "Stop an in-progress operation on a stack set." },
  { name: "TestType", summary: "Run contract tests on a registered extension." },
  { name: "UpdateStack", summary: "Update a stack from a template." },
  { name: "UpdateStackInstances", summary: "Update parameter values of stack instances." },
  { name: "UpdateStackSet", summary: "Update a stack set and its stack instances." },
  { name: "UpdateTerminationProtection", summary: "Enable or disable termination protection for a stack." },
  { name: "ValidateTemplate", summary: "Validate a template as JSON or YAML." },
] as const satisfies readonly ActionSpec[];

/** Build the OpenAPI path of an action. */
export function actionPath(action: string): string {
  return `/#Action=${action}`;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ACTIONS.flatMap((action) =>
  HTTP_METHODS.map((method) => ({
    method,
    path: actionPath(action.name),
    operationId: `${method}_${action.name}`,
  }))
);

/** Name of a CloudFormation action. */
export type ActionName = (typeof ACTIONS)[number]["name"];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Structured value accepted as a query-string parameter (serialized as JSON). */
export type ParamObject = Readonly<Record<string, unknown>>;

/** Value accepted by {@link ActionParams}: scalars, repeated scalars, or objects. */
export type ParamValue = QueryValue | ParamObject | readonly (QueryValue | ParamObject)[];

/** Query-string parameters of an action, keyed by OpenAPI parameter name. */
export type ActionParams = Readonly<Record<string, ParamValue>>;

/** Parsed response of a CloudFormation action. */
export interface ActionResponse {
  /** HTTP status code of the response. */
  readonly status: number;
  /** Parsed JSON payload, or the raw text when the payload is XML. */
  readonly data: unknown;
  /** Raw response body. */
  readonly text: string;
}

/** Constructor options for {@link CfnClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional CloudFormation endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Readonly<Record<string, string>>;
  /** Raw request body (XML or JSON) sent instead of the form-encoded parameters. */
  readonly body?: string;
  /** Content type of {@link RequestOptions.body} (default `text/xml`). */
  readonly contentType?: string;
}

/** Signature of every generated action method. */
export type ActionCall = (params?: ActionParams, options?: RequestOptions) => Promise<ActionResponse>;

/** Lower-case method aliases for every CloudFormation action. */
export type ActionMethods = {
  readonly [K in ActionName as Uncapitalize<K>]: ActionCall;
};

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://cloudformation.${region}.amazonaws.com`;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function methodAlias(action: string): string {
  return action.charAt(0).toLowerCase() + action.slice(1);
}

function parseBody(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("json") || /^\s*[[{]/.test(text)) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

/** Serialize action parameters into a query string (arrays repeat the key). */
export function serializeParams(params?: ActionParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null) {
      continue;
    }
    const values: readonly (QueryValue | ParamObject)[] = Array.isArray(value)
      ? (value as readonly (QueryValue | ParamObject)[])
      : [value as QueryValue | ParamObject];
    for (const entry of values) {
      if (entry === undefined || entry === null) {
        continue;
      }
      search.append(key, typeof entry === "object" ? JSON.stringify(entry) : String(entry));
    }
  }
  return search.toString();
}

/**
 * Typed client for the AWS CloudFormation API.
 *
 * @example
 * const client = createClient({ region: "eu-west-1" });
 * const { data } = await client.describeStacks({ StackName: "my-stack" });
 */
export class CfnClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    Object.assign(
      this,
      buildActionMethods((method, action, params, requestOptions) =>
        this.call(method, action, params, requestOptions)
      )
    );
  }

  /** Build a same-origin URL for an action, including its query parameters. */
  buildUrl(action: string, params?: ActionParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const url = new URL(`${base}/`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("Action", action);
    url.searchParams.set("Version", API_VERSION);
    for (const [key, value] of new URLSearchParams(serializeParams(params))) {
      if (key !== "Action" && key !== "Version") {
        url.searchParams.append(key, value);
      }
    }
    return url;
  }

  /** Invoke one CloudFormation action over `GET` or `POST`. */
  async call(
    method: HttpMethod,
    action: string,
    params?: ActionParams,
    options: RequestOptions = {}
  ): Promise<ActionResponse> {
    const url = this.buildUrl(action, params);
    const form = url.searchParams.toString();
    const target = method === "GET" ? url : this.buildUrl(action);
    const body = options.body ?? (method === "POST" ? form : undefined);
    const contentType = options.body
      ? options.contentType ?? "text/xml"
      : "application/x-www-form-urlencoded";
    return this.request(method, target, action, body, contentType, options);
  }

  private async request(
    method: HttpMethod,
    url: URL,
    action: string,
    body: string | undefined,
    contentType: string,
    options: RequestOptions
  ): Promise<ActionResponse> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Content-Type", contentType);
        headers.set("Accept", "text/xml, application/json");

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const responseType = response.headers.get("Content-Type") ?? "";
        const data = parseBody(text, responseType);

        if (response.ok) {
          return { status: response.status, data, text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${action}`, response.status, data);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${action}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** A client with the lower-case action methods attached. */
export type ActionClient = CfnClient & ActionMethods;

function buildActionMethods(
  invoke: (
    method: HttpMethod,
    action: string,
    params?: ActionParams,
    options?: RequestOptions
  ) => Promise<ActionResponse>
): ActionMethods {
  const methods: Record<string, ActionCall> = {};
  for (const action of ACTIONS) {
    methods[methodAlias(action.name)] = (params, options) => invoke("GET", action.name, params, options);
  }
  return methods as ActionMethods;
}

/** Convenience factory mirroring `new CfnClient(options)`, with action methods attached. */
export function createClient(options: ClientOptions = {}): ActionClient {
  const client = new CfnClient(options);
  return Object.assign(
    client,
    buildActionMethods((method, action, params, requestOptions) =>
      client.call(method, action, params, requestOptions)
    )
  ) as ActionClient;
}
