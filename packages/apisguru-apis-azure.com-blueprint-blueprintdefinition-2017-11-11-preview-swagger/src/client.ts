/**
 * Zero-dependency TypeScript SDK for the Azure Blueprint Resource Provider
 * (`apisguru-apis-azure.com-blueprint-blueprintdefinition-2017-11-11-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS_PATH = "/providers/Microsoft.Blueprint/operations";
const BLUEPRINTS_PATH =
  "/providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints";
const BLUEPRINT_PATH = `${BLUEPRINTS_PATH}/{blueprintName}`;
const ARTIFACTS_PATH = `${BLUEPRINT_PATH}/artifacts`;
const ARTIFACT_PATH = `${ARTIFACTS_PATH}/{artifactName}`;
const VERSIONS_PATH = `${BLUEPRINT_PATH}/versions`;
const VERSION_PATH = `${VERSIONS_PATH}/{versionId}`;
const PUBLISHED_ARTIFACTS_PATH = `${VERSION_PATH}/artifacts`;
const PUBLISHED_ARTIFACT_PATH = `${PUBLISHED_ARTIFACTS_PATH}/{artifactName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: BLUEPRINTS_PATH, operationId: "Blueprints_List" },
  { method: "DELETE", path: BLUEPRINT_PATH, operationId: "Blueprints_Delete" },
  { method: "GET", path: BLUEPRINT_PATH, operationId: "Blueprints_Get" },
  { method: "PUT", path: BLUEPRINT_PATH, operationId: "Blueprints_CreateOrUpdate" },
  { method: "GET", path: ARTIFACTS_PATH, operationId: "Artifacts_List" },
  { method: "DELETE", path: ARTIFACT_PATH, operationId: "Artifacts_Delete" },
  { method: "GET", path: ARTIFACT_PATH, operationId: "Artifacts_Get" },
  { method: "PUT", path: ARTIFACT_PATH, operationId: "Artifacts_CreateOrUpdate" },
  { method: "GET", path: VERSIONS_PATH, operationId: "PublishedBlueprints_List" },
  { method: "DELETE", path: VERSION_PATH, operationId: "PublishedBlueprints_Delete" },
  { method: "GET", path: VERSION_PATH, operationId: "PublishedBlueprints_Get" },
  { method: "PUT", path: VERSION_PATH, operationId: "PublishedBlueprints_Create" },
  { method: "GET", path: PUBLISHED_ARTIFACTS_PATH, operationId: "PublishedArtifacts_List" },
  { method: "GET", path: PUBLISHED_ARTIFACT_PATH, operationId: "PublishedArtifacts_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Object carrying the string values of an endpoint template's `{param}` placeholders. */
export type PathParams = object;

