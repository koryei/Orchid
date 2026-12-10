/**
 * Zero-dependency TypeScript SDK for AWS CodeStar connections (2019-12-01).
 *
 * The API is AWS JSON 1.1: every operation is a `POST` to the service root with
 * the operation selected by the `X-Amz-Target` header. Only Web Standards are
 * used: `fetch`, `URL`, `URLSearchParams`, `Headers` and `AbortController`.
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

/** Configuration for {@link CodeStarConnectionsClient}. */
export interface CodeStarConnectionsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class CodeStarConnectionsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "CodeStarConnectionsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://codestar-connections.${DEFAULT_REGION}.amazonaws.com`;

/** Prefix shared by every `X-Amz-Target` value of this service. */
export const SERVICE_TARGET_PREFIX =
  "com.amazonaws.codestar.connections.CodeStar_connections_20191201";

/** The `X-Amz-Target` header value for `operationId`. */
export function targetFor(operationId: string): string {
  return `${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** The OpenAPI path that selects `operationId`. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${targetFor(operationId)}`;
}

/** Every operation of the AWS CodeStar connections API. */
export const OPERATIONS = [
  "CreateConnection",
  "CreateHost",
  "DeleteConnection",
  "DeleteHost",
  "GetConnection",
  "GetHost",
  "ListConnections",
  "ListHosts",
  "ListTagsForResource",
  "TagResource",
  "UntagResource",
  "UpdateHost",
] as const;

