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

/** Semantic MCP server exposing every operation of the Azure ResourceHealthMetadata Web API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-resourcehealthmetadata-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const WEB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Web";
const RESOURCE_GROUP_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web";
const SITE_BASE = `${RESOURCE_GROUP_BASE}/sites/{name}`;
const SLOT_BASE = `${SITE_BASE}/slots/{slot}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Your Azure subscription ID. This is a GUID-formatted string");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-03-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the resource group to which the resource belongs");

const siteNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Name of web app");

const slotSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Name of web app slot. If not specified then will default to production slot");

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const siteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: siteNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const siteSlotSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    name: siteNameSchema,
    slot: slotSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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
      name: "resource_health_metadata_list",
      description: "List all ResourceHealthMetadata for all sites in the subscription.",
      method: "GET",
      path: `${WEB_BASE}/resourceHealthMetadata`,
      operationId: "ResourceHealthMetadata_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ResourceHealthMetadataCollection> =>
          client.listBySubscription({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "resource_health_metadata_list_by_resource_group",
      description: "List all ResourceHealthMetadata for all sites in the resource group in the subscription.",
      method: "GET",
      path: `${RESOURCE_GROUP_BASE}/resourceHealthMetadata`,
      operationId: "ResourceHealthMetadata_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ResourceHealthMetadataCollection> =>
          client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "resource_health_metadata_list_by_site",
      description: "Gets the category of ResourceHealthMetadata to use for the given site as a collection.",
      method: "GET",
      path: `${SITE_BASE}/resourceHealthMetadata`,
      operationId: "ResourceHealthMetadata_ListBySite",
      inputSchema: siteSchema,
      handler: (input) =>
        run(siteSchema, input, async (parsed): Promise<ResourceHealthMetadataCollection> =>
          client.listBySite(
            { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "resource_health_metadata_get_by_site",
      description: "Gets the category of ResourceHealthMetadata to use for the given site.",
      method: "GET",
      path: `${SITE_BASE}/resourceHealthMetadata/default`,
      operationId: "ResourceHealthMetadata_GetBySite",
      inputSchema: siteSchema,
      handler: (input) =>
        run(siteSchema, input, async (parsed): Promise<ResourceHealthMetadata> =>
          client.getBySite(
            { resourceGroupName: parsed.resourceGroupName, name: parsed.name },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "resource_health_metadata_list_by_site_slot",
      description: "Gets the category of ResourceHealthMetadata to use for the given site slot as a collection.",
      method: "GET",
      path: `${SLOT_BASE}/resourceHealthMetadata`,
      operationId: "ResourceHealthMetadata_ListBySiteSlot",
      inputSchema: siteSlotSchema,
      handler: (input) =>
        run(siteSlotSchema, input, async (parsed): Promise<ResourceHealthMetadataCollection> =>
          client.listBySiteSlot(
            { resourceGroupName: parsed.resourceGroupName, name: parsed.name, slot: parsed.slot },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "resource_health_metadata_get_by_site_slot",
      description: "Gets the category of ResourceHealthMetadata to use for the given site slot.",
      method: "GET",
      path: `${SLOT_BASE}/resourceHealthMetadata/default`,
      operationId: "ResourceHealthMetadata_GetBySiteSlot",
      inputSchema: siteSlotSchema,
      handler: (input) =>
        run(siteSlotSchema, input, async (parsed): Promise<ResourceHealthMetadata> =>
          client.getBySiteSlot(
            { resourceGroupName: parsed.resourceGroupName, name: parsed.name, slot: parsed.slot },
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
