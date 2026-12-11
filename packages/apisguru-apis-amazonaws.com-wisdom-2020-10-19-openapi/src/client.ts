/**
 * Zero-dependency TypeScript SDK for Amazon Connect Wisdom
 * (`apisguru-apis-amazonaws.com-wisdom-2020-10-19-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  UnsafeInputError,
  redactSecrets,
  safeHeaderName,
  safeHeaderValue,
  safeJsonPayload,
  safeOrigin,
  safePathParam,
} from "./harden";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/assistants", operationId: "CreateAssistant" },
  { method: "GET", path: "/assistants", operationId: "ListAssistants" },
  {
    method: "POST",
    path: "/assistants/{assistantId}/associations",
    operationId: "CreateAssistantAssociation",
  },
  {
    method: "GET",
    path: "/assistants/{assistantId}/associations",
    operationId: "ListAssistantAssociations",
  },
  {
    method: "POST",
    path: "/knowledgeBases/{knowledgeBaseId}/contents",
    operationId: "CreateContent",
  },
  {
    method: "GET",
    path: "/knowledgeBases/{knowledgeBaseId}/contents",
    operationId: "ListContents",
  },
  { method: "POST", path: "/knowledgeBases", operationId: "CreateKnowledgeBase" },
  { method: "GET", path: "/knowledgeBases", operationId: "ListKnowledgeBases" },
  { method: "POST", path: "/assistants/{assistantId}/sessions", operationId: "CreateSession" },
  { method: "DELETE", path: "/assistants/{assistantId}", operationId: "DeleteAssistant" },
  { method: "GET", path: "/assistants/{assistantId}", operationId: "GetAssistant" },
  {
    method: "DELETE",
    path: "/assistants/{assistantId}/associations/{assistantAssociationId}",
    operationId: "DeleteAssistantAssociation",
  },
  {
    method: "GET",
    path: "/assistants/{assistantId}/associations/{assistantAssociationId}",
    operationId: "GetAssistantAssociation",
  },
  {
    method: "DELETE",
    path: "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}",
    operationId: "DeleteContent",
  },
  {
    method: "GET",
    path: "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}",
    operationId: "GetContent",
  },
  {
    method: "POST",
    path: "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}",
    operationId: "UpdateContent",
  },
  { method: "DELETE", path: "/knowledgeBases/{knowledgeBaseId}", operationId: "DeleteKnowledgeBase" },
  { method: "GET", path: "/knowledgeBases/{knowledgeBaseId}", operationId: "GetKnowledgeBase" },
  {
    method: "GET",
    path: "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}/summary",
    operationId: "GetContentSummary",
  },
  {
    method: "GET",
    path: "/assistants/{assistantId}/sessions/{sessionId}/recommendations",
    operationId: "GetRecommendations",
  },
  {
    method: "GET",
    path: "/assistants/{assistantId}/sessions/{sessionId}",
    operationId: "GetSession",
  },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  {
    method: "POST",
    path: "/assistants/{assistantId}/sessions/{sessionId}/recommendations/notify",
    operationId: "NotifyRecommendationsReceived",
  },
  { method: "POST", path: "/assistants/{assistantId}/query", operationId: "QueryAssistant" },
  {
    method: "DELETE",
    path: "/knowledgeBases/{knowledgeBaseId}/templateUri",
    operationId: "RemoveKnowledgeBaseTemplateUri",
  },
  {
    method: "POST",
    path: "/knowledgeBases/{knowledgeBaseId}/templateUri",
    operationId: "UpdateKnowledgeBaseTemplateUri",
  },
  {
    method: "POST",
    path: "/knowledgeBases/{knowledgeBaseId}/search",
    operationId: "SearchContent",
  },
  {
    method: "POST",
    path: "/assistants/{assistantId}/searchSessions",
    operationId: "SearchSessions",
  },
  {
    method: "POST",
    path: "/knowledgeBases/{knowledgeBaseId}/upload",
    operationId: "StartContentUpload",
  },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Value accepted inside a URL path template. */
export type PathParam = string | number;

/** Tags used to organize, track, or control access for a resource. */
export type Tags = Readonly<Record<string, string>>;

