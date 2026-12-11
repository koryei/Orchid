/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`2015-06-15`) built on Web Standards only: `fetch`, `URL`, `Headers`,
 * `AbortController`.
 *
 * Every user-controlled value (path parameters, query values, header names and
 * values, tokens, JSON bodies) passes through the hardening helpers below before
 * it reaches the network, blocking SSRF origin overrides, path traversal,
 * prototype pollution, CRLF header injection, unbounded payloads and token
 * leakage in error messages.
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

/** Parameters accepted by {@link OrchidClient.invoke}. */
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

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Options shared by the low-level `send` executor. */
export type CallOptions = RequestOptions & {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
};

/** Default Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version of the Compute Management plane implemented here. */
export const DEFAULT_API_VERSION = "2015-06-15";

/** Longest accepted path segment. */
export const MAX_SEGMENT_LENGTH = 256;

/** Longest accepted query-string value. */
export const MAX_QUERY_LENGTH = 2048;

/** Deepest accepted JSON request body. */
export const MAX_BODY_DEPTH = 12;

/** Largest accepted JSON request body node count. */
export const MAX_BODY_NODES = 2000;

const ARM = "/subscriptions/{subscriptionId}";
const RG = `${ARM}/resourceGroups/{resourceGroupName}`;
const COMPUTE = `${ARM}/providers/Microsoft.Compute`;
const MICROSOFT_COMPUTE = COMPUTE.slice(ARM.length + 1);
const LOCATION = `${COMPUTE}/locations/{location}`;
const IMAGE = `${LOCATION}/publishers/{publisherName}/artifacttypes`;
const VERSIONS = `${IMAGE}/vmimage/offers/{offer}/skus/{skus}/versions`;
const EXTENSIONS = `${IMAGE}/vmextension/types/{type}/versions`;
const SCALE_SETS = `${RG}/${MICROSOFT_COMPUTE}/virtualMachineScaleSets`;
const SCALE_SET = `${SCALE_SETS}/{vmScaleSetName}`;
const SCALE_SET_VM = `${SCALE_SETS}/{vmScaleSetName}/virtualmachines/{instanceId}`;
const VMS = `${RG}/${MICROSOFT_COMPUTE}/virtualMachines`;
const VM = `${VMS}/{vmName}`;
const VM_EXTENSIONS = `${VM}/extensions/{vmExtensionName}`;
const AVAILABILITY_SETS = `${RG}/${MICROSOFT_COMPUTE}/availabilitySets`;

/** Path templates of every operation, shared by the SDK and the MCP server. */
export const API_PATHS = {
  publishers: `${LOCATION}/publishers`,
  extensionTypes: `${IMAGE}/vmextension/types`,
  extensionVersions: EXTENSIONS,
  extensionVersion: `${EXTENSIONS}/{version}`,
  offers: `${IMAGE}/vmimage/offers`,
  skus: `${IMAGE}/vmimage/offers/{offer}/skus`,
  imageVersions: VERSIONS,
  imageVersion: `${VERSIONS}/{version}`,
  usages: `${LOCATION}/usages`,
  vmSizes: `${LOCATION}/vmSizes`,
  subscriptionScaleSets: `${COMPUTE}/virtualMachineScaleSets`,
  subscriptionVms: `${COMPUTE}/virtualMachines`,
  availabilitySets: AVAILABILITY_SETS,
  availabilitySet: `${AVAILABILITY_SETS}/{availabilitySetName}`,
  availabilitySetSizes: `${AVAILABILITY_SETS}/{availabilitySetName}/vmSizes`,
  scaleSets: SCALE_SETS,
  scaleSet: SCALE_SET,
  scaleSetVms: `${SCALE_SETS}/{virtualMachineScaleSetName}/virtualMachines`,
  scaleSetVm: SCALE_SET_VM,
  vms: VMS,
  vm: VM,
  vmExtensions: VM_EXTENSIONS,
  vmSizesOfVm: `${VM}/vmSizes`,
} as const;

