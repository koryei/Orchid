/**
 * Zero-dependency TypeScript client for the Amazon S3 REST API (2006-03-01).
 * Built exclusively on Web Standards: fetch, URL, Headers and AbortController.
 */

export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
}

const ENDPOINTS = [
  ["GET", "/{Bucket}/{Key}#uploadId", "ListParts"],
  ["POST", "/{Bucket}/{Key}#uploadId", "CompleteMultipartUpload"],
  ["DELETE", "/{Bucket}/{Key}#uploadId", "AbortMultipartUpload"],
  ["PUT", "/{Bucket}/{Key}#x-amz-copy-source", "CopyObject"],
  ["GET", "/{Bucket}", "ListObjects"],
  ["PUT", "/{Bucket}", "CreateBucket"],
  ["DELETE", "/{Bucket}", "DeleteBucket"],
  ["HEAD", "/{Bucket}", "HeadBucket"],
  ["POST", "/{Bucket}/{Key}#uploads", "CreateMultipartUpload"],
  ["GET", "/{Bucket}#analytics&id", "GetBucketAnalyticsConfiguration"],
  ["PUT", "/{Bucket}#analytics&id", "PutBucketAnalyticsConfiguration"],
  ["DELETE", "/{Bucket}#analytics&id", "DeleteBucketAnalyticsConfiguration"],
  ["GET", "/{Bucket}#cors", "GetBucketCors"],
  ["PUT", "/{Bucket}#cors", "PutBucketCors"],
  ["DELETE", "/{Bucket}#cors", "DeleteBucketCors"],
  ["GET", "/{Bucket}#encryption", "GetBucketEncryption"],
  ["PUT", "/{Bucket}#encryption", "PutBucketEncryption"],
  ["DELETE", "/{Bucket}#encryption", "DeleteBucketEncryption"],
  ["GET", "/{Bucket}#intelligent-tiering&id", "GetBucketIntelligentTieringConfiguration"],
  ["PUT", "/{Bucket}#intelligent-tiering&id", "PutBucketIntelligentTieringConfiguration"],
  ["DELETE", "/{Bucket}#intelligent-tiering&id", "DeleteBucketIntelligentTieringConfiguration"],
  ["GET", "/{Bucket}#inventory&id", "GetBucketInventoryConfiguration"],
  ["PUT", "/{Bucket}#inventory&id", "PutBucketInventoryConfiguration"],
  ["DELETE", "/{Bucket}#inventory&id", "DeleteBucketInventoryConfiguration"],
  ["GET", "/{Bucket}#lifecycle", "GetBucketLifecycleConfiguration"],
  ["PUT", "/{Bucket}#lifecycle", "PutBucketLifecycleConfiguration"],
  ["DELETE", "/{Bucket}#lifecycle", "DeleteBucketLifecycle"],
  ["GET", "/{Bucket}#metrics&id", "GetBucketMetricsConfiguration"],
  ["PUT", "/{Bucket}#metrics&id", "PutBucketMetricsConfiguration"],
  ["DELETE", "/{Bucket}#metrics&id", "DeleteBucketMetricsConfiguration"],
  ["GET", "/{Bucket}#ownershipControls", "GetBucketOwnershipControls"],
  ["PUT", "/{Bucket}#ownershipControls", "PutBucketOwnershipControls"],
  ["DELETE", "/{Bucket}#ownershipControls", "DeleteBucketOwnershipControls"],
  ["GET", "/{Bucket}#policy", "GetBucketPolicy"],
  ["PUT", "/{Bucket}#policy", "PutBucketPolicy"],
  ["DELETE", "/{Bucket}#policy", "DeleteBucketPolicy"],
  ["GET", "/{Bucket}#replication", "GetBucketReplication"],
  ["PUT", "/{Bucket}#replication", "PutBucketReplication"],
  ["DELETE", "/{Bucket}#replication", "DeleteBucketReplication"],
  ["GET", "/{Bucket}#tagging", "GetBucketTagging"],
  ["PUT", "/{Bucket}#tagging", "PutBucketTagging"],
  ["DELETE", "/{Bucket}#tagging", "DeleteBucketTagging"],
  ["GET", "/{Bucket}#website", "GetBucketWebsite"],
  ["PUT", "/{Bucket}#website", "PutBucketWebsite"],
  ["DELETE", "/{Bucket}#website", "DeleteBucketWebsite"],
  ["GET", "/{Bucket}/{Key}", "GetObject"],
  ["PUT", "/{Bucket}/{Key}", "PutObject"],
  ["DELETE", "/{Bucket}/{Key}", "DeleteObject"],
  ["HEAD", "/{Bucket}/{Key}", "HeadObject"],
  ["GET", "/{Bucket}/{Key}#tagging", "GetObjectTagging"],
  ["PUT", "/{Bucket}/{Key}#tagging", "PutObjectTagging"],
  ["DELETE", "/{Bucket}/{Key}#tagging", "DeleteObjectTagging"],
  ["POST", "/{Bucket}#delete", "DeleteObjects"],
  ["GET", "/{Bucket}#publicAccessBlock", "GetPublicAccessBlock"],
  ["PUT", "/{Bucket}#publicAccessBlock", "PutPublicAccessBlock"],
  ["DELETE", "/{Bucket}#publicAccessBlock", "DeletePublicAccessBlock"],
  ["GET", "/{Bucket}#accelerate", "GetBucketAccelerateConfiguration"],
  ["PUT", "/{Bucket}#accelerate", "PutBucketAccelerateConfiguration"],
  ["GET", "/{Bucket}#acl", "GetBucketAcl"],
  ["PUT", "/{Bucket}#acl", "PutBucketAcl"],
  ["GET", "/{Bucket}#lifecycle&deprecated!", "GetBucketLifecycle"],
  ["PUT", "/{Bucket}#lifecycle&deprecated!", "PutBucketLifecycle"],
  ["GET", "/{Bucket}#location", "GetBucketLocation"],
  ["GET", "/{Bucket}#logging", "GetBucketLogging"],
  ["PUT", "/{Bucket}#logging", "PutBucketLogging"],
  ["GET", "/{Bucket}#notification", "GetBucketNotificationConfiguration"],
  ["PUT", "/{Bucket}#notification", "PutBucketNotificationConfiguration"],
  ["GET", "/{Bucket}#notification&deprecated!", "GetBucketNotification"],
  ["PUT", "/{Bucket}#notification&deprecated!", "PutBucketNotification"],
  ["GET", "/{Bucket}#policyStatus", "GetBucketPolicyStatus"],
  ["GET", "/{Bucket}#requestPayment", "GetBucketRequestPayment"],
  ["PUT", "/{Bucket}#requestPayment", "PutBucketRequestPayment"],
  ["GET", "/{Bucket}#versioning", "GetBucketVersioning"],
  ["PUT", "/{Bucket}#versioning", "PutBucketVersioning"],
  ["GET", "/{Bucket}/{Key}#acl", "GetObjectAcl"],
  ["PUT", "/{Bucket}/{Key}#acl", "PutObjectAcl"],
  ["GET", "/{Bucket}/{Key}#attributes&x-amz-object-attributes", "GetObjectAttributes"],
  ["GET", "/{Bucket}/{Key}#legal-hold", "GetObjectLegalHold"],
  ["PUT", "/{Bucket}/{Key}#legal-hold", "PutObjectLegalHold"],
  ["GET", "/{Bucket}#object-lock", "GetObjectLockConfiguration"],
  ["PUT", "/{Bucket}#object-lock", "PutObjectLockConfiguration"],
  ["GET", "/{Bucket}/{Key}#retention", "GetObjectRetention"],
  ["PUT", "/{Bucket}/{Key}#retention", "PutObjectRetention"],
  ["GET", "/{Bucket}/{Key}#torrent", "GetObjectTorrent"],
  ["GET", "/{Bucket}#analytics", "ListBucketAnalyticsConfigurations"],
  ["GET", "/{Bucket}#intelligent-tiering", "ListBucketIntelligentTieringConfigurations"],
  ["GET", "/{Bucket}#inventory", "ListBucketInventoryConfigurations"],
  ["GET", "/{Bucket}#metrics", "ListBucketMetricsConfigurations"],
  ["GET", "/", "ListBuckets"],
  ["GET", "/{Bucket}#uploads", "ListMultipartUploads"],
  ["GET", "/{Bucket}#versions", "ListObjectVersions"],
  ["GET", "/{Bucket}#list-type=2", "ListObjectsV2"],
  ["POST", "/{Bucket}/{Key}#restore", "RestoreObject"],
  ["POST", "/{Bucket}/{Key}#select&select-type=2", "SelectObjectContent"],
  ["PUT", "/{Bucket}/{Key}#partNumber&uploadId", "UploadPart"],
  ["PUT", "/{Bucket}/{Key}#x-amz-copy-source&partNumber&uploadId", "UploadPartCopy"],
  ["POST", "/WriteGetObjectResponse#x-amz-request-route&x-amz-request-token", "WriteGetObjectResponse"],
] as const;