/** Identifier of one API operation. */
export type OperationId = (typeof OPERATIONS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATIONS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = EndpointSpec;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Third-party provider types supported by connections. */
export type ProviderType = "Bitbucket" | "GitHub" | "GitHubEnterpriseServer" | "GitLab";
/** Lifecycle status of a connection. */
export type ConnectionStatus = "PENDING" | "AVAILABLE" | "ERROR";
/** Amazon Resource Name of a connection. */
export type ConnectionArn = string;
/** Amazon Resource Name of a host. */
export type HostArn = string;
/** Amazon Resource Name of any CodeStar connections resource. */
export type AmazonResourceName = string;
/** Name of a connection. */
export type ConnectionName = string;
/** Name of a host. */
export type HostName = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results per page (0-100). */
export type MaxResults = number;
/** Status of a host. */
export type HostStatus = string;
/** Key of a tag. */
export type TagKey = string;
/** Value of a tag. */
export type TagValue = string;

/** A key-value pair used to manage a resource. */
export interface Tag {
  Key: TagKey;
  Value: TagValue;
}

/** The VPC configuration provisioned for a host. */
export interface VpcConfiguration {
  VpcId: string;
  SubnetIds: string[];
  SecurityGroupIds: string[];
  TlsCertificate?: string;
}

/** A resource used to connect third-party source providers with AWS services. */
export interface Connection {
  ConnectionName?: ConnectionName;
  ConnectionArn?: ConnectionArn;
  ProviderType?: ProviderType;
  OwnerAccountId?: string;
  ConnectionStatus?: ConnectionStatus;
  HostArn?: HostArn;
}

/** Infrastructure where a third-party provider is installed. */
export interface Host {
  Name?: HostName;
  HostArn?: HostArn;
  ProviderType?: ProviderType;
  ProviderEndpoint?: string;
  VpcConfiguration?: VpcConfiguration;
  Status?: HostStatus;
  StatusMessage?: string;
}

export interface CreateConnectionInput extends JsonObject {
  ProviderType?: ProviderType;
  ConnectionName: ConnectionName;
  Tags?: Tag[];
  HostArn?: HostArn;
}

export interface CreateConnectionOutput extends JsonObject {
  ConnectionArn: ConnectionArn;
  Tags?: Tag[];
}

export interface CreateHostInput extends JsonObject {
  Name: HostName;
  ProviderType: ProviderType;
  ProviderEndpoint: string;
  VpcConfiguration?: VpcConfiguration;
  Tags?: Tag[];
}

export interface CreateHostOutput extends JsonObject {
  HostArn?: HostArn;
  Tags?: Tag[];
}

export interface DeleteConnectionInput extends JsonObject {
  ConnectionArn: ConnectionArn;
}

export type DeleteConnectionOutput = JsonObject;

export interface DeleteHostInput extends JsonObject {
  HostArn: HostArn;
}

export type DeleteHostOutput = JsonObject;

export interface GetConnectionInput extends JsonObject {
  ConnectionArn: ConnectionArn;
}

export interface GetConnectionOutput extends JsonObject {
  Connection?: Connection;
}

export interface GetHostInput extends JsonObject {
  HostArn: HostArn;
}

export interface GetHostOutput extends JsonObject {
  Name?: HostName;
  Status?: HostStatus;
  ProviderType?: ProviderType;
  ProviderEndpoint?: string;
  VpcConfiguration?: VpcConfiguration;
}

export interface ListConnectionsInput extends JsonObject {
  ProviderTypeFilter?: ProviderType;
  HostArnFilter?: HostArn;
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListConnectionsOutput extends JsonObject {
  Connections?: Connection[];
  NextToken?: NextToken;
}

export interface ListHostsInput extends JsonObject {
  MaxResults?: MaxResults;
  NextToken?: NextToken;
}

export interface ListHostsOutput extends JsonObject {
  Hosts?: Host[];
  NextToken?: NextToken;
}

export interface ListTagsForResourceInput extends JsonObject {
  ResourceArn: AmazonResourceName;
}

export interface ListTagsForResourceOutput extends JsonObject {
  Tags?: Tag[];
}

export interface TagResourceInput extends JsonObject {
  ResourceArn: AmazonResourceName;
  Tags: Tag[];
}

export type TagResourceOutput = JsonObject;

export interface UntagResourceInput extends JsonObject {
  ResourceArn: AmazonResourceName;
  TagKeys: TagKey[];
}

export type UntagResourceOutput = JsonObject;

export interface UpdateHostInput extends JsonObject {
  HostArn: HostArn;
  ProviderEndpoint?: string;
  VpcConfiguration?: VpcConfiguration;
}

export type UpdateHostOutput = JsonObject;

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

/**
 * Client for AWS CodeStar connections.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place, so each endpoint method stays a thin typed
 * wrapper around {@link CodeStarConnectionsClient.invoke}.
 */
export class CodeStarConnectionsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: CodeStarConnectionsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://codestar-connections.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /**
   * Executes one JSON 1.1 operation: `POST /` with the `X-Amz-Target` header
   * naming the operation, retrying throttling and server errors.
   */
  async invoke<T>(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const url = appendQuery(this.buildUrl("/"), query ?? {});
    const target = targetFor(operationId);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        } else {
          external.addEventListener("abort", onAbort);
        }
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", target);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new CodeStarConnectionsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof CodeStarConnectionsApiError) {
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

  /** Creates a connection that other AWS services can use to reach a repository. */
  createConnection(
    body: CreateConnectionInput,
    options?: RequestOptions
  ): Promise<CreateConnectionOutput> {
    return this.invoke<CreateConnectionOutput>("CreateConnection", body, options);
  }

  /** Creates a host representing the infrastructure where a provider is installed. */
  createHost(body: CreateHostInput, options?: RequestOptions): Promise<CreateHostOutput> {
    return this.invoke<CreateHostOutput>("CreateHost", body, options);
  }

  /** Deletes the specified connection. */
  deleteConnection(
    body: DeleteConnectionInput,
    options?: RequestOptions
  ): Promise<DeleteConnectionOutput> {
    return this.invoke<DeleteConnectionOutput>("DeleteConnection", body, options);
  }

  /** Deletes the specified host after all of its connections are deleted. */
  deleteHost(body: DeleteHostInput, options?: RequestOptions): Promise<DeleteHostOutput> {
    return this.invoke<DeleteHostOutput>("DeleteHost", body, options);
  }

  /** Returns the connection ARN and details such as status, owner and provider type. */
  getConnection(body: GetConnectionInput, options?: RequestOptions): Promise<GetConnectionOutput> {
    return this.invoke<GetConnectionOutput>("GetConnection", body, options);
  }

  /** Returns the host ARN and details such as status, provider type and endpoint. */
  getHost(body: GetHostInput, options?: RequestOptions): Promise<GetHostOutput> {
    return this.invoke<GetHostOutput>("GetHost", body, options);
  }

  /** Lists the connections associated with the account. */
  listConnections(
    body: ListConnectionsInput = {},
    options?: RequestOptions
  ): Promise<ListConnectionsOutput> {
    const query = { MaxResults: body.MaxResults, NextToken: body.NextToken };
    return this.invoke<ListConnectionsOutput>("ListConnections", body, options, query);
  }

  /** Lists the hosts associated with the account. */
  listHosts(body: ListHostsInput = {}, options?: RequestOptions): Promise<ListHostsOutput> {
    const query = { MaxResults: body.MaxResults, NextToken: body.NextToken };
    return this.invoke<ListHostsOutput>("ListHosts", body, options, query);
  }

  /** Gets the tags for the specified resource ARN. */
  listTagsForResource(
    body: ListTagsForResourceInput,
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.invoke<ListTagsForResourceOutput>("ListTagsForResource", body, options);
  }

  /** Adds to or modifies the tags of the given resource. */
  tagResource(body: TagResourceInput, options?: RequestOptions): Promise<TagResourceOutput> {
    return this.invoke<TagResourceOutput>("TagResource", body, options);
  }

  /** Removes tags from an AWS resource. */
  untagResource(body: UntagResourceInput, options?: RequestOptions): Promise<UntagResourceOutput> {
    return this.invoke<UntagResourceOutput>("UntagResource", body, options);
  }

  /** Updates a specified host with the provided configurations. */
  updateHost(body: UpdateHostInput, options?: RequestOptions): Promise<UpdateHostOutput> {
    return this.invoke<UpdateHostOutput>("UpdateHost", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: CodeStarConnectionsClientConfig = {}): CodeStarConnectionsClient {
  return new CodeStarConnectionsClient(config);
}
