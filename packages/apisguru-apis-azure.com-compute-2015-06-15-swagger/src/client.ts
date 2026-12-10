/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`2015-06-15`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** HTTP verbs used by the Compute API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** One OpenAPI operation exposed by this SDK. */
export type EndpointSpec = {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
};

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Per-call options. */
export type RequestOptions = { signal?: AbortSignal };

/** Parameters accepted by {@link OrchidClient.call}. */
export type CallParams = RequestOptions & Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export type ClientOptions = {
  /** API root, defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** Subscription used when a call omits `subscriptionId`. */
  subscriptionId?: string;
  /** ARM `api-version`, defaults to `2015-06-15`. */
  apiVersion?: string;
  /** Static bearer token or a provider invoked before every request. */
  token?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
};

/** Generic JSON object produced by the ARM control plane. */
export type JsonObject = { [key: string]: JsonValue };

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** Paged ARM list envelope. */
export type ListResult<T> = { value?: T[]; nextLink?: string };

/** ARM resource envelope. */
export type Resource = {
  id?: string;
  name?: string;
  type?: string;
  location?: string;
  tags?: Record<string, string>;
  properties?: JsonObject;
};

/** Long-running operation status payload. */
export type OperationStatusResponse = {
  name?: string;
  status?: string;
  startTime?: string;
  endTime?: string;
  error?: JsonObject;
};

/** Virtual machine image metadata resource. */
export type VirtualMachineImageResource = Resource & { name?: string; location?: string };

/** Virtual machine extension image metadata. */
export type VirtualMachineExtensionImage = VirtualMachineImageResource;

/** Full virtual machine image document. */
export type VirtualMachineImage = VirtualMachineImageResource;

/** A VM size offering for a region. */
export type VirtualMachineSize = {
  name?: string;
  numberOfCores?: number;
  osDiskSizeInMB?: number;
  resourceDiskSizeInMB?: number;
  memoryInMB?: number;
  maxDataDiskCount?: number;
};

/** Compute resource usage record. */
export type Usage = {
  unit?: string;
  currentValue?: number;
  limit?: number;
  name?: { value?: string; localizedValue?: string };
};

/** Availability set resource. */
export type AvailabilitySet = Resource;

/** Virtual machine resource. */
export type VirtualMachine = Resource;

/** Virtual machine scale set resource. */
export type VirtualMachineScaleSet = Resource;

/** Virtual machine inside a scale set. */
export type VirtualMachineScaleSetVM = Resource;

