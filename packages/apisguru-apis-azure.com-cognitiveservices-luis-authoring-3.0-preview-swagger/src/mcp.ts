import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type JsonValue,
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

/** Semantic MCP server exposing every operation of the LUIS Authoring API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-luis-authoring-3.0-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Parsed shape every tool input is normalised into. */
interface ToolInput {
  readonly path: PathParams;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: JsonValue;
}

const jsonBodySchema = z.union([
  z.record(z.string(), z.unknown()),
  z.array(z.unknown()),
  z.string(),
  z.number(),
  z.boolean(),
]);

const uuidPathSchema = z.string().min(1).describe("GUID identifier");
const integerPathSchema = z.number().int().describe("Numeric identifier");

const PATH_PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  appId: uuidPathSchema,
  versionId: z.string().min(1).describe("Version identifier such as 0.1"),
  clEntityId: uuidPathSchema,
  cEntityId: uuidPathSchema,
  hEntityId: uuidPathSchema,
  hChildId: uuidPathSchema,
  cChildId: uuidPathSchema,
  entityId: uuidPathSchema,
  roleId: uuidPathSchema,
  prebuiltId: uuidPathSchema,
  regexEntityId: uuidPathSchema,
  patternId: uuidPathSchema,
  modelId: uuidPathSchema,
  intentId: uuidPathSchema,
  culture: z.string().min(1).describe("Culture code such as en-us"),
  domainName: z.string().min(1).describe("Prebuilt domain name"),
  slotName: z.string().min(1).describe("Publishing slot: production or staging"),
  subListId: integerPathSchema,
  itemId: integerPathSchema,
  exampleId: integerPathSchema,
  phraselistId: integerPathSchema,
};

const skipTake = {
  skip: z.number().int().min(0).optional().describe("Number of entries to skip"),
  take: z.number().int().min(1).optional().describe("Maximum number of entries to return"),
} satisfies Record<string, z.ZodTypeAny>;

const takeOnly = {
  take: z.number().int().min(1).optional().describe("Maximum number of entries to return"),
} satisfies Record<string, z.ZodTypeAny>;

/** Query parameters declared by each operation in the OpenAPI document. */
const QUERY_PARAMS: Readonly<Record<string, Record<string, z.ZodTypeAny>>> = {
  Apps_List: { ...skipTake },
  Apps_Import: { appName: z.string().min(1).optional().describe("Optional name for the imported application") },
  Apps_Delete: { force: z.boolean().optional().describe("Force deletion of the application") },
  Versions_List: { ...skipTake },
  Versions_Import: { versionId: z.string().min(1).optional().describe("Version id to import as") },
  Model_DeleteIntent: {
    deleteUtterances: z.boolean().optional().describe("Also delete the intent's example utterances"),
  },
  Model_ListClosedLists: { ...skipTake },
  Model_ListCompositeEntities: { ...skipTake },
  Model_ListEntities: { ...skipTake },
  Model_ListEntitySuggestions: { ...takeOnly },
  Model_ListHierarchicalEntities: { ...skipTake },
  Model_ListIntents: { ...skipTake },
  Model_ListIntentSuggestions: { ...takeOnly },
  Model_ListModels: { ...skipTake },
  Model_ListPatternAnyEntityInfos: { ...skipTake },
  Model_ListPrebuilts: { ...skipTake },
  Model_ListRegexEntityInfos: { ...skipTake },
  Model_Examples: { ...skipTake },
  Examples_List: { ...skipTake },
  Features_List: { ...skipTake },
  Features_ListPhraseLists: { ...skipTake },
  Pattern_ListIntentPatterns: { ...skipTake },
  Pattern_ListPatterns: { ...skipTake },
};

