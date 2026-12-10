import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type APIKeyRequest,
  type ApplicationInsightsComponentAPIKey,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Application Insights API Keys API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-componentapikeys_api-2015-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const API_KEYS_ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/APIKeys/{keyId}";
const API_KEYS_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/ApiKeys";

const scopeSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The ID of the target subscription."),
    resourceGroupName: z
      .string()
      .min(1)
      .max(90)
      .describe("The name of the resource group. The name is case insensitive."),
    resourceName: z.string().min(1).describe("The name of the Application Insights component resource."),
  })
  .strict();

const apiKeyScopeSchema = scopeSchema
  .extend({
    keyId: z.string().min(1).describe("The API Key ID. This is unique within an Application Insights component."),
  })
  .strict();

const createApiKeySchema = scopeSchema
  .extend({
    body: z
      .object({
        linkedReadProperties: z
          .array(z.string())
          .optional()
          .describe("The read access rights of this API Key."),
        linkedWriteProperties: z
          .array(z.string())
          .optional()
          .describe("The write access rights of this API Key."),
        name: z.string().optional().describe("The name of the API Key."),
      })
      .strict()
      .describe("Properties that need to be specified to create an API key of a component."),
  })
  .strict();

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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "api_keys_delete",
      description: "Delete an API Key of an Application Insights component (DELETE .../APIKeys/{keyId}).",
      method: "DELETE",
      path: API_KEYS_ITEM_PATH,
      operationId: "APIKeys_Delete",
      inputSchema: apiKeyScopeSchema,
      handler: (input) =>
        run(apiKeyScopeSchema, input, async (parsed): Promise<ApplicationInsightsComponentAPIKey> =>
          client.deleteApiKey(parsed)
        ),
    },
    {
      name: "api_keys_get",
      description: "Get the API Key for this key id from an Application Insights component (GET .../APIKeys/{keyId}).",
      method: "GET",
      path: API_KEYS_ITEM_PATH,
      operationId: "APIKeys_Get",
      inputSchema: apiKeyScopeSchema,
      handler: (input) =>
        run(apiKeyScopeSchema, input, async (parsed): Promise<ApplicationInsightsComponentAPIKey> =>
          client.getApiKey(parsed)
        ),
    },
    {
      name: "api_keys_list",
      description: "Gets a list of API keys of an Application Insights component (GET .../ApiKeys).",
      method: "GET",
      path: API_KEYS_COLLECTION_PATH,
      operationId: "APIKeys_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed) => client.listApiKeys(parsed)),
    },
    {
      name: "api_keys_create",
      description: "Create an API Key of an Application Insights component (POST .../ApiKeys).",
      method: "POST",
      path: API_KEYS_COLLECTION_PATH,
      operationId: "APIKeys_Create",
      inputSchema: createApiKeySchema,
      handler: (input) =>
        run(createApiKeySchema, input, async (parsed): Promise<ApplicationInsightsComponentAPIKey> => {
          const body: APIKeyRequest = parsed.body;
          return client.createApiKey(parsed, body);
        }),
    },
  ];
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
