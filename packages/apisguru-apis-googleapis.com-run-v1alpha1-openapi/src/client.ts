/**
 * Zero-dependency TypeScript SDK for the Cloud Run Admin API (v1alpha1).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController`. No runtime npm dependencies are used.
 */

/** Free-form JSON object for payloads whose shape is not modelled. */
export interface JsonObject {
  [key: string]: unknown;
}

/** One entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link RunClient}. */
export interface RunClientConfig {
  baseUrl?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/**
 * Query parameters shared by every Cloud Run Admin operation. They mirror the
 * `$.xgafv`, `access_token`, `alt`, `callback`, `fields`, `key`, `oauth_token`,
 * `prettyPrint`, `quotaUser`, `upload_protocol` and `uploadType` parameters.
 */
export type RunRequestParams = {
  xgafv?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
};

/** Query parameters of `run.namespaces.jobs.delete`. */
export type DeleteJobParams = RunRequestParams & {
  apiVersion?: string;
  kind?: string;
  propagationPolicy?: string;
};

/** Query parameters of `run.namespaces.jobs.get`. */
export type GetJobParams = RunRequestParams;

/** Query parameters of `run.namespaces.jobs.list`. */
export type ListJobsParams = RunRequestParams & {
  continue?: string;
  fieldSelector?: string;
  includeUninitialized?: boolean;
  labelSelector?: string;
  limit?: number;
  resourceVersion?: string;
  watch?: boolean;
};

/** `ObjectMeta` is the metadata every persisted resource carries. */
export interface ObjectMeta {
  annotations?: Record<string, string>;
  clusterName?: string;
  creationTimestamp?: string;
  deletionGracePeriodSeconds?: number;
  deletionTimestamp?: string;
  finalizers?: string[];
  generateName?: string;
  generation?: number;
  labels?: Record<string, string>;
  name?: string;
  namespace?: string;
  ownerReferences?: OwnerReference[];
  resourceVersion?: string;
  selfLink?: string;
  uid?: string;
}

/** Reference to the object that owns a resource. */
export interface OwnerReference {
  apiVersion?: string;
  blockOwnerDeletion?: boolean;
  controller?: boolean;
  kind?: string;
  name?: string;
  uid?: string;
}

/** Metadata of a synthetic list resource. */
export interface ListMeta {
  continue?: string;
  resourceVersion?: string;
  selfLink?: string;
}

/** A generic empty message returned by delete operations. */
export interface Empty {
  [key: string]: never;
}

/** A logical error model returned by Cloud Run on failure. */
export interface GoogleRpcStatus {
  code?: number;
  details?: JsonObject[];
  message?: string;
}

/** A single application container. */
export interface Container {
  args?: string[];
  command?: string[];
  env?: EnvVar[];
  envFrom?: EnvFromSource[];
  image?: string;
  imagePullPolicy?: string;
  livenessProbe?: Probe;
  name?: string;
  ports?: ContainerPort[];
  readinessProbe?: Probe;
  resources?: ResourceRequirements;
  securityContext?: SecurityContext;
  startupProbe?: Probe;
  terminationMessagePath?: string;
  terminationMessagePolicy?: string;
  volumeMounts?: VolumeMount[];
  workingDir?: string;
}

/** A network port exposed by a container. */
export interface ContainerPort {
  containerPort?: number;
  name?: string;
  protocol?: string;
}

/** An environment variable of a container. */
export interface EnvVar {
  name?: string;
  value?: string;
  valueFrom?: EnvVarSource;
}

/** Source of an environment variable's value. */
export interface EnvVarSource {
  configMapKeyRef?: ConfigMapKeySelector;
  secretKeyRef?: SecretKeySelector;
}

/** Source of a set of ConfigMaps or Secrets. */
export interface EnvFromSource {
  configMapRef?: ConfigMapEnvSource;
  prefix?: string;
  secretRef?: SecretEnvSource;
}

/** Reference to a ConfigMap used for environment variables. */
export interface ConfigMapEnvSource {
  localObjectReference?: LocalObjectReference;
  name?: string;
  optional?: boolean;
}

/** Reference to a Secret used for environment variables. */
export interface SecretEnvSource {
  localObjectReference?: LocalObjectReference;
  name?: string;
  optional?: boolean;
}

/** Reference to another object in the same namespace. */
export interface LocalObjectReference {
  name?: string;
}

/** Selects one key of a ConfigMap. */
export interface ConfigMapKeySelector {
  key?: string;
  localObjectReference?: LocalObjectReference;
  name?: string;
  optional?: boolean;
}

/** Selects one key of a Secret. */
export interface SecretKeySelector {
  key?: string;
  localObjectReference?: LocalObjectReference;
  name?: string;
  optional?: boolean;
}

/** Health check performed against a container. */
export interface Probe {
  exec?: ExecAction;
  failureThreshold?: number;
  grpc?: GRPCAction;
  httpGet?: HTTPGetAction;
  initialDelaySeconds?: number;
  periodSeconds?: number;
  successThreshold?: number;
  tcpSocket?: TCPSocketAction;
  timeoutSeconds?: number;
}

/** A "run in container" probe action. */
export interface ExecAction {
  command?: string[];
}

/** A probe action involving a gRPC port. */
export interface GRPCAction {
  port?: number;
  service?: string;
}

/** A probe action based on an HTTP GET request. */
export interface HTTPGetAction {
  host?: string;
  httpHeaders?: HTTPHeader[];
  path?: string;
  scheme?: string;
}

/** A custom header sent with an HTTP probe. */
export interface HTTPHeader {
  name?: string;
  value?: string;
}

/** A probe action opening a TCP socket. */
export interface TCPSocketAction {
  host?: string;
  port?: number;
}

/** Compute resources required by a container. */
export interface ResourceRequirements {
  limits?: Record<string, string>;
  requests?: Record<string, string>;
}

/** Security options applied to a container. */
export interface SecurityContext {
  runAsUser?: number;
}

/** A volume mounted into a container. */
export interface VolumeMount {
  mountPath?: string;
  name?: string;
  readOnly?: boolean;
  subPath?: string;
}

/** A named volume available to the containers of an instance. */
export interface Volume {
  configMap?: ConfigMapVolumeSource;
  name?: string;
  secret?: SecretVolumeSource;
}

/** Adapts a ConfigMap into a volume. */
export interface ConfigMapVolumeSource {
  defaultMode?: number;
  items?: KeyToPath[];
  name?: string;
  optional?: boolean;
}

/** Presents a Secret as a volume. */
export interface SecretVolumeSource {
  defaultMode?: number;
  items?: KeyToPath[];
  optional?: boolean;
  secretName?: string;
}

/** Maps a key to a path inside a volume. */
export interface KeyToPath {
  key?: string;
  mode?: number;
  path?: string;
}

/** Describes one instance of a job. */
export interface InstanceSpec {
  activeDeadlineSeconds?: string;
  containers?: Container[];
  restartPolicy?: string;
  serviceAccountName?: string;
  terminationGracePeriodSeconds?: string;
  volumes?: Volume[];
}

/** Template from which instances are created. */
export interface InstanceTemplateSpec {
  spec?: InstanceSpec;
}

/** Result of one instance attempt. */
export interface InstanceAttemptResult {
  exitCode?: number;
  status?: GoogleRpcStatus;
}

/** Status of one instance of a job. */
export interface InstanceStatus {
  completionTime?: string;
  failed?: number;
  index?: number;
  lastAttemptResult?: InstanceAttemptResult;
  lastExitCode?: number;
  restarted?: number;
  startTime?: string;
  succeeded?: number;
}

/** A readiness condition of a job. */
export interface JobCondition {
  lastTransitionTime?: string;
  message?: string;
  reason?: string;
  severity?: string;
  status?: string;
  type?: string;
}

/** Desired behaviour of a job. */
export interface JobSpec {
  activeDeadlineSeconds?: string;
  backoffLimit?: number;
  completions?: number;
  parallelism?: number;
  template?: InstanceTemplateSpec;
  ttlSecondsAfterFinished?: number;
}

/** Current state of a job. */
export interface JobStatus {
  active?: number;
  completionTime?: string;
  conditions?: JobCondition[];
  failed?: number;
  imageDigest?: string;
  instances?: InstanceStatus[];
  observedGeneration?: number;
  startTime?: string;
  succeeded?: number;
}

/** A Cloud Run job: an immutable resource running a container to completion. */
export interface Job {
  apiVersion?: string;
  kind?: string;
  metadata?: ObjectMeta;
  spec?: JobSpec;
  status?: JobStatus;
}

/** Response of `run.namespaces.jobs.list`. */
export interface ListJobsResponse {
  apiVersion?: string;
  items?: Job[];
  kind?: string;
  metadata?: ListMeta;
  nextPageToken?: string;
  unreachable?: string[];
}

/** Error thrown for every non-2xx response. */
export class RunApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RunApiError";
    this.status = status;
    this.body = body;
  }
}

