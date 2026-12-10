/**
 * Zero-dependency TypeScript SDK for Amazon Cloud Directory (2016-05-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation targets a fixed path under
 * `/amazonclouddirectory/2017-01-11`, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-clouddirectory-2016-05-10-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link CloudDirectoryClient}. */
export interface CloudDirectoryClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CloudDirectoryApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CloudDirectoryApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default regional endpoint of the service. */
export const DEFAULT_BASE_URL = "https://clouddirectory.us-east-1.amazonaws.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Reference that identifies an object: an id, a path or a batch reference. */
export interface ObjectReference extends JsonObject {
  Selector?: string;
}

/** A facet identified by schema ARN and facet name. */
export interface SchemaFacet extends JsonObject {
  SchemaArn?: string;
  FacetName?: string;
}

/** Typed attribute value wrapper. */
export interface TypedAttributeValue extends JsonObject {
  StringValue?: string;
  BinaryValue?: string;
  BooleanValue?: boolean;
  NumberValue?: string;
  DatetimeValue?: string;
}

/** Unique identifier of an attribute. */
export interface AttributeKey extends JsonObject {
  SchemaArn: string;
  FacetName: string;
  Name: string;
}

/** An attribute key together with its value. */
export interface AttributeKeyAndValue extends JsonObject {
  Key: AttributeKey;
  Value: TypedAttributeValue;
}

/** Attribute name and value used by typed links. */
export interface AttributeNameAndValue extends JsonObject {
  AttributeName: string;
  Value: TypedAttributeValue;
}

/** Full identifier of a typed link instance. */
export interface TypedLinkSpecifier extends JsonObject {
  TypedLinkFacet?: { SchemaArn?: string; TypedLinkName?: string };
  SourceObjectReference?: ObjectReference;
  TargetObjectReference?: ObjectReference;
  IdentityAttributeValues?: AttributeNameAndValue[];
}

/** One attribute update applied to an object. */
export interface ObjectAttributeUpdate extends JsonObject {
  ObjectAttributeKey?: AttributeKey;
  ObjectAttributeAction?: { ObjectAttributeActionType?: string; ObjectAttributeUpdateValue?: TypedAttributeValue };
}

/** One attribute update applied to a typed link. */
export interface LinkAttributeUpdate extends JsonObject {
  AttributeKey?: AttributeKey;
  AttributeAction?: { AttributeActionType?: string; AttributeUpdateValue?: TypedAttributeValue };
}

/** A single read operation inside a batch. */
export interface BatchReadOperation extends JsonObject {
  ListObjectAttributes?: JsonObject;
  ListObjectChildren?: JsonObject;
  ListAttachedIndices?: JsonObject;
  ListObjectParentPaths?: JsonObject;
  GetObjectInformation?: JsonObject;
  GetObjectAttributes?: JsonObject;
  ListObjectPolicies?: JsonObject;
  ListPolicyAttachments?: JsonObject;
  LookupPolicy?: JsonObject;
  ListIndex?: JsonObject;
  ListOutgoingTypedLinks?: JsonObject;
  ListIncomingTypedLinks?: JsonObject;
  GetLinkAttributes?: JsonObject;
}

/** A single write operation inside a batch. */
export interface BatchWriteOperation extends JsonObject {
  CreateObject?: JsonObject;
  AttachObject?: JsonObject;
  DetachObject?: JsonObject;
  UpdateObjectAttributes?: JsonObject;
  DeleteObject?: JsonObject;
  AddFacetToObject?: JsonObject;
  RemoveFacetFromObject?: JsonObject;
  AttachPolicy?: JsonObject;
  DetachPolicy?: JsonObject;
  CreateIndex?: JsonObject;
  AttachToIndex?: JsonObject;
  DetachFromIndex?: JsonObject;
  AttachTypedLink?: JsonObject;
  DetachTypedLink?: JsonObject;
  UpdateLinkAttributes?: JsonObject;
}

/** A tag attached to a directory. */
export interface Tag extends JsonObject {
  Key?: string;
  Value?: string;
}

/** Metadata of a directory. */
export interface Directory extends JsonObject {
  Name?: string;
  DirectoryArn?: string;
  State?: string;
  CreationDateTime?: string;
  LastModifiedDateTime?: string;
}

type Row = readonly [
  operationId: string,
  method: "POST" | "PUT",
  rest: string,
  dataPartition?: true,
];

/** Common path prefix of every operation in this API version. */
const API_ROOT = "/amazonclouddirectory/2017-01-11";