/** Common properties for all Azure resources. */
export interface AzureResourceBase {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Shared descriptive properties between all Blueprint resources. */
export interface BlueprintResourcePropertiesBase {
  readonly description?: string;
  readonly displayName?: string;
}

/** Shared status properties between all Blueprint resources. */
export interface BlueprintResourceStatusBase {
  readonly lastModified?: string;
  readonly timeCreated?: string;
}

/** The status of the blueprint. This field is readonly. */
export type BlueprintStatus = BlueprintResourceStatusBase;

/** User-friendly properties for a parameter or resource group. */
export interface ParameterDefinitionMetadata {
  readonly description?: string;
  readonly displayName?: string;
  readonly strongType?: string;
}

/** Allowed data types for Azure Resource Manager template parameters. */
export type TemplateParameterType =
  | "string"
  | "array"
  | "bool"
  | "int"
  | "object"
  | "secureObject"
  | "secureString";

/** Represent a parameter with constraints and metadata. */
export interface ParameterDefinition {
  readonly allowedValues?: readonly unknown[];
  readonly defaultValue?: unknown;
  readonly metadata?: ParameterDefinitionMetadata;
  readonly type: TemplateParameterType;
}

/** A dictionary holding parameter name and its metadata. */
export type ParameterDefinitionCollection = Readonly<Record<string, ParameterDefinition>>;

/** Represents an Azure resource group in a Blueprint definition. */
export interface ResourceGroupDefinition {
  readonly dependsOn?: readonly string[];
  readonly location?: string;
  readonly metadata?: ParameterDefinitionMetadata;
  readonly name?: string;
}

/** Maps resource group placeholders to the resource groups which will be created. */
export type ResourceGroupDefinitionCollection = Readonly<Record<string, ResourceGroupDefinition>>;

/** Represents an Azure resource group value at assignment time. */
export interface ResourceGroupValue {
  readonly location?: string;
  readonly name?: string;
}

/** Maps resource group placeholders to concrete resource group values. */
export type ResourceGroupValueCollection = Readonly<Record<string, ResourceGroupValue>>;

/** The scope where a Blueprint can be applied. */
export type BlueprintTargetScope = "subscription" | "managementGroup";

/** Shared schema for blueprintProperties and publishedBlueprintProperties. */
export interface SharedBlueprintProperties extends BlueprintResourcePropertiesBase {
  readonly parameters?: ParameterDefinitionCollection;
  readonly resourceGroups?: ResourceGroupDefinitionCollection;
  readonly status?: BlueprintStatus;
  readonly targetScope?: BlueprintTargetScope;
}

/** Schema for Blueprint properties. */
export interface BlueprintProperties extends SharedBlueprintProperties {
  readonly layout?: Readonly<Record<string, unknown>>;
  readonly versions?: Readonly<Record<string, unknown>>;
}

/** Represents a Blueprint definition. */
export interface Blueprint extends AzureResourceBase {
  readonly properties: BlueprintProperties;
}

/** List of Blueprint definitions. */
export interface BlueprintList {
  readonly value?: readonly Blueprint[];
  readonly nextLink?: string;
}

/** Schema for published Blueprint properties. */
export interface PublishedBlueprintProperties extends SharedBlueprintProperties {
  readonly blueprintName?: string;
  readonly changeNotes?: string;
}

/** Represents a published Blueprint. */
export interface PublishedBlueprint extends AzureResourceBase {
  readonly properties: PublishedBlueprintProperties;
}

/** List of published Blueprints. */
export interface PublishedBlueprintList {
  readonly value?: readonly PublishedBlueprint[];
  readonly nextLink?: string;
}

/** Specifies the kind of Blueprint artifact. */
export type ArtifactKind = "template" | "roleAssignment" | "policyAssignment";

/** Common properties shared by different artifacts. */
export interface ArtifactPropertiesBase {
  readonly dependsOn?: readonly string[];
}

/** Base class for ParameterValue. */
export interface ParameterValueBase {
  readonly description?: string;
}

/** Value for the specified parameter. */
export interface ParameterValue extends ParameterValueBase {
  readonly value: unknown;
}

/** A dictionary for parameters and their corresponding values. */
export type ParameterValueCollection = Readonly<Record<string, ParameterValueBase>>;

/** Represents a Blueprint artifact. */
export interface Artifact extends AzureResourceBase {
  readonly kind: ArtifactKind;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** List of Blueprint artifacts. */
export interface ArtifactList {
  readonly value?: readonly Artifact[];
  readonly nextLink?: string;
}

/** Display metadata associated with an operation. */
export interface ResourceProviderOperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Supported operation of this resource provider. */
export interface ResourceProviderOperation {
  readonly display?: ResourceProviderOperationDisplay;
  readonly name?: string;
}

/** Result of the request to list operations. */
export interface ResourceProviderOperationList {
  readonly value?: readonly ResourceProviderOperation[];
}

/** Reference to a KeyVault secret. */
export interface SecretValueReference {
  readonly keyVault: KeyVaultReference;
  readonly secretName: string;
  readonly secretVersion?: string;
}

/** Specifies the link to a KeyVault. */
export interface KeyVaultReference {
  readonly id: string;
}

/** The reference to a secret, if the parameter should be protected. */
export interface SecretReferenceParameterValue extends ParameterValueBase {
  readonly reference: SecretValueReference;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
  readonly signal?: AbortSignal;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Path parameters scoped to a management group. */
export interface ManagementGroupScope {
  managementGroupName: string;
  apiVersion?: string;
}

/** Path parameters scoped to a Blueprint definition. */
export interface BlueprintScope extends ManagementGroupScope {
  blueprintName: string;
}

/** Path parameters scoped to a Blueprint artifact. */
export interface ArtifactScope extends BlueprintScope {
  artifactName: string;
}

/** Path parameters scoped to a published Blueprint version. */
export interface PublishedBlueprintScope extends BlueprintScope {
  versionId: string;
}

/** Path parameters scoped to a published Blueprint artifact. */
export interface PublishedArtifactScope extends PublishedBlueprintScope {
  artifactName: string;
}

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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-11-11-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([A-Za-z0-9_]+)\}/g;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function fillPath(template: string, params: PathParams): string {
  const bag = params as Readonly<Record<string, unknown>>;
  return template.replace(PATH_PARAM, (_match: string, key: string): string => {
    const value = bag[key];
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Blueprint Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const blueprints = await client.blueprintsList({ managementGroupName: "mg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Blueprint/operations` — list Blueprint RP operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceProviderOperationList> {
    return this.call<ResourceProviderOperationList>(
      "GET",
      OPERATIONS_PATH,
      {},
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../blueprints` — list Blueprint definitions within a Management Group. */
  async blueprintsList(
    params: ManagementGroupScope,
    options: RequestOptions = {}
  ): Promise<BlueprintList> {
    return this.call<BlueprintList>("GET", BLUEPRINTS_PATH, params, this.versionQuery(params), undefined, options);
  }

  /** `DELETE .../blueprints/{blueprintName}` — delete a blueprint definition. */
  async blueprintsDelete(
    params: BlueprintScope,
    options: RequestOptions = {}
  ): Promise<Blueprint | undefined> {
    return this.call<Blueprint | undefined>(
      "DELETE",
      BLUEPRINT_PATH,
      params,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../blueprints/{blueprintName}` — get a blueprint definition. */
  async blueprintsGet(params: BlueprintScope, options: RequestOptions = {}): Promise<Blueprint> {
    return this.call<Blueprint>("GET", BLUEPRINT_PATH, params, this.versionQuery(params), undefined, options);
  }

  /** `PUT .../blueprints/{blueprintName}` — create or update a Blueprint definition. */
  async blueprintsCreateOrUpdate(
    params: BlueprintScope,
    body: Blueprint,
    options: RequestOptions = {}
  ): Promise<Blueprint> {
    return this.call<Blueprint>("PUT", BLUEPRINT_PATH, params, this.versionQuery(params), body, options);
  }

  /** `GET .../blueprints/{blueprintName}/artifacts` — list artifacts of a Blueprint. */
  async artifactsList(params: BlueprintScope, options: RequestOptions = {}): Promise<ArtifactList> {
    return this.call<ArtifactList>("GET", ARTIFACTS_PATH, params, this.versionQuery(params), undefined, options);
  }

  /** `DELETE .../artifacts/{artifactName}` — delete a Blueprint artifact. */
  async artifactsDelete(
    params: ArtifactScope,
    options: RequestOptions = {}
  ): Promise<Artifact | undefined> {
    return this.call<Artifact | undefined>(
      "DELETE",
      ARTIFACT_PATH,
      params,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../artifacts/{artifactName}` — get a Blueprint artifact. */
  async artifactsGet(params: ArtifactScope, options: RequestOptions = {}): Promise<Artifact> {
    return this.call<Artifact>("GET", ARTIFACT_PATH, params, this.versionQuery(params), undefined, options);
  }

  /** `PUT .../artifacts/{artifactName}` — create or update a Blueprint artifact. */
  async artifactsCreateOrUpdate(
    params: ArtifactScope,
    body: Artifact,
    options: RequestOptions = {}
  ): Promise<Artifact> {
    return this.call<Artifact>("PUT", ARTIFACT_PATH, params, this.versionQuery(params), body, options);
  }

  /** `GET .../blueprints/{blueprintName}/versions` — list published Blueprint versions. */
  async publishedBlueprintsList(
    params: BlueprintScope,
    options: RequestOptions = {}
  ): Promise<PublishedBlueprintList> {
    return this.call<PublishedBlueprintList>("GET", VERSIONS_PATH, params, this.versionQuery(params), undefined, options);
  }

  /** `DELETE .../versions/{versionId}` — delete a published Blueprint. */
  async publishedBlueprintsDelete(
    params: PublishedBlueprintScope,
    options: RequestOptions = {}
  ): Promise<PublishedBlueprint | undefined> {
    return this.call<PublishedBlueprint | undefined>(
      "DELETE",
      VERSION_PATH,
      params,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../versions/{versionId}` — get a published Blueprint. */
  async publishedBlueprintsGet(
    params: PublishedBlueprintScope,
    options: RequestOptions = {}
  ): Promise<PublishedBlueprint> {
    return this.call<PublishedBlueprint>(
      "GET",
      VERSION_PATH,
      params,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `PUT .../versions/{versionId}` — publish a new immutable Blueprint version. */
  async publishedBlueprintsCreate(
    params: PublishedBlueprintScope,
    options: RequestOptions = {}
  ): Promise<PublishedBlueprint> {
    return this.call<PublishedBlueprint>(
      "PUT",
      VERSION_PATH,
      params,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../versions/{versionId}/artifacts` — list artifacts of a published Blueprint. */
  async publishedArtifactsList(
    params: PublishedBlueprintScope,
    options: RequestOptions = {}
  ): Promise<ArtifactList> {
    return this.call<ArtifactList>(
      "GET",
      PUBLISHED_ARTIFACTS_PATH,
      params,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  /** `GET .../versions/{versionId}/artifacts/{artifactName}` — get a published artifact. */
  async publishedArtifactsGet(
    params: PublishedArtifactScope,
    options: RequestOptions = {}
  ): Promise<Artifact> {
    return this.call<Artifact>(
      "GET",
      PUBLISHED_ARTIFACT_PATH,
      params,
      this.versionQuery(params),
      undefined,
      options
    );
  }

  private versionQuery(params: { apiVersion?: string }): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async call<T>(
    method: string,
    template: string,
    params: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
