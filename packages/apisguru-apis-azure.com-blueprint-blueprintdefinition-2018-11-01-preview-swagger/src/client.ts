/**
 * Zero-dependency TypeScript SDK for the Azure Blueprints API
 * (`apisguru-apis-azure.com-blueprint-blueprintdefinition-2018-11-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/{scope}/providers/Microsoft.Blueprint/blueprints", operationId: "Blueprints_List" },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}",
    operationId: "Blueprints_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}",
    operationId: "Blueprints_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}",
    operationId: "Blueprints_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts",
    operationId: "Artifacts_List",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}",
    operationId: "Artifacts_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}",
    operationId: "Artifacts_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}",
    operationId: "Artifacts_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions",
    operationId: "PublishedBlueprints_List",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}",
    operationId: "PublishedBlueprints_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}",
    operationId: "PublishedBlueprints_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}",
    operationId: "PublishedBlueprints_Create",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}/artifacts",
    operationId: "PublishedArtifacts_List",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}/artifacts/{artifactName}",
    operationId: "PublishedArtifacts_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResourceBase {
  id?: string;
  name?: string;
  type?: string;
}

/** User-friendly metadata of a blueprint parameter or resource group. */
export interface ParameterDefinitionMetadata {
  description?: string;
  displayName?: string;
  strongType?: string;
}

/** A blueprint parameter definition with constraints and metadata. */
export interface ParameterDefinition {
  allowedValues?: unknown[];
  defaultValue?: unknown;
  metadata?: ParameterDefinitionMetadata;
  type: string;
}

/** Dictionary of parameter name to its definition. */
export type ParameterDefinitionCollection = Record<string, ParameterDefinition>;

/** A resource group placeholder declared by a blueprint. */
export interface ResourceGroupDefinition {
  dependsOn?: string[];
  location?: string;
  metadata?: ParameterDefinitionMetadata;
  name?: string;
  tags?: Record<string, string>;
}

/** Read-only status of a blueprint resource. */
export interface BlueprintStatus {
  lastModified?: string;
  timeCreated?: string;
}

/** Properties shared by blueprint definitions and published blueprints. */
export interface SharedBlueprintProperties {
  description?: string;
  displayName?: string;
  parameters?: ParameterDefinitionCollection;
  resourceGroups?: Record<string, ResourceGroupDefinition>;
  status?: BlueprintStatus;
  targetScope?: string;
}

/** Properties of a blueprint definition. */
export interface BlueprintProperties extends SharedBlueprintProperties {
  layout?: Record<string, unknown>;
  versions?: Record<string, unknown>;
}

/** A blueprint definition. */
export interface Blueprint extends ArmResourceBase {
  properties: BlueprintProperties;
}

/** A page of blueprint definitions. */
export interface BlueprintList {
  value?: Blueprint[];
  nextLink?: string;
}

/** Properties of a published blueprint version. */
export interface PublishedBlueprintProperties extends SharedBlueprintProperties {
  blueprintName?: string;
  changeNotes?: string;
}

/** An immutable published version of a blueprint definition. */
export interface PublishedBlueprint extends ArmResourceBase {
  properties: PublishedBlueprintProperties;
}

/** A page of published blueprints. */
export interface PublishedBlueprintList {
  value?: PublishedBlueprint[];
  nextLink?: string;
}

/** A blueprint artifact (template, role assignment or policy assignment). */
export interface Artifact extends ArmResourceBase {
  kind?: string;
  properties?: Record<string, unknown>;
}

/** A page of blueprint artifacts. */
export interface ArtifactList {
  value?: Artifact[];
  nextLink?: string;
}

/** The ARM error body returned for failed requests. */
export interface ArmErrorResponseBody {
  code?: string;
  message?: string;
}

