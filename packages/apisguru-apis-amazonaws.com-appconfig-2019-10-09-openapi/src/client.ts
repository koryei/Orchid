/**
 * Zero-dependency TypeScript SDK for Amazon AppConfig
 * (`apisguru-apis-amazonaws.com-appconfig-2019-10-09-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the `(METHOD, path)` pairs defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/applications", operationId: "CreateApplication" },
  { method: "GET", path: "/applications", operationId: "ListApplications" },
  { method: "POST", path: "/applications/{ApplicationId}/configurationprofiles", operationId: "CreateConfigurationProfile" },
  { method: "GET", path: "/applications/{ApplicationId}/configurationprofiles", operationId: "ListConfigurationProfiles" },
  { method: "POST", path: "/deploymentstrategies", operationId: "CreateDeploymentStrategy" },
  { method: "GET", path: "/deploymentstrategies", operationId: "ListDeploymentStrategies" },
  { method: "POST", path: "/applications/{ApplicationId}/environments", operationId: "CreateEnvironment" },
  { method: "GET", path: "/applications/{ApplicationId}/environments", operationId: "ListEnvironments" },
  { method: "POST", path: "/extensions", operationId: "CreateExtension" },
  { method: "GET", path: "/extensions", operationId: "ListExtensions" },
  { method: "POST", path: "/extensionassociations", operationId: "CreateExtensionAssociation" },
  { method: "GET", path: "/extensionassociations", operationId: "ListExtensionAssociations" },
  { method: "POST", path: "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions#Content-Type", operationId: "CreateHostedConfigurationVersion" },
  { method: "DELETE", path: "/applications/{ApplicationId}", operationId: "DeleteApplication" },
  { method: "GET", path: "/applications/{ApplicationId}", operationId: "GetApplication" },
  { method: "PATCH", path: "/applications/{ApplicationId}", operationId: "UpdateApplication" },
  { method: "DELETE", path: "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}", operationId: "DeleteConfigurationProfile" },
  { method: "GET", path: "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}", operationId: "GetConfigurationProfile" },
  { method: "PATCH", path: "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}", operationId: "UpdateConfigurationProfile" },
  { method: "DELETE", path: "/deployementstrategies/{DeploymentStrategyId}", operationId: "DeleteDeploymentStrategy" },
  { method: "DELETE", path: "/applications/{ApplicationId}/environments/{EnvironmentId}", operationId: "DeleteEnvironment" },
  { method: "GET", path: "/applications/{ApplicationId}/environments/{EnvironmentId}", operationId: "GetEnvironment" },
  { method: "PATCH", path: "/applications/{ApplicationId}/environments/{EnvironmentId}", operationId: "UpdateEnvironment" },
  { method: "DELETE", path: "/extensions/{ExtensionIdentifier}", operationId: "DeleteExtension" },
  { method: "GET", path: "/extensions/{ExtensionIdentifier}", operationId: "GetExtension" },
  { method: "PATCH", path: "/extensions/{ExtensionIdentifier}", operationId: "UpdateExtension" },
  { method: "DELETE", path: "/extensionassociations/{ExtensionAssociationId}", operationId: "DeleteExtensionAssociation" },
  { method: "GET", path: "/extensionassociations/{ExtensionAssociationId}", operationId: "GetExtensionAssociation" },
  { method: "PATCH", path: "/extensionassociations/{ExtensionAssociationId}", operationId: "UpdateExtensionAssociation" },
  { method: "DELETE", path: "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions/{VersionNumber}", operationId: "DeleteHostedConfigurationVersion" },
  { method: "GET", path: "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions/{VersionNumber}", operationId: "GetHostedConfigurationVersion" },
  { method: "GET", path: "/applications/{Application}/environments/{Environment}/configurations/{Configuration}#client_id", operationId: "GetConfiguration" },
  { method: "GET", path: "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments/{DeploymentNumber}", operationId: "GetDeployment" },
  { method: "DELETE", path: "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments/{DeploymentNumber}", operationId: "StopDeployment" },
  { method: "GET", path: "/deploymentstrategies/{DeploymentStrategyId}", operationId: "GetDeploymentStrategy" },
  { method: "PATCH", path: "/deploymentstrategies/{DeploymentStrategyId}", operationId: "UpdateDeploymentStrategy" },
  { method: "GET", path: "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments", operationId: "ListDeployments" },
  { method: "POST", path: "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments", operationId: "StartDeployment" },
  { method: "GET", path: "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions", operationId: "ListHostedConfigurationVersions" },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/validators#configuration_version", operationId: "ValidateConfiguration" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A JSON scalar, array or object. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Query-string map. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Path parameter map (`{ApplicationId}` -> `"abc1234"`). */