/** Base URL of the Cloud Run Admin API. */
export const DEFAULT_BASE_URL = "https://run.googleapis.com";

/** OAuth scope required by every Cloud Run Admin operation. */
export const CLOUD_PLATFORM_SCOPE = "https://www.googleapis.com/auth/cloud-platform";

/** Every (method, path) pair defined by the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "DELETE",
    path: "/apis/run.googleapis.com/v1alpha1/{name}",
    operationId: "run.namespaces.jobs.delete",
  },
  {
    method: "GET",
    path: "/apis/run.googleapis.com/v1alpha1/{name}",
    operationId: "run.namespaces.jobs.get",
  },
  {
    method: "GET",
    path: "/apis/run.googleapis.com/v1alpha1/{parent}/jobs",
    operationId: "run.namespaces.jobs.list",
  },
  {
    method: "POST",
    path: "/apis/run.googleapis.com/v1alpha1/{parent}/jobs",
    operationId: "run.namespaces.jobs.create",
  },
];

/** OpenAPI parameter name of each request field that is not already wire-named. */
const QUERY_KEY_ALIASES: Record<string, string> = { xgafv: "$.xgafv" };

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Serialises request parameters into a query string, skipping empty values. */
export function toSearchParams(params: RunRequestParams): URLSearchParams {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    search.set(QUERY_KEY_ALIASES[key] ?? key, String(value));
  }
  return search;
}

