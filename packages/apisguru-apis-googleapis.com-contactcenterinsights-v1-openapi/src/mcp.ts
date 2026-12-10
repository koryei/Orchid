import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallArgs,
  type PathParams,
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
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Contact Center AI Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-contactcenterinsights-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Query parameters shared by every operation of the document. */
const commonQuery: z.ZodRawShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().optional().describe("Arbitrary string for quota purposes"),
  upload_protocol: z.string().optional().describe("Upload protocol"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
};

const bodySchema = (hint: string): z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>> =>
  z.record(z.unknown()).optional().describe(hint);

interface ToolDef {
  readonly name: string;
  readonly summary: string;
  readonly method: string;
  readonly operationId: string;
  readonly path: string;
  readonly pathKeys: readonly string[];
  readonly query: z.ZodRawShape;
  readonly bodyHint?: string;
}

const viewEnum = z.enum(["CONVERSATION_VIEW_UNSPECIFIED", "FULL", "BASIC"]);

const DEFS: readonly ToolDef[] = [
  {
    name: "calculate_issue_model_stats",
    summary: "Gets an issue model's statistics.",
    method: "GET",
    operationId: "contactcenterinsights.projects.locations.issueModels.calculateIssueModelStats",
    path: "/v1/{issueModel}:calculateIssueModelStats",
    pathKeys: ["issueModel"],
    query: commonQuery,
  },
  {
    name: "calculate_conversation_stats",
    summary: "Gets conversation statistics for a location.",
    method: "GET",
    operationId: "contactcenterinsights.projects.locations.conversations.calculateStats",
    path: "/v1/{location}/conversations:calculateStats",
    pathKeys: ["location"],
    query: { filter: z.string().optional().describe("Filter reducing results to a subset"), ...commonQuery },
  },
  {
    name: "delete_view",
    summary: "Deletes a view.",
    method: "DELETE",
    operationId: "contactcenterinsights.projects.locations.views.delete",
    path: "/v1/{name}",
    pathKeys: ["name"],
    query: { force: z.boolean().optional().describe("Also delete dependent analyses"), ...commonQuery },
  },
  {
    name: "get_view",
    summary: "Gets a view.",
    method: "GET",
    operationId: "contactcenterinsights.projects.locations.views.get",
    path: "/v1/{name}",
    pathKeys: ["name"],
    query: { view: viewEnum.optional().describe("Level of detail of the conversation"), ...commonQuery },
  },
  {
    name: "patch_view",
    summary: "Updates a view.",
    method: "PATCH",
    operationId: "contactcenterinsights.projects.locations.views.patch",
    path: "/v1/{name}",
    pathKeys: ["name"],
    query: { updateMask: z.string().optional().describe("List of fields to update"), ...commonQuery },
    bodyHint: "View resource fields to update",
  },
  {
    name: "list_operations",
    summary: "Lists long-running operations matching a filter.",
    method: "GET",
    operationId: "contactcenterinsights.projects.locations.operations.list",
    path: "/v1/{name}/operations",
    pathKeys: ["name"],
    query: {
      filter: z.string().optional().describe("Standard list filter"),
      pageSize: z.number().int().optional().describe("Standard list page size"),
      pageToken: z.string().optional().describe("Standard list page token"),
      ...commonQuery,
    },
  },
  {
    name: "cancel_operation",
    summary: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.operations.cancel",
    path: "/v1/{name}:cancel",
    pathKeys: ["name"],
    query: commonQuery,
  },
  {
    name: "deploy_issue_model",
    summary: "Deploys an issue model so it can be used in analysis.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.issueModels.deploy",
    path: "/v1/{name}:deploy",
    pathKeys: ["name"],
    query: commonQuery,
    bodyHint: "DeployIssueModelRequest fields",
  },
  {
    name: "export_issue_model",
    summary: "Exports an issue model to the provided destination.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.issueModels.export",
    path: "/v1/{name}:export",
    pathKeys: ["name"],
    query: commonQuery,
    bodyHint: "ExportIssueModelRequest fields",
  },
  {
    name: "undeploy_issue_model",
    summary: "Undeploys an issue model.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.issueModels.undeploy",
    path: "/v1/{name}:undeploy",
    pathKeys: ["name"],
    query: commonQuery,
    bodyHint: "UndeployIssueModelRequest fields",
  },
  {
    name: "list_analyses",
    summary: "Lists analyses under a conversation.",
    method: "GET",
    operationId: "contactcenterinsights.projects.locations.conversations.analyses.list",
    path: "/v1/{parent}/analyses",
    pathKeys: ["parent"],
    query: {
      filter: z.string().optional().describe("Filter reducing results to a subset"),
      pageSize: z.number().int().optional().describe("Maximum number of analyses to return"),
      pageToken: z.string().optional().describe("Continuation token from a prior call"),
      ...commonQuery,
    },
  },
  {
    name: "create_analysis",
    summary: "Creates an analysis; the long-running operation completes when analysis finishes.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.conversations.analyses.create",
    path: "/v1/{parent}/analyses",
    pathKeys: ["parent"],
    query: commonQuery,
    bodyHint: "Analysis resource to create",
  },
  {
    name: "list_conversations",
    summary: "Lists conversations.",
    method: "GET",
    operationId: "contactcenterinsights.projects.locations.conversations.list",
    path: "/v1/{parent}/conversations",
    pathKeys: ["parent"],
    query: {
      filter: z.string().optional().describe("Filter reducing results to a subset"),
      orderBy: z.string().optional().describe("Attribute by which to order conversations"),
      pageSize: z.number().int().optional().describe("Maximum number of conversations to return"),
      pageToken: z.string().optional().describe("Continuation token from a prior call"),
      view: viewEnum.optional().describe("Level of detail of the conversation"),
      ...commonQuery,
    },
  },
  {
    name: "create_conversation",
    summary: "Creates a conversation.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.conversations.create",
    path: "/v1/{parent}/conversations",
    pathKeys: ["parent"],
    query: {
      conversationId: z.string().optional().describe("Unique ID for the new conversation"),
      ...commonQuery,
    },
    bodyHint: "Conversation resource to create",
  },
  {
    name: "bulk_analyze_conversations",
    summary: "Analyzes multiple conversations in a single request.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.conversations.bulkAnalyze",
    path: "/v1/{parent}/conversations:bulkAnalyze",
    pathKeys: ["parent"],
    query: commonQuery,
    bodyHint: "BulkAnalyzeConversationsRequest fields",
  },
  {
    name: "bulk_delete_conversations",
    summary: "Deletes multiple conversations in a single request.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.conversations.bulkDelete",
    path: "/v1/{parent}/conversations:bulkDelete",
    pathKeys: ["parent"],
    query: commonQuery,
    bodyHint: "BulkDeleteConversationsRequest fields",
  },
  {
    name: "ingest_conversations",
    summary: "Imports conversations and processes them according to the user's configuration.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.conversations.ingest",
    path: "/v1/{parent}/conversations:ingest",
    pathKeys: ["parent"],
    query: commonQuery,
    bodyHint: "IngestConversationsRequest fields",
  },
  {
    name: "upload_conversation",
    summary: "Creates a long-running conversation upload operation with optional transcription and redaction.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.conversations.upload",
    path: "/v1/{parent}/conversations:upload",
    pathKeys: ["parent"],
    query: commonQuery,
    bodyHint: "UploadConversationRequest fields",
  },
  {
    name: "export_insights_data",
    summary: "Exports insights data to a destination defined in the request body.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.insightsdata.export",
    path: "/v1/{parent}/insightsdata:export",
    pathKeys: ["parent"],
    query: commonQuery,
    bodyHint: "ExportInsightsDataRequest fields",
  },
  {
    name: "list_issue_models",
    summary: "Lists issue models.",
    method: "GET",
    operationId: "contactcenterinsights.projects.locations.issueModels.list",
    path: "/v1/{parent}/issueModels",
    pathKeys: ["parent"],
    query: commonQuery,
  },
  {
    name: "create_issue_model",
    summary: "Creates an issue model.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.issueModels.create",
    path: "/v1/{parent}/issueModels",
    pathKeys: ["parent"],
    query: commonQuery,
    bodyHint: "IssueModel resource to create",
  },
  {
    name: "import_issue_model",
    summary: "Imports an issue model from a Cloud Storage bucket.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.issueModels.import",
    path: "/v1/{parent}/issueModels:import",
    pathKeys: ["parent"],
    query: commonQuery,
    bodyHint: "ImportIssueModelRequest fields",
  },
  {
    name: "list_issues",
    summary: "Lists issues of an issue model.",
    method: "GET",
    operationId: "contactcenterinsights.projects.locations.issueModels.issues.list",
    path: "/v1/{parent}/issues",
    pathKeys: ["parent"],
    query: commonQuery,
  },
  {
    name: "list_phrase_matchers",
    summary: "Lists phrase matchers.",
    method: "GET",
    operationId: "contactcenterinsights.projects.locations.phraseMatchers.list",
    path: "/v1/{parent}/phraseMatchers",
    pathKeys: ["parent"],
    query: {
      filter: z.string().optional().describe("Filter reducing results to a subset"),
      pageSize: z.number().int().optional().describe("Maximum number of phrase matchers to return"),
      pageToken: z.string().optional().describe("Continuation token from a prior call"),
      ...commonQuery,
    },
  },
  {
    name: "create_phrase_matcher",
    summary: "Creates a phrase matcher.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.phraseMatchers.create",
    path: "/v1/{parent}/phraseMatchers",
    pathKeys: ["parent"],
    query: commonQuery,
    bodyHint: "PhraseMatcher resource to create",
  },
  {
    name: "list_views",
    summary: "Lists views.",
    method: "GET",
    operationId: "contactcenterinsights.projects.locations.views.list",
    path: "/v1/{parent}/views",
    pathKeys: ["parent"],
    query: {
      pageSize: z.number().int().optional().describe("Maximum number of views to return"),
      pageToken: z.string().optional().describe("Continuation token from a prior call"),
      ...commonQuery,
    },
  },
  {
    name: "create_view",
    summary: "Creates a view.",
    method: "POST",
    operationId: "contactcenterinsights.projects.locations.views.create",
    path: "/v1/{parent}/views",
    pathKeys: ["parent"],
    query: commonQuery,
    bodyHint: "View resource to create",
  },
];

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function schemaFor(def: ToolDef): z.ZodObject<z.ZodRawShape> {
  const pathShape: z.ZodRawShape = {};
  for (const key of def.pathKeys) {
    pathShape[key] = z.string().min(1).describe(`Path parameter ${key}`);
  }
  const shape: z.ZodRawShape = { ...pathShape, ...def.query };
  if (def.bodyHint !== undefined) {
    shape.body = bodySchema(def.bodyHint);
  }
  return z.object(shape).strict();
}

function makeTool(client: OrchidClient, def: ToolDef): McpTool {
  const schema = schemaFor(def);
  const queryKeys = Object.keys(def.query);
  return {
    name: def.name,
    description: `${def.summary} (${def.method} ${def.path})`,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: schema,
    handler: async (input) => {
      try {
        const parsed = schema.parse(input) as Record<string, unknown>;
        const pathParams: PathParams = {};
        for (const key of def.pathKeys) {
          pathParams[key] = String(parsed[key]);
        }
        const query: Record<string, QueryValue> = {};
        for (const key of queryKeys) {
          const value = parsed[key];
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            query[key] = value;
          }
        }
        const rawBody = parsed.body;
        const args: CallArgs = { query };
        if (isRecord(rawBody)) {
          args.body = rawBody;
        }
        return textResult(await client.call(def.method, def.path, pathParams, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return DEFS.map((def) => makeTool(client, def));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
