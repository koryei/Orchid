import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ResourceHealthMetadata,
  type ResourceHealthMetadataCollection,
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

/** Semantic MCP server exposing every operation of the ResourceHealthMetadata API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-resourcehealthmetadata-2018-02-01-swagger";
const SERVER_VERSION = "2018-02-01";

const subscriptionId = z
  .string()
  .min(1)
  .max(64)
  .describe("Your Azure subscription ID, a GUID-formatted string.");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs.");

const siteName = z.string().min(1).describe("Name of web app.");

const slotName = z
  .string()
  .min(1)
  .describe("Name of web app slot. Defaults to the production slot when omitted upstream.");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("API version query value, defaults to 2018-02-01.");

const subscriptionScopeSchema = z.object({ subscriptionId, apiVersion }).strict();

const resourceGroupScopeSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const siteScopeSchema = z.object({ subscriptionId, resourceGroupName, name: siteName, apiVersion }).strict();

const slotScopeSchema = z
  .object({ subscriptionId, resourceGroupName, name: siteName, slot: slotName, apiVersion })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "resource_health_metadata_list",
      description:
        "List all ResourceHealthMetadata for all sites in the subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/resourceHealthMetadata).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/resourceHealthMetadata",
      operationId: "ResourceHealthMetadata_List",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, (parsed): Promise<ResourceHealthMetadataCollection> =>
          client.list(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "resource_health_metadata_list_by_resource_group",
      description:
        "List all ResourceHealthMetadata for all sites in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/resourceHealthMetadata).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/resourceHealthMetadata",
      operationId: "ResourceHealthMetadata_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, (parsed): Promise<ResourceHealthMetadataCollection> =>
          client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "resource_health_metadata_list_by_site",
      description:
        "Gets the category of ResourceHealthMetadata to use for the given site as a collection (GET .../sites/{name}/resourceHealthMetadata).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata",
      operationId: "ResourceHealthMetadata_ListBySite",
      inputSchema: siteScopeSchema,
      handler: (input) =>
        run(siteScopeSchema, input, (parsed): Promise<ResourceHealthMetadataCollection> =>
          client.listBySite(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "resource_health_metadata_get_by_site",
      description:
        "Gets the category of ResourceHealthMetadata to use for the given site (GET .../sites/{name}/resourceHealthMetadata/default).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata/default",
      operationId: "ResourceHealthMetadata_GetBySite",
      inputSchema: siteScopeSchema,
      handler: (input) =>
        run(siteScopeSchema, input, (parsed): Promise<ResourceHealthMetadata> =>
          client.getBySite(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "resource_health_metadata_list_by_site_slot",
      description:
        "Gets the category of ResourceHealthMetadata for a site slot as a collection (GET .../sites/{name}/slots/{slot}/resourceHealthMetadata).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata",
      operationId: "ResourceHealthMetadata_ListBySiteSlot",
      inputSchema: slotScopeSchema,
      handler: (input) =>
        run(slotScopeSchema, input, (parsed): Promise<ResourceHealthMetadataCollection> =>
          client.listBySiteSlot(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              slot: parsed.slot,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "resource_health_metadata_get_by_site_slot",
      description:
        "Gets the category of ResourceHealthMetadata for a site slot (GET .../sites/{name}/slots/{slot}/resourceHealthMetadata/default).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata/default",
      operationId: "ResourceHealthMetadata_GetBySiteSlot",
      inputSchema: slotScopeSchema,
      handler: (input) =>
        run(slotScopeSchema, input, (parsed): Promise<ResourceHealthMetadata> =>
          client.getBySiteSlot(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              name: parsed.name,
              slot: parsed.slot,
            },
            { apiVersion: parsed.apiVersion }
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