/**
 * Substitutes `{placeholder}` segments of an OpenAPI path template.
 *
 * Google API resource names are slash-separated (`namespaces/p/jobs/n`), so
 * each segment is percent-encoded separately and `/` separators are kept.
 * Empty, `.` and `..` segments, backslashes and control characters are
 * rejected so a caller-supplied value can never escape or reshape the path.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function expandPath(template: string, values: Record<string, string>): string {
  const expanded = template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeResourceName(key, value);
  });
  if (expanded.includes("{")) {
    throw new Error(`Unresolved path template: ${template}`);
  }
  return expanded;
}

/**
 * Encodes one resource name, preserving `/` separators between segments.
 *
 * @throws Error on empty, dot or dot-dot segments and on control characters.
 */
function encodeResourceName(key: string, value: string): string {
  if (/[\u0000-\u001f\u007f]/.test(value) || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "" || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${key}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves `path` against the origin of `baseUrl`, rejecting absolute,
 * protocol-relative or backslash-smuggled paths (SSRF guard).
 *
 * @throws Error when the resolved URL leaves the configured origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  url.hash = "";
  return url.toString();
}

/**
 * Client for the Cloud Run Admin API.
 *
 * Transport concerns (timeout, abort signal, retry with exponential backoff)
 * live in {@link RunClient.send} so each operation stays a thin typed wrapper.
 */
export class RunClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: RunClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    const headers: Record<string, string> = { Accept: "application/json" };
    if (config.accessToken !== undefined) {
      headers.Authorization = `Bearer ${config.accessToken}`;
    }
    this.defaultHeaders = { ...headers, ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The origin every request is locked to. */
  get origin(): string {
    return new URL(this.baseUrl).origin;
  }

  /** Resolves a path template against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Sends one request and parses its response.
   *
   * Retries `429`/`5xx` responses with exponential backoff (honouring
   * `Retry-After`) and aborts after `timeoutMs`.
   */
  async send<T>(
    method: string,
    path: string,
    query: RunRequestParams,
    body?: unknown,
    options?: RequestOptions
  ): Promise<T> {
    const url = new URL(this.buildUrl(path));
    for (const [key, value] of toSearchParams(query)) {
      url.searchParams.append(key, value);
    }
    const headers = new Headers(this.defaultHeaders);
    for (const [key, value] of Object.entries(options?.headers ?? {})) {
      headers.set(key, value);
    }
    let payload: string | undefined;
    if (body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(body);
    }
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url.toString(), init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new RunApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof RunApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Deletes a job (`run.namespaces.jobs.delete`). */
  deleteJob(name: string, params: DeleteJobParams = {}, options?: RequestOptions): Promise<Empty> {
    const path = expandPath("/apis/run.googleapis.com/v1alpha1/{name}", { name });
    return this.send<Empty>("DELETE", path, params, undefined, options);
  }

  /** Gets information about a job (`run.namespaces.jobs.get`). */
  getJob(name: string, params: GetJobParams = {}, options?: RequestOptions): Promise<Job> {
    const path = expandPath("/apis/run.googleapis.com/v1alpha1/{name}", { name });
    return this.send<Job>("GET", path, params, undefined, options);
  }

  /** Lists jobs of a namespace (`run.namespaces.jobs.list`). */
  listJobs(
    parent: string,
    params: ListJobsParams = {},
    options?: RequestOptions
  ): Promise<ListJobsResponse> {
    const path = expandPath("/apis/run.googleapis.com/v1alpha1/{parent}/jobs", { parent });
    return this.send<ListJobsResponse>("GET", path, params, undefined, options);
  }

  /** Creates a job in a namespace (`run.namespaces.jobs.create`). */
  createJob(
    parent: string,
    job: Job,
    params: RunRequestParams = {},
    options?: RequestOptions
  ): Promise<Job> {
    const path = expandPath("/apis/run.googleapis.com/v1alpha1/{parent}/jobs", { parent });
    return this.send<Job>("POST", path, params, job, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: RunClientConfig = {}): RunClient {
  return new RunClient(config);
}