/** Full manifest of every (method, path) operation defined by the S3 OpenAPI document. */
export const SDK_ENDPOINTS: Endpoint[] = ENDPOINTS.map(([method, path, operationId]) => ({ method, path, operationId }));

export type OperationId = (typeof ENDPOINTS)[number][2];
export type HttpMethod = (typeof ENDPOINTS)[number][0];
export type OperationFor<M extends HttpMethod> = Extract<(typeof ENDPOINTS)[number], readonly [M, string, string]>[2];

/** S3 subresource members that are transported as request headers, not query params. */
export const HEADER_SUBRESOURCES: ReadonlySet<string> = new Set([
  "x-amz-copy-source",
  "x-amz-object-attributes",
  "x-amz-request-route",
  "x-amz-request-token",
]);

export const DEFAULT_BASE_URL = "https://s3.amazonaws.com";

export interface SDKConfig {
  baseUrl?: string;
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export interface S3Response {
  operationId: string;
  method: string;
  path: string;
  url: string;
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  body: string;
}

export class S3Error extends Error {
  readonly status: number;
  readonly body: string;
  readonly operationId: string;

  constructor(status: number, body: string, operationId: string) {
    super(`S3 request ${operationId} failed with status ${status}`);
    this.name = "S3Error";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

export function splitPath(path: string): { template: string; fragment: string } {
  const index = path.indexOf("#");
  if (index < 0) return { template: path, fragment: "" };
  return { template: path.slice(0, index), fragment: path.slice(index + 1) };
}

export function pathParamNames(path: string): string[] {
  const { template } = splitPath(path);
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}

export interface Subresource {
  name: string;
  value: string;
  header: boolean;
}

export function subresources(path: string): Subresource[] {
  const { fragment } = splitPath(path);
  if (!fragment) return [];
  return fragment.split("&").map((token) => {
    const eq = token.indexOf("=");
    const name = eq < 0 ? token : token.slice(0, eq);
    const value = eq < 0 ? "" : token.slice(eq + 1);
    return { name, value, header: HEADER_SUBRESOURCES.has(name) };
  });
}

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, pathParams: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) throw new Error(`Missing path parameter: ${name}`);
    return encodePathValue(String(value));
  });
}