const P = API_PATHS;

/** One operation: `[method, path template, operationId]`. */
type Op = readonly [HttpMethod, string, string];

/** Every operation keyed by its typed SDK method name. */
const OPS: Record<string, Op> = {
  listPublishers: ["GET", P.publishers, "VirtualMachineImages_ListPublishers"],
  listExtensionTypes: ["GET", P.extensionTypes, "VirtualMachineExtensionImages_ListTypes"],
  listExtensionVersions: ["GET", P.extensionVersions, "VirtualMachineExtensionImages_ListVersions"],
  getExtensionImage: ["GET", P.extensionVersion, "VirtualMachineExtensionImages_Get"],
  listOffers: ["GET", P.offers, "VirtualMachineImages_ListOffers"],
  listSkus: ["GET", P.skus, "VirtualMachineImages_ListSkus"],
  listImageVersions: ["GET", P.imageVersions, "VirtualMachineImages_List"],
  getImage: ["GET", P.imageVersion, "VirtualMachineImages_Get"],
  listUsages: ["GET", P.usages, "Usage_List"],
  listVmSizes: ["GET", P.vmSizes, "VirtualMachineSizes_List"],
  listAllScaleSets: ["GET", P.subscriptionScaleSets, "VirtualMachineScaleSets_ListAll"],
  listAllVirtualMachines: ["GET", P.subscriptionVms, "VirtualMachines_ListAll"],
  listAvailabilitySets: ["GET", P.availabilitySets, "AvailabilitySets_List"],
  deleteAvailabilitySet: ["DELETE", P.availabilitySet, "AvailabilitySets_Delete"],
  getAvailabilitySet: ["GET", P.availabilitySet, "AvailabilitySets_Get"],
  createOrUpdateAvailabilitySet: ["PUT", P.availabilitySet, "AvailabilitySets_CreateOrUpdate"],
  listAvailabilitySetSizes: ["GET", P.availabilitySetSizes, "AvailabilitySets_ListAvailableSizes"],
  listScaleSets: ["GET", P.scaleSets, "VirtualMachineScaleSets_List"],
  listScaleSetVMs: ["GET", P.scaleSetVms, "VirtualMachineScaleSetVMs_List"],
  deleteScaleSet: ["DELETE", P.scaleSet, "VirtualMachineScaleSets_Delete"],
  getScaleSet: ["GET", P.scaleSet, "VirtualMachineScaleSets_Get"],
  createOrUpdateScaleSet: ["PUT", P.scaleSet, "VirtualMachineScaleSets_CreateOrUpdate"],
  deallocateScaleSet: ["POST", `${P.scaleSet}/deallocate`, "VirtualMachineScaleSets_Deallocate"],
  deleteScaleSetInstances: ["POST", `${P.scaleSet}/delete`, "VirtualMachineScaleSets_DeleteInstances"],
  getScaleSetInstanceView: ["GET", `${P.scaleSet}/instanceView`, "VirtualMachineScaleSets_GetInstanceView"],
  updateScaleSetInstances: ["POST", `${P.scaleSet}/manualupgrade`, "VirtualMachineScaleSets_UpdateInstances"],
  powerOffScaleSet: ["POST", `${P.scaleSet}/poweroff`, "VirtualMachineScaleSets_PowerOff"],
  reimageScaleSet: ["POST", `${P.scaleSet}/reimage`, "VirtualMachineScaleSets_Reimage"],
  restartScaleSet: ["POST", `${P.scaleSet}/restart`, "VirtualMachineScaleSets_Restart"],
  listScaleSetSkus: ["GET", `${P.scaleSet}/skus`, "VirtualMachineScaleSets_ListSkus"],
  startScaleSet: ["POST", `${P.scaleSet}/start`, "VirtualMachineScaleSets_Start"],
  deleteScaleSetVM: ["DELETE", P.scaleSetVm, "VirtualMachineScaleSetVMs_Delete"],
  getScaleSetVM: ["GET", P.scaleSetVm, "VirtualMachineScaleSetVMs_Get"],
  deallocateScaleSetVM: ["POST", `${P.scaleSetVm}/deallocate`, "VirtualMachineScaleSetVMs_Deallocate"],
  getScaleSetVMInstanceView: ["GET", `${P.scaleSetVm}/instanceView`, "VirtualMachineScaleSetVMs_GetInstanceView"],
  powerOffScaleSetVM: ["POST", `${P.scaleSetVm}/poweroff`, "VirtualMachineScaleSetVMs_PowerOff"],
  reimageScaleSetVM: ["POST", `${P.scaleSetVm}/reimage`, "VirtualMachineScaleSetVMs_Reimage"],
  restartScaleSetVM: ["POST", `${P.scaleSetVm}/restart`, "VirtualMachineScaleSetVMs_Restart"],
  startScaleSetVM: ["POST", `${P.scaleSetVm}/start`, "VirtualMachineScaleSetVMs_Start"],
  listVirtualMachines: ["GET", P.vms, "VirtualMachines_List"],
  deleteVirtualMachine: ["DELETE", P.vm, "VirtualMachines_Delete"],
  getVirtualMachine: ["GET", P.vm, "VirtualMachines_Get"],
  createOrUpdateVirtualMachine: ["PUT", P.vm, "VirtualMachines_CreateOrUpdate"],
  captureVirtualMachine: ["POST", `${P.vm}/capture`, "VirtualMachines_Capture"],
  deallocateVirtualMachine: ["POST", `${P.vm}/deallocate`, "VirtualMachines_Deallocate"],
  deleteVirtualMachineExtension: ["DELETE", P.vmExtensions, "VirtualMachineExtensions_Delete"],
  getVirtualMachineExtension: ["GET", P.vmExtensions, "VirtualMachineExtensions_Get"],
  updateVirtualMachineExtension: ["PATCH", P.vmExtensions, "VirtualMachineExtensions_Update"],
  createOrUpdateVirtualMachineExtension: ["PUT", P.vmExtensions, "VirtualMachineExtensions_CreateOrUpdate"],
  generalizeVirtualMachine: ["POST", `${P.vm}/generalize`, "VirtualMachines_Generalize"],
  powerOffVirtualMachine: ["POST", `${P.vm}/powerOff`, "VirtualMachines_PowerOff"],
  redeployVirtualMachine: ["POST", `${P.vm}/redeploy`, "VirtualMachines_Redeploy"],
  restartVirtualMachine: ["POST", `${P.vm}/restart`, "VirtualMachines_Restart"],
  startVirtualMachine: ["POST", `${P.vm}/start`, "VirtualMachines_Start"],
  listVirtualMachineSizes: ["GET", P.vmSizesOfVm, "VirtualMachines_ListAvailableSizes"],
};

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.values(OPS).map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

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

