import { z } from "zod";
import {
  ApiError,
  LuisClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type Json,
  type PathParams,
  type QueryValue,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the LUIS Programmatic API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-luis-programmatic-v2.0-swagger";
const SERVER_VERSION = "0.0.1";

const uuid = z.string().min(1).describe("Resource identifier");
const numericId = z.number().int().describe("Integer path identifier");

const PATH_PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  appId: uuid,
  versionId: z.string().min(1).describe("Application version, e.g. 0.1"),
  clEntityId: uuid,
  cEntityId: uuid,
  hEntityId: uuid,
  intentId: uuid,
  entityId: uuid,
  prebuiltId: uuid,
  cChildId: uuid,
  hChildId: uuid,
  patternId: numericId,
  phraselistId: numericId,
  subListId: numericId,
  exampleId: z.number().int().describe("Example label identifier"),
  culture: z.string().min(1).describe("Culture code, e.g. en-us"),
  domainName: z.string().min(1).describe("Prebuilt domain name, e.g. Web"),
};

const skip = z.number().int().min(0).optional().describe("Number of entries to skip (default 0)");
const take = z
  .number()
  .int()
  .min(0)
  .max(500)
  .optional()
  .describe("Number of entries to return, at most 500 (default 100)");

const page: z.ZodRawShape = { skip, take };

const QUERY_EXTRAS: Readonly<Record<string, z.ZodRawShape>> = {
  Apps_List: page,
  Apps_Import: { appName: z.string().min(1).optional().describe("Name for the imported application") },
  Versions_List: page,
  Versions_Import: { versionId: z.string().min(1).optional().describe("Version ID to import as") },
  Model_ListClosedLists: page,
  Model_ListCompositeEntities: page,
  Model_ListEntities: page,
  Model_ListHierarchicalEntities: page,
  Model_ListIntents: page,
  Model_ListModels: page,
  Model_ListPrebuilts: page,
  Model_GetEntitySuggestions: { take },
  Model_GetIntentSuggestions: { take },
  Model_DeleteIntent: {
    deleteUtterances: z
      .boolean()
      .optional()
      .describe("Delete the intent's utterances instead of moving them to None"),
  },
  Examples_List: page,
  Features_List: page,
  Features_ListPhraseLists: page,
  Features_GetApplicationVersionPatternFeatures: page,
};

const jsonBody = z
  .union([z.record(z.unknown()), z.array(z.unknown()), z.string(), z.number(), z.boolean(), z.null()])
  .describe("JSON request payload");

const BODY_OPERATIONS: ReadonlySet<string> = new Set([
  "Apps_Add",
  "Apps_AddCustomPrebuiltDomain",
  "Apps_Import",
  "Apps_Update",
  "Apps_Publish",
  "Apps_UpdateSettings",
  "Permissions_Add",
  "Permissions_Delete",
  "Permissions_Update",
  "Versions_Import",
  "Versions_Update",
  "Versions_Clone",
  "Versions_DeleteUnlabelledUtterance",
  "Model_AddClosedList",
  "Model_PatchClosedList",
  "Model_UpdateClosedList",
  "Model_AddSubList",
  "Model_UpdateSubList",
  "Model_AddCompositeEntity",
  "Model_UpdateCompositeEntity",
  "Model_AddCompositeEntityChild",
  "Model_AddCustomPrebuiltDomain",
  "Model_AddCustomPrebuiltEntity",
  "Model_AddCustomPrebuiltIntent",
  "Model_AddEntity",
  "Model_UpdateEntity",
  "Model_AddHierarchicalEntity",
  "Model_UpdateHierarchicalEntity",
  "Model_AddHierarchicalEntityChild",
  "Model_UpdateHierarchicalEntityChild",
  "Model_AddIntent",
  "Model_UpdateIntent",
  "Model_AddPrebuilt",
  "Examples_Add",
  "Examples_Batch",
  "Features_CreatePatternFeature",
  "Features_UpdatePatternFeature",
  "Features_AddPhraseList",
  "Features_UpdatePhraseList",
]);

const GROUP_HINTS: Readonly<Record<string, string>> = {
  Apps: "Application lifecycle",
  Versions: "Application version lifecycle",
  Model: "Intent, entity and feature model management",
  Features: "Pattern and phraselist feature management",
  Examples: "Labeled example management",
  Permissions: "Application access-list management",
  Train: "Model training and training status",
};

function groupOf(operationId: string): string {
  return operationId.split("_")[0] ?? operationId;
}

function humanize(operationId: string): string {
  const parts = operationId.split("_");
  const tail = parts.slice(1).join(" ") || operationId;
  return tail
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

function describe(endpoint: EndpointSpec): string {
  const hint = GROUP_HINTS[groupOf(endpoint.operationId)] ?? "API operation";
  const action = humanize(endpoint.operationId) || endpoint.operationId;
  return `${hint}: ${action} (${endpoint.method} ${endpoint.path}).`;
}

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) {
      names.push(name);
    }
  }
  return names;
}

function toJson(value: unknown): Json | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value as Json;
  }
  if (typeof value === "object") {
    return value as Json;
  }
  return undefined;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

interface ToolBlueprint {
  readonly endpoint: EndpointSpec;
  readonly pathNames: readonly string[];
  readonly queryNames: readonly string[];
  readonly hasBody: boolean;
  readonly schema: z.ZodObject<z.ZodRawShape, "strict">;
}

function blueprint(endpoint: EndpointSpec): ToolBlueprint {
  const shape: z.ZodRawShape = {};
  const pathNames = pathParamNames(endpoint.path);
  for (const name of pathNames) {
    shape[name] = PATH_PARAM_SCHEMAS[name] ?? z.string().min(1);
  }
  const extras = QUERY_EXTRAS[endpoint.operationId] ?? {};
  for (const [name, schema] of Object.entries(extras)) {
    shape[name] = schema;
  }
  const hasBody = BODY_OPERATIONS.has(endpoint.operationId);
  if (hasBody) {
    shape.body = jsonBody;
  }
  return {
    endpoint,
    pathNames,
    queryNames: Object.keys(extras),
    hasBody,
    schema: z.object(shape).strict(),
  };
}

const BLUEPRINTS: readonly ToolBlueprint[] = SDK_ENDPOINTS.map(blueprint);

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: LuisClient, options: RequestOptions = {}): readonly McpTool[] {
  return BLUEPRINTS.map((plan) => {
    const { endpoint } = plan;
    return {
      name: endpoint.operationId,
      description: describe(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: plan.schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = plan.schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data: Record<string, unknown> = parsed.data;
        const pathParams: PathParams = {};
        for (const name of plan.pathNames) {
          const raw = data[name];
          if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
            pathParams[name] = raw;
          }
        }
        const query: Record<string, QueryValue> = {};
        for (const name of plan.queryNames) {
          const raw = data[name];
          if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
            query[name] = raw;
          }
        }
        const body = plan.hasBody ? toJson(data.body) : undefined;
        try {
          const result = await client.call<Json>(
            endpoint.operationId,
            { path: pathParams, query, body },
            options
          );
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LuisClient, options: RequestOptions = {}): McpServer {
  const tools = createMcpTools(client, options);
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LuisClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LuisClient());

export type { ClientOptions, EndpointSpec };
