import { z } from "zod";
import { ApiError, OrchidClient, type AzureFirewall, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Firewall API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewall-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const PATHES = {
  listAll: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls",
  list: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls",
  item: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls/{azureFirewallName}",
} as const;

const subscriptionId = z.string().min(1).describe("The Microsoft Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const azureFirewallName = z.string().min(1).describe("The name of the Azure Firewall.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version overriding the client default (2019-06-01).");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags to merge onto the Azure Firewall.");

const firewallBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location."),
    tags: tagsSchema.optional(),
    zones: z.array(z.string()).optional().describe("Availability zones for the resource."),
    properties: z
      .object({
        threatIntelMode: z.enum(["Alert", "Deny", "Off"]).optional(),
        firewallPolicy: z.object({ id: z.string().optional() }).strict().optional(),
        virtualHub: z.object({ id: z.string().optional() }).strict().optional(),
      })
      .strict()
      .optional()
      .describe("Azure Firewall properties payload."),
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();

const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const firewallSchema = z
  .object({ subscriptionId, resourceGroupName, azureFirewallName, apiVersion })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    azureFirewallName,
    apiVersion,
    tags: tagsSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    azureFirewallName,
    apiVersion,
    firewall: firewallBodySchema,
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
      name: "azure_firewalls_list_all",
      description:
        "Gets all the Azure Firewalls in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls).",
      method: "GET",
      path: PATHES.listAll,
      operationId: "AzureFirewalls_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) => client.listAll(parsed)),
    },
    {
      name: "azure_firewalls_list",
      description:
        "Lists all Azure Firewalls in a resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls).",
      method: "GET",
      path: PATHES.list,
      operationId: "AzureFirewalls_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed) => client.list(parsed)),
    },
    {
      name: "azure_firewalls_delete",
      description:
        "Deletes the specified Azure Firewall (DELETE .../azureFirewalls/{azureFirewallName}).",
      method: "DELETE",
      path: PATHES.item,
      operationId: "AzureFirewalls_Delete",
      inputSchema: firewallSchema,
      handler: (input) =>
        run(firewallSchema, input, async (parsed) => {
          await client.delete(parsed);
          return { deleted: parsed.azureFirewallName };
        }),
    },
    {
      name: "azure_firewalls_get",
      description: "Gets the specified Azure Firewall (GET .../azureFirewalls/{azureFirewallName}).",
      method: "GET",
      path: PATHES.item,
      operationId: "AzureFirewalls_Get",
      inputSchema: firewallSchema,
      handler: (input) => run(firewallSchema, input, async (parsed) => client.get(parsed)),
    },
    {
      name: "azure_firewalls_update_tags",
      description:
        "Updates tags for an Azure Firewall resource (PATCH .../azureFirewalls/{azureFirewallName}).",
      method: "PATCH",
      path: PATHES.item,
      operationId: "AzureFirewalls_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed) => {
          const body: AzureFirewall = { tags: parsed.tags };
          return client.updateTags(parsed, body);
        }),
    },
    {
      name: "azure_firewalls_create_or_update",
      description:
        "Creates or updates the specified Azure Firewall (PUT .../azureFirewalls/{azureFirewallName}).",
      method: "PUT",
      path: PATHES.item,
      operationId: "AzureFirewalls_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdate(parsed, parsed.firewall as AzureFirewall)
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