/** Lifecycle status of an assistant, knowledge base or content resource. */
export type ResourceStatus =
  | "CREATE_IN_PROGRESS"
  | "CREATE_FAILED"
  | "ACTIVE"
  | "DELETE_IN_PROGRESS"
  | "DELETE_FAILED"
  | "DELETED"
  | "UPDATE_FAILED";

/** The type of a knowledge base. */
export type KnowledgeBaseType = "EXTERNAL" | "CUSTOM";

/** The type of an assistant association. */
export type AssociationType = "KNOWLEDGE_BASE";

/** The KMS key used for encryption. */
export interface ServerSideEncryptionConfiguration {
  readonly kmsKeyId?: string;
}

/** Information about how to render the content. */
export interface RenderingConfiguration {
  readonly templateUri?: string;
}

/** Configuration information for Amazon AppIntegrations to ingest content. */
export interface AppIntegrationsConfiguration {
  readonly appIntegrationArn: string;
  readonly objectFields?: readonly string[];
}

/** Configuration information about the external data source. */
export interface SourceConfiguration {
  readonly appIntegrations?: AppIntegrationsConfiguration;
}

/** Information about the assistant. */
export interface Assistant {
  readonly assistantArn?: string;
  readonly assistantId?: string;
  readonly name?: string;
  readonly description?: string;
  readonly status?: ResourceStatus;
  readonly type?: string;
  readonly tags?: Tags;
  readonly serverSideEncryptionConfiguration?: ServerSideEncryptionConfiguration;
  readonly integrationConfiguration?: { readonly topicIntegrationArn?: string };
}

/** Information about the assistant association. */
export interface AssistantAssociation {
  readonly assistantArn?: string;
  readonly assistantAssociationArn?: string;
  readonly assistantAssociationId?: string;
  readonly assistantId?: string;
  readonly associationData?: { readonly knowledgeBaseAssociation?: KnowledgeBaseAssociation };
  readonly associationType?: AssociationType;
  readonly tags?: Tags;
}

/** Association information about the knowledge base. */
export interface KnowledgeBaseAssociation {
  readonly knowledgeBaseArn?: string;
  readonly knowledgeBaseId?: string;
}

/** Information about the knowledge base. */
export interface KnowledgeBase {
  readonly knowledgeBaseArn?: string;
  readonly knowledgeBaseId?: string;
  readonly knowledgeBaseType?: KnowledgeBaseType;
  readonly name?: string;
  readonly description?: string;
  readonly status?: ResourceStatus;
  readonly lastContentModificationTime?: string;
  readonly tags?: Tags;
  readonly renderingConfiguration?: RenderingConfiguration;
  readonly serverSideEncryptionConfiguration?: ServerSideEncryptionConfiguration;
  readonly sourceConfiguration?: SourceConfiguration;
}

/** Information about the content. */
export interface Content {
  readonly contentArn?: string;
  readonly contentId?: string;
  readonly contentType?: string;
  readonly knowledgeBaseArn?: string;
  readonly knowledgeBaseId?: string;
  readonly name?: string;
  readonly title?: string;
  readonly revisionId?: string;
  readonly status?: ResourceStatus;
  readonly metadata?: Readonly<Record<string, string>>;
  readonly tags?: Tags;
  readonly linkOutUri?: string;
  readonly url?: string;
  readonly urlExpiry?: string;
}

/** Summary information about the content. */
export interface ContentSummary {
  readonly contentArn?: string;
  readonly contentId?: string;
  readonly contentType?: string;
  readonly knowledgeBaseArn?: string;
  readonly knowledgeBaseId?: string;
  readonly name?: string;
  readonly title?: string;
  readonly revisionId?: string;
  readonly status?: ResourceStatus;
  readonly metadata?: Readonly<Record<string, string>>;
  readonly tags?: Tags;
}

/** Information about the session. */
export interface Session {
  readonly sessionArn?: string;
  readonly sessionId?: string;
  readonly name?: string;
  readonly description?: string;
  readonly tags?: Tags;
  readonly integrationConfiguration?: { readonly topicIntegrationArn?: string };
}

/** Summary information about the session. */
export interface SessionSummary {
  readonly assistantArn?: string;
  readonly assistantId?: string;
  readonly sessionArn?: string;
  readonly sessionId?: string;
}