/** The ARM error envelope returned for failed requests. */
export interface ArmErrorResponse {
  error?: ArmErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2018-11-01-preview`. */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2018-11-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (value.includes("..") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function encodeScope(scope: string): string {
  const trimmed = scope.replace(/^\/+|\/+$/g, "");
  if (trimmed.length === 0) {
    throw new Error("Missing required path parameter: scope");
  }
  return trimmed.split("/").map(encodeSegment).join("/");
}

function blueprintPath(scope: string, ...rest: string[]): string {
  const tail = rest.map(encodeSegment).join("/");
  return `/${encodeScope(scope)}/providers/Microsoft.Blueprint/blueprints${tail.length > 0 ? `/${tail}` : ""}`;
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
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Blueprints API.
 *
 * @example
 * const client = new OrchidClient();
 * const blueprints = await client.listBlueprints("subscriptions/0000");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  /** `GET /{scope}/providers/Microsoft.Blueprint/blueprints` — list blueprint definitions. */
  async listBlueprints(scope: string, options: RequestOptions = {}): Promise<BlueprintList> {
    return this.request<BlueprintList>("GET", blueprintPath(scope), {}, undefined, options);
  }

  /** `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}`. */
  async getBlueprint(scope: string, blueprintName: string, options: RequestOptions = {}): Promise<Blueprint> {
    return this.request<Blueprint>("GET", blueprintPath(scope, blueprintName), {}, undefined, options);
  }

  /** `PUT /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}`. */
  async createOrUpdateBlueprint(
    scope: string,
    blueprintName: string,
    body: Blueprint,
    options: RequestOptions = {}
  ): Promise<Blueprint> {
    return this.request<Blueprint>("PUT", blueprintPath(scope, blueprintName), {}, body, options);
  }

  /** `DELETE /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}`. */
  async deleteBlueprint(
    scope: string,
    blueprintName: string,
    options: RequestOptions = {}
  ): Promise<Blueprint | undefined> {
    return this.request<Blueprint | undefined>("DELETE", blueprintPath(scope, blueprintName), {}, undefined, options);
  }

  /** `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts`. */
  async listArtifacts(scope: string, blueprintName: string, options: RequestOptions = {}): Promise<ArtifactList> {
    return this.request<ArtifactList>("GET", blueprintPath(scope, blueprintName, "artifacts"), {}, undefined, options);
  }

  /** `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}`. */
  async getArtifact(
    scope: string,
    blueprintName: string,
    artifactName: string,
    options: RequestOptions = {}
  ): Promise<Artifact> {
    return this.request<Artifact>(
      "GET",
      blueprintPath(scope, blueprintName, "artifacts", artifactName),
      {},
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}`. */
  async createOrUpdateArtifact(
    scope: string,
    blueprintName: string,
    artifactName: string,
    body: Artifact,
    options: RequestOptions = {}
  ): Promise<Artifact> {
    return this.request<Artifact>(
      "PUT",
      blueprintPath(scope, blueprintName, "artifacts", artifactName),
      {},
      body,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}`. */
  async deleteArtifact(
    scope: string,
    blueprintName: string,
    artifactName: string,
    options: RequestOptions = {}
  ): Promise<Artifact | undefined> {
    return this.request<Artifact | undefined>(
      "DELETE",
      blueprintPath(scope, blueprintName, "artifacts", artifactName),
      {},
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions`. */
  async listPublishedBlueprints(
    scope: string,
    blueprintName: string,
    options: RequestOptions = {}
  ): Promise<PublishedBlueprintList> {
    return this.request<PublishedBlueprintList>(
      "GET",
      blueprintPath(scope, blueprintName, "versions"),
      {},
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}`. */
  async getPublishedBlueprint(
    scope: string,
    blueprintName: string,
    versionId: string,
    options: RequestOptions = {}
  ): Promise<PublishedBlueprint> {
    return this.request<PublishedBlueprint>(
      "GET",
      blueprintPath(scope, blueprintName, "versions", versionId),
      {},
      undefined,
      options
    );
  }

  /** `PUT /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}`. */
  async createPublishedBlueprint(
    scope: string,
    blueprintName: string,
    versionId: string,
    body: PublishedBlueprint,
    options: RequestOptions = {}
  ): Promise<PublishedBlueprint> {
    return this.request<PublishedBlueprint>(
      "PUT",
      blueprintPath(scope, blueprintName, "versions", versionId),
      {},
      body,
      options
    );
  }

  /** `DELETE /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}`. */
  async deletePublishedBlueprint(
    scope: string,
    blueprintName: string,
    versionId: string,
    options: RequestOptions = {}
  ): Promise<PublishedBlueprint | undefined> {
    return this.request<PublishedBlueprint | undefined>(
      "DELETE",
      blueprintPath(scope, blueprintName, "versions", versionId),
      {},
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}/artifacts`. */
  async listPublishedArtifacts(
    scope: string,
    blueprintName: string,
    versionId: string,
    options: RequestOptions = {}
  ): Promise<ArtifactList> {
    return this.request<ArtifactList>(
      "GET",
      blueprintPath(scope, blueprintName, "versions", versionId, "artifacts"),
      {},
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}/artifacts/{artifactName}`. */
  async getPublishedArtifact(
    scope: string,
    blueprintName: string,
    versionId: string,
    artifactName: string,
    options: RequestOptions = {}
  ): Promise<Artifact> {
    return this.request<Artifact>(
      "GET",
      blueprintPath(scope, blueprintName, "versions", versionId, "artifacts", artifactName),
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
