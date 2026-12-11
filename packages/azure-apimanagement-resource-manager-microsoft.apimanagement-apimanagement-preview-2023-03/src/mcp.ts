import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PortalConfigCollection,
  type PortalConfigContract,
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

/** Semantic MCP server exposing every operation of the developer portal API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03";
const SERVER_VERSION = "2023-03-01-preview";

const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PORTAL_CONFIGS_PATH = `${SERVICE_ROOT}/portalconfigs`;
const PORTAL_CONFIG_PATH = `${PORTAL_CONFIGS_PATH}/{portalConfigId}`;

const servicePathSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
    resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
    serviceName: z.string().min(1).describe("API Management service name"),
  })
  .strict();

const portalConfigPathSchema = servicePathSchema
  .extend({
    portalConfigId: z.string().min(1).describe("Developer portal configuration identifier"),
    ifMatch: z.string().min(1).optional().describe("ETag for optimistic concurrency (If-Match)"),
    ifNoneMatch: z.string().min(1).optional().describe("ETag to skip unchanged resources (If-None-Match)"),
  })
  .strict();

const portalConfigBodySchema = z
  .object({
    properties: z
      .record(z.string(), z.unknown())
      .describe("Portal configuration properties such as enableBasicAuth or signin settings"),
    id: z.string().min(1).optional().describe("ARM resource id"),
    name: z.string().min(1).optional().describe("ARM resource name"),
    type: z.string().min(1).optional().describe("ARM resource type"),
  })
  .strict();

const updateSchema = portalConfigPathSchema.extend({
  body: portalConfigBodySchema.describe("Updated developer portal configuration"),
});

const createOrUpdateSchema = portalConfigPathSchema.extend({
  body: portalConfigBodySchema.describe("Developer portal configuration to create or replace"),
});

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function toContract(body: z.infer<typeof portalConfigBodySchema>): PortalConfigContract {
  const contract: Record<string, unknown> = { properties: body.properties };
  if (body.id !== undefined) {
    contract["id"] = body.id;
  }
  if (body.name !== undefined) {
    contract["name"] = body.name;
  }
  if (body.type !== undefined) {
    contract["type"] = body.type;
  }
  return contract as PortalConfigContract;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "portal_config_list_by_service",
      description: "List every developer portal configuration of an API Management service.",
      method: "GET",
      path: PORTAL_CONFIGS_PATH,
      operationId: "PortalConfig_ListByService",
      inputSchema: servicePathSchema,
      handler: (input) =>
        run(servicePathSchema, input, async (parsed): Promise<PortalConfigCollection> =>
          client.listPortalConfigs(parsed)
        ),
    },
    {
      name: "portal_config_get_entity_tag",
      description: "Read the ETag of a developer portal configuration without fetching its body.",
      method: "HEAD",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_GetEntityTag",
      inputSchema: portalConfigPathSchema,
      handler: (input) =>
        run(portalConfigPathSchema, input, async (parsed): Promise<{ etag: string | null }> =>
          client.getPortalConfigEntityTag(parsed)
        ),
    },
    {
      name: "portal_config_get",
      description: "Get one developer portal configuration by identifier.",
      method: "GET",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_Get",
      inputSchema: portalConfigPathSchema,
      handler: (input) =>
        run(portalConfigPathSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.getPortalConfig(parsed)
        ),
    },
    {
      name: "portal_config_update",
      description: "Patch an existing developer portal configuration (requires If-Match for concurrency).",
      method: "PATCH",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.updatePortalConfig(parsed, toContract(parsed.body))
        ),
    },
    {
      name: "portal_config_create_or_update",
      description: "Create or replace a developer portal configuration (requires If-Match for concurrency).",
      method: "PUT",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.createOrUpdatePortalConfig(parsed, toContract(parsed.body))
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

export type { ClientOptions };