const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const UNSAFE_SEGMENT = /[/\\?#@:]/;
const CRLF = /[\r\n\u0000]/;
const PLACEHOLDER = /\{([^}]+)\}/g;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Repeatedly percent-decode a value so encoded traversal cannot slip through. */
export function decodeRepeatedly(text: string, rounds = 3): string {
  let current = text;
  for (let i = 0; i < rounds; i++) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

function hasTraversal(candidate: string): boolean {
  if (candidate.includes("\0") || UNSAFE_SEGMENT.test(candidate)) {
    return true;
  }
  return candidate.split(/[/\\]/).some((part) => part === "." || part === "..");
}

/** Validate and encode a single path segment. */
export function pathParam(name: string, value: string | number | undefined): string {
  if (value === undefined || value === null || String(value).length === 0) {
    throw new Error(`Missing required path parameter "${name}"`);
  }
  const text = String(value);
  if (text.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Invalid path parameter "${name}": exceeds ${MAX_SEGMENT_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(text) || hasTraversal(text) || hasTraversal(decodeRepeatedly(text))) {
    throw new Error(`Invalid path parameter "${name}": ${text}`);
  }
  return encodeURIComponent(text);
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

/** Reject header values carrying CRLF sequences or NUL bytes (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertSafeKey(key: string, context: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Prototype pollution attempt blocked in ${context}: ${key}`);
  }
}

function sanitizeNode(value: unknown, depth: number, counter: { nodes: number }, context: string): unknown {
  counter.nodes += 1;
  if (counter.nodes > MAX_BODY_NODES) {
    throw new Error(`Payload too large for ${context}`);
  }
  if (depth > MAX_BODY_DEPTH) {
    throw new Error(`Payload nesting too deep for ${context}`);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeNode(entry, depth + 1, counter, context));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      assertSafeKey(key, context);
      out[key] = sanitizeNode(entry, depth + 1, counter, context);
    }
    return out;
  }
  return value;
}

/**
 * Deep-copy a JSON value while rejecting prototype-polluting keys and
 * unbounded / deeply nested payloads.
 */
export function sanitizeJsonValue(value: unknown, context = "request body"): unknown {
  return sanitizeNode(value, 0, { nodes: 0 }, context);
}

function childEntries(node: unknown): unknown[] {
  if (Array.isArray(node)) {
    return node;
  }
  if (node !== null && typeof node === "object") {
    return Object.values(node as Record<string, unknown>);
  }
  return [];
}

/** Maximum nesting depth of a JSON value (iterative, no recursion blow-up). */
export function jsonDepth(value: unknown): number {
  let max = 0;
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    max = Math.max(max, item.depth);
    if (item.depth > MAX_BODY_DEPTH + 4) {
      return max;
    }
    for (const entry of childEntries(item.value)) {
      stack.push({ value: entry, depth: item.depth + 1 });
    }
  }
  return max;
}

/** Count JSON nodes of a value (iterative). */
export function jsonNodes(value: unknown, limit = MAX_BODY_NODES + 1): number {
  let count = 0;
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    count += 1;
    if (count > limit) {
      return count;
    }
    for (const entry of childEntries(node)) {
      stack.push(entry);
    }
  }
  return count;
}

/** True when a JSON value carries a prototype-polluting key. */
export function hasUnsafeKey(value: unknown): boolean {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (node !== null && typeof node === "object" && !Array.isArray(node)) {
      for (const [key, entry] of Object.entries(node as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return true;
        }
        stack.push(entry);
      }
    } else {
      for (const entry of childEntries(node)) {
        stack.push(entry);
      }
    }
  }
  return false;
}

