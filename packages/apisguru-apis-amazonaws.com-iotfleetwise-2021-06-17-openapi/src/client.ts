/**
 * Zero-dependency TypeScript SDK for the AWS IoT FleetWise API
 * (`apisguru-apis-amazonaws.com-iotfleetwise-2021-06-17-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is a JSON POST against `/#X-Amz-Target=IoTAutobahnControlPlane.<Operation>`
 * with the target both in the path and in the `X-Amz-Target` header.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TARGET_PREFIX = "IoTAutobahnControlPlane.";

/** Build the OpenAPI path of an operation from its operationId. */
function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}${operationId}`;
}

const OPERATION_IDS: readonly string[] = [
  "AssociateVehicleFleet",
  "BatchCreateVehicle",
  "BatchUpdateVehicle",
  "CreateCampaign",
  "CreateDecoderManifest",
  "CreateFleet",
  "CreateModelManifest",
  "CreateSignalCatalog",
  "CreateVehicle",
  "DeleteCampaign",
  "DeleteDecoderManifest",
  "DeleteFleet",
  "DeleteModelManifest",
  "DeleteSignalCatalog",
  "DeleteVehicle",
  "DisassociateVehicleFleet",
  "GetCampaign",
  "GetDecoderManifest",
  "GetFleet",
  "GetLoggingOptions",
  "GetModelManifest",
  "GetRegisterAccountStatus",
  "GetSignalCatalog",
  "GetVehicle",
  "GetVehicleStatus",
  "ImportDecoderManifest",
  "ImportSignalCatalog",
  "ListCampaigns",
  "ListDecoderManifestNetworkInterfaces",
  "ListDecoderManifestSignals",
  "ListDecoderManifests",
  "ListFleets",
  "ListFleetsForVehicle",
  "ListModelManifestNodes",
  "ListModelManifests",
  "ListSignalCatalogNodes",
  "ListSignalCatalogs",
  "ListTagsForResource",
  "ListVehicles",
  "ListVehiclesInFleet",
  "PutLoggingOptions",
  "RegisterAccount",
  "TagResource",
  "UntagResource",
  "UpdateCampaign",
  "UpdateDecoderManifest",
  "UpdateFleet",
  "UpdateModelManifest",
  "UpdateSignalCatalog",
  "UpdateVehicle",
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: targetPath(operationId),
  operationId,
}));

/** Operations whose OpenAPI definition declares `maxResults` / `nextToken` query parameters. */
export const PAGINATED_OPERATION_IDS: readonly string[] = [
  "GetVehicleStatus",
  "ListCampaigns",
  "ListDecoderManifestNetworkInterfaces",
  "ListDecoderManifestSignals",
  "ListDecoderManifests",
  "ListFleets",
  "ListFleetsForVehicle",
  "ListModelManifestNodes",
  "ListModelManifests",
  "ListSignalCatalogNodes",
  "ListSignalCatalogs",
  "ListVehicles",
  "ListVehiclesInFleet",
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON transport value used for request payloads and responses. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** Arbitrary JSON request payload (the AWS wire format of each operation). */
export type JsonObject = { [key: string]: Json };

/** Generic JSON response payload. */
export type OperationResponse = JsonObject;

/** Manifest lifecycle state (`ACTIVE` or `DRAFT`). */
export type ManifestStatus = "ACTIVE" | "DRAFT";

/** Campaign lifecycle state. */
export type CampaignStatus = "CREATING" | "WAITING_FOR_APPROVAL" | "RUNNING" | "SUSPENDED";

/** Campaign update action. */
export type UpdateCampaignAction = "APPROVE" | "SUSPEND" | "RESUME" | "UPDATE";

/** Attribute update mode for vehicles. */
export type UpdateMode = "Overwrite" | "Merge";

/** CloudWatch log type. */
export type LogType = "OFF" | "ERROR";

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://iotfleetwise.us-east-1.amazonaws.com`. */
  baseUrl?: string;
  /** Extra headers merged into every request (for example SigV4 headers). */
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

/** Parameters shared by every operation: JSON payload plus optional pagination query values. */
export interface OperationParams {
  /** JSON request payload sent to the operation. */
  readonly body?: JsonObject;
  /** Pagination limit (only for paginated operations). */
  readonly maxResults?: string;
  /** Pagination token (only for paginated operations). */
  readonly nextToken?: string;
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

const DEFAULT_BASE_URL = "https://iotfleetwise.us-east-1.amazonaws.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

interface ParsedBody {
  readonly ok: boolean;
  readonly value: unknown;
}

function parseBody(text: string): ParsedBody {
  if (text.length === 0) {
    return { ok: true, value: undefined };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, value: text };
  }
}

