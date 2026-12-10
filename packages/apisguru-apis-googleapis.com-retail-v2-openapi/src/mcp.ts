import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Retail API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-retail-v2-openapi";
const SERVER_VERSION = "0.0.1";

/** Query parameters shared by every operation of the Google discovery document. */
const COMMON_QUERY = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
] as const;

interface ToolDef {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly queryKeys: readonly string[];
}

const TOOL_DEFS: readonly ToolDef[] = [
  {
    name: "add_catalog_attribute",
    description: "Add a CatalogAttribute to an AttributesConfig (POST /v2/{attributesConfig}:addCatalogAttribute).",
    method: "POST",
    path: "/v2/{attributesConfig}:addCatalogAttribute",
    operationId: "addCatalogAttribute",
    queryKeys: [],
  },
  {
    name: "remove_catalog_attribute",
    description: "Remove a CatalogAttribute from an AttributesConfig (POST /v2/{attributesConfig}:removeCatalogAttribute).",
    method: "POST",
    path: "/v2/{attributesConfig}:removeCatalogAttribute",
    operationId: "removeCatalogAttribute",
    queryKeys: [],
  },
  {
    name: "replace_catalog_attribute",
    description: "Replace a CatalogAttribute in an AttributesConfig (POST /v2/{attributesConfig}:replaceCatalogAttribute).",
    method: "POST",
    path: "/v2/{attributesConfig}:replaceCatalogAttribute",
    operationId: "replaceCatalogAttribute",
    queryKeys: [],
  },
  {
    name: "complete_query",
    description: "Complete a query prefix with keyword suggestions for a catalog (GET /v2/{catalog}:completeQuery).",
    method: "GET",
    path: "/v2/{catalog}:completeQuery",
    operationId: "completeQuery",
    queryKeys: ["dataset", "deviceType", "entity", "languageCodes", "maxSuggestions", "query", "visitorId"],
  },
  {
    name: "export_analytics_metrics",
    description: "Export analytics metrics for a catalog to BigQuery or Cloud Storage (POST /v2/{catalog}:exportAnalyticsMetrics).",
    method: "POST",
    path: "/v2/{catalog}:exportAnalyticsMetrics",
    operationId: "exportAnalyticsMetrics",
    queryKeys: [],
  },
  {
    name: "get_default_branch",
    description: "Read the default branch currently configured on a catalog (GET /v2/{catalog}:getDefaultBranch).",
    method: "GET",
    path: "/v2/{catalog}:getDefaultBranch",
    operationId: "getDefaultBranch",
    queryKeys: [],
  },
  {
    name: "set_default_branch",
    description: "Set the default branch of a catalog (POST /v2/{catalog}:setDefaultBranch).",
    method: "POST",
    path: "/v2/{catalog}:setDefaultBranch",
    operationId: "setDefaultBranch",
    queryKeys: [],
  },
  {
    name: "delete_serving_config",
    description: "Delete a ServingConfig by resource name (DELETE /v2/{name}).",
    method: "DELETE",
    path: "/v2/{name}",
    operationId: "deleteServingConfig",
    queryKeys: [],
  },
  {
    name: "get_operation",
    description: "Get the latest state of a long-running operation (GET /v2/{name}).",
    method: "GET",
    path: "/v2/{name}",
    operationId: "getOperation",
    queryKeys: [],
  },
  {
    name: "patch_serving_config",
    description: "Update a ServingConfig by resource name (PATCH /v2/{name}).",
    method: "PATCH",
    path: "/v2/{name}",
    operationId: "patchServingConfig",
    queryKeys: ["updateMask"],
  },
  {
    name: "list_operations",
    description: "List long-running operations under a resource (GET /v2/{name}/operations).",
    method: "GET",
    path: "/v2/{name}/operations",
    operationId: "listOperations",
    queryKeys: ["filter", "pageSize", "pageToken"],
  },
  {
    name: "pause_model",
    description: "Pause training for a model (POST /v2/{name}:pause).",
    method: "POST",
    path: "/v2/{name}:pause",
    operationId: "pauseModel",
    queryKeys: [],
  },
  {
    name: "resume_model",
    description: "Resume training for a model (POST /v2/{name}:resume).",
    method: "POST",
    path: "/v2/{name}:resume",
    operationId: "resumeModel",
    queryKeys: [],
  },
  {
    name: "set_inventory",
    description: "Update inventory information for a product (POST /v2/{name}:setInventory).",
    method: "POST",
    path: "/v2/{name}:setInventory",
    operationId: "setInventory",
    queryKeys: [],
  },
  {
    name: "tune_model",
    description: "Tune an existing model (POST /v2/{name}:tune).",
    method: "POST",
    path: "/v2/{name}:tune",
    operationId: "tuneModel",
    queryKeys: [],
  },
  {
    name: "list_catalogs",
    description: "List the catalogs associated with a project location (GET /v2/{parent}/catalogs).",
    method: "GET",
    path: "/v2/{parent}/catalogs",
    operationId: "listCatalogs",
    queryKeys: ["pageSize", "pageToken"],
  },
  {
    name: "import_completion_data",
    description: "Bulk import completion suggestions for a catalog (POST /v2/{parent}/completionData:import).",
    method: "POST",
    path: "/v2/{parent}/completionData:import",
    operationId: "importCompletionData",
    queryKeys: [],
  },
  {
    name: "list_controls",
    description: "List the controls of a catalog (GET /v2/{parent}/controls).",
    method: "GET",
    path: "/v2/{parent}/controls",
    operationId: "listControls",
    queryKeys: ["filter", "pageSize", "pageToken"],
  },
  {
    name: "create_control",
    description: "Create a control inside a catalog (POST /v2/{parent}/controls).",
    method: "POST",
    path: "/v2/{parent}/controls",
    operationId: "createControl",
    queryKeys: ["controlId"],
  },
  {
    name: "list_models",
    description: "List the models linked to a catalog (GET /v2/{parent}/models).",
    method: "GET",
    path: "/v2/{parent}/models",
    operationId: "listModels",
    queryKeys: ["pageSize", "pageToken"],
  },
  {
    name: "create_model",
    description: "Create a recommendation model (POST /v2/{parent}/models).",
    method: "POST",
    path: "/v2/{parent}/models",
    operationId: "createModel",
    queryKeys: ["dryRun"],
  },
  {
    name: "list_products",
    description: "List the products of a branch (GET /v2/{parent}/products).",
    method: "GET",
    path: "/v2/{parent}/products",
    operationId: "listProducts",
    queryKeys: ["filter", "pageSize", "pageToken", "readMask"],
  },
  {
    name: "create_product",
    description: "Create a product under a branch (POST /v2/{parent}/products).",
    method: "POST",
    path: "/v2/{parent}/products",
    operationId: "createProduct",
    queryKeys: ["productId"],
  },
  {
    name: "import_products",
    description: "Bulk import products into a branch (POST /v2/{parent}/products:import).",
    method: "POST",
    path: "/v2/{parent}/products:import",
    operationId: "importProducts",
    queryKeys: [],
  },
  {
    name: "purge_products",
    description: "Permanently delete selected products of a branch (POST /v2/{parent}/products:purge).",
    method: "POST",
    path: "/v2/{parent}/products:purge",
    operationId: "purgeProducts",
    queryKeys: [],
  },
  {
    name: "list_serving_configs",
    description: "List the serving configs of a catalog (GET /v2/{parent}/servingConfigs).",
    method: "GET",
    path: "/v2/{parent}/servingConfigs",
    operationId: "listServingConfigs",
    queryKeys: ["pageSize", "pageToken"],
  },
  {
    name: "create_serving_config",
    description: "Create a serving config inside a catalog (POST /v2/{parent}/servingConfigs).",
    method: "POST",
    path: "/v2/{parent}/servingConfigs",
    operationId: "createServingConfig",
    queryKeys: ["servingConfigId"],
  },
  {
    name: "collect_user_event",
    description: "Record a single browser user event (GET /v2/{parent}/userEvents:collect).",
    method: "GET",
    path: "/v2/{parent}/userEvents:collect",
    operationId: "collectUserEvent",
    queryKeys: ["ets", "prebuiltRule", "rawJson", "uri", "userEvent"],
  },
  {
    name: "import_user_events",
    description: "Bulk import user events for a catalog (POST /v2/{parent}/userEvents:import).",
    method: "POST",
    path: "/v2/{parent}/userEvents:import",
    operationId: "importUserEvents",
    queryKeys: [],
  },
  {
    name: "purge_user_events",
    description: "Delete user events matching a filter (POST /v2/{parent}/userEvents:purge).",
    method: "POST",
    path: "/v2/{parent}/userEvents:purge",
    operationId: "purgeUserEvents",
    queryKeys: [],
  },
  {
    name: "rejoin_user_events",
    description: "Rejoin user events with the latest product catalog (POST /v2/{parent}/userEvents:rejoin).",
    method: "POST",
    path: "/v2/{parent}/userEvents:rejoin",
    operationId: "rejoinUserEvents",
    queryKeys: [],
  },
  {
    name: "write_user_event",
    description: "Write a single user event (POST /v2/{parent}/userEvents:write).",
    method: "POST",
    path: "/v2/{parent}/userEvents:write",
    operationId: "writeUserEvent",
    queryKeys: ["writeAsync"],
  },
  {
    name: "predict",
    description: "Make a recommendation prediction (POST /v2/{placement}:predict).",
    method: "POST",
    path: "/v2/{placement}:predict",
    operationId: "predict",
    queryKeys: [],
  },
  {
    name: "search",
    description: "Perform a product search (POST /v2/{placement}:search).",
    method: "POST",
    path: "/v2/{placement}:search",
    operationId: "search",
    queryKeys: [],
  },
  {
    name: "add_fulfillment_places",
    description: "Incrementally add fulfillment place IDs to a product (POST /v2/{product}:addFulfillmentPlaces).",
    method: "POST",
    path: "/v2/{product}:addFulfillmentPlaces",
    operationId: "addFulfillmentPlaces",
    queryKeys: [],
  },
  {
    name: "add_local_inventories",
    description: "Update local inventory information at a list of places (POST /v2/{product}:addLocalInventories).",
    method: "POST",
    path: "/v2/{product}:addLocalInventories",
    operationId: "addLocalInventories",
    queryKeys: [],
  },
  {
    name: "remove_fulfillment_places",
    description: "Incrementally remove fulfillment place IDs from a product (POST /v2/{product}:removeFulfillmentPlaces).",
    method: "POST",
    path: "/v2/{product}:removeFulfillmentPlaces",
    operationId: "removeFulfillmentPlaces",
    queryKeys: [],
  },
  {
    name: "remove_local_inventories",
    description: "Remove local inventory information at a list of places (POST /v2/{product}:removeLocalInventories).",
    method: "POST",
    path: "/v2/{product}:removeLocalInventories",
    operationId: "removeLocalInventories",
    queryKeys: [],
  },
  {
    name: "add_control",
    description: "Enable a control on a serving config (POST /v2/{servingConfig}:addControl).",
    method: "POST",
    path: "/v2/{servingConfig}:addControl",
    operationId: "addControl",
    queryKeys: [],
  },
  {
    name: "remove_control",
    description: "Disable a control on a serving config (POST /v2/{servingConfig}:removeControl).",
    method: "POST",
    path: "/v2/{servingConfig}:removeControl",
    operationId: "removeControl",
    queryKeys: [],
  },
];