export type PathParams = Readonly<Record<string, string | number>>;

/** Extra headers supplied per call. */
export type HeadersInput = Readonly<Record<string, string>>;

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Query-string parameters. */
  readonly query?: Query;
  /** JSON request body. */
  readonly body?: JsonValue;
  /** Per-call headers (merged over client headers). */
  readonly headers?: HeadersInput;
  /** Caller abort signal. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link AppConfigClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://appconfig.<region>.amazonaws.com`. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: HeadersInput;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** A paginated collection response. */
export interface Page<T> {
  readonly Items?: readonly T[];
  readonly NextToken?: string;
}

/** An AppConfig application. */
export interface Application {
  readonly Id?: string;
  readonly Name?: string;
  readonly Description?: string;
}

/** A configuration profile. */
export interface ConfigurationProfile {
  readonly ApplicationId?: string;
  readonly Id?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly LocationUri?: string;
  readonly RetrievalRoleArn?: string;
  readonly Validators?: readonly Validator[];
  readonly Type?: string;
}

/** A configuration validator. */
export interface Validator {
  readonly Type?: string;
  readonly Content?: string;
}

/** A deployment strategy. */
export interface DeploymentStrategy {
  readonly Id?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly DeploymentDurationInMinutes?: number;
  readonly GrowthType?: string;
  readonly GrowthFactor?: number;
  readonly FinalBakeTimeInMinutes?: number;
  readonly ReplicateTo?: string;
}

/** An environment (deployment group of targets). */
export interface Environment {
  readonly ApplicationId?: string;
  readonly Id?: string;
  readonly Name?: string;
  readonly Description?: string;
  readonly State?: string;
  readonly Monitors?: readonly Monitor[];
}

/** A CloudWatch alarm monitor. */
export interface Monitor {
  readonly AlarmArn?: string;
  readonly AlarmRoleArn?: string;
}

/** An AppConfig extension. */
export interface Extension {
  readonly Id?: string;
  readonly Name?: string;
  readonly VersionNumber?: number;
  readonly Arn?: string;
  readonly Description?: string;
  readonly Actions?: Readonly<Record<string, JsonValue>>;
  readonly Parameters?: Readonly<Record<string, JsonValue>>;
}

/** An extension association. */
export interface ExtensionAssociation {
  readonly Id?: string;
  readonly ExtensionArn?: string;
  readonly ResourceArn?: string;
  readonly Arn?: string;
  readonly Parameters?: Readonly<Record<string, string>>;
  readonly ExtensionVersionNumber?: number;
}

/** A hosted configuration version. */
export interface HostedConfigurationVersion {
  readonly ApplicationId?: string;
  readonly ConfigurationProfileId?: string;
  readonly VersionNumber?: number;
  readonly Description?: string;
  readonly Content?: string;
  readonly ContentType?: string;
  readonly VersionLabel?: string;
}

/** A configuration deployment. */
export interface Deployment {
  readonly ApplicationId?: string;
  readonly EnvironmentId?: string;
  readonly DeploymentStrategyId?: string;
  readonly ConfigurationProfileId?: string;
  readonly DeploymentNumber?: number;
  readonly ConfigurationName?: string;
  readonly ConfigurationLocationUri?: string;
  readonly ConfigurationVersion?: string;
  readonly Description?: string;
  readonly DeploymentDurationInMinutes?: number;
  readonly GrowthType?: string;
  readonly GrowthFactor?: number;
  readonly FinalBakeTimeInMinutes?: number;
  readonly State?: string;
  readonly PercentageComplete?: number;
  readonly StartedAt?: string;
  readonly CompletedAt?: string;
  readonly KmsKeyArn?: string;
  readonly KmsKeyIdentifier?: string;
}

