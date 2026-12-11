import { z } from "zod";
import { ApiError, OrchidClient } from "./client";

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

/** Semantic MCP server exposing every operation of the tenant settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-40";
const SERVER_VERSION = "2023-03-01-preview";

const SETTINGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/settings";

const listSchema = z
  .object({
    subscriptionId: z.string().min(1).optional().describe("Azure subscription id (defaults to the client value)"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service name"),
    filter: z.string().min(1).optional().describe("OData $filter expression; not used by the service"),
    apiVersion: z.string().min(1).optional().describe("api-version query override"),
    accessToken: z.string().min(1).optional().describe("Bearer token overriding the client credential"),
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: z.string().min(1).optional().describe("Azure subscription id (defaults to the client value)"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service name"),
    settingsType: z.string().min(1).describe("Tenant settings entity type, for example public"),
    apiVersion: z.string().min(1).optional().describe("api-version query override"),
    accessToken: z.string().min(1).optional().describe("Bearer token overriding the client credential"),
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
      name: "tenant_settings_list_by_service",
      description:
        "List the public tenant settings of an API Management service instance from GET .../settings.",
      method: "GET",
      path: SETTINGS_PATH,
      operationId: "TenantSettings_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.withSubscription(parsed.subscriptionId).listTenantSettings(
            parsed.resourceGroupName,
            parsed.serviceName,
            { filter: parsed.filter, apiVersion: parsed.apiVersion, accessToken: parsed.accessToken }
          )
        ),
    },
    {
      name: "tenant_settings_get",
      description:
        "Get one tenant settings entity (for example public) of an API Management service from GET .../settings/{settingsType}.",
      method: "GET",
      path: `${SETTINGS_PATH}/{settingsType}`,
      operationId: "TenantSettings_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.withSubscription(parsed.subscriptionId).getTenantSetting(
            parsed.resourceGroupName,
            parsed.serviceName,
            parsed.settingsType,
            { apiVersion: parsed.apiVersion, accessToken: parsed.accessToken }
          )
        ),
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
