/**
 * Zero-dependency TypeScript SDK for Amazon SimpleDB (API version 2009-04-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is exposed in both forms the OpenAPI
 * document declares: a query-string GET and an XML-body POST, each addressed
 * at `/#Action=<Operation>`.
 */
import { appendQuery, resolveSameOrigin, sanitizeHeaderValue } from "./url";
import {
  findAll,
  findFirst,
  parseXml,
  renderDocument,
  textOf,
  type XmlFields,
  type XmlNode,
} from "./xml";

/** The SimpleDB API version sent with every request. */
export const API_VERSION = "2009-04-15";
/** Default service region. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint for the US East (N. Virginia) region. */
export const DEFAULT_BASE_URL = `https://sdb.${DEFAULT_REGION}.amazonaws.com`;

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

/** Configuration for {@link SimpleDbClient}. */
export interface SimpleDbClientConfig {
  baseUrl?: string;
  region?: string;
  /** Static SigV2 query parameters (AWSAccessKeyId, Timestamp, Signature, ...). */
  authParams?: Record<string, string>;
  /** Resolved per request so short-lived signatures can be refreshed. */
  getAuthParams?: () =>
    | Record<string, string>
    | Promise<Record<string, string>>;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx SimpleDB response. */
export class SimpleDbError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: string;