/** A retrieved configuration. */
export interface Configuration {
  readonly Content?: string;
}

/** Tags attached to a resource. */
export interface ResourceTags {
  readonly Tags?: Readonly<Record<string, string>>;
}

/** Error thrown for non-2xx responses. */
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
const RETRYABLE = new Set<number>([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function isList(value: QueryValue): value is readonly (string | number)[] {
  return typeof value === "object" && value !== null;
}

/**
 * Typed client for Amazon AppConfig.
 *
 * @example
 * const client = new AppConfigClient({ region: "eu-west-1" });
 * const app = await client.createApplication({ body: { Name: "MyMobileApp" } });
 */
export class AppConfigClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: HeadersInput;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://appconfig.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for an OpenAPI path.
   *
   * `{Param}` templates are replaced from `pathParams`, and a `#marker`
   * suffix (OpenAPI's way of disambiguating equivalent paths) is dropped
   * because those parameters travel in the query string or headers.
   */
  buildUrl(path: string, pathParams: PathParams = {}, query?: Query): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const template = (path.split("#")[0] ?? path).replace(
      /\{([^}]+)\}/g,
      (_match: string, key: string) => {
        const value = Object.hasOwn(pathParams, key) ? pathParams[key] : undefined;
        if (value === undefined || value === "") {
          throw new Error(`Missing path parameter: ${key}`);
        }
        return encodeURIComponent(String(value));
      }
    );
    const url = new URL(`${base}${template.startsWith("/") ? template : `/${template}`}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null) continue;
      if (isList(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation by method/path, used by generated and MCP callers. */
  async invoke<T>(
    method: string,
    path: string,
    pathParams: PathParams = {},
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const upper = method.toUpperCase();

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, safeHeader(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method: upper, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${upper} ${path}`);
  }

  /** `POST /applications` - create an application. */
  createApplication(options: CallOptions = {}): Promise<Application> {
    return this.invoke("POST", "/applications", {}, options);
  }

  /** `GET /applications` - list applications. */
  listApplications(options: CallOptions = {}): Promise<Page<Application>> {
    return this.invoke("GET", "/applications", {}, options);
  }

  /** `POST /applications/{ApplicationId}/configurationprofiles` - create a configuration profile. */
  createConfigurationProfile(
    pathParams: { readonly ApplicationId: string },
    options: CallOptions = {}
  ): Promise<ConfigurationProfile> {
    return this.invoke("POST", "/applications/{ApplicationId}/configurationprofiles", pathParams, options);
  }

  /** `GET /applications/{ApplicationId}/configurationprofiles` - list configuration profiles. */
  listConfigurationProfiles(
    pathParams: { readonly ApplicationId: string },
    options: CallOptions = {}
  ): Promise<Page<ConfigurationProfile>> {
    return this.invoke("GET", "/applications/{ApplicationId}/configurationprofiles", pathParams, options);
  }

  /** `POST /deploymentstrategies` - create a deployment strategy. */
  createDeploymentStrategy(options: CallOptions = {}): Promise<DeploymentStrategy> {
    return this.invoke("POST", "/deploymentstrategies", {}, options);
  }

  /** `GET /deploymentstrategies` - list deployment strategies. */
  listDeploymentStrategies(options: CallOptions = {}): Promise<Page<DeploymentStrategy>> {
    return this.invoke("GET", "/deploymentstrategies", {}, options);
  }

  /** `POST /applications/{ApplicationId}/environments` - create an environment. */
  createEnvironment(
    pathParams: { readonly ApplicationId: string },
    options: CallOptions = {}
  ): Promise<Environment> {
    return this.invoke("POST", "/applications/{ApplicationId}/environments", pathParams, options);
  }

  /** `GET /applications/{ApplicationId}/environments` - list environments. */
  listEnvironments(
    pathParams: { readonly ApplicationId: string },
    options: CallOptions = {}
  ): Promise<Page<Environment>> {
    return this.invoke("GET", "/applications/{ApplicationId}/environments", pathParams, options);
  }

  /** `POST /extensions` - create an extension. */
  createExtension(options: CallOptions = {}): Promise<Extension> {
    return this.invoke("POST", "/extensions", {}, options);
  }

  /** `GET /extensions` - list extensions. */
  listExtensions(options: CallOptions = {}): Promise<Page<Extension>> {
    return this.invoke("GET", "/extensions", {}, options);
  }

  /** `POST /extensionassociations` - associate an extension with a resource. */
  createExtensionAssociation(options: CallOptions = {}): Promise<ExtensionAssociation> {
    return this.invoke("POST", "/extensionassociations", {}, options);
  }

  /** `GET /extensionassociations` - list extension associations. */
  listExtensionAssociations(options: CallOptions = {}): Promise<Page<ExtensionAssociation>> {
    return this.invoke("GET", "/extensionassociations", {}, options);
  }

  /** `POST /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions` - create a hosted configuration version. */
  createHostedConfigurationVersion(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options: CallOptions = {}
  ): Promise<HostedConfigurationVersion> {
    return this.invoke(
      "POST",
      "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions#Content-Type",
      pathParams,
      options
    );
  }

  /** `DELETE /applications/{ApplicationId}` - delete an application. */
  deleteApplication(
    pathParams: { readonly ApplicationId: string },
    options: CallOptions = {}
  ): Promise<void> {
    return this.invoke("DELETE", "/applications/{ApplicationId}", pathParams, options);
  }

  /** `GET /applications/{ApplicationId}` - get an application. */
  getApplication(
    pathParams: { readonly ApplicationId: string },
    options: CallOptions = {}
  ): Promise<Application> {
    return this.invoke("GET", "/applications/{ApplicationId}", pathParams, options);
  }

  /** `PATCH /applications/{ApplicationId}` - update an application. */
  updateApplication(
    pathParams: { readonly ApplicationId: string },
    options: CallOptions = {}
  ): Promise<Application> {
    return this.invoke("PATCH", "/applications/{ApplicationId}", pathParams, options);
  }

  /** `DELETE /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}` - delete a configuration profile. */
  deleteConfigurationProfile(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options: CallOptions = {}
  ): Promise<void> {
    return this.invoke(
      "DELETE",
      "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}",
      pathParams,
      options
    );
  }

  /** `GET /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}` - get a configuration profile. */
  getConfigurationProfile(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options: CallOptions = {}
  ): Promise<ConfigurationProfile> {
    return this.invoke(
      "GET",
      "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}",
      pathParams,
      options
    );
  }

  /** `PATCH /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}` - update a configuration profile. */
  updateConfigurationProfile(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options: CallOptions = {}
  ): Promise<ConfigurationProfile> {
    return this.invoke(
      "PATCH",
      "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}",
      pathParams,
      options
    );
  }

  /** `DELETE /deployementstrategies/{DeploymentStrategyId}` - delete a deployment strategy. */
  deleteDeploymentStrategy(
    pathParams: { readonly DeploymentStrategyId: string },
    options: CallOptions = {}
  ): Promise<void> {
    return this.invoke("DELETE", "/deployementstrategies/{DeploymentStrategyId}", pathParams, options);
  }

  /** `DELETE /applications/{ApplicationId}/environments/{EnvironmentId}` - delete an environment. */
  deleteEnvironment(
    pathParams: { readonly ApplicationId: string; readonly EnvironmentId: string },
    options: CallOptions = {}
  ): Promise<void> {
    return this.invoke(
      "DELETE",
      "/applications/{ApplicationId}/environments/{EnvironmentId}",
      pathParams,
      options
    );
  }

  /** `GET /applications/{ApplicationId}/environments/{EnvironmentId}` - get an environment. */
  getEnvironment(
    pathParams: { readonly ApplicationId: string; readonly EnvironmentId: string },
    options: CallOptions = {}
  ): Promise<Environment> {
    return this.invoke(
      "GET",
      "/applications/{ApplicationId}/environments/{EnvironmentId}",
      pathParams,
      options
    );
  }

  /** `PATCH /applications/{ApplicationId}/environments/{EnvironmentId}` - update an environment. */
  updateEnvironment(
    pathParams: { readonly ApplicationId: string; readonly EnvironmentId: string },
    options: CallOptions = {}
  ): Promise<Environment> {
    return this.invoke(
      "PATCH",
      "/applications/{ApplicationId}/environments/{EnvironmentId}",
      pathParams,
      options
    );
  }

  /** `DELETE /extensions/{ExtensionIdentifier}` - delete an extension. */
  deleteExtension(
    pathParams: { readonly ExtensionIdentifier: string },
    options: CallOptions = {}
  ): Promise<void> {
    return this.invoke("DELETE", "/extensions/{ExtensionIdentifier}", pathParams, options);
  }

  /** `GET /extensions/{ExtensionIdentifier}` - get an extension. */
  getExtension(
    pathParams: { readonly ExtensionIdentifier: string },
    options: CallOptions = {}
  ): Promise<Extension> {
    return this.invoke("GET", "/extensions/{ExtensionIdentifier}", pathParams, options);
  }

  /** `PATCH /extensions/{ExtensionIdentifier}` - update an extension. */
  updateExtension(
    pathParams: { readonly ExtensionIdentifier: string },
    options: CallOptions = {}
  ): Promise<Extension> {
    return this.invoke("PATCH", "/extensions/{ExtensionIdentifier}", pathParams, options);
  }

  /** `DELETE /extensionassociations/{ExtensionAssociationId}` - delete an extension association. */
  deleteExtensionAssociation(
    pathParams: { readonly ExtensionAssociationId: string },
    options: CallOptions = {}
  ): Promise<void> {
    return this.invoke(
      "DELETE",
      "/extensionassociations/{ExtensionAssociationId}",
      pathParams,
      options
    );
  }

  /** `GET /extensionassociations/{ExtensionAssociationId}` - get an extension association. */
  getExtensionAssociation(
    pathParams: { readonly ExtensionAssociationId: string },
    options: CallOptions = {}
  ): Promise<ExtensionAssociation> {
    return this.invoke(
      "GET",
      "/extensionassociations/{ExtensionAssociationId}",
      pathParams,
      options
    );
  }

  /** `PATCH /extensionassociations/{ExtensionAssociationId}` - update an extension association. */
  updateExtensionAssociation(
    pathParams: { readonly ExtensionAssociationId: string },
    options: CallOptions = {}
  ): Promise<ExtensionAssociation> {
    return this.invoke(
      "PATCH",
      "/extensionassociations/{ExtensionAssociationId}",
      pathParams,
      options
    );
  }

  /** `DELETE /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions/{VersionNumber}` - delete a hosted configuration version. */
  deleteHostedConfigurationVersion(
    pathParams: {
      readonly ApplicationId: string;
      readonly ConfigurationProfileId: string;
      readonly VersionNumber: number;
    },
    options: CallOptions = {}
  ): Promise<void> {
    return this.invoke(
      "DELETE",
      "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions/{VersionNumber}",
      pathParams,
      options
    );
  }

  /** `GET /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions/{VersionNumber}` - get a hosted configuration version. */
  getHostedConfigurationVersion(
    pathParams: {
      readonly ApplicationId: string;
      readonly ConfigurationProfileId: string;
      readonly VersionNumber: number;
    },
    options: CallOptions = {}
  ): Promise<HostedConfigurationVersion> {
    return this.invoke(
      "GET",
      "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions/{VersionNumber}",
      pathParams,
      options
    );
  }

  /** `GET /applications/{Application}/environments/{Environment}/configurations/{Configuration}#client_id` - (deprecated) retrieve the latest deployed configuration. */
  getConfiguration(
    pathParams: {
      readonly Application: string;
      readonly Environment: string;
      readonly Configuration: string;
    },
    options: CallOptions = {}
  ): Promise<Configuration> {
    return this.invoke(
      "GET",
      "/applications/{Application}/environments/{Environment}/configurations/{Configuration}#client_id",
      pathParams,
      options
    );
  }

  /** `GET /applications/{ApplicationId}/environments/{EnvironmentId}/deployments/{DeploymentNumber}` - get a deployment. */
  getDeployment(
    pathParams: {
      readonly ApplicationId: string;
      readonly EnvironmentId: string;
      readonly DeploymentNumber: number;
    },
    options: CallOptions = {}
  ): Promise<Deployment> {
    return this.invoke(
      "GET",
      "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments/{DeploymentNumber}",
      pathParams,
      options
    );
  }

  /** `DELETE /applications/{ApplicationId}/environments/{EnvironmentId}/deployments/{DeploymentNumber}` - stop a deployment. */
  stopDeployment(
    pathParams: {
      readonly ApplicationId: string;
      readonly EnvironmentId: string;
      readonly DeploymentNumber: number;
    },
    options: CallOptions = {}
  ): Promise<Deployment> {
    return this.invoke(
      "DELETE",
      "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments/{DeploymentNumber}",
      pathParams,
      options
    );
  }

  /** `GET /deploymentstrategies/{DeploymentStrategyId}` - get a deployment strategy. */
  getDeploymentStrategy(
    pathParams: { readonly DeploymentStrategyId: string },
    options: CallOptions = {}
  ): Promise<DeploymentStrategy> {
    return this.invoke("GET", "/deploymentstrategies/{DeploymentStrategyId}", pathParams, options);
  }

  /** `PATCH /deploymentstrategies/{DeploymentStrategyId}` - update a deployment strategy. */
  updateDeploymentStrategy(
    pathParams: { readonly DeploymentStrategyId: string },
    options: CallOptions = {}
  ): Promise<DeploymentStrategy> {
    return this.invoke("PATCH", "/deploymentstrategies/{DeploymentStrategyId}", pathParams, options);
  }

  /** `GET /applications/{ApplicationId}/environments/{EnvironmentId}/deployments` - list deployments. */
  listDeployments(
    pathParams: { readonly ApplicationId: string; readonly EnvironmentId: string },
    options: CallOptions = {}
  ): Promise<Page<Deployment>> {
    return this.invoke(
      "GET",
      "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments",
      pathParams,
      options
    );
  }

  /** `POST /applications/{ApplicationId}/environments/{EnvironmentId}/deployments` - start a deployment. */
  startDeployment(
    pathParams: { readonly ApplicationId: string; readonly EnvironmentId: string },
    options: CallOptions = {}
  ): Promise<Deployment> {
    return this.invoke(
      "POST",
      "/applications/{ApplicationId}/environments/{EnvironmentId}/deployments",
      pathParams,
      options
    );
  }

  /** `GET /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions` - list hosted configuration versions. */
  listHostedConfigurationVersions(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options: CallOptions = {}
  ): Promise<Page<HostedConfigurationVersion>> {
    return this.invoke(
      "GET",
      "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions",
      pathParams,
      options
    );
  }

  /** `GET /tags/{ResourceArn}` - list tags for a resource. */
  listTagsForResource(
    pathParams: { readonly ResourceArn: string },
    options: CallOptions = {}
  ): Promise<ResourceTags> {
    return this.invoke("GET", "/tags/{ResourceArn}", pathParams, options);
  }

  /** `POST /tags/{ResourceArn}` - tag a resource. */
  tagResource(
    pathParams: { readonly ResourceArn: string },
    options: CallOptions = {}
  ): Promise<void> {
    return this.invoke("POST", "/tags/{ResourceArn}", pathParams, options);
  }

  /** `DELETE /tags/{ResourceArn}#tagKeys` - remove tags from a resource. */
  untagResource(
    pathParams: { readonly ResourceArn: string },
    options: CallOptions = {}
  ): Promise<void> {
    return this.invoke("DELETE", "/tags/{ResourceArn}#tagKeys", pathParams, options);
  }

  /** `POST /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/validators#configuration_version` - validate a configuration. */
  validateConfiguration(
    pathParams: { readonly ApplicationId: string; readonly ConfigurationProfileId: string },
    options: CallOptions = {}
  ): Promise<void> {
    return this.invoke(
      "POST",
      "/applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/validators#configuration_version",
      pathParams,
      options
    );
  }
}

/** Convenience factory mirroring `new AppConfigClient(options)`. */
export function createClient(options: ClientOptions = {}): AppConfigClient {
  return new AppConfigClient(options);
}