const ROWS: readonly Row[] = [
  ["AddFacetToObject", "PUT", "object/facets", true],
  ["ApplySchema", "PUT", "schema/apply", true],
  ["AttachObject", "PUT", "object/attach", true],
  ["AttachPolicy", "PUT", "policy/attach", true],
  ["AttachToIndex", "PUT", "index/attach", true],
  ["AttachTypedLink", "PUT", "typedlink/attach", true],
  ["BatchRead", "POST", "batchread", true],
  ["BatchWrite", "PUT", "batchwrite", true],
  ["CreateDirectory", "PUT", "directory/create", true],
  ["CreateFacet", "PUT", "facet/create", true],
  ["CreateIndex", "PUT", "index", true],
  ["CreateObject", "PUT", "object", true],
  ["CreateSchema", "PUT", "schema/create"],
  ["CreateTypedLinkFacet", "PUT", "typedlink/facet/create", true],
  ["DeleteDirectory", "PUT", "directory", true],
  ["DeleteFacet", "PUT", "facet/delete", true],
  ["DeleteObject", "PUT", "object/delete", true],
  ["DeleteSchema", "PUT", "schema", true],
  ["DeleteTypedLinkFacet", "PUT", "typedlink/facet/delete", true],
  ["DetachFromIndex", "PUT", "index/detach", true],
  ["DetachObject", "PUT", "object/detach", true],
  ["DetachPolicy", "PUT", "policy/detach", true],
  ["DetachTypedLink", "PUT", "typedlink/detach", true],
  ["DisableDirectory", "PUT", "directory/disable", true],
  ["EnableDirectory", "PUT", "directory/enable", true],
  ["GetAppliedSchemaVersion", "POST", "schema/getappliedschema"],
  ["GetDirectory", "POST", "directory/get", true],
  ["GetFacet", "POST", "facet", true],
  ["UpdateFacet", "PUT", "facet", true],
  ["GetLinkAttributes", "POST", "typedlink/attributes/get", true],
  ["GetObjectAttributes", "POST", "object/attributes/get", true],
  ["GetObjectInformation", "POST", "object/information", true],
  ["GetSchemaAsJson", "POST", "schema/json", true],
  ["PutSchemaFromJson", "PUT", "schema/json", true],
  ["GetTypedLinkFacetInformation", "POST", "typedlink/facet/get", true],
  ["ListAppliedSchemaArns", "POST", "schema/applied"],
  ["ListAttachedIndices", "POST", "object/indices", true],
  ["ListDevelopmentSchemaArns", "POST", "schema/development"],
  ["ListDirectories", "POST", "directory/list"],
  ["ListFacetAttributes", "POST", "facet/attributes", true],
  ["ListFacetNames", "POST", "facet/list", true],
  ["ListIncomingTypedLinks", "POST", "typedlink/incoming", true],
  ["ListIndex", "POST", "index/targets", true],
  ["ListObjectAttributes", "POST", "object/attributes", true],
  ["ListObjectChildren", "POST", "object/children", true],
  ["ListObjectParentPaths", "POST", "object/parentpaths", true],
  ["ListObjectParents", "POST", "object/parent", true],
  ["ListObjectPolicies", "POST", "object/policy", true],
  ["ListOutgoingTypedLinks", "POST", "typedlink/outgoing", true],
  ["ListPolicyAttachments", "POST", "policy/attachment", true],
  ["ListPublishedSchemaArns", "POST", "schema/published"],
  ["ListTagsForResource", "POST", "tags"],
  ["ListTypedLinkFacetAttributes", "POST", "typedlink/facet/attributes", true],
  ["ListTypedLinkFacetNames", "POST", "typedlink/facet/list", true],
  ["LookupPolicy", "POST", "policy/lookup", true],
  ["PublishSchema", "PUT", "schema/publish", true],
  ["RemoveFacetFromObject", "PUT", "object/facets/delete", true],
  ["TagResource", "PUT", "tags/add"],
  ["UntagResource", "PUT", "tags/remove"],
  ["UpdateLinkAttributes", "POST", "typedlink/attributes/update", true],
  ["UpdateObjectAttributes", "PUT", "object/update", true],
  ["UpdateSchema", "PUT", "schema/update", true],
  ["UpdateTypedLinkFacet", "PUT", "typedlink/facet", true],
  ["UpgradeAppliedSchema", "PUT", "schema/upgradeapplied"],
  ["UpgradePublishedSchema", "PUT", "schema/upgradepublished"],
];

/** One OpenAPI operation of this API. */
export interface Operation {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly dataPartition: boolean;
}

/** Every operation declared by the OpenAPI document. */
export const OPERATIONS: readonly Operation[] = ROWS.map(
  ([operationId, method, rest, dataPartition]) => ({
    operationId,
    method,
    path: `${API_ROOT}/${rest}${dataPartition === true ? "#x-amz-data-partition" : ""}`,
    dataPartition: dataPartition === true,
  })
);

const BY_ID: Record<string, Operation> = Object.fromEntries(
  OPERATIONS.map((op) => [op.operationId, op])
);

/** Looks up an operation descriptor by its operation id. */
export function findOperation(operationId: string): Operation | undefined {
  return BY_ID[operationId];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATIONS.map((operation) => ({
  method: operation.method,
  path: operation.path,
  operationId: operation.operationId,
}));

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

function pageQuery(input: JsonObject): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of ["MaxResults", "NextToken"]) {
    const value = input[key];
    if (typeof value === "string" || typeof value === "number") {
      out[key] = String(value);
    }
  }
  return out;
}

/**
 * Client for Amazon Cloud Directory.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, origin
 * locking) live in {@link CloudDirectoryClient.send}; every endpoint method is
 * a thin, named wrapper around it.
 */
export class CloudDirectoryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CloudDirectoryClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.retryDelayMs = config.retryDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    op: Operation,
    directoryArn: string | null,
    input: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(appendQuery(op.path, pageQuery(input)));
    const payload = Object.keys(input).length > 0 ? JSON.stringify(input) : undefined;
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (directoryArn !== null) {
          headers.set("x-amz-data-partition", directoryArn);
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: op.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.retryDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new CloudDirectoryApiError(
          `HTTP ${response.status} for ${op.operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CloudDirectoryApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.retryDelayMs, null));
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

  /**
   * Dispatches any operation by id. This is the single entry point used by the
   * MCP tool handlers and by every typed method below.
   */
  send<T = JsonObject>(
    operationId: string,
    directoryArn: string | null = null,
    input: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    const op = BY_ID[operationId];
    if (op === undefined) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    const partition = op.dataPartition ? directoryArn : null;
    if (op.dataPartition && partition === null) {
      return Promise.reject(new Error(`${operationId} requires a directory ARN`));
    }
    return this.request<T>(op, partition, input, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudDirectoryClientConfig = {}): CloudDirectoryClient {
  return new CloudDirectoryClient(config);
}