function applyQuery(url: URL, query: Readonly<Record<string, QueryValue>>): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the AWS IoT FleetWise API.
 *
 * @example
 * const client = new OrchidClient({ headers: { Authorization: signature } });
 * const vehicles = await client.listVehicles({ maxResults: "10" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build the same-origin request URL for a known operation. */
  buildUrl(path: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    applyQuery(url, query);
    return url;
  }

  /**
   * Invoke any operation by its operationId with a JSON payload.
   * Query parameters are forwarded only for paginated operations.
   */
  async call(
    operationId: string,
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    const known = OPERATION_IDS.includes(operationId);
    if (!known) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    const query: Record<string, QueryValue> = {};
    if (PAGINATED_OPERATION_IDS.includes(operationId)) {
      query.maxResults = params.maxResults;
      query.nextToken = params.nextToken;
    }
    return this.request<OperationResponse>(operationId, query, params.body, options);
  }

  /** `AssociateVehicleFleet` — associates a vehicle with a fleet. */
  async associateVehicleFleet(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("AssociateVehicleFleet", params, options);
  }

  /** `BatchCreateVehicle` — creates a batch of vehicles. */
  async batchCreateVehicle(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("BatchCreateVehicle", params, options);
  }

  /** `BatchUpdateVehicle` — updates a batch of vehicles. */
  async batchUpdateVehicle(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("BatchUpdateVehicle", params, options);
  }

  /** `CreateCampaign` — creates a data collection campaign. */
  async createCampaign(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("CreateCampaign", params, options);
  }

  /** `CreateDecoderManifest` — creates a decoder manifest. */
  async createDecoderManifest(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("CreateDecoderManifest", params, options);
  }

  /** `CreateFleet` — creates a fleet. */
  async createFleet(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("CreateFleet", params, options);
  }

  /** `CreateModelManifest` — creates a vehicle model (model manifest). */
  async createModelManifest(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("CreateModelManifest", params, options);
  }

  /** `CreateSignalCatalog` — creates a signal catalog. */
  async createSignalCatalog(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("CreateSignalCatalog", params, options);
  }

  /** `CreateVehicle` — creates a vehicle. */
  async createVehicle(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("CreateVehicle", params, options);
  }

  /** `DeleteCampaign` — deletes a campaign. */
  async deleteCampaign(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("DeleteCampaign", params, options);
  }

  /** `DeleteDecoderManifest` — deletes a decoder manifest. */
  async deleteDecoderManifest(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("DeleteDecoderManifest", params, options);
  }

  /** `DeleteFleet` — deletes a fleet. */
  async deleteFleet(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("DeleteFleet", params, options);
  }

  /** `DeleteModelManifest` — deletes a vehicle model. */
  async deleteModelManifest(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("DeleteModelManifest", params, options);
  }

  /** `DeleteSignalCatalog` — deletes a signal catalog. */
  async deleteSignalCatalog(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("DeleteSignalCatalog", params, options);
  }

  /** `DeleteVehicle` — deletes a vehicle. */
  async deleteVehicle(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("DeleteVehicle", params, options);
  }

  /** `DisassociateVehicleFleet` — removes a vehicle from a fleet. */
  async disassociateVehicleFleet(
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.call("DisassociateVehicleFleet", params, options);
  }

  /** `GetCampaign` — retrieves a campaign. */
  async getCampaign(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("GetCampaign", params, options);
  }

  /** `GetDecoderManifest` — retrieves a decoder manifest. */
  async getDecoderManifest(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("GetDecoderManifest", params, options);
  }

  /** `GetFleet` — retrieves a fleet. */
  async getFleet(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("GetFleet", params, options);
  }

  /** `GetLoggingOptions` — retrieves the logging options. */
  async getLoggingOptions(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("GetLoggingOptions", params, options);
  }

  /** `GetModelManifest` — retrieves a vehicle model. */
  async getModelManifest(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("GetModelManifest", params, options);
  }

  /** `GetRegisterAccountStatus` — retrieves the account registration status. */
  async getRegisterAccountStatus(
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.call("GetRegisterAccountStatus", params, options);
  }

  /** `GetSignalCatalog` — retrieves a signal catalog. */
  async getSignalCatalog(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("GetSignalCatalog", params, options);
  }

  /** `GetVehicle` — retrieves a vehicle. */
  async getVehicle(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("GetVehicle", params, options);
  }

  /** `GetVehicleStatus` — lists campaign status of a vehicle (paginated). */
  async getVehicleStatus(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("GetVehicleStatus", params, options);
  }

  /** `ImportDecoderManifest` — imports a decoder manifest from DBC files. */
  async importDecoderManifest(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ImportDecoderManifest", params, options);
  }

  /** `ImportSignalCatalog` — imports a signal catalog from VSS content. */
  async importSignalCatalog(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ImportSignalCatalog", params, options);
  }

  /** `ListCampaigns` — lists campaigns (paginated). */
  async listCampaigns(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ListCampaigns", params, options);
  }

  /** `ListDecoderManifestNetworkInterfaces` — lists decoder manifest network interfaces (paginated). */
  async listDecoderManifestNetworkInterfaces(
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.call("ListDecoderManifestNetworkInterfaces", params, options);
  }

  /** `ListDecoderManifestSignals` — lists decoder manifest signal decoders (paginated). */
  async listDecoderManifestSignals(
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.call("ListDecoderManifestSignals", params, options);
  }

  /** `ListDecoderManifests` — lists decoder manifests (paginated). */
  async listDecoderManifests(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ListDecoderManifests", params, options);
  }

  /** `ListFleets` — lists fleets (paginated). */
  async listFleets(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ListFleets", params, options);
  }

  /** `ListFleetsForVehicle` — lists fleets of a vehicle (paginated). */
  async listFleetsForVehicle(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ListFleetsForVehicle", params, options);
  }

  /** `ListModelManifestNodes` — lists vehicle model nodes (paginated). */
  async listModelManifestNodes(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ListModelManifestNodes", params, options);
  }

  /** `ListModelManifests` — lists vehicle models (paginated). */
  async listModelManifests(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ListModelManifests", params, options);
  }

  /** `ListSignalCatalogNodes` — lists signal catalog nodes (paginated). */
  async listSignalCatalogNodes(
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<OperationResponse> {
    return this.call("ListSignalCatalogNodes", params, options);
  }

  /** `ListSignalCatalogs` — lists signal catalogs (paginated). */
  async listSignalCatalogs(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ListSignalCatalogs", params, options);
  }

  /** `ListTagsForResource` — lists tags of a resource. */
  async listTagsForResource(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ListTagsForResource", params, options);
  }

  /** `ListVehicles` — lists vehicles (paginated). */
  async listVehicles(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ListVehicles", params, options);
  }

  /** `ListVehiclesInFleet` — lists vehicles of a fleet (paginated). */
  async listVehiclesInFleet(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("ListVehiclesInFleet", params, options);
  }

  /** `PutLoggingOptions` — creates or updates the logging option. */
  async putLoggingOptions(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("PutLoggingOptions", params, options);
  }

  /** `RegisterAccount` — registers the account, IAM and Timestream resources. */
  async registerAccount(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("RegisterAccount", params, options);
  }

  /** `TagResource` — adds or modifies resource tags. */
  async tagResource(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("TagResource", params, options);
  }

  /** `UntagResource` — removes resource tags. */
  async untagResource(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("UntagResource", params, options);
  }

  /** `UpdateCampaign` — updates a campaign. */
  async updateCampaign(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("UpdateCampaign", params, options);
  }

  /** `UpdateDecoderManifest` — updates a decoder manifest. */
  async updateDecoderManifest(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("UpdateDecoderManifest", params, options);
  }

  /** `UpdateFleet` — updates a fleet. */
  async updateFleet(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("UpdateFleet", params, options);
  }

  /** `UpdateModelManifest` — updates a vehicle model. */
  async updateModelManifest(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("UpdateModelManifest", params, options);
  }

  /** `UpdateSignalCatalog` — updates a signal catalog. */
  async updateSignalCatalog(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("UpdateSignalCatalog", params, options);
  }

  /** `UpdateVehicle` — updates a vehicle. */
  async updateVehicle(params: OperationParams = {}, options: RequestOptions = {}): Promise<OperationResponse> {
    return this.call("UpdateVehicle", params, options);
  }

  private async request<T>(
    operationId: string,
    query: Readonly<Record<string, QueryValue>>,
    body: JsonObject | undefined,
    options: RequestOptions
  ): Promise<T> {
    const path = targetPath(operationId);
    const url = this.buildUrl(path, query);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    headers.set("X-Amz-Target", `${TARGET_PREFIX}${operationId}`);
    const payload = body === undefined ? "{}" : JSON.stringify(body);
    headers.set("Content-Type", "application/json");

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const response = await this.fetchFn(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          if (!parsed.ok) {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
          return (parsed.value ?? {}) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          clearTimeout(timer);
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed.value);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error;
        }
        clearTimeout(timer);
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
    throw new Error(`Request failed: ${operationId}`);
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