  constructor(message: string, status: number, code: string, body: string) {
    super(message);
    this.name = "SimpleDbError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Metadata attached to every SimpleDB response. */
export interface ResponseMetadata {
  RequestId?: string;
  BoxUsage?: string;
}

/** An attribute name/value pair returned by SimpleDB. */
export interface Attribute {
  Name: string;
  Value: string;
  AlternateNameEncoding?: string;
  AlternateValueEncoding?: string;
}

/** An item with its attributes, as returned by Select. */
export interface Item {
  Name: string;
  AlternateNameEncoding?: string;
  Attributes: Attribute[];
}

/** Attribute supplied to DeleteAttributes / BatchDeleteAttributes. */
export interface DeletableAttribute {
  Name: string;
  Value?: string;
}

/** Item supplied to BatchDeleteAttributes. */
export interface DeletableItem {
  Name: string;
  Attributes?: DeletableAttribute[];
}

/** Attribute supplied to PutAttributes / BatchPutAttributes. */
export interface ReplaceableAttribute {
  Name: string;
  Value: string;
  Replace?: boolean;
}

/** Item supplied to BatchPutAttributes. */
export interface ReplaceableItem {
  Name: string;
  Attributes: ReplaceableAttribute[];
}

/** Conditional update guard accepted by PutAttributes and DeleteAttributes. */
export interface UpdateCondition {
  Name?: string;
  Value?: string;
  Exists?: boolean;
}

/** Result of DomainMetadata. */
export interface DomainMetadataResult extends ResponseMetadata {
  ItemCount?: number;
  ItemNamesSizeBytes?: number;
  AttributeNameCount?: number;
  AttributeNamesSizeBytes?: number;
  AttributeValueCount?: number;
  AttributeValuesSizeBytes?: number;
  Timestamp?: number;
}

/** Result of GetAttributes. */
export interface GetAttributesResult extends ResponseMetadata {
  Attributes: Attribute[];
}

/** Result of ListDomains. */
export interface ListDomainsResult extends ResponseMetadata {
  DomainNames: string[];
  NextToken?: string;
}

/** Result of Select. */
export interface SelectResult extends ResponseMetadata {
  Items: Item[];
  NextToken?: string;
}

/** Result of an operation whose 200 response carries no documented body. */
export interface SimpleDbResult extends ResponseMetadata {
  Raw?: XmlNode | null;
}

/** Parameters of a BatchDeleteAttributes call. */
export interface BatchDeleteAttributesParams {
  DomainName: string;
  Items: DeletableItem[];
}

/** Parameters of a BatchPutAttributes call. */
export interface BatchPutAttributesParams {
  DomainName: string;
  Items: ReplaceableItem[];
}

/** Parameters of a CreateDomain call. */
export interface CreateDomainParams {
  DomainName: string;
}

/** Parameters of a DeleteAttributes call. */
export interface DeleteAttributesParams {
  DomainName: string;
  ItemName: string;
  Attributes?: DeletableAttribute[];
  Expected?: UpdateCondition;
}

/** Parameters of a DeleteDomain call. */
export interface DeleteDomainParams {
  DomainName: string;
}

/** Parameters of a DomainMetadata call. */
export interface DomainMetadataParams {
  DomainName: string;
}

/** Parameters of a GetAttributes call. */
export interface GetAttributesParams {
  DomainName: string;
  ItemName: string;
  AttributeNames?: string[];
  ConsistentRead?: boolean;
}

/** Parameters of a ListDomains call. */
export interface ListDomainsParams {
  MaxNumberOfDomains?: number;
  NextToken?: string;
}

/** Parameters of a PutAttributes call. */
export interface PutAttributesParams {
  DomainName: string;
  ItemName: string;
  Attributes: ReplaceableAttribute[];
  Expected?: UpdateCondition;
}

/** Parameters of a Select call. */
export interface SelectParams {
  SelectExpression: string;
  NextToken?: string;
  ConsistentRead?: boolean;
}

/** Every SimpleDB operation declared by the OpenAPI document. */
export const SDB_ACTIONS = [
  "BatchDeleteAttributes",
  "BatchPutAttributes",
  "CreateDomain",
  "DeleteAttributes",
  "DeleteDomain",
  "DomainMetadata",
  "GetAttributes",
  "ListDomains",
  "PutAttributes",
  "Select",
] as const;

/** Name of one SimpleDB operation. */
export type SdbAction = (typeof SDB_ACTIONS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = SDB_ACTIONS.flatMap((action) => [
  { method: "GET", path: `/#Action=${action}`, operationId: `GET_${action}` },
  { method: "POST", path: `/#Action=${action}`, operationId: `POST_${action}` },
]);

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Query values accepted by the request builder. */
type QueryValues = Record<string, string | undefined>;

/** Method/body pair describing one wire call. */
interface WireCall {
  readonly method: "GET" | "POST";
  readonly body?: string;
}

/** An attribute as sent to SimpleDB. */
interface WireAttribute {
  Name: string;
  Value?: string;
  Replace?: boolean;
}

/** An item as sent to SimpleDB. */
interface WireItem {
  Name: string;
  Attributes?: WireAttribute[];
}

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

function asNumber(value: string): number | undefined {
  if (value.length === 0) {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function asString(value: string): string | undefined {
  return value.length === 0 ? undefined : value;
}

function metadataOf(root: XmlNode | null): ResponseMetadata {
  const out: ResponseMetadata = {};
  const requestId = asString(textOf(root, "RequestId"));
  const boxUsage = asString(textOf(root, "BoxUsage"));
  if (requestId !== undefined) out.RequestId = requestId;
  if (boxUsage !== undefined) out.BoxUsage = boxUsage;
  return out;
}

function parseAttribute(node: XmlNode): Attribute {
  const out: Attribute = { Name: textOf(node, "Name"), Value: textOf(node, "Value") };
  const altName = asString(textOf(node, "AlternateNameEncoding"));
  const altValue = asString(textOf(node, "AlternateValueEncoding"));
  if (altName !== undefined) out.AlternateNameEncoding = altName;
  if (altValue !== undefined) out.AlternateValueEncoding = altValue;
  return out;
}

function parseItem(node: XmlNode): Item {
  const out: Item = {
    Name: textOf(node, "Name"),
    Attributes: findAll(node, "Attribute").map(parseAttribute),
  };
  const altName = asString(textOf(node, "AlternateNameEncoding"));
  if (altName !== undefined) out.AlternateNameEncoding = altName;
  return out;
}

function parseDomainMetadata(text: string): DomainMetadataResult {
  const root = parseXml(text);
  const out: DomainMetadataResult = metadataOf(root);
  const numeric: Array<[keyof DomainMetadataResult, string]> = [
    ["ItemCount", "ItemCount"],
    ["ItemNamesSizeBytes", "ItemNamesSizeBytes"],
    ["AttributeNameCount", "AttributeNameCount"],
    ["AttributeNamesSizeBytes", "AttributeNamesSizeBytes"],
    ["AttributeValueCount", "AttributeValueCount"],
    ["AttributeValuesSizeBytes", "AttributeValuesSizeBytes"],
    ["Timestamp", "Timestamp"],
  ];
  const target = out as Record<string, unknown>;
  for (const [key, element] of numeric) {
    const value = asNumber(textOf(root, element));
    if (value !== undefined) {
      target[key] = value;
    }
  }
  return out;
}

function parseGetAttributes(text: string): GetAttributesResult {
  const root = parseXml(text);
  return { ...metadataOf(root), Attributes: findAll(root, "Attribute").map(parseAttribute) };
}

function parseListDomains(text: string): ListDomainsResult {
  const root = parseXml(text);
  const out: ListDomainsResult = {
    ...metadataOf(root),
    DomainNames: findAll(root, "DomainName").map((node) => node.text),
  };
  const nextToken = asString(textOf(root, "NextToken"));
  if (nextToken !== undefined) out.NextToken = nextToken;
  return out;
}

function parseSelect(text: string): SelectResult {
  const root = parseXml(text);
  const out: SelectResult = { ...metadataOf(root), Items: findAll(root, "Item").map(parseItem) };
  const nextToken = asString(textOf(root, "NextToken"));
  if (nextToken !== undefined) out.NextToken = nextToken;
  return out;
}

function parsePlain(text: string): SimpleDbResult {
  if (text.trim().length === 0) {
    return {};
  }
  const root = parseXml(text);
  return { ...metadataOf(root), Raw: root };
}

function errorCodeOf(root: XmlNode | null): string {
  const error = findFirst(root, "Error");
  const code = error === null ? "" : textOf(error, "Code");
  return code.length > 0 ? code : "UnknownError";
}

/** Writes a scalar query value, skipping undefined ones. */
function putValue(target: QueryValues, key: string, value: string | number | boolean | undefined): void {
  if (value === undefined) {
    return;
  }
  target[key] = String(value);
}

function putCondition(target: QueryValues, condition: UpdateCondition | undefined): void {
  if (condition === undefined) {
    return;
  }
  putValue(target, "Expected.Name", condition.Name);
  putValue(target, "Expected.Value", condition.Value);
  putValue(target, "Expected.Exists", condition.Exists);
}

/** Builds the documented `Item.X.ItemName` / `Item.X.Attribute.Y.*` query keys. */
function putItemList(target: QueryValues, items: WireItem[]): void {
  items.forEach((item, itemIndex) => {
    target[`Item.${itemIndex}.ItemName`] = item.Name;
    (item.Attributes ?? []).forEach((attribute, attrIndex) => {
      const prefix = `Item.${itemIndex}.Attribute.${attrIndex}`;
      target[`${prefix}.Name`] = attribute.Name;
      putValue(target, `${prefix}.Value`, attribute.Value);
      putValue(target, `${prefix}.Replace`, attribute.Replace);
    });
  });
}

/** Builds the documented `Attribute.X.*` query keys. */
function putAttributeList(target: QueryValues, attributes: WireAttribute[]): void {
  attributes.forEach((attribute, index) => {
    const prefix = `Attribute.${index}`;
    target[`${prefix}.Name`] = attribute.Name;
    putValue(target, `${prefix}.Value`, attribute.Value);
    putValue(target, `${prefix}.Replace`, attribute.Replace);
  });
}

/** Renders items into the SimpleDB XML request shape. */
function xmlItems(items: WireItem[]): XmlFields[] {
  return items.map((item) => ({
    ItemName: item.Name,
    Attribute: (item.Attributes ?? []).map((attribute) => ({
      Name: attribute.Name,
      Value: attribute.Value,
      Replace: attribute.Replace,
    })),
  }));
}

/** Renders attributes into the SimpleDB XML request shape. */
function xmlAttributes(attributes: WireAttribute[]): XmlFields[] {
  return attributes.map((attribute) => ({
    Name: attribute.Name,
    Value: attribute.Value,
    Replace: attribute.Replace,
  }));
}

function xmlCondition(condition: UpdateCondition | undefined): XmlFields | undefined {
  if (condition === undefined) {
    return undefined;
  }
  return { Name: condition.Name, Value: condition.Value, Exists: condition.Exists };
}

/**
 * Client for Amazon SimpleDB.
 *
 * Transport concerns (origin locking, header sanitising, timeouts, abort
 * signals and retry with exponential backoff) live in one place so every
 * operation stays a thin, typed wrapper.
 */
export class SimpleDbClient {
  private readonly baseUrl: string;
  private readonly authParams: Record<string, string>;
  private readonly getAuthParams:
    | (() => Record<string, string> | Promise<Record<string, string>>)
    | undefined;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SimpleDbClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://sdb.${region}.amazonaws.com`).replace(/\/+$/, "");
    this.authParams = config.authParams ?? {};
    this.getAuthParams = config.getAuthParams;
    this.defaultHeaders = { Accept: "text/xml, application/xml", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** The base URL this client targets. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** The OpenAPI path of an operation, e.g. `/#Action=Select`. */
  static pathOf(action: SdbAction): string {
    return `/#Action=${action}`;
  }

  private async authQuery(): Promise<QueryValues> {
    const dynamic = this.getAuthParams === undefined ? {} : await this.getAuthParams();
    return { ...this.authParams, ...dynamic };
  }

  private async send<T>(
    action: SdbAction,
    call: WireCall,
    params: QueryValues,
    parse: (text: string) => T,
    options?: RequestOptions
  ): Promise<T> {
    const auth = await this.authQuery();
    const query: QueryValues = { Action: action, Version: API_VERSION, ...auth, ...params };
    const url = this.buildUrl(appendQuery("/", query));
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (call.body !== undefined) {
          headers.set("Content-Type", "text/xml; charset=utf-8");
        }
        const response = await this.fetchImpl(url, {
          method: call.method,
          headers,
          body: call.body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return parse(text);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        const root = text.trim().length === 0 ? null : parseXml(text);
        const code = errorCodeOf(root);
        const detail = root === null ? "" : textOf(root, "Message");
        throw new SimpleDbError(
          `SimpleDB ${action} failed: ${code}${detail.length > 0 ? ` (${detail})` : ""}`,
          response.status,
          code,
          text
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SimpleDbError) {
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

  /** BatchDeleteAttributes via GET query parameters. */
  batchDeleteAttributes(
    params: BatchDeleteAttributesParams,
    options?: RequestOptions
  ): Promise<SimpleDbResult> {
    const query: QueryValues = { DomainName: params.DomainName };
    putItemList(query, params.Items);
    return this.send("BatchDeleteAttributes", { method: "GET" }, query, parsePlain, options);
  }

  /** BatchDeleteAttributes via a POST XML body. */
  batchDeleteAttributesPost(
    params: BatchDeleteAttributesParams,
    options?: RequestOptions
  ): Promise<SimpleDbResult> {
    const body = renderDocument("BatchDeleteAttributesRequest", {
      DomainName: params.DomainName,
      Item: xmlItems(params.Items),
    });
    return this.send("BatchDeleteAttributes", { method: "POST", body }, {}, parsePlain, options);
  }

  /** BatchPutAttributes via GET query parameters. */
  batchPutAttributes(
    params: BatchPutAttributesParams,
    options?: RequestOptions
  ): Promise<SimpleDbResult> {
    const query: QueryValues = { DomainName: params.DomainName };
    putItemList(query, params.Items);
    return this.send("BatchPutAttributes", { method: "GET" }, query, parsePlain, options);
  }

  /** BatchPutAttributes via a POST XML body. */
  batchPutAttributesPost(
    params: BatchPutAttributesParams,
    options?: RequestOptions
  ): Promise<SimpleDbResult> {
    const body = renderDocument("BatchPutAttributesRequest", {
      DomainName: params.DomainName,
      Item: xmlItems(params.Items),
    });
    return this.send("BatchPutAttributes", { method: "POST", body }, {}, parsePlain, options);
  }

  /** CreateDomain via GET query parameters. */
  createDomain(params: CreateDomainParams, options?: RequestOptions): Promise<SimpleDbResult> {
    return this.send(
      "CreateDomain",
      { method: "GET" },
      { DomainName: params.DomainName },
      parsePlain,
      options
    );
  }

  /** CreateDomain via a POST XML body. */
  createDomainPost(params: CreateDomainParams, options?: RequestOptions): Promise<SimpleDbResult> {
    const body = renderDocument("CreateDomainRequest", { DomainName: params.DomainName });
    return this.send("CreateDomain", { method: "POST", body }, {}, parsePlain, options);
  }

  /** DeleteAttributes via GET query parameters. */
  deleteAttributes(
    params: DeleteAttributesParams,
    options?: RequestOptions
  ): Promise<SimpleDbResult> {
    const query: QueryValues = { DomainName: params.DomainName, ItemName: params.ItemName };
    putAttributeList(query, params.Attributes ?? []);
    putCondition(query, params.Expected);
    return this.send("DeleteAttributes", { method: "GET" }, query, parsePlain, options);
  }

  /** DeleteAttributes via a POST XML body. */
  deleteAttributesPost(
    params: DeleteAttributesParams,
    options?: RequestOptions
  ): Promise<SimpleDbResult> {
    const body = renderDocument("DeleteAttributesRequest", {
      DomainName: params.DomainName,
      ItemName: params.ItemName,
      Attribute: xmlAttributes(params.Attributes ?? []),
      Expected: xmlCondition(params.Expected),
    });
    return this.send("DeleteAttributes", { method: "POST", body }, {}, parsePlain, options);
  }

  /** DeleteDomain via GET query parameters. */
  deleteDomain(params: DeleteDomainParams, options?: RequestOptions): Promise<SimpleDbResult> {
    return this.send(
      "DeleteDomain",
      { method: "GET" },
      { DomainName: params.DomainName },
      parsePlain,
      options
    );
  }

  /** DeleteDomain via a POST XML body. */
  deleteDomainPost(params: DeleteDomainParams, options?: RequestOptions): Promise<SimpleDbResult> {
    const body = renderDocument("DeleteDomainRequest", { DomainName: params.DomainName });
    return this.send("DeleteDomain", { method: "POST", body }, {}, parsePlain, options);
  }

  /** DomainMetadata via GET query parameters. */
  domainMetadata(
    params: DomainMetadataParams,
    options?: RequestOptions
  ): Promise<DomainMetadataResult> {
    return this.send(
      "DomainMetadata",
      { method: "GET" },
      { DomainName: params.DomainName },
      parseDomainMetadata,
      options
    );
  }

  /** DomainMetadata via a POST XML body. */
  domainMetadataPost(
    params: DomainMetadataParams,
    options?: RequestOptions
  ): Promise<DomainMetadataResult> {
    const body = renderDocument("DomainMetadataRequest", { DomainName: params.DomainName });
    return this.send("DomainMetadata", { method: "POST", body }, {}, parseDomainMetadata, options);
  }

  /** GetAttributes via GET query parameters. */
  getAttributes(
    params: GetAttributesParams,
    options?: RequestOptions
  ): Promise<GetAttributesResult> {
    const query: QueryValues = { DomainName: params.DomainName, ItemName: params.ItemName };
    (params.AttributeNames ?? []).forEach((name, index) => {
      query[`AttributeName.${index}`] = name;
    });
    putValue(query, "ConsistentRead", params.ConsistentRead);
    return this.send("GetAttributes", { method: "GET" }, query, parseGetAttributes, options);
  }

  /** GetAttributes via a POST XML body. */
  getAttributesPost(
    params: GetAttributesParams,
    options?: RequestOptions
  ): Promise<GetAttributesResult> {
    const body = renderDocument("GetAttributesRequest", {
      DomainName: params.DomainName,
      ItemName: params.ItemName,
      AttributeName: params.AttributeNames ?? [],
      ConsistentRead: params.ConsistentRead,
    });
    return this.send("GetAttributes", { method: "POST", body }, {}, parseGetAttributes, options);
  }

  /** ListDomains via GET query parameters. */
  listDomains(
    params: ListDomainsParams = {},
    options?: RequestOptions
  ): Promise<ListDomainsResult> {
    const query: QueryValues = {};
    putValue(query, "MaxNumberOfDomains", params.MaxNumberOfDomains);
    putValue(query, "NextToken", params.NextToken);
    return this.send("ListDomains", { method: "GET" }, query, parseListDomains, options);
  }

  /** ListDomains via a POST XML body. */
  listDomainsPost(
    params: ListDomainsParams = {},
    options?: RequestOptions
  ): Promise<ListDomainsResult> {
    const body = renderDocument("ListDomainsRequest", {
      MaxNumberOfDomains: params.MaxNumberOfDomains,
      NextToken: params.NextToken,
    });
    return this.send("ListDomains", { method: "POST", body }, {}, parseListDomains, options);
  }

  /** PutAttributes via GET query parameters. */
  putAttributes(params: PutAttributesParams, options?: RequestOptions): Promise<SimpleDbResult> {
    const query: QueryValues = { DomainName: params.DomainName, ItemName: params.ItemName };
    putAttributeList(query, params.Attributes);
    putCondition(query, params.Expected);
    return this.send("PutAttributes", { method: "GET" }, query, parsePlain, options);
  }

  /** PutAttributes via a POST XML body. */
  putAttributesPost(
    params: PutAttributesParams,
    options?: RequestOptions
  ): Promise<SimpleDbResult> {
    const body = renderDocument("PutAttributesRequest", {
      DomainName: params.DomainName,
      ItemName: params.ItemName,
      Attribute: xmlAttributes(params.Attributes),
      Expected: xmlCondition(params.Expected),
    });
    return this.send("PutAttributes", { method: "POST", body }, {}, parsePlain, options);
  }

  /** Select via GET query parameters. */
  select(params: SelectParams, options?: RequestOptions): Promise<SelectResult> {
    const query: QueryValues = { SelectExpression: params.SelectExpression };
    putValue(query, "NextToken", params.NextToken);
    putValue(query, "ConsistentRead", params.ConsistentRead);
    return this.send("Select", { method: "GET" }, query, parseSelect, options);
  }

  /** Select via a POST XML body. */
  selectPost(params: SelectParams, options?: RequestOptions): Promise<SelectResult> {
    const body = renderDocument("SelectRequest", {
      SelectExpression: params.SelectExpression,
      NextToken: params.NextToken,
      ConsistentRead: params.ConsistentRead,
    });
    return this.send("Select", { method: "POST", body }, {}, parseSelect, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SimpleDbClientConfig = {}): SimpleDbClient {
  return new SimpleDbClient(config);
}