/** Virtual machine extension resource. */
export type VirtualMachineExtension = Resource;

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourceGroups/{resourceGroupName}`;
const PROVIDER = "providers/Microsoft.Compute";
const LOCATION = `${SUB}/${PROVIDER}/locations/{location}`;
const IMAGE = `${LOCATION}/publishers/{publisherName}/artifacttypes`;
const SCALE_SETS = `${RG}/${PROVIDER}/virtualMachineScaleSets`;
const VMS = `${RG}/${PROVIDER}/virtualMachines`;

/** Path templates of every operation, shared by the SDK and the MCP server. */
export const API_PATHS = {
  publishers: `${LOCATION}/publishers`,
  extensionTypes: `${IMAGE}/vmextension/types`,
  extensionVersions: `${IMAGE}/vmextension/types/{type}/versions`,
  extensionVersion: `${IMAGE}/vmextension/types/{type}/versions/{version}`,
  offers: `${IMAGE}/vmimage/offers`,
  skus: `${IMAGE}/vmimage/offers/{offer}/skus`,
  imageVersions: `${IMAGE}/vmimage/offers/{offer}/skus/{skus}/versions`,
  imageVersion: `${IMAGE}/vmimage/offers/{offer}/skus/{skus}/versions/{version}`,
  usages: `${LOCATION}/usages`,
  vmSizes: `${LOCATION}/vmSizes`,
  subscriptionScaleSets: `${SUB}/${PROVIDER}/virtualMachineScaleSets`,
  subscriptionVms: `${SUB}/${PROVIDER}/virtualMachines`,
  availabilitySets: `${RG}/${PROVIDER}/availabilitySets`,
  availabilitySet: `${RG}/${PROVIDER}/availabilitySets/{availabilitySetName}`,
  availabilitySetSizes: `${RG}/${PROVIDER}/availabilitySets/{availabilitySetName}/vmSizes`,
  scaleSets: SCALE_SETS,
  scaleSet: `${SCALE_SETS}/{vmScaleSetName}`,
  scaleSetVms: `${SCALE_SETS}/{virtualMachineScaleSetName}/virtualMachines`,
  scaleSetVm: `${SCALE_SETS}/{vmScaleSetName}/virtualmachines/{instanceId}`,
  vms: VMS,
  vm: `${VMS}/{vmName}`,
  vmExtensions: `${VMS}/{vmName}/extensions/{vmExtensionName}`,
  vmSizesOfVm: `${VMS}/{vmName}/vmSizes`,
} as const;

const P = API_PATHS;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P.publishers, operationId: "VirtualMachineImages_ListPublishers" },
  { method: "GET", path: P.extensionTypes, operationId: "VirtualMachineExtensionImages_ListTypes" },
  { method: "GET", path: P.extensionVersions, operationId: "VirtualMachineExtensionImages_ListVersions" },
  { method: "GET", path: P.extensionVersion, operationId: "VirtualMachineExtensionImages_Get" },
  { method: "GET", path: P.offers, operationId: "VirtualMachineImages_ListOffers" },
  { method: "GET", path: P.skus, operationId: "VirtualMachineImages_ListSkus" },
  { method: "GET", path: P.imageVersions, operationId: "VirtualMachineImages_List" },
  { method: "GET", path: P.imageVersion, operationId: "VirtualMachineImages_Get" },
  { method: "GET", path: P.usages, operationId: "Usage_List" },
  { method: "GET", path: P.vmSizes, operationId: "VirtualMachineSizes_List" },
  { method: "GET", path: P.subscriptionScaleSets, operationId: "VirtualMachineScaleSets_ListAll" },
  { method: "GET", path: P.subscriptionVms, operationId: "VirtualMachines_ListAll" },
  { method: "GET", path: P.availabilitySets, operationId: "AvailabilitySets_List" },
  { method: "DELETE", path: P.availabilitySet, operationId: "AvailabilitySets_Delete" },
  { method: "GET", path: P.availabilitySet, operationId: "AvailabilitySets_Get" },
  { method: "PUT", path: P.availabilitySet, operationId: "AvailabilitySets_CreateOrUpdate" },
  { method: "GET", path: P.availabilitySetSizes, operationId: "AvailabilitySets_ListAvailableSizes" },
  { method: "GET", path: P.scaleSets, operationId: "VirtualMachineScaleSets_List" },
  { method: "GET", path: P.scaleSetVms, operationId: "VirtualMachineScaleSetVMs_List" },
  { method: "DELETE", path: P.scaleSet, operationId: "VirtualMachineScaleSets_Delete" },
  { method: "GET", path: P.scaleSet, operationId: "VirtualMachineScaleSets_Get" },
  { method: "PUT", path: P.scaleSet, operationId: "VirtualMachineScaleSets_CreateOrUpdate" },
  { method: "POST", path: `${P.scaleSet}/deallocate`, operationId: "VirtualMachineScaleSets_Deallocate" },
  { method: "POST", path: `${P.scaleSet}/delete`, operationId: "VirtualMachineScaleSets_DeleteInstances" },
  { method: "GET", path: `${P.scaleSet}/instanceView`, operationId: "VirtualMachineScaleSets_GetInstanceView" },
  { method: "POST", path: `${P.scaleSet}/manualupgrade`, operationId: "VirtualMachineScaleSets_UpdateInstances" },
  { method: "POST", path: `${P.scaleSet}/poweroff`, operationId: "VirtualMachineScaleSets_PowerOff" },
  { method: "POST", path: `${P.scaleSet}/reimage`, operationId: "VirtualMachineScaleSets_Reimage" },
  { method: "POST", path: `${P.scaleSet}/restart`, operationId: "VirtualMachineScaleSets_Restart" },
  { method: "GET", path: `${P.scaleSet}/skus`, operationId: "VirtualMachineScaleSets_ListSkus" },
  { method: "POST", path: `${P.scaleSet}/start`, operationId: "VirtualMachineScaleSets_Start" },
  { method: "DELETE", path: P.scaleSetVm, operationId: "VirtualMachineScaleSetVMs_Delete" },
  { method: "GET", path: P.scaleSetVm, operationId: "VirtualMachineScaleSetVMs_Get" },
  { method: "POST", path: `${P.scaleSetVm}/deallocate`, operationId: "VirtualMachineScaleSetVMs_Deallocate" },
  { method: "GET", path: `${P.scaleSetVm}/instanceView`, operationId: "VirtualMachineScaleSetVMs_GetInstanceView" },
  { method: "POST", path: `${P.scaleSetVm}/poweroff`, operationId: "VirtualMachineScaleSetVMs_PowerOff" },
  { method: "POST", path: `${P.scaleSetVm}/reimage`, operationId: "VirtualMachineScaleSetVMs_Reimage" },
  { method: "POST", path: `${P.scaleSetVm}/restart`, operationId: "VirtualMachineScaleSetVMs_Restart" },
  { method: "POST", path: `${P.scaleSetVm}/start`, operationId: "VirtualMachineScaleSetVMs_Start" },
  { method: "GET", path: P.vms, operationId: "VirtualMachines_List" },
  { method: "DELETE", path: P.vm, operationId: "VirtualMachines_Delete" },
  { method: "GET", path: P.vm, operationId: "VirtualMachines_Get" },
  { method: "PUT", path: P.vm, operationId: "VirtualMachines_CreateOrUpdate" },
  { method: "POST", path: `${P.vm}/capture`, operationId: "VirtualMachines_Capture" },
  { method: "POST", path: `${P.vm}/deallocate`, operationId: "VirtualMachines_Deallocate" },
  { method: "DELETE", path: P.vmExtensions, operationId: "VirtualMachineExtensions_Delete" },
  { method: "GET", path: P.vmExtensions, operationId: "VirtualMachineExtensions_Get" },
  { method: "PATCH", path: P.vmExtensions, operationId: "VirtualMachineExtensions_Update" },
  { method: "PUT", path: P.vmExtensions, operationId: "VirtualMachineExtensions_CreateOrUpdate" },
  { method: "POST", path: `${P.vm}/generalize`, operationId: "VirtualMachines_Generalize" },
  { method: "POST", path: `${P.vm}/powerOff`, operationId: "VirtualMachines_PowerOff" },
  { method: "POST", path: `${P.vm}/redeploy`, operationId: "VirtualMachines_Redeploy" },
  { method: "POST", path: `${P.vm}/restart`, operationId: "VirtualMachines_Restart" },
  { method: "POST", path: `${P.vm}/start`, operationId: "VirtualMachines_Start" },
  { method: "GET", path: P.vmSizesOfVm, operationId: "VirtualMachines_ListAvailableSizes" },
];

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Options shared by every generated method. */
export type CallOptions = RequestOptions & {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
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

/** Default Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version of the Compute Management plane implemented here. */
export const DEFAULT_API_VERSION = "2015-06-15";

const RETRYABLE = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Validate and encode a single path segment. */
export function pathParam(name: string, value: string | number | undefined): string {
  if (value === undefined || value === null || String(value).length === 0) {
    throw new Error(`Missing required path parameter "${name}"`);
  }
  const text = String(value);
  if (text === "." || text === ".." || text.includes("/") || text.includes("\\") || text.includes("\0")) {
    throw new Error(`Invalid path parameter "${name}": ${text}`);
  }
  return encodeURIComponent(text);
}

/** Reject header values carrying CRLF sequences (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function compact(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Azure Compute Management API (2015-06-15).
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const vms = await client.listVirtualMachines("my-rg");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly token: string | (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand `{name}` placeholders of a path template, validating each segment. */
  resolvePath(template: string, params: Record<string, string | number> = {}): string {
    return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const raw = name === "subscriptionId" ? (params[name] ?? this.subscriptionId) : params[name];
      return pathParam(name, raw);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(compact(query))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Execute any operation of {@link SDK_ENDPOINTS} by its `operationId`. */
  invoke<T = JsonValue>(operationId: string, options: CallOptions = {}): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.send<T>(endpoint.method as HttpMethod, endpoint.path, options);
  }

  /** Low-level request executor shared by every typed method. */
  async send<T>(method: HttpMethod, template: string, options: CallOptions = {}): Promise<T> {
    const path = this.resolvePath(template, options.pathParams ?? {});
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...(options.query ?? {}) });
    const token = typeof this.token === "function" ? await this.token() : this.token;
    let attempt = 0;
    let lastError: unknown = null;

    while (attempt <= this.maxRetries) {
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
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt >= this.maxRetries) {
          throw error;
        }
        attempt += 1;
        await sleep(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }

  /** `VirtualMachineImages_ListPublishers` */
  listPublishers(location: string, options: RequestOptions = {}): Promise<VirtualMachineImageResource[]> {
    return this.send("GET", P.publishers, { pathParams: { location }, signal: options.signal });
  }

  /** `VirtualMachineExtensionImages_ListTypes` */
  listExtensionTypes(
    location: string,
    publisherName: string,
    options: RequestOptions = {}
  ): Promise<VirtualMachineExtensionImage[]> {
    return this.send("GET", P.extensionTypes, { pathParams: { location, publisherName }, signal: options.signal });
  }

  /** `VirtualMachineExtensionImages_ListVersions` */
  listExtensionVersions(
    location: string,
    publisherName: string,
    type: string,
    query: { filter?: string; top?: number; orderby?: string } = {},
    options: RequestOptions = {}
  ): Promise<VirtualMachineExtensionImage[]> {
    return this.send("GET", P.extensionVersions, {
      pathParams: { location, publisherName, type },
      query: { $filter: query.filter, $top: query.top, $orderby: query.orderby },
      signal: options.signal,
    });
  }

  /** `VirtualMachineExtensionImages_Get` */
  getExtensionImage(
    location: string,
    publisherName: string,
    type: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<VirtualMachineExtensionImage> {
    return this.send("GET", P.extensionVersion, {
      pathParams: { location, publisherName, type, version },
      signal: options.signal,
    });
  }

  /** `VirtualMachineImages_ListOffers` */
  listOffers(location: string, publisherName: string, options: RequestOptions = {}): Promise<VirtualMachineImageResource[]> {
    return this.send("GET", P.offers, { pathParams: { location, publisherName }, signal: options.signal });
  }

  /** `VirtualMachineImages_ListSkus` */
  listSkus(
    location: string,
    publisherName: string,
    offer: string,
    options: RequestOptions = {}
  ): Promise<VirtualMachineImageResource[]> {
    return this.send("GET", P.skus, { pathParams: { location, publisherName, offer }, signal: options.signal });
  }

  /** `VirtualMachineImages_List` */
  listImageVersions(
    location: string,
    publisherName: string,
    offer: string,
    skus: string,
    query: { filter?: string; top?: number; orderby?: string } = {},
    options: RequestOptions = {}
  ): Promise<VirtualMachineImageResource[]> {
    return this.send("GET", P.imageVersions, {
      pathParams: { location, publisherName, offer, skus },
      query: { $filter: query.filter, $top: query.top, $orderby: query.orderby },
      signal: options.signal,
    });
  }

  /** `VirtualMachineImages_Get` */
  getImage(
    location: string,
    publisherName: string,
    offer: string,
    skus: string,
    version: string,
    options: RequestOptions = {}
  ): Promise<VirtualMachineImage> {
    return this.send("GET", P.imageVersion, {
      pathParams: { location, publisherName, offer, skus, version },
      signal: options.signal,
    });
  }

  /** `Usage_List` */
  listUsages(location: string, options: RequestOptions = {}): Promise<ListResult<Usage>> {
    return this.send("GET", P.usages, { pathParams: { location }, signal: options.signal });
  }

  /** `VirtualMachineSizes_List` */
  listVmSizes(location: string, options: RequestOptions = {}): Promise<ListResult<VirtualMachineSize>> {
    return this.send("GET", P.vmSizes, { pathParams: { location }, signal: options.signal });
  }

  /** `VirtualMachineScaleSets_ListAll` */
  listAllScaleSets(options: RequestOptions = {}): Promise<ListResult<VirtualMachineScaleSet>> {
    return this.send("GET", P.subscriptionScaleSets, { signal: options.signal });
  }

  /** `VirtualMachines_ListAll` */
  listAllVirtualMachines(options: RequestOptions = {}): Promise<ListResult<VirtualMachine>> {
    return this.send("GET", P.subscriptionVms, { signal: options.signal });
  }

  /** `AvailabilitySets_List` */
  listAvailabilitySets(resourceGroupName: string, options: RequestOptions = {}): Promise<ListResult<AvailabilitySet>> {
    return this.send("GET", P.availabilitySets, { pathParams: { resourceGroupName }, signal: options.signal });
  }

  /** `AvailabilitySets_Delete` */
  deleteAvailabilitySet(
    resourceGroupName: string,
    availabilitySetName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("DELETE", P.availabilitySet, {
      pathParams: { resourceGroupName, availabilitySetName },
      signal: options.signal,
    });
  }

  /** `AvailabilitySets_Get` */
  getAvailabilitySet(
    resourceGroupName: string,
    availabilitySetName: string,
    options: RequestOptions = {}
  ): Promise<AvailabilitySet> {
    return this.send("GET", P.availabilitySet, {
      pathParams: { resourceGroupName, availabilitySetName },
      signal: options.signal,
    });
  }

  /** `AvailabilitySets_CreateOrUpdate` */
  createOrUpdateAvailabilitySet(
    resourceGroupName: string,
    availabilitySetName: string,
    body: AvailabilitySet,
    options: RequestOptions = {}
  ): Promise<AvailabilitySet> {
    return this.send("PUT", P.availabilitySet, {
      pathParams: { resourceGroupName, availabilitySetName },
      body,
      signal: options.signal,
    });
  }

  /** `AvailabilitySets_ListAvailableSizes` */
  listAvailabilitySetSizes(
    resourceGroupName: string,
    availabilitySetName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualMachineSize>> {
    return this.send("GET", P.availabilitySetSizes, {
      pathParams: { resourceGroupName, availabilitySetName },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_List` */
  listScaleSets(resourceGroupName: string, options: RequestOptions = {}): Promise<ListResult<VirtualMachineScaleSet>> {
    return this.send("GET", P.scaleSets, { pathParams: { resourceGroupName }, signal: options.signal });
  }

  /** `VirtualMachineScaleSetVMs_List` */
  listScaleSetVMs(
    resourceGroupName: string,
    virtualMachineScaleSetName: string,
    query: { filter?: string; select?: string; expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualMachineScaleSetVM>> {
    return this.send("GET", P.scaleSetVms, {
      pathParams: { resourceGroupName, virtualMachineScaleSetName },
      query: { $filter: query.filter, $select: query.select, $expand: query.expand },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_Delete` */
  deleteScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("DELETE", P.scaleSet, {
      pathParams: { resourceGroupName, vmScaleSetName },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_Get` */
  getScaleSet(resourceGroupName: string, vmScaleSetName: string, options: RequestOptions = {}): Promise<VirtualMachineScaleSet> {
    return this.send("GET", P.scaleSet, {
      pathParams: { resourceGroupName, vmScaleSetName },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_CreateOrUpdate` */
  createOrUpdateScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body: VirtualMachineScaleSet,
    options: RequestOptions = {}
  ): Promise<VirtualMachineScaleSet> {
    return this.send("PUT", P.scaleSet, {
      pathParams: { resourceGroupName, vmScaleSetName },
      body,
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_Deallocate` */
  deallocateScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSet}/deallocate`, {
      pathParams: { resourceGroupName, vmScaleSetName },
      body,
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_DeleteInstances` */
  deleteScaleSetInstances(
    resourceGroupName: string,
    vmScaleSetName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSet}/delete`, {
      pathParams: { resourceGroupName, vmScaleSetName },
      body,
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_GetInstanceView` */
  getScaleSetInstanceView(
    resourceGroupName: string,
    vmScaleSetName: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send("GET", `${P.scaleSet}/instanceView`, {
      pathParams: { resourceGroupName, vmScaleSetName },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_UpdateInstances` */
  updateScaleSetInstances(
    resourceGroupName: string,
    vmScaleSetName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSet}/manualupgrade`, {
      pathParams: { resourceGroupName, vmScaleSetName },
      body,
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_PowerOff` */
  powerOffScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSet}/poweroff`, {
      pathParams: { resourceGroupName, vmScaleSetName },
      body,
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_Reimage` */
  reimageScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSet}/reimage`, {
      pathParams: { resourceGroupName, vmScaleSetName },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_Restart` */
  restartScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSet}/restart`, {
      pathParams: { resourceGroupName, vmScaleSetName },
      body,
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_ListSkus` */
  listScaleSetSkus(
    resourceGroupName: string,
    vmScaleSetName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<JsonObject>> {
    return this.send("GET", `${P.scaleSet}/skus`, {
      pathParams: { resourceGroupName, vmScaleSetName },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSets_Start` */
  startScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSet}/start`, {
      pathParams: { resourceGroupName, vmScaleSetName },
      body,
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSetVMs_Delete` */
  deleteScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("DELETE", P.scaleSetVm, {
      pathParams: { resourceGroupName, vmScaleSetName, instanceId },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSetVMs_Get` */
  getScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options: RequestOptions = {}
  ): Promise<VirtualMachineScaleSetVM> {
    return this.send("GET", P.scaleSetVm, {
      pathParams: { resourceGroupName, vmScaleSetName, instanceId },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSetVMs_Deallocate` */
  deallocateScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSetVm}/deallocate`, {
      pathParams: { resourceGroupName, vmScaleSetName, instanceId },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSetVMs_GetInstanceView` */
  getScaleSetVMInstanceView(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send("GET", `${P.scaleSetVm}/instanceView`, {
      pathParams: { resourceGroupName, vmScaleSetName, instanceId },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSetVMs_PowerOff` */
  powerOffScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSetVm}/poweroff`, {
      pathParams: { resourceGroupName, vmScaleSetName, instanceId },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSetVMs_Reimage` */
  reimageScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSetVm}/reimage`, {
      pathParams: { resourceGroupName, vmScaleSetName, instanceId },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSetVMs_Restart` */
  restartScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSetVm}/restart`, {
      pathParams: { resourceGroupName, vmScaleSetName, instanceId },
      signal: options.signal,
    });
  }

  /** `VirtualMachineScaleSetVMs_Start` */
  startScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.scaleSetVm}/start`, {
      pathParams: { resourceGroupName, vmScaleSetName, instanceId },
      signal: options.signal,
    });
  }

  /** `VirtualMachines_List` */
  listVirtualMachines(resourceGroupName: string, options: RequestOptions = {}): Promise<ListResult<VirtualMachine>> {
    return this.send("GET", P.vms, { pathParams: { resourceGroupName }, signal: options.signal });
  }

  /** `VirtualMachines_Delete` */
  deleteVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("DELETE", P.vm, { pathParams: { resourceGroupName, vmName }, signal: options.signal });
  }

  /** `VirtualMachines_Get` */
  getVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<VirtualMachine> {
    return this.send("GET", P.vm, {
      pathParams: { resourceGroupName, vmName },
      query: { $expand: expand },
      signal: options.signal,
    });
  }

  /** `VirtualMachines_CreateOrUpdate` */
  createOrUpdateVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    body: VirtualMachine,
    options: RequestOptions = {}
  ): Promise<VirtualMachine> {
    return this.send("PUT", P.vm, { pathParams: { resourceGroupName, vmName }, body, signal: options.signal });
  }

  /** `VirtualMachines_Capture` */
  captureVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.send("POST", `${P.vm}/capture`, {
      pathParams: { resourceGroupName, vmName },
      body,
      signal: options.signal,
    });
  }

  /** `VirtualMachines_Deallocate` */
  deallocateVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.vm}/deallocate`, {
      pathParams: { resourceGroupName, vmName },
      signal: options.signal,
    });
  }

  /** `VirtualMachineExtensions_Delete` */
  deleteVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("DELETE", P.vmExtensions, {
      pathParams: { resourceGroupName, vmName, vmExtensionName },
      signal: options.signal,
    });
  }

  /** `VirtualMachineExtensions_Get` */
  getVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<VirtualMachineExtension> {
    return this.send("GET", P.vmExtensions, {
      pathParams: { resourceGroupName, vmName, vmExtensionName },
      query: { $expand: expand },
      signal: options.signal,
    });
  }

  /** `VirtualMachineExtensions_Update` */
  updateVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    body: VirtualMachineExtension,
    options: RequestOptions = {}
  ): Promise<VirtualMachineExtension> {
    return this.send("PATCH", P.vmExtensions, {
      pathParams: { resourceGroupName, vmName, vmExtensionName },
      body,
      signal: options.signal,
    });
  }

  /** `VirtualMachineExtensions_CreateOrUpdate` */
  createOrUpdateVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    body: VirtualMachineExtension,
    options: RequestOptions = {}
  ): Promise<VirtualMachineExtension> {
    return this.send("PUT", P.vmExtensions, {
      pathParams: { resourceGroupName, vmName, vmExtensionName },
      body,
      signal: options.signal,
    });
  }

  /** `VirtualMachines_Generalize` */
  generalizeVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.vm}/generalize`, {
      pathParams: { resourceGroupName, vmName },
      signal: options.signal,
    });
  }

  /** `VirtualMachines_PowerOff` */
  powerOffVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.vm}/powerOff`, {
      pathParams: { resourceGroupName, vmName },
      signal: options.signal,
    });
  }

  /** `VirtualMachines_Redeploy` */
  redeployVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.vm}/redeploy`, {
      pathParams: { resourceGroupName, vmName },
      signal: options.signal,
    });
  }

  /** `VirtualMachines_Restart` */
  restartVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.vm}/restart`, {
      pathParams: { resourceGroupName, vmName },
      signal: options.signal,
    });
  }

  /** `VirtualMachines_Start` */
  startVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options: RequestOptions = {}
  ): Promise<OperationStatusResponse> {
    return this.send("POST", `${P.vm}/start`, {
      pathParams: { resourceGroupName, vmName },
      signal: options.signal,
    });
  }

  /** `VirtualMachines_ListAvailableSizes` */
  listVirtualMachineSizes(
    resourceGroupName: string,
    vmName: string,
    options: RequestOptions = {}
  ): Promise<ListResult<VirtualMachineSize>> {
    return this.send("GET", P.vmSizesOfVm, {
      pathParams: { resourceGroupName, vmName },
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