export function buildUrl(baseUrl: string, endpoint: Endpoint, options: RequestOptions = {}): URL {
  const { template } = splitPath(endpoint.path);
  const filled = buildPath(template, options.pathParams ?? {});
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const url = new URL(filled.startsWith("/") ? filled : `/${filled}`, base);
  const parts: string[] = [];
  for (const member of subresources(endpoint.path)) {
    if (member.header) continue;
    parts.push(
      member.value === ""
        ? encodeURIComponent(member.name)
        : `${encodeURIComponent(member.name)}=${encodeURIComponent(member.value)}`
    );
  }
  for (const [name, value] of Object.entries(options.query ?? {})) {
    if (value === undefined) continue;
    parts.push(`${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`);
  }
  url.search = parts.length > 0 ? parts.join("&") : "";
  return url;
}

export class S3Client {
  readonly baseUrl: string;
  readonly headers: Record<string, string>;
  readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SDKConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = config.headers ?? {};
    this.timeoutMs = config.timeoutMs ?? 0;
    this.fetchImpl = config.fetch ?? fetch;
  }

  endpoint(operationId: OperationId): Endpoint {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) throw new Error(`Unknown operation: ${operationId}`);
    return found;
  }

  url(operationId: OperationId, options: RequestOptions = {}): URL {
    return buildUrl(this.baseUrl, this.endpoint(operationId), options);
  }

  async requestEndpoint(endpoint: Endpoint, options: RequestOptions = {}): Promise<Response> {
    const url = buildUrl(this.baseUrl, endpoint, options);
    const headers = new Headers({ ...this.headers, ...(options.headers ?? {}) });
    const init: RequestInit = { method: endpoint.method, headers };
    if (options.body !== undefined) init.body = options.body;
    const signal = options.signal ?? (this.timeoutMs > 0 ? AbortSignal.timeout(this.timeoutMs) : undefined);
    if (signal) init.signal = signal;
    return this.fetchImpl(url, init);
  }

  async callEndpoint(endpoint: Endpoint, options: RequestOptions = {}): Promise<S3Response> {
    const url = buildUrl(this.baseUrl, endpoint, options);
    const response = await this.requestEndpoint(endpoint, options);
    const body = await response.text();
    return {
      operationId: endpoint.operationId,
      method: endpoint.method,
      path: endpoint.path,
      url: url.toString(),
      status: response.status,
      ok: response.ok,
      headers: Object.fromEntries(response.headers),
      body,
    };
  }

  request(operationId: OperationId, options: RequestOptions = {}): Promise<Response> {
    return this.requestEndpoint(this.endpoint(operationId), options);
  }

  call(operationId: OperationId, options: RequestOptions = {}): Promise<S3Response> {
    return this.callEndpoint(this.endpoint(operationId), options);
  }

  async callOrThrow(operationId: OperationId, options: RequestOptions = {}): Promise<S3Response> {
    const result = await this.call(operationId, options);
    if (!result.ok) throw new S3Error(result.status, result.body, operationId);
    return result;
  }

  get(operationId: OperationFor<"GET">, options: RequestOptions = {}): Promise<S3Response> {
    return this.call(operationId, options);
  }

  put(operationId: OperationFor<"PUT">, options: RequestOptions = {}): Promise<S3Response> {
    return this.call(operationId, options);
  }

  post(operationId: OperationFor<"POST">, options: RequestOptions = {}): Promise<S3Response> {
    return this.call(operationId, options);
  }

  del(operationId: OperationFor<"DELETE">, options: RequestOptions = {}): Promise<S3Response> {
    return this.call(operationId, options);
  }

  head(operationId: OperationFor<"HEAD">, options: RequestOptions = {}): Promise<S3Response> {
    return this.call(operationId, options);
  }
}

export function createClient(config: SDKConfig = {}): S3Client {
  return new S3Client(config);
}