/** Strip bearer tokens and known secrets from a message before it is surfaced. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[] = []): string {
  let out = text.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

function errorMessage(error: unknown, method: string, path: string): string {
  if (error instanceof Error && error.message.length > 0) {
    return error.message;
  }
  return `Request failed: ${method} ${path}`;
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

/** Typed operation methods of {@link OrchidClient} (one per OpenAPI operation). */
export interface OrchidClient {
  /** `VirtualMachineImages_ListPublishers` */
  listPublishers(location: string, options?: RequestOptions): Promise<VirtualMachineImageResource[]>;
  /** `VirtualMachineExtensionImages_ListTypes` */
  listExtensionTypes(
    location: string,
    publisherName: string,
    options?: RequestOptions
  ): Promise<VirtualMachineExtensionImage[]>;
  /** `VirtualMachineExtensionImages_ListVersions` */
  listExtensionVersions(
    location: string,
    publisherName: string,
    type: string,
    query?: { filter?: string; top?: number; orderby?: string },
    options?: RequestOptions
  ): Promise<VirtualMachineExtensionImage[]>;
  /** `VirtualMachineExtensionImages_Get` */
  getExtensionImage(
    location: string,
    publisherName: string,
    type: string,
    version: string,
    options?: RequestOptions
  ): Promise<VirtualMachineExtensionImage>;
  /** `VirtualMachineImages_ListOffers` */
  listOffers(location: string, publisherName: string, options?: RequestOptions): Promise<VirtualMachineImageResource[]>;
  /** `VirtualMachineImages_ListSkus` */
  listSkus(
    location: string,
    publisherName: string,
    offer: string,
    options?: RequestOptions
  ): Promise<VirtualMachineImageResource[]>;
  /** `VirtualMachineImages_List` */
  listImageVersions(
    location: string,
    publisherName: string,
    offer: string,
    skus: string,
    query?: { filter?: string; top?: number; orderby?: string },
    options?: RequestOptions
  ): Promise<VirtualMachineImageResource[]>;
  /** `VirtualMachineImages_Get` */
  getImage(
    location: string,
    publisherName: string,
    offer: string,
    skus: string,
    version: string,
    options?: RequestOptions
  ): Promise<VirtualMachineImage>;
  /** `Usage_List` */
  listUsages(location: string, options?: RequestOptions): Promise<ListResult<Usage>>;
  /** `VirtualMachineSizes_List` */
  listVmSizes(location: string, options?: RequestOptions): Promise<ListResult<VirtualMachineSize>>;
  /** `VirtualMachineScaleSets_ListAll` */
  listAllScaleSets(options?: RequestOptions): Promise<ListResult<VirtualMachineScaleSet>>;
  /** `VirtualMachines_ListAll` */
  listAllVirtualMachines(options?: RequestOptions): Promise<ListResult<VirtualMachine>>;
  /** `AvailabilitySets_List` */
  listAvailabilitySets(resourceGroupName: string, options?: RequestOptions): Promise<ListResult<AvailabilitySet>>;
  /** `AvailabilitySets_Delete` */
  deleteAvailabilitySet(
    resourceGroupName: string,
    availabilitySetName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `AvailabilitySets_Get` */
  getAvailabilitySet(
    resourceGroupName: string,
    availabilitySetName: string,
    options?: RequestOptions
  ): Promise<AvailabilitySet>;
  /** `AvailabilitySets_CreateOrUpdate` */
  createOrUpdateAvailabilitySet(
    resourceGroupName: string,
    availabilitySetName: string,
    body: AvailabilitySet,
    options?: RequestOptions
  ): Promise<AvailabilitySet>;
  /** `AvailabilitySets_ListAvailableSizes` */
  listAvailabilitySetSizes(
    resourceGroupName: string,
    availabilitySetName: string,
    options?: RequestOptions
  ): Promise<ListResult<VirtualMachineSize>>;
  /** `VirtualMachineScaleSets_List` */
  listScaleSets(resourceGroupName: string, options?: RequestOptions): Promise<ListResult<VirtualMachineScaleSet>>;
  /** `VirtualMachineScaleSetVMs_List` */
  listScaleSetVMs(
    resourceGroupName: string,
    virtualMachineScaleSetName: string,
    query?: { filter?: string; select?: string; expand?: string },
    options?: RequestOptions
  ): Promise<ListResult<VirtualMachineScaleSetVM>>;
  /** `VirtualMachineScaleSets_Delete` */
  deleteScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSets_Get` */
  getScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    options?: RequestOptions
  ): Promise<VirtualMachineScaleSet>;
  /** `VirtualMachineScaleSets_CreateOrUpdate` */
  createOrUpdateScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body: VirtualMachineScaleSet,
    options?: RequestOptions
  ): Promise<VirtualMachineScaleSet>;
  /** `VirtualMachineScaleSets_Deallocate` */
  deallocateScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSets_DeleteInstances` */
  deleteScaleSetInstances(
    resourceGroupName: string,
    vmScaleSetName: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSets_GetInstanceView` */
  getScaleSetInstanceView(
    resourceGroupName: string,
    vmScaleSetName: string,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `VirtualMachineScaleSets_UpdateInstances` */
  updateScaleSetInstances(
    resourceGroupName: string,
    vmScaleSetName: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSets_PowerOff` */
  powerOffScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSets_Reimage` */
  reimageScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSets_Restart` */
  restartScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSets_ListSkus` */
  listScaleSetSkus(
    resourceGroupName: string,
    vmScaleSetName: string,
    options?: RequestOptions
  ): Promise<ListResult<JsonObject>>;
  /** `VirtualMachineScaleSets_Start` */
  startScaleSet(
    resourceGroupName: string,
    vmScaleSetName: string,
    body?: JsonObject,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSetVMs_Delete` */
  deleteScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSetVMs_Get` */
  getScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<VirtualMachineScaleSetVM>;
  /** `VirtualMachineScaleSetVMs_Deallocate` */
  deallocateScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSetVMs_GetInstanceView` */
  getScaleSetVMInstanceView(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `VirtualMachineScaleSetVMs_PowerOff` */
  powerOffScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSetVMs_Reimage` */
  reimageScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSetVMs_Restart` */
  restartScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineScaleSetVMs_Start` */
  startScaleSetVM(
    resourceGroupName: string,
    vmScaleSetName: string,
    instanceId: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachines_List` */
  listVirtualMachines(resourceGroupName: string, options?: RequestOptions): Promise<ListResult<VirtualMachine>>;
  /** `VirtualMachines_Delete` */
  deleteVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachines_Get` */
  getVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    expand?: string,
    options?: RequestOptions
  ): Promise<VirtualMachine>;
  /** `VirtualMachines_CreateOrUpdate` */
  createOrUpdateVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    body: VirtualMachine,
    options?: RequestOptions
  ): Promise<VirtualMachine>;
  /** `VirtualMachines_Capture` */
  captureVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject>;
  /** `VirtualMachines_Deallocate` */
  deallocateVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineExtensions_Delete` */
  deleteVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachineExtensions_Get` */
  getVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    expand?: string,
    options?: RequestOptions
  ): Promise<VirtualMachineExtension>;
  /** `VirtualMachineExtensions_Update` */
  updateVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    body: VirtualMachineExtension,
    options?: RequestOptions
  ): Promise<VirtualMachineExtension>;
  /** `VirtualMachineExtensions_CreateOrUpdate` */
  createOrUpdateVirtualMachineExtension(
    resourceGroupName: string,
    vmName: string,
    vmExtensionName: string,
    body: VirtualMachineExtension,
    options?: RequestOptions
  ): Promise<VirtualMachineExtension>;
  /** `VirtualMachines_Generalize` */
  generalizeVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachines_PowerOff` */
  powerOffVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachines_Redeploy` */
  redeployVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachines_Restart` */
  restartVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachines_Start` */
  startVirtualMachine(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<OperationStatusResponse>;
  /** `VirtualMachines_ListAvailableSizes` */
  listVirtualMachineSizes(
    resourceGroupName: string,
    vmName: string,
    options?: RequestOptions
  ): Promise<ListResult<VirtualMachineSize>>;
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
  private readonly origin: string;
  private inflightToken: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    this.baseUrl = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
    this.origin = base.origin;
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
    for (const key of Object.keys(params)) {
      assertSafeKey(key, "path parameters");
    }
    return template.replace(PLACEHOLDER, (_match: string, name: string) => {
      const raw = name === "subscriptionId" ? (params[name] ?? this.subscriptionId) : params[name];
      return pathParam(name, raw);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(compact(query))) {
      assertSafeKey(key, "query parameters");
      const text = String(value);
      if (text.length > MAX_QUERY_LENGTH) {
        throw new Error(`Query parameter "${key}" exceeds ${MAX_QUERY_LENGTH} characters`);
      }
      if (CONTROL_CHARS.test(text)) {
        throw new Error(`Query parameter "${key}" contains control characters`);
      }
      url.searchParams.set(key, text);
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

  /**
   * Resolve the bearer token, sharing one in-flight refresh between concurrent
   * callers so a racing OAuth refresh can never be executed twice.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.token !== "function") {
      return this.token;
    }
    if (this.inflightToken) {
      return this.inflightToken;
    }
    const provider = this.token;
    const pending = Promise.resolve()
      .then(() => provider())
      .then((value) => (value.length > 0 ? value : undefined))
      .finally(() => {
        this.inflightToken = null;
      });
    this.inflightToken = pending;
    return pending;
  }

  /** Sleep that wakes up immediately when the caller aborts. */
  private async pause(ms: number, signal?: AbortSignal): Promise<void> {
    if (!signal) {
      await sleep(ms);
      return;
    }
    await new Promise<void>((resolve) => {
      const timer = setTimeout(finish, ms);
      function finish(): void {
        clearTimeout(timer);
        signal?.removeEventListener("abort", finish);
        resolve();
      }
      signal.addEventListener("abort", finish, { once: true });
    });
  }

  /** Low-level request executor shared by every operation. */
  async send<T>(method: HttpMethod, template: string, options: CallOptions = {}): Promise<T> {
    const path = this.resolvePath(template, options.pathParams ?? {});
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...(options.query ?? {}) });
    const body = options.body === undefined ? undefined : sanitizeJsonValue(options.body);
    const caller = options.signal;
    if (caller?.aborted) {
      throw new Error(`Request aborted: ${method} ${path}`);
    }
    const token = await this.resolveToken();
    let attempt = 0;
    let lastError: unknown = null;

    while (attempt <= this.maxRetries) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      caller?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await this.pause(this.retryDelay(response, attempt), caller);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        // A caller abort is final: never retry or wait on behalf of a cancelled request.
        if (caller?.aborted || attempt >= this.maxRetries) {
          throw new Error(redactSecrets(errorMessage(error, method, path), [token]));
        }
        attempt += 1;
        await this.pause(this.baseDelayMs * attempt, caller);
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(redactSecrets(errorMessage(lastError, method, path), [token]));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }
}

type Generated = (this: OrchidClient, ...args: unknown[]) => Promise<unknown>;

const isOptions = (value: unknown): value is RequestOptions =>
  value !== null &&
  typeof value === "object" &&
  Object.keys(value).every((key) => key === "signal");

const generated = OrchidClient.prototype as unknown as Record<string, Generated>;

for (const [name, [method, path]] of Object.entries(OPS)) {
  const keys = [...path.matchAll(PLACEHOLDER)]
    .map((match) => match[1] ?? "")
    .filter((key) => key.length > 0 && key !== "subscriptionId");
  generated[name] = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
    const pathParams: Record<string, string | number> = {};
    keys.forEach((key, index) => {
      const value = args[index];
      if (value !== undefined && value !== null) {
        pathParams[key] = value as string | number;
      }
    });
    const rest = args.slice(keys.length);
    let query: Record<string, QueryValue> | undefined;
    let body: unknown;
    let signal: AbortSignal | undefined;
    rest.forEach((arg, index) => {
      if (arg === undefined || arg === null) {
        return;
      }
      if (index === rest.length - 1 && isOptions(arg)) {
        signal = arg.signal;
        return;
      }
      if (method === "GET" || method === "DELETE") {
        if (typeof arg === "string") {
          query = { ...query, $expand: arg };
        } else if (typeof arg === "object") {
          for (const [key, value] of Object.entries(arg as Record<string, QueryValue>)) {
            query = { ...query, [`$${key}`]: value };
          }
        }
      } else {
        body = arg;
      }
    });
    return this.send(method, path, { pathParams, query, body, signal });
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