/** Extract the first `{param}` placeholder of an OpenAPI path template. */
function pathParamOf(template: string): string {
  const match = /\{([^}]+)\}/.exec(template);
  if (!match || match[1] === undefined) {
    throw new Error(`Path template without placeholder: ${template}`);
  }
  return match[1];
}

/** Strict Zod schema for one tool: the path parameter plus optional query/body. */
function schemaFor(pathParam: string, queryKeys: readonly string[]): z.ZodTypeAny {
  const queryShape: Record<string, z.ZodTypeAny> = {};
  for (const key of queryKeys) {
    queryShape[key] = z.union([z.string(), z.number(), z.boolean()]).optional();
  }
  return z
    .object({
      [pathParam]: z.string().min(1).describe(`Required path parameter ${pathParam}.`),
      query: z
        .object(queryShape)
        .strict()
        .optional()
        .describe("Query string parameters, named exactly as in the OpenAPI document."),
      body: z.record(z.string(), z.unknown()).optional().describe("JSON request body."),
    })
    .strict();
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

function makeHandler(client: OrchidClient, def: ToolDef, schema: z.ZodTypeAny): (input: unknown) => Promise<McpToolResult> {
  const pathParam = pathParamOf(def.path);
  return async (input: unknown): Promise<McpToolResult> => {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return errorResult(parsed.error);
    }
    const data = parsed.data as Record<string, unknown>;
    const pathValue = data[pathParam];
    if (typeof pathValue !== "string") {
      return errorResult(new Error(`Missing path parameter ${pathParam}`));
    }
    const query = data["query"] as Record<string, string | number | boolean> | undefined;
    try {
      const result: JsonObject = await client.call(
        def.method,
        def.path,
        { [pathParam]: pathValue },
        { query, body: data["body"] }
      );
      return textResult(result);
    } catch (error) {
      return errorResult(error);
    }
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [];
  for (const def of TOOL_DEFS) {
    const schema = schemaFor(pathParamOf(def.path), [...COMMON_QUERY, ...def.queryKeys]);
    tools.push({
      name: def.name,
      description: def.description,
      method: def.method,
      path: def.path,
      operationId: def.operationId,
      inputSchema: schema,
      handler: makeHandler(client, def, schema),
    });
  }
  return tools;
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