/** Operations whose OpenAPI request body is mandatory. */
const REQUIRES_BODY: ReadonlySet<string> = new Set([
  "POST /apps/",
  "POST /apps/customprebuiltdomains",
  "POST /apps/import",
  "PUT /apps/{appId}",
  "DELETE /apps/{appId}/azureaccounts",
  "POST /apps/{appId}/azureaccounts",
  "DELETE /apps/{appId}/permissions",
  "POST /apps/{appId}/permissions",
  "PUT /apps/{appId}/permissions",
  "POST /apps/{appId}/publish",
  "PUT /apps/{appId}/publishsettings",
  "PUT /apps/{appId}/settings",
  "POST /apps/{appId}/versions/import",
  "PUT /apps/{appId}/versions/{versionId}/",
  "POST /apps/{appId}/versions/{versionId}/clone",
  "POST /apps/{appId}/versions/{versionId}/closedlists",
  "PATCH /apps/{appId}/versions/{versionId}/closedlists/{clEntityId}",
  "PUT /apps/{appId}/versions/{versionId}/closedlists/{clEntityId}",
  "POST /apps/{appId}/versions/{versionId}/closedlists/{clEntityId}/sublists",
  "PUT /apps/{appId}/versions/{versionId}/closedlists/{clEntityId}/sublists/{subListId}",
  "POST /apps/{appId}/versions/{versionId}/closedlists/{entityId}/roles",
  "PUT /apps/{appId}/versions/{versionId}/closedlists/{entityId}/roles/{roleId}",
  "PUT /apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}",
  "POST /apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/children",
  "POST /apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/roles",
  "PUT /apps/{appId}/versions/{versionId}/compositeentities/{cEntityId}/roles/{roleId}",
  "POST /apps/{appId}/versions/{versionId}/customprebuiltdomains",
  "POST /apps/{appId}/versions/{versionId}/customprebuiltentities",
  "POST /apps/{appId}/versions/{versionId}/customprebuiltentities/{entityId}/roles",
  "PUT /apps/{appId}/versions/{versionId}/customprebuiltentities/{entityId}/roles/{roleId}",
  "POST /apps/{appId}/versions/{versionId}/customprebuiltintents",
  "POST /apps/{appId}/versions/{versionId}/entities",
  "PATCH /apps/{appId}/versions/{versionId}/entities/{entityId}",
  "POST /apps/{appId}/versions/{versionId}/entities/{entityId}/children",
  "DELETE /apps/{appId}/versions/{versionId}/entities/{entityId}/features",
  "POST /apps/{appId}/versions/{versionId}/entities/{entityId}/features",
  "PUT /apps/{appId}/versions/{versionId}/entities/{entityId}/features",
  "POST /apps/{appId}/versions/{versionId}/entities/{entityId}/roles",
  "PUT /apps/{appId}/versions/{versionId}/entities/{entityId}/roles/{roleId}",
  "POST /apps/{appId}/versions/{versionId}/example",
  "POST /apps/{appId}/versions/{versionId}/examples",
  "PATCH /apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}",
  "PATCH /apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/children/{hChildId}",
  "POST /apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/roles",
  "PUT /apps/{appId}/versions/{versionId}/hierarchicalentities/{hEntityId}/roles/{roleId}",
  "POST /apps/{appId}/versions/{versionId}/intents",
  "PUT /apps/{appId}/versions/{versionId}/intents/{intentId}",
  "DELETE /apps/{appId}/versions/{versionId}/intents/{intentId}/features",
  "POST /apps/{appId}/versions/{versionId}/intents/{intentId}/features",
  "PUT /apps/{appId}/versions/{versionId}/intents/{intentId}/features",
  "POST /apps/{appId}/versions/{versionId}/patternanyentities",
  "PUT /apps/{appId}/versions/{versionId}/patternanyentities/{entityId}",
  "POST /apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/explicitlist",
  "PUT /apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/explicitlist/{itemId}",
  "POST /apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/roles",
  "PUT /apps/{appId}/versions/{versionId}/patternanyentities/{entityId}/roles/{roleId}",
  "POST /apps/{appId}/versions/{versionId}/patternrule",
  "DELETE /apps/{appId}/versions/{versionId}/patternrules",
  "POST /apps/{appId}/versions/{versionId}/patternrules",
  "PUT /apps/{appId}/versions/{versionId}/patternrules",
  "PUT /apps/{appId}/versions/{versionId}/patternrules/{patternId}",
  "POST /apps/{appId}/versions/{versionId}/phraselists",
  "POST /apps/{appId}/versions/{versionId}/prebuilts",
  "POST /apps/{appId}/versions/{versionId}/prebuilts/{entityId}/roles",
  "PUT /apps/{appId}/versions/{versionId}/prebuilts/{entityId}/roles/{roleId}",
  "POST /apps/{appId}/versions/{versionId}/regexentities",
  "POST /apps/{appId}/versions/{versionId}/regexentities/{entityId}/roles",
  "PUT /apps/{appId}/versions/{versionId}/regexentities/{entityId}/roles/{roleId}",
  "PUT /apps/{appId}/versions/{versionId}/regexentities/{regexEntityId}",
  "PUT /apps/{appId}/versions/{versionId}/settings",
  "DELETE /apps/{appId}/versions/{versionId}/suggest",
]);

function toSnakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const names = pathParamNames(endpoint.path);
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    pathShape[name] = PATH_PARAM_SCHEMAS[name] ?? z.string().min(1);
  }
  const queryShape = QUERY_PARAMS[endpoint.operationId] ?? {};
  const bodySchema = REQUIRES_BODY.has(`${endpoint.method} ${endpoint.path}`)
    ? jsonBodySchema.describe("OpenAPI request body")
    : jsonBodySchema.optional().describe("Optional OpenAPI request body");

  const inputSchema = z
    .object({
      path: z.object(pathShape).strict().describe("Path parameters"),
      query: z.object(queryShape).strict().optional().describe("Query parameters"),
      body: bodySchema,
    })
    .strict();

  const pathSummary = names.length > 0 ? ` Path parameters: ${names.join(", ")}.` : "";
  const querySummary = Object.keys(queryShape).length > 0 ? ` Query parameters: ${Object.keys(queryShape).join(", ")}.` : "";

  return {
    name: toSnakeCase(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the LUIS Authoring API.${pathSummary}${querySummary}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        const details = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ");
        return { content: [{ type: "text", text: `Invalid input: ${details}` }], isError: true };
      }
      const data = parsed.data as ToolInput;
      try {
        const result = await client.call(endpoint.operationId, {
          pathParams: data.path,
          query: data.query,
          body: data.body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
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

export type { ClientOptions };
