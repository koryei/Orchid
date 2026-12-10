import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallParams,
  type ClientOptions,
  type JsonObject,
  type QueryValue,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Dialogflow API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-dialogflow-v2-openapi";
const SERVER_VERSION = "0.0.1";

type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

type QueryKind = "string" | "integer" | "boolean" | "intentView";

interface QueryParamSpec {
  readonly name: string;
  readonly kind: QueryKind;
}

interface OperationSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly summary: string;
  readonly pathParams: readonly string[];
  readonly query: readonly QueryParamSpec[];
  readonly hasBody: boolean;
}

const INTENT_VIEW_VALUES = ["INTENT_VIEW_UNSPECIFIED", "INTENT_VIEW_FULL"] as const;

function q(name: string, kind: QueryKind = "string"): QueryParamSpec {
  return { name, kind };
}

function op(
  method: HttpMethod,
  path: string,
  operationId: string,
  summary: string,
  pathParams: readonly string[],
  query: readonly QueryParamSpec[],
  hasBody: boolean
): OperationSpec {
  return { method, path, operationId, summary, pathParams, query, hasBody };
}

/** Every operation of the Dialogflow v2 OpenAPI document, in document order. */
const OPERATIONS: readonly OperationSpec[] = [
  op("POST", "/v2/{conversationProfile}:clearSuggestionFeatureConfig", "dialogflow.projects.locations.conversationProfiles.clearSuggestionFeatureConfig", "Clears a suggestion feature from a conversation profile.", ["conversationProfile"], [], true),
  op("POST", "/v2/{conversationProfile}:setSuggestionFeatureConfig", "dialogflow.projects.locations.conversationProfiles.setSuggestionFeatureConfig", "Adds or updates a suggestion feature in a conversation profile.", ["conversationProfile"], [], true),
  op("POST", "/v2/{conversation}/suggestions:searchKnowledge", "dialogflow.projects.locations.conversations.suggestions.searchKnowledge", "Gets answers for a query based on knowledge documents.", ["conversation"], [], true),
  op("POST", "/v2/{conversation}/suggestions:suggestConversationSummary", "dialogflow.projects.locations.conversations.suggestions.suggestConversationSummary", "Suggests a summary for a conversation based on historical messages.", ["conversation"], [], true),
  op("DELETE", "/v2/{name}", "dialogflow.projects.locations.knowledgeBases.documents.delete", "Deletes the specified knowledge base document.", ["name"], [q("force", "boolean")], false),
  op("GET", "/v2/{name}", "dialogflow.projects.operations.get", "Gets the latest state of a long-running operation.", ["name"], [q("intentView", "intentView"), q("languageCode")], false),
  op("PATCH", "/v2/{name}", "dialogflow.projects.locations.knowledgeBases.documents.patch", "Updates the specified knowledge base document.", ["name"], [q("updateMask", "intentView"), q("languageCode")], true),
  op("GET", "/v2/{name}/locations", "dialogflow.projects.locations.list", "Lists information about the supported locations for this service.", ["name"], [q("filter"), q("pageSize", "integer"), q("pageToken")], false),
  op("GET", "/v2/{name}/operations", "dialogflow.projects.operations.list", "Lists operations that match the specified filter in the request.", ["name"], [q("filter"), q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{name}:cancel", "dialogflow.projects.operations.cancel", "Starts asynchronous cancellation on a long-running operation.", ["name"], [], false),
  op("POST", "/v2/{name}:complete", "dialogflow.projects.locations.conversations.complete", "Completes the specified conversation.", ["name"], [], true),
  op("POST", "/v2/{name}:deploy", "dialogflow.projects.locations.conversationModels.deploy", "Deploys a conversation model.", ["name"], [], true),
  op("POST", "/v2/{name}:export", "dialogflow.projects.locations.knowledgeBases.documents.export", "Exports a knowledge document into the specified destination.", ["name"], [], true),
  op("POST", "/v2/{name}:importConversationData", "dialogflow.projects.locations.conversationDatasets.importConversationData", "Imports data into the specified conversation dataset.", ["name"], [], true),
  op("POST", "/v2/{name}:reload", "dialogflow.projects.locations.knowledgeBases.documents.reload", "Reloads the specified document from its source.", ["name"], [], true),
  op("POST", "/v2/{name}:undeploy", "dialogflow.projects.locations.conversationModels.undeploy", "Undeploys a conversation model.", ["name"], [], true),
  op("DELETE", "/v2/{parent}/agent", "dialogflow.projects.locations.deleteAgent", "Deletes the specified agent.", ["parent"], [], false),
  op("GET", "/v2/{parent}/agent", "dialogflow.projects.locations.getAgent", "Retrieves the specified agent.", ["parent"], [], false),
  op("POST", "/v2/{parent}/agent", "dialogflow.projects.locations.setAgent", "Creates or updates the specified agent.", ["parent"], [q("updateMask")], true),
  op("GET", "/v2/{parent}/agent/validationResult", "dialogflow.projects.locations.agent.getValidationResult", "Gets the agent validation result.", ["parent"], [q("languageCode")], false),
  op("POST", "/v2/{parent}/agent:export", "dialogflow.projects.locations.agent.export", "Exports the specified agent to a ZIP file.", ["parent"], [], true),
  op("POST", "/v2/{parent}/agent:import", "dialogflow.projects.locations.agent.import", "Imports the specified agent from a ZIP file.", ["parent"], [], true),
  op("POST", "/v2/{parent}/agent:restore", "dialogflow.projects.locations.agent.restore", "Restores the specified agent from a ZIP file.", ["parent"], [], true),
  op("GET", "/v2/{parent}/agent:search", "dialogflow.projects.locations.agent.search", "Returns the list of agents.", ["parent"], [q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/agent:train", "dialogflow.projects.locations.agent.train", "Trains the specified agent.", ["parent"], [], true),
  op("GET", "/v2/{parent}/answerRecords", "dialogflow.projects.locations.answerRecords.list", "Returns the list of all answer records in the project.", ["parent"], [q("filter"), q("pageSize", "integer"), q("pageToken")], false),
  op("DELETE", "/v2/{parent}/contexts", "dialogflow.projects.locations.agent.sessions.deleteContexts", "Deletes all active contexts in the specified session.", ["parent"], [], false),
  op("GET", "/v2/{parent}/contexts", "dialogflow.projects.locations.agent.sessions.contexts.list", "Returns the list of all contexts in the specified session.", ["parent"], [q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/contexts", "dialogflow.projects.locations.agent.sessions.contexts.create", "Creates a context, overriding it when it already exists.", ["parent"], [], true),
  op("GET", "/v2/{parent}/conversationDatasets", "dialogflow.projects.locations.conversationDatasets.list", "Returns the list of all conversation datasets.", ["parent"], [q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/conversationDatasets", "dialogflow.projects.locations.conversationDatasets.create", "Creates a new conversation dataset.", ["parent"], [], true),
  op("GET", "/v2/{parent}/conversationModels", "dialogflow.projects.locations.conversationModels.list", "Lists conversation models.", ["parent"], [q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/conversationModels", "dialogflow.projects.locations.conversationModels.create", "Creates a conversation model.", ["parent"], [], true),
  op("GET", "/v2/{parent}/conversationProfiles", "dialogflow.projects.locations.conversationProfiles.list", "Returns the list of all conversation profiles.", ["parent"], [q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/conversationProfiles", "dialogflow.projects.locations.conversationProfiles.create", "Creates a conversation profile in the specified project.", ["parent"], [], true),
  op("GET", "/v2/{parent}/conversations", "dialogflow.projects.locations.conversations.list", "Returns the list of all conversations in the project.", ["parent"], [q("filter"), q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/conversations", "dialogflow.projects.locations.conversations.create", "Creates a new conversation.", ["parent"], [q("conversationId")], true),
  op("GET", "/v2/{parent}/documents", "dialogflow.projects.locations.knowledgeBases.documents.list", "Returns the list of all documents of the knowledge base.", ["parent"], [q("filter"), q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/documents", "dialogflow.projects.locations.knowledgeBases.documents.create", "Creates a new knowledge base document.", ["parent"], [], true),
  op("POST", "/v2/{parent}/documents:import", "dialogflow.projects.locations.knowledgeBases.documents.import", "Imports documents from external sources.", ["parent"], [], true),
  op("POST", "/v2/{parent}/entities:batchCreate", "dialogflow.projects.locations.agent.entityTypes.entities.batchCreate", "Creates multiple new entities in the entity type.", ["parent"], [], true),
  op("POST", "/v2/{parent}/entities:batchDelete", "dialogflow.projects.locations.agent.entityTypes.entities.batchDelete", "Deletes entities in the specified entity type.", ["parent"], [], true),
  op("POST", "/v2/{parent}/entities:batchUpdate", "dialogflow.projects.locations.agent.entityTypes.entities.batchUpdate", "Updates or creates multiple entities in the entity type.", ["parent"], [], true),
  op("GET", "/v2/{parent}/entityTypes", "dialogflow.projects.locations.agent.sessions.entityTypes.list", "Returns the list of all session entity types in the session.", ["parent"], [q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/entityTypes", "dialogflow.projects.locations.agent.sessions.entityTypes.create", "Creates a session entity type.", ["parent"], [q("languageCode")], true),
  op("POST", "/v2/{parent}/entityTypes:batchDelete", "dialogflow.projects.locations.agent.entityTypes.batchDelete", "Deletes entity types in the specified agent.", ["parent"], [], true),
  op("POST", "/v2/{parent}/entityTypes:batchUpdate", "dialogflow.projects.locations.agent.entityTypes.batchUpdate", "Updates or creates multiple entity types in the agent.", ["parent"], [], true),
  op("GET", "/v2/{parent}/environments", "dialogflow.projects.locations.agent.environments.list", "Returns the list of all non-default environments.", ["parent"], [q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/environments", "dialogflow.projects.locations.agent.environments.create", "Creates an agent environment.", ["parent"], [q("environmentId")], true),
  op("GET", "/v2/{parent}/evaluations", "dialogflow.projects.locations.conversationModels.evaluations.list", "Lists evaluations of a conversation model.", ["parent"], [q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/evaluations", "dialogflow.projects.locations.conversationModels.evaluations.create", "Creates an evaluation of a conversation model.", ["parent"], [], true),
  op("GET", "/v2/{parent}/history", "dialogflow.projects.locations.agent.environments.getHistory", "Gets the history of the specified environment.", ["parent"], [q("pageSize", "integer"), q("pageToken")], false),
  op("GET", "/v2/{parent}/intents", "dialogflow.projects.locations.agent.intents.list", "Returns the list of all intents in the specified agent.", ["parent"], [q("intentView", "intentView"), q("languageCode"), q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/intents", "dialogflow.projects.locations.agent.intents.create", "Creates an intent in the specified agent.", ["parent"], [q("intentView", "intentView"), q("languageCode")], true),
  op("POST", "/v2/{parent}/intents:batchDelete", "dialogflow.projects.locations.agent.intents.batchDelete", "Deletes intents in the specified agent.", ["parent"], [], true),
  op("POST", "/v2/{parent}/intents:batchUpdate", "dialogflow.projects.locations.agent.intents.batchUpdate", "Updates or creates multiple intents in the agent.", ["parent"], [], true),
  op("GET", "/v2/{parent}/knowledgeBases", "dialogflow.projects.locations.knowledgeBases.list", "Returns the list of all knowledge bases of the agent.", ["parent"], [q("filter"), q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/knowledgeBases", "dialogflow.projects.locations.knowledgeBases.create", "Creates a knowledge base.", ["parent"], [], true),
  op("GET", "/v2/{parent}/messages", "dialogflow.projects.locations.conversations.messages.list", "Lists messages that belong to a given conversation.", ["parent"], [q("filter"), q("pageSize", "integer"), q("pageToken")], false),
  op("GET", "/v2/{parent}/participants", "dialogflow.projects.locations.conversations.participants.list", "Returns the list of all participants in the conversation.", ["parent"], [q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/participants", "dialogflow.projects.locations.conversations.participants.create", "Creates a new participant in a conversation.", ["parent"], [], true),
  op("POST", "/v2/{parent}/suggestions:generateStatelessSummary", "dialogflow.projects.suggestions.generateStatelessSummary", "Generates a summary for a conversation without a resource.", ["parent"], [], true),
  op("POST", "/v2/{parent}/suggestions:searchKnowledge", "dialogflow.projects.suggestions.searchKnowledge", "Gets answers for a query based on knowledge documents.", ["parent"], [], true),
  op("POST", "/v2/{parent}/suggestions:suggestArticles", "dialogflow.projects.locations.conversations.participants.suggestions.suggestArticles", "Gets suggested articles for a participant.", ["parent"], [], true),
  op("POST", "/v2/{parent}/suggestions:suggestFaqAnswers", "dialogflow.projects.locations.conversations.participants.suggestions.suggestFaqAnswers", "Gets suggested FAQ answers for a participant.", ["parent"], [], true),
  op("POST", "/v2/{parent}/suggestions:suggestSmartReplies", "dialogflow.projects.locations.conversations.participants.suggestions.suggestSmartReplies", "Gets smart replies for a participant.", ["parent"], [], true),
  op("GET", "/v2/{parent}/versions", "dialogflow.projects.locations.agent.versions.list", "Returns the list of all versions of the agent.", ["parent"], [q("pageSize", "integer"), q("pageToken")], false),
  op("POST", "/v2/{parent}/versions", "dialogflow.projects.locations.agent.versions.create", "Creates an agent version.", ["parent"], [], true),
  op("POST", "/v2/{participant}:analyzeContent", "dialogflow.projects.locations.conversations.participants.analyzeContent", "Adds a text or audio message from a participant.", ["participant"], [], true),
  op("POST", "/v2/{session}:detectIntent", "dialogflow.projects.locations.agent.sessions.detectIntent", "Processes a natural language query for a session.", ["session"], [], true),
];

/** Convert an OpenAPI operationId into a snake_case MCP tool name. */
function toToolName(operationId: string): string {
  return operationId
    .replace(/^dialogflow\./, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[.\s]+/g, "_")
    .toLowerCase();
}

function querySchema(kind: QueryKind): z.ZodTypeAny {
  switch (kind) {
    case "integer":
      return z.number().int();
    case "boolean":
      return z.boolean();
    case "intentView":
      return z.enum(INTENT_VIEW_VALUES);
    default:
      return z.string();
  }
}

/** Build the strict Zod input schema of one operation. */
function buildSchema(spec: OperationSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of spec.pathParams) {
    shape[param] = z.string().min(1).describe(`Path parameter \`${param}\` of ${spec.method} ${spec.path}.`);
  }
  for (const param of spec.query) {
    shape[param.name] = querySchema(param.kind).optional().describe(`Query parameter \`${param.name}\`.`);
  }
  if (spec.hasBody) {
    shape.body = z
      .record(z.string(), z.unknown())
      .optional()
      .describe("JSON request body of the operation.");
  }
  return z.object(shape).strict();
}

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toCallParams(spec: OperationSpec, data: Record<string, unknown>): CallParams {
  const pathParams: Record<string, string | number> = {};
  for (const key of spec.pathParams) {
    const value = data[key];
    if (typeof value === "string" || typeof value === "number") {
      pathParams[key] = value;
    }
  }
  const query: Record<string, QueryValue> = {};
  for (const param of spec.query) {
    const value = data[param.name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[param.name] = value;
    }
  }
  const params: CallParams = { pathParams, query };
  const body = data.body;
  if (isJsonObject(body)) {
    params.body = body;
  }
  return params;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function createHandler(
  spec: OperationSpec,
  client: OrchidClient,
  schema: z.ZodTypeAny
): (input: unknown) => Promise<McpToolResult> {
  return async (input: unknown): Promise<McpToolResult> => {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      const details = parsed.error.issues
        .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
        .join("; ");
      return errorResult(new Error(`Invalid input for ${spec.operationId}: ${details}`));
    }
    try {
      const data = parsed.data as Record<string, unknown>;
      return textResult(await client.call(spec.operationId, toCallParams(spec, data)));
    } catch (error) {
      return errorResult(error);
    }
  };
}

function createTool(spec: OperationSpec, client: OrchidClient): McpTool {
  const inputSchema = buildSchema(spec);
  return {
    name: toToolName(spec.operationId),
    description: `${spec.summary} Calls ${spec.operationId} (${spec.method} ${spec.path}).`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: createHandler(spec, client, inputSchema),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((spec) => createTool(spec, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** OpenAPI operations backing {@link MCP_TOOLS}, in document order. */
export const MCP_OPERATIONS: readonly {
  method: string;
  path: string;
  operationId: string;
}[] = OPERATIONS.map((spec) => ({
  method: spec.method,
  path: spec.path,
  operationId: spec.operationId,
}));

export type { ClientOptions };