/** The text of the document with optional highlights. */
export interface DocumentText {
  readonly text?: string;
  readonly highlights?: readonly { readonly beginOffsetInclusive?: number; readonly endOffsetExclusive?: number }[];
}

/** The document returned by a search or recommendation. */
export interface Document {
  readonly contentReference?: {
    readonly contentArn?: string;
    readonly contentId?: string;
    readonly knowledgeBaseArn?: string;
    readonly knowledgeBaseId?: string;
  };
  readonly title?: DocumentText;
  readonly excerpt?: DocumentText;
}

/** Information about a recommendation. */
export interface Recommendation {
  readonly recommendationId: string;
  readonly document: Document;
  readonly relevanceLevel?: "HIGH" | "MEDIUM" | "LOW";
  readonly relevanceScore?: number;
  readonly type?: "KNOWLEDGE_CONTENT";
}

/** A search filter. */
export interface Filter {
  readonly field: "NAME";
  readonly operator: "EQUALS";
  readonly value: string;
}

/** The search expression. */
export interface SearchExpression {
  readonly filters?: readonly Filter[];
}

/** Information about a query result. */
export interface ResultData {
  readonly resultId: string;
  readonly document: Document;
  readonly relevanceScore?: number;
}

/** Pagination options shared by the list operations. */
export interface Pagination {
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/** Constructor options for {@link WisdomClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://wisdom.{region}.amazonaws.com`. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request (for example cached SigV4 headers). */
  readonly headers?: Readonly<Record<string, string>>;
  /**
   * Optional hook returning a fresh `Authorization` header.
   * Concurrent callers share a single in-flight refresh (single-flight auth),
   * so a token rotation never stampedes the identity provider.
   */
  readonly getAuthHeader?: () => string | undefined | Promise<string | undefined>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 401/429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Upper bound applied to a server-provided `Retry-After` delay (default 2000). */
  readonly maxRetryAfterMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller-owned abort signal. */
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string;

  constructor(message: string, status: number, body: unknown, code = "") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Error thrown when a request exceeds its per-attempt timeout. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs}ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** Error thrown when the caller aborts a request. */
export class AbortError extends Error {
  constructor() {
    super("Request aborted by caller");
    this.name = "AbortError";
  }
}

interface SendOptions {
  readonly pathParams?: Readonly<Record<string, PathParam>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function defaultBaseUrl(region: string): string {
  if (!/^[a-z]{2}(?:-[a-z]+)*-\d$/.test(region)) {
    throw new UnsafeInputError(`Invalid region: ${region}`);
  }
  return `https://wisdom.${region}.amazonaws.com`;
}

function sanitizeHeaderValue(value: string): string {
  return safeHeaderValue(value);
}

function encodePathParam(value: PathParam, label = "param"): string {
  return safePathParam(value, label);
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

function errorCode(body: unknown): string {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["__type", "code", "Code"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) {
        return value;
      }
    }
  }
  return "";
}

/** Normalise a query value and refuse hostile characters. */
function sanitizeQueryValue(value: string | number | boolean): string {
  const text = String(value);
  if (/[\r\n\u0000]/.test(text)) {
    throw new UnsafeInputError("Invalid control character in query value");
  }
  if (text.length > 4096) {
    throw new UnsafeInputError("Query value too long");
  }
  return text;
}

/** Parse a `Retry-After` header expressed as seconds or an HTTP date. */
export function parseRetryAfter(value: string | null, now: number = Date.now()): number {
  if (value === null) {
    return 0;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return 0;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.max(0, Math.round(Number(trimmed) * 1000));
  }
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) {
    return 0;
  }
  return Math.max(0, date - now);
}

/**
 * Typed client for Amazon Connect Wisdom.
 *
 * @example
 * const client = new WisdomClient({ region: "eu-west-1" });
 * const { assistant } = await client.createAssistant({ name: "support", type: "AGENT" });
 */
