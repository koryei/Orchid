import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EntityTagResult,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09";
const SERVER_VERSION = "2022-09-01-preview";

const portalConfigsPath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalconfigs";
const portalConfigPath = `${portalConfigsPath}/{portalConfigId}`;

const subscriptionIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription");
const resourceGroupNameField = z.string().min(1).describe("Resource group of the API Management service");
const serviceNameField = z.string().min(1).describe("API Management service name");
const portalConfigIdField = z
  .string()
  .min(1)
  .describe("Portal configuration id, usually `default`");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    serviceName: serviceNameField,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    serviceName: serviceNameField,
    portalConfigId: portalConfigIdField,
  })
  .strict();

const portalConfigBody = z
  .record(z.unknown())
  .describe("Portal configuration resource payload (JSON object)");

const mutateSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    serviceName: serviceNameField,
    portalConfigId: portalConfigIdField,
    body: portalConfigBody,
    ifMatch: z
      .string()
      .min(1)
      .optional()
      .describe("ETag sent as If-Match for optimistic concurrency"),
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

function asContract(body: Record<string, unknown>): PortalConfigContract {
  return body as PortalConfigContract;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "portal_config_list_by_service",
      description:
        "List every developer portal configuration of an API Management service (GET on /portalconfigs).",
      method: "GET",
      path: portalConfigsPath,
      operationId: "PortalConfig_ListByService",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PortalConfigCollection> =>
          client.listPortalConfigs(parsed)
        ),
    },
    {
      name: "portal_config_get_entity_tag",
      description:
        "Read the ETag of one developer portal configuration with a HEAD request on /portalconfigs/{portalConfigId}.",
      method: "HEAD",
      path: portalConfigPath,
      operationId: "PortalConfig_GetEntityTag",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<EntityTagResult> =>
          client.getPortalConfigEntityTag(parsed)
        ),
    },
    {
      name: "portal_config_get",
      description: "Get one developer portal configuration (GET on /portalconfigs/{portalConfigId}).",
      method: "GET",
      path: portalConfigPath,
      operationId: "PortalConfig_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.getPortalConfig(parsed)
        ),
    },
    {
      name: "portal_config_update",
      description:
        "Update one developer portal configuration (PATCH on /portalconfigs/{portalConfigId}).",
      method: "PATCH",
      path: portalConfigPath,
      operationId: "PortalConfig_Update",
      inputSchema: mutateSchema,
      handler: (input) =>
        run(mutateSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.updatePortalConfig(
            parsed,
            asContract(parsed.body),
            parsed.ifMatch ? { ifMatch: parsed.ifMatch } : {}
          )
        ),
    },
    {
      name: "portal_config_create_or_update",
      description:
        "Create or replace one developer portal configuration (PUT on /portalconfigs/{portalConfigId}).",
      method: "PUT",
      path: portalConfigPath,
      operationId: "PortalConfig_CreateOrUpdate",
      inputSchema: mutateSchema,
      handler: (input) =>
        run(mutateSchema, input, async (parsed): Promise<PortalConfigContract> =>
          client.createOrUpdatePortalConfig(
            parsed,
            asContract(parsed.body),
            parsed.ifMatch ? { ifMatch: parsed.ifMatch } : {}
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
