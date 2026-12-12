/**
 * Zero-dependency TypeScript SDK for Amazon Connect Wisdom
 * (`apisguru-apis-amazonaws.com-wisdom-2020-10-19-openapi`).
 *
 * Transport, retry, timeout, single-flight auth and hostile-input hardening
 * live in the shared Wisdom kit in `@factory/core`; this file keeps only the
 * endpoint table, the request split and the typed client surface.
 */
import { methodName, pathNames } from "@factory/core/sdk-table";
import {
  DEFAULT_REGION,
  WisdomAbortError,
  WisdomApiError,
  WisdomTimeoutError,
  WisdomTransport,
  parseRetryAfter,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type PathParam,
  type QueryValue,
  type WisdomRequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-wisdom-2020-10-19-openapi/wisdom-transport";

export { DEFAULT_REGION, parseRetryAfter };
export {
  WisdomAbortError as AbortError,
  WisdomApiError as ApiError,
  WisdomTimeoutError as TimeoutError,
};
export type { ClientOptions, EndpointSpec, FetchLike, PathParam, QueryValue };
/** Per-call options shared by every SDK method. */
export type RequestOptions = WisdomRequestOptions;

const ROWS = [
  ["POST", "/assistants", "CreateAssistant"],
  ["GET", "/assistants", "ListAssistants"],
  ["POST", "/assistants/{assistantId}/associations", "CreateAssistantAssociation"],
  ["GET", "/assistants/{assistantId}/associations", "ListAssistantAssociations"],
  ["POST", "/knowledgeBases/{knowledgeBaseId}/contents", "CreateContent"],
  ["GET", "/knowledgeBases/{knowledgeBaseId}/contents", "ListContents"],
  ["POST", "/knowledgeBases", "CreateKnowledgeBase"],
  ["GET", "/knowledgeBases", "ListKnowledgeBases"],
  ["POST", "/assistants/{assistantId}/sessions", "CreateSession"],
  ["DELETE", "/assistants/{assistantId}", "DeleteAssistant"],
  ["GET", "/assistants/{assistantId}", "GetAssistant"],
  ["DELETE", "/assistants/{assistantId}/associations/{assistantAssociationId}", "DeleteAssistantAssociation"],
  ["GET", "/assistants/{assistantId}/associations/{assistantAssociationId}", "GetAssistantAssociation"],
  ["DELETE", "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}", "DeleteContent"],
  ["GET", "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}", "GetContent"],
  ["POST", "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}", "UpdateContent"],
  ["DELETE", "/knowledgeBases/{knowledgeBaseId}", "DeleteKnowledgeBase"],
  ["GET", "/knowledgeBases/{knowledgeBaseId}", "GetKnowledgeBase"],
  ["GET", "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}/summary", "GetContentSummary"],
  ["GET", "/assistants/{assistantId}/sessions/{sessionId}/recommendations", "GetRecommendations"],
  ["GET", "/assistants/{assistantId}/sessions/{sessionId}", "GetSession"],
  ["GET", "/tags/{resourceArn}", "ListTagsForResource"],
  ["POST", "/tags/{resourceArn}", "TagResource"],
  ["POST", "/assistants/{assistantId}/sessions/{sessionId}/recommendations/notify", "NotifyRecommendationsReceived"],
  ["POST", "/assistants/{assistantId}/query", "QueryAssistant"],
  ["DELETE", "/knowledgeBases/{knowledgeBaseId}/templateUri", "RemoveKnowledgeBaseTemplateUri"],
  ["POST", "/knowledgeBases/{knowledgeBaseId}/templateUri", "UpdateKnowledgeBaseTemplateUri"],
  ["POST", "/knowledgeBases/{knowledgeBaseId}/search", "SearchContent"],
  ["POST", "/assistants/{assistantId}/searchSessions", "SearchSessions"],
  ["POST", "/knowledgeBases/{knowledgeBaseId}/upload", "StartContentUpload"],
  ["DELETE", "/tags/{resourceArn}#tagKeys", "UntagResource"],
] as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Query parameters of the operations whose body is not the whole input. */
const QUERY_NAMES: Readonly<Record<string, readonly string[]>> = {
  ListAssistants: ["maxResults", "nextToken"],
  ListAssistantAssociations: ["maxResults", "nextToken"],
  ListContents: ["maxResults", "nextToken"],
  ListKnowledgeBases: ["maxResults", "nextToken"],
  GetRecommendations: ["maxResults", "waitTimeSeconds"],
  QueryAssistant: ["maxResults", "nextToken"],
  SearchContent: ["maxResults", "nextToken"],
  SearchSessions: ["maxResults", "nextToken"],
  UntagResource: ["tagKeys"],
};

/** Query parameter names of one operation, in table order. */
export function queryNames(endpoint: EndpointSpec): readonly string[] {
  return QUERY_NAMES[endpoint.operationId] ?? [];
}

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

/** Information about the assistant. */
export interface Assistant {
  readonly assistantArn?: string;
  readonly assistantId?: string;
  readonly name?: string;
  readonly description?: string;
  readonly status?: ResourceStatus;
  readonly type?: string;
  readonly tags?: Tags;
  readonly serverSideEncryptionConfiguration?: { readonly kmsKeyId?: string };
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

/** Information about how to render the content. */
export interface RenderingConfiguration {
  readonly templateUri?: string;
}

/** The KMS key used for encryption. */
export interface ServerSideEncryptionConfiguration {
  readonly kmsKeyId?: string;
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
  readonly highlights?: readonly {
    readonly beginOffsetInclusive?: number;
    readonly endOffsetExclusive?: number;
  }[];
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

/** Union of the response fields the operations can return. */
export interface WisdomResponse {
  readonly assistant?: Assistant;
  readonly assistantAssociation?: AssistantAssociation;
  readonly knowledgeBase?: KnowledgeBase;
  readonly content?: Content;
  readonly contentSummary?: ContentSummary;
  readonly session?: Session;
  readonly assistantSummaries?: readonly Assistant[];
  readonly assistantAssociationSummaries?: readonly AssistantAssociation[];
  readonly knowledgeBaseSummaries?: readonly KnowledgeBase[];
  readonly contentSummaries?: readonly ContentSummary[];
  readonly sessionSummaries?: readonly SessionSummary[];
  readonly recommendations?: readonly Recommendation[];
  readonly results?: readonly ResultData[];
  readonly tags?: Tags;
  readonly nextToken?: string;
}

/** The three request parts one flat SDK input is split into. */
interface RequestParts {
  readonly pathParams: Record<string, PathParam>;
  readonly query: Record<string, QueryValue>;
  readonly body: Record<string, unknown> | undefined;
}

/** Splits one flat input into path parameters, query parameters and a body. */
function splitInput(endpoint: EndpointSpec, input: Record<string, unknown>): RequestParts {
  const names = pathNames(endpoint.path);
  const pathParams: Record<string, PathParam> = {};
  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (names.includes(key)) {
      pathParams[key] = value as PathParam;
    } else {
      rest[key] = value;
    }
  }
  const isRead = endpoint.method === "GET" || endpoint.method === "DELETE";
  const queryKeys = QUERY_NAMES[endpoint.operationId] ?? (isRead ? Object.keys(rest) : []);
  const query: Record<string, QueryValue> = {};
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(rest)) {
    if (queryKeys.includes(key)) {
      query[key] = value as QueryValue;
    } else {
      body[key] = value;
    }
  }
  return {
    pathParams,
    query,
    body: isRead || Object.keys(body).length === 0 ? undefined : body,
  };
}

/** Every SDK method, derived from the endpoint table. */
export type WisdomMethods = {
  [K in (typeof ROWS)[number][2] as Uncapitalize<K>]: (
    input?: Record<string, unknown>,
    options?: RequestOptions
  ) => Promise<WisdomResponse>;
};

/**
 * Typed client for Amazon Connect Wisdom.
 *
 * @example
 * const client = new WisdomClient({ region: "eu-west-1" });
 * const { assistant } = await client.createAssistant({ name: "support", type: "AGENT" });
 */
export class WisdomClient extends WisdomTransport {
  constructor(options: ClientOptions = {}) {
    super(options);
    for (const endpoint of SDK_ENDPOINTS) {
      const call = (
        input: Record<string, unknown> = {},
        requestOptions: RequestOptions = {}
      ): Promise<WisdomResponse> => this.dispatch(endpoint, input, requestOptions);
      (this as unknown as Record<string, unknown>)[methodName(endpoint.operationId)] = call;
    }
  }

  private dispatch(
    endpoint: EndpointSpec,
    input: Record<string, unknown>,
    options: RequestOptions
  ): Promise<WisdomResponse> {
    const parts = splitInput(endpoint, input);
    return this.send<WisdomResponse>(endpoint.method, endpoint.path, {
      pathParams: parts.pathParams,
      query: parts.query,
      body: parts.body,
      headers: options.headers,
      signal: options.signal,
    });
  }
}

export interface WisdomClient extends WisdomMethods {}

/** Convenience factory mirroring `new WisdomClient(options)`. */
export function createClient(options: ClientOptions = {}): WisdomClient {
  return new WisdomClient(options);
}
