import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the developer portal configuration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-2";
const SERVER_VERSION = "2021-12-01-preview";

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PORTAL_CONFIGS_PATH = `${SERVICE_PATH}/portalconfigs`;
const PORTAL_CONFIG_PATH = `${PORTAL_CONFIGS_PATH}/{portalConfigId}`;

const serviceFields = {
  subscriptionId: z.string().min(1).describe("Azure subscription identifier"),
  resourceGroupName: z.string().min(1).describe("Resource group containing the API Management service"),
  serviceName: z.string().min(1).describe("API Management service instance name"),
};

const portalConfigFields = {
  ...serviceFields,
  portalConfigId: z
    .string()
    .min(1)
    .describe("Developer portal configuration identifier, e.g. default"),
};

const listSchema = z
  .object({
    ...serviceFields,
    top: z.number().int().positive().optional().describe("Maximum number of entries to return"),
    skip: z.number().int().nonnegative().optional().describe("Number of entries to skip"),
  })
  .strict();

const getEntityTagSchema = z.object({ ...portalConfigFields }).strict();

const getSchema = z.object({ ...portalConfigFields }).strict();

const portalConfigBodySchema: z.ZodType<PortalConfigContract> = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        enableBasicAuth: z.boolean().optional(),
        signin: z.record(z.unknown()).optional(),
        signup: z.record(z.unknown()).optional(),
        delegations: z.record(z.unknown()).optional(),
        cors: z.record(z.unknown()).optional(),
        csp: z.record(z.unknown()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const mutationSchema = z
  .object({
    ...portalConfigFields,
    ifMatch: z.string().min(1).describe("ETag of the entity to update (optimistic concurrency)"),
    body: portalConfigBodySchema.describe("Developer portal configuration contract payload"),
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
      name: "portal_config_list_by_service",
      description:
        "Lists the developer portal configurations of an API Management service (GET /portalconfigs).",
      method: "GET",
      path: PORTAL_CONFIGS_PATH,
      operationId: "PortalConfig_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listPortalConfigs({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            top: parsed.top,
            skip: parsed.skip,
          })
        ),
    },
    {
      name: "portal_config_get_entity_tag",
      description:
        "Gets the entity state (ETag) of a developer portal configuration (HEAD /portalconfigs/{portalConfigId}).",
      method: "HEAD",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_GetEntityTag",
      inputSchema: getEntityTagSchema,
      handler: (input) =>
        run(getEntityTagSchema, input, async (parsed) =>
          client.getPortalConfigEntityTag(parsed)
        ),
    },
    {
      name: "portal_config_get",
      description:
        "Gets a developer portal configuration (GET /portalconfigs/{portalConfigId}).",
      method: "GET",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_Get",
      inputSchema: getSchema,
      handler: (input) => run(getSchema, input, async (parsed) => client.getPortalConfig(parsed)),
    },
    {
      name: "portal_config_update",
      description:
        "Updates a developer portal configuration (PATCH /portalconfigs/{portalConfigId}).",
      method: "PATCH",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_Update",
      inputSchema: mutationSchema,
      handler: (input) =>
        run(mutationSchema, input, async (parsed) =>
          client.updatePortalConfig({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            portalConfigId: parsed.portalConfigId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
        ),
    },
    {
      name: "portal_config_create_or_update",
      description:
        "Creates or updates a developer portal configuration (PUT /portalconfigs/{portalConfigId}).",
      method: "PUT",
      path: PORTAL_CONFIG_PATH,
      operationId: "PortalConfig_CreateOrUpdate",
      inputSchema: mutationSchema,
      handler: (input) =>
        run(mutationSchema, input, async (parsed) =>
          client.createOrUpdatePortalConfig({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            serviceName: parsed.serviceName,
            portalConfigId: parsed.portalConfigId,
            ifMatch: parsed.ifMatch,
            body: parsed.body,
          })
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