export class WisdomClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly getAuthHeader:
    | (() => string | undefined | Promise<string | undefined>)
    | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;
  private authInFlight: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.getAuthHeader = options.getAuthHeader;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, PathParam>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const origin = safeOrigin(this.baseUrl);
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new UnsafeInputError(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value, key);
    });
    const hashIndex = resolved.indexOf("#");
    const pathPart = hashIndex >= 0 ? resolved.slice(0, hashIndex) : resolved;
    const hashPart = hashIndex >= 0 ? resolved.slice(hashIndex + 1) : "";
    const basePath = origin.pathname.replace(/\/+$/, "");
    const url = new URL(origin.origin);
    url.pathname = `${basePath}${pathPart.startsWith("/") ? pathPart : `/${pathPart}`}`;
    if (hashPart.length > 0) {
      url.hash = hashPart;
    }
    if (url.origin !== origin.origin) {
      throw new UnsafeInputError("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value as readonly string[]) {
          url.searchParams.append(key, sanitizeQueryValue(item));
        }
      } else if (
        typeof value === "string" ||
        typeof value === "number" ||
        typeof value === "boolean"
      ) {
        url.searchParams.set(key, sanitizeQueryValue(value));
      }
    }
    return url;
  }

  /** `CreateAssistant` - creates an Amazon Connect Wisdom assistant. */
  async createAssistant(
    input: {
      readonly name: string;
      readonly type: "AGENT";
      readonly description?: string;
      readonly clientToken?: string;
      readonly tags?: Tags;
      readonly serverSideEncryptionConfiguration?: ServerSideEncryptionConfiguration;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly assistant?: Assistant }> {
    return this.send("POST", "/assistants", {
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListAssistants` - lists information about assistants. */
  async listAssistants(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly assistantSummaries: readonly Assistant[]; readonly nextToken?: string }> {
    return this.send("GET", "/assistants", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreateAssistantAssociation` - associates an assistant with a knowledge base. */
  async createAssistantAssociation(
    input: {
      readonly assistantId: string;
      readonly association: { readonly knowledgeBaseId?: string };
      readonly associationType: AssociationType;
      readonly clientToken?: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly assistantAssociation?: AssistantAssociation }> {
    const { assistantId, ...body } = input;
    return this.send("POST", "/assistants/{assistantId}/associations", {
      pathParams: { assistantId },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListAssistantAssociations` - lists information about assistant associations. */
  async listAssistantAssociations(
    input: { readonly assistantId: string } & Pagination,
    options: RequestOptions = {}
  ): Promise<{
    readonly assistantAssociationSummaries: readonly AssistantAssociation[];
    readonly nextToken?: string;
  }> {
    return this.send("GET", "/assistants/{assistantId}/associations", {
      pathParams: { assistantId: input.assistantId },
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreateContent` - creates Wisdom content for a knowledge base. */
  async createContent(
    input: {
      readonly knowledgeBaseId: string;
      readonly name: string;
      readonly uploadId: string;
      readonly title?: string;
      readonly metadata?: Readonly<Record<string, string>>;
      readonly overrideLinkOutUri?: string;
      readonly clientToken?: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly content?: Content }> {
    const { knowledgeBaseId, ...body } = input;
    return this.send("POST", "/knowledgeBases/{knowledgeBaseId}/contents", {
      pathParams: { knowledgeBaseId },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListContents` - lists the content of a knowledge base. */
  async listContents(
    input: { readonly knowledgeBaseId: string } & Pagination,
    options: RequestOptions = {}
  ): Promise<{ readonly contentSummaries: readonly ContentSummary[]; readonly nextToken?: string }> {
    return this.send("GET", "/knowledgeBases/{knowledgeBaseId}/contents", {
      pathParams: { knowledgeBaseId: input.knowledgeBaseId },
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreateKnowledgeBase` - creates a knowledge base. */
  async createKnowledgeBase(
    input: {
      readonly name: string;
      readonly knowledgeBaseType: KnowledgeBaseType;
      readonly description?: string;
      readonly clientToken?: string;
      readonly tags?: Tags;
      readonly renderingConfiguration?: RenderingConfiguration;
      readonly serverSideEncryptionConfiguration?: ServerSideEncryptionConfiguration;
      readonly sourceConfiguration?: SourceConfiguration;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly knowledgeBase?: KnowledgeBase }> {
    return this.send("POST", "/knowledgeBases", {
      body: input,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListKnowledgeBases` - lists the knowledge bases. */
  async listKnowledgeBases(
    input: Pagination = {},
    options: RequestOptions = {}
  ): Promise<{ readonly knowledgeBaseSummaries: readonly KnowledgeBase[]; readonly nextToken?: string }> {
    return this.send("GET", "/knowledgeBases", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `CreateSession` - creates a contextual session for recommendations. */
  async createSession(
    input: {
      readonly assistantId: string;
      readonly name: string;
      readonly description?: string;
      readonly clientToken?: string;
      readonly tags?: Tags;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly session?: Session }> {
    const { assistantId, ...body } = input;
    return this.send("POST", "/assistants/{assistantId}/sessions", {
      pathParams: { assistantId },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteAssistant` - deletes an assistant. */
  async deleteAssistant(
    input: { readonly assistantId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/assistants/{assistantId}", {
      pathParams: { assistantId: input.assistantId },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetAssistant` - retrieves information about an assistant. */
  async getAssistant(
    input: { readonly assistantId: string },
    options: RequestOptions = {}
  ): Promise<{ readonly assistant?: Assistant }> {
    return this.send("GET", "/assistants/{assistantId}", {
      pathParams: { assistantId: input.assistantId },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteAssistantAssociation` - deletes an assistant association. */
  async deleteAssistantAssociation(
    input: { readonly assistantId: string; readonly assistantAssociationId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/assistants/{assistantId}/associations/{assistantAssociationId}", {
      pathParams: {
        assistantId: input.assistantId,
        assistantAssociationId: input.assistantAssociationId,
      },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetAssistantAssociation` - retrieves information about an assistant association. */
  async getAssistantAssociation(
    input: { readonly assistantId: string; readonly assistantAssociationId: string },
    options: RequestOptions = {}
  ): Promise<{ readonly assistantAssociation?: AssistantAssociation }> {
    return this.send("GET", "/assistants/{assistantId}/associations/{assistantAssociationId}", {
      pathParams: {
        assistantId: input.assistantId,
        assistantAssociationId: input.assistantAssociationId,
      },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteContent` - deletes the content. */
  async deleteContent(
    input: { readonly knowledgeBaseId: string; readonly contentId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}", {
      pathParams: { knowledgeBaseId: input.knowledgeBaseId, contentId: input.contentId },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetContent` - retrieves content, including a pre-signed download URL. */
  async getContent(
    input: { readonly knowledgeBaseId: string; readonly contentId: string },
    options: RequestOptions = {}
  ): Promise<{ readonly content?: Content }> {
    return this.send("GET", "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}", {
      pathParams: { knowledgeBaseId: input.knowledgeBaseId, contentId: input.contentId },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UpdateContent` - updates information about the content. */
  async updateContent(
    input: {
      readonly knowledgeBaseId: string;
      readonly contentId: string;
      readonly title?: string;
      readonly metadata?: Readonly<Record<string, string>>;
      readonly overrideLinkOutUri?: string;
      readonly removeOverrideLinkOutUri?: boolean;
      readonly revisionId?: string;
      readonly uploadId?: string;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly content?: Content }> {
    const { knowledgeBaseId, contentId, ...body } = input;
    return this.send("POST", "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}", {
      pathParams: { knowledgeBaseId, contentId },
      body,
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `DeleteKnowledgeBase` - deletes a knowledge base. */
  async deleteKnowledgeBase(
    input: { readonly knowledgeBaseId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/knowledgeBases/{knowledgeBaseId}", {
      pathParams: { knowledgeBaseId: input.knowledgeBaseId },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetKnowledgeBase` - retrieves information about the knowledge base. */
  async getKnowledgeBase(
    input: { readonly knowledgeBaseId: string },
    options: RequestOptions = {}
  ): Promise<{ readonly knowledgeBase?: KnowledgeBase }> {
    return this.send("GET", "/knowledgeBases/{knowledgeBaseId}", {
      pathParams: { knowledgeBaseId: input.knowledgeBaseId },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetContentSummary` - retrieves summary information about the content. */
  async getContentSummary(
    input: { readonly knowledgeBaseId: string; readonly contentId: string },
    options: RequestOptions = {}
  ): Promise<{ readonly contentSummary?: ContentSummary }> {
    return this.send("GET", "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}/summary", {
      pathParams: { knowledgeBaseId: input.knowledgeBaseId, contentId: input.contentId },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetRecommendations` - retrieves recommendations for the specified session. */
  async getRecommendations(
    input: {
      readonly assistantId: string;
      readonly sessionId: string;
      readonly maxResults?: number;
      readonly waitTimeSeconds?: number;
    },
    options: RequestOptions = {}
  ): Promise<{
    readonly recommendations: readonly Recommendation[];
    readonly triggers?: readonly {
      readonly id: string;
      readonly type: string;
      readonly source: string;
      readonly recommendationIds: readonly string[];
    }[];
  }> {
    return this.send("GET", "/assistants/{assistantId}/sessions/{sessionId}/recommendations", {
      pathParams: { assistantId: input.assistantId, sessionId: input.sessionId },
      query: { maxResults: input.maxResults, waitTimeSeconds: input.waitTimeSeconds },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `GetSession` - retrieves information for a specified session. */
  async getSession(
    input: { readonly assistantId: string; readonly sessionId: string },
    options: RequestOptions = {}
  ): Promise<{ readonly session?: Session }> {
    return this.send("GET", "/assistants/{assistantId}/sessions/{sessionId}", {
      pathParams: { assistantId: input.assistantId, sessionId: input.sessionId },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `ListTagsForResource` - lists the tags for the specified resource. */
  async listTagsForResource(
    input: { readonly resourceArn: string },
    options: RequestOptions = {}
  ): Promise<{ readonly tags?: Tags }> {
    return this.send("GET", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `TagResource` - adds the specified tags to the specified resource. */
  async tagResource(
    input: { readonly resourceArn: string; readonly tags: Readonly<Record<string, string>> },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("POST", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      body: { tags: input.tags },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `NotifyRecommendationsReceived` - marks recommendations as received. */
  async notifyRecommendationsReceived(
    input: {
      readonly assistantId: string;
      readonly sessionId: string;
      readonly recommendationIds: readonly string[];
    },
    options: RequestOptions = {}
  ): Promise<{
    readonly recommendationIds?: readonly string[];
    readonly errors?: readonly { readonly recommendationId?: string; readonly message?: string }[];
  }> {
    return this.send(
      "POST",
      "/assistants/{assistantId}/sessions/{sessionId}/recommendations/notify",
      {
        pathParams: { assistantId: input.assistantId, sessionId: input.sessionId },
        body: { recommendationIds: input.recommendationIds },
        headers: options.headers,
        signal: options.signal,
      }
    );
  }

  /** `QueryAssistant` - performs a manual search against the specified assistant. */
  async queryAssistant(
    input: {
      readonly assistantId: string;
      readonly queryText: string;
      readonly maxResults?: number;
      readonly nextToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly results: readonly ResultData[]; readonly nextToken?: string }> {
    return this.send("POST", "/assistants/{assistantId}/query", {
      pathParams: { assistantId: input.assistantId },
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      body: { queryText: input.queryText, maxResults: input.maxResults, nextToken: input.nextToken },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `RemoveKnowledgeBaseTemplateUri` - removes a URI template from a knowledge base. */
  async removeKnowledgeBaseTemplateUri(
    input: { readonly knowledgeBaseId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/knowledgeBases/{knowledgeBaseId}/templateUri", {
      pathParams: { knowledgeBaseId: input.knowledgeBaseId },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UpdateKnowledgeBaseTemplateUri` - updates the template URI of a knowledge base. */
  async updateKnowledgeBaseTemplateUri(
    input: { readonly knowledgeBaseId: string; readonly templateUri: string },
    options: RequestOptions = {}
  ): Promise<{ readonly knowledgeBase?: KnowledgeBase }> {
    return this.send("POST", "/knowledgeBases/{knowledgeBaseId}/templateUri", {
      pathParams: { knowledgeBaseId: input.knowledgeBaseId },
      body: { templateUri: input.templateUri },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `SearchContent` - searches for content in a specified knowledge base. */
  async searchContent(
    input: {
      readonly knowledgeBaseId: string;
      readonly searchExpression: SearchExpression;
      readonly maxResults?: number;
      readonly nextToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly contentSummaries: readonly ContentSummary[]; readonly nextToken?: string }> {
    return this.send("POST", "/knowledgeBases/{knowledgeBaseId}/search", {
      pathParams: { knowledgeBaseId: input.knowledgeBaseId },
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      body: { searchExpression: input.searchExpression },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `SearchSessions` - searches for sessions. */
  async searchSessions(
    input: {
      readonly assistantId: string;
      readonly searchExpression: SearchExpression;
      readonly maxResults?: number;
      readonly nextToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<{ readonly sessionSummaries: readonly SessionSummary[]; readonly nextToken?: string }> {
    return this.send("POST", "/assistants/{assistantId}/searchSessions", {
      pathParams: { assistantId: input.assistantId },
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      body: { searchExpression: input.searchExpression },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `StartContentUpload` - returns a URL to upload content into a knowledge base. */
  async startContentUpload(
    input: { readonly knowledgeBaseId: string; readonly contentType: string },
    options: RequestOptions = {}
  ): Promise<{
    readonly headersToInclude: Readonly<Record<string, string>>;
    readonly uploadId: string;
    readonly url: string;
    readonly urlExpiry: string;
  }> {
    return this.send("POST", "/knowledgeBases/{knowledgeBaseId}/upload", {
      pathParams: { knowledgeBaseId: input.knowledgeBaseId },
      body: { contentType: input.contentType },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /** `UntagResource` - removes the specified tags from the specified resource. */
  async untagResource(
    input: { readonly resourceArn: string; readonly tagKeys: readonly string[] },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      headers: options.headers,
      signal: options.signal,
    });
  }

  /**
   * Resolve the `Authorization` header with single-flight semantics.
   *
   * Concurrent callers (including callers reacting to a `401`) share exactly one
   * in-flight invocation of `getAuthHeader`, so an OAuth token rotation never
   * stampedes the identity provider with parallel refreshes.
   */
  refreshAuthHeader(): Promise<string | undefined> {
    if (!this.getAuthHeader) {
      return Promise.resolve(undefined);
    }
    const existing = this.authInFlight;
    if (existing) {
      return existing;
    }
    const pending = (async () => this.getAuthHeader?.())();
    this.authInFlight = pending;
    const clear = (): void => {
      if (this.authInFlight === pending) {
        this.authInFlight = null;
      }
    };
    pending.then(clear, clear);
    return pending;
  }

  private async send<T>(method: string, path: string, init: SendOptions = {}): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
    if (init.body !== undefined) {
      safeJsonPayload(init.body);
    }
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    let authorization: string | undefined;
    let authAttempted = false;
    let authRefreshed = false;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (init.signal?.aborted) {
        throw new AbortError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        const merged = { ...this.headers, ...(init.headers ?? {}) };
        for (const key of Object.keys(merged)) {
          safeHeaderName(key);
          headers.set(key, sanitizeHeaderValue(merged[key] ?? ""));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.getAuthHeader) {
          if (!authAttempted || authRefreshed) {
            try {
              authorization = await this.refreshAuthHeader();
            } catch (error) {
              const reason = redactSecrets(
                error instanceof Error ? error.message : String(error)
              );
              throw new ApiError(
                `Authorization refresh failed: ${reason}`,
                401,
                reason,
                "AuthRefreshFailed"
              );
            }
            authAttempted = true;
            authRefreshed = false;
          }
          if (authorization) {
            headers.set("Authorization", sanitizeHeaderValue(authorization));
          }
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
        if (response.status === 401 && !authRefreshed && attempt < this.maxRetries) {
          authRefreshed = true;
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const code = errorCode(parsed);
        throw new ApiError(
          `${method} ${path} failed with HTTP ${response.status}${code ? ` (${code})` : ""}`,
          response.status,
          parsed,
          code
        );
      } catch (error) {
        if (error instanceof ApiError || error instanceof UnsafeInputError) {
          throw error;
        }
        if (init.signal?.aborted && !timedOut) {
          throw new AbortError();
        }
        const reason = error instanceof Error ? redactSecrets(error.message) : "request failed";
        lastError = timedOut ? new TimeoutError(this.timeoutMs) : new Error(reason);
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw lastError;
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
    if (retryAfter > 0) {
      return Math.min(retryAfter, this.maxRetryAfterMs);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new WisdomClient(options)`. */
export function createClient(options: ClientOptions = {}): WisdomClient {
  return new WisdomClient(options);
}
