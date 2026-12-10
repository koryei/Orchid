import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AzureFirewall,
  type AzureFirewallInput,
  type AzureFirewallListResult,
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

/** Semantic MCP server exposing every operation of the Azure Firewall API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-azurefirewall-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/azureFirewalls";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/azureFirewalls";
const ITEM_PATH = `${GROUP_PATH}/{azureFirewallName}`;

const subscriptionId = z.string().min(1).describe("The Azure subscription identifier");
const resourceGroupName = z.string().min(1).describe("The resource group name");
const azureFirewallName = z.string().min(1).describe("The Azure Firewall name");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Override of the management API version, defaults to 2018-04-01");

const listAllSchema = z.object({ subscriptionId, apiVersion }).strict();
const listSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const itemSchema = z.object({ subscriptionId, resourceGroupName, azureFirewallName, apiVersion }).strict();
const firewallResource = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        applicationRuleCollections: z.array(z.unknown()).optional(),
        ipConfigurations: z.array(z.unknown()).optional(),
        networkRuleCollections: z.array(z.unknown()).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();
const createSchema = z
  .object({ subscriptionId, resourceGroupName, azureFirewallName, apiVersion, body: firewallResource })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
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

function toFirewallInput(body: z.infer<typeof firewallResource>): AzureFirewallInput {
  return {
    id: body.id,
    location: body.location,
    name: body.name,
    tags: body.tags,
    type: body.type,
    etag: body.etag,
    properties: body.properties,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "azure_firewalls_list_all",
      description: `Gets all the Azure Firewalls in a subscription from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "AzureFirewalls_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<AzureFirewallListResult> =>
          client.listAllAzureFirewalls(parsed)
        ),
    },
    {
      name: "azure_firewalls_list",
      description: `Lists all Azure Firewalls in a resource group from GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "AzureFirewalls_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<AzureFirewallListResult> =>
          client.listAzureFirewalls(parsed)
        ),
    },
    {
      name: "azure_firewalls_get",
      description: `Gets the specified Azure Firewall from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "AzureFirewalls_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<AzureFirewall> => client.getAzureFirewall(parsed)),
    },
    {
      name: "azure_firewalls_create_or_update",
      description: `Creates or updates the specified Azure Firewall with the supplied resource body via PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "AzureFirewalls_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<AzureFirewall> =>
          client.createOrUpdateAzureFirewall(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              azureFirewallName: parsed.azureFirewallName,
              apiVersion: parsed.apiVersion,
            },
            toFirewallInput(parsed.body)
          )
        ),
    },
    {
      name: "azure_firewalls_delete",
      description: `Deletes the specified Azure Firewall via DELETE ${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "AzureFirewalls_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<void> => client.deleteAzureFirewall(parsed)),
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
