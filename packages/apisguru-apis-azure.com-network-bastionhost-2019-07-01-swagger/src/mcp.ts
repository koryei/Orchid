import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BastionHost,
  type BastionHostListResult,
  type ClientOptions,
  type ListOptions,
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

/** Semantic MCP server exposing every operation of the Azure Bastion Hosts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-bastionhost-2019-07-01-swagger";
const SERVER_VERSION = "2019-07-01";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const bastionHostName = z.string().min(1).describe("The name of the Bastion Host");
const nextLink = z
  .string()
  .url()
  .optional()
  .describe("Continuation link returned by a previous list call (x-ms-pageable nextLink)");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict()
  .describe("Reference to another subresource");

const ipConfigurationSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z
      .string()
      .optional()
      .describe("Name of the resource that is unique within a resource group"),
    type: z.string().optional(),
    properties: z
      .object({
        privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        publicIPAddress: subResourceSchema,
        subnet: subResourceSchema,
      })
      .strict()
      .describe("Properties of IP configuration of a Bastion Host"),
  })
  .strict();

const bastionHostSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional(),
    properties: z
      .object({
        dnsName: z.string().optional().describe("FQDN for the endpoint on which bastion host is accessible"),
        ipConfigurations: z.array(ipConfigurationSchema).optional(),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Bastion Host resource");

const listSchema = z.object({ subscriptionId, nextLink }).strict();
const listByResourceGroupSchema = z
  .object({ subscriptionId, resourceGroupName, nextLink })
  .strict();
const hostNameSchema = z.object({ subscriptionId, resourceGroupName, bastionHostName }).strict();
const createSchema = z
  .object({ subscriptionId, resourceGroupName, bastionHostName, body: bastionHostSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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

function listOptions(parsed: { nextLink?: string }): ListOptions {
  return parsed.nextLink === undefined ? {} : { nextLink: parsed.nextLink };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "bastion_hosts_list",
      description: "Lists all Bastion Hosts in a subscription (BastionHosts_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts",
      operationId: "BastionHosts_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed): Promise<BastionHostListResult> =>
          client.listBastionHosts(parsed.subscriptionId, listOptions(parsed))
        ),
    },
    {
      name: "bastion_hosts_list_by_resource_group",
      description: "Lists all Bastion Hosts in a resource group (BastionHosts_ListByResourceGroup).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts",
      operationId: "BastionHosts_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, (parsed): Promise<BastionHostListResult> =>
          client.listBastionHostsByResourceGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            listOptions(parsed)
          )
        ),
    },
    {
      name: "bastion_hosts_get",
      description: "Gets the specified Bastion Host (BastionHosts_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}",
      operationId: "BastionHosts_Get",
      inputSchema: hostNameSchema,
      handler: (input) =>
        run(hostNameSchema, input, (parsed): Promise<BastionHost> =>
          client.getBastionHost(parsed.subscriptionId, parsed.resourceGroupName, parsed.bastionHostName)
        ),
    },
    {
      name: "bastion_hosts_create_or_update",
      description: "Creates or updates the specified Bastion Host (BastionHosts_CreateOrUpdate).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}",
      operationId: "BastionHosts_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed): Promise<BastionHost> =>
          client.createOrUpdateBastionHost(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.bastionHostName,
            parsed.body
          )
        ),
    },
    {
      name: "bastion_hosts_delete",
      description: "Deletes the specified Bastion Host (BastionHosts_Delete).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}",
      operationId: "BastionHosts_Delete",
      inputSchema: hostNameSchema,
      handler: (input) =>
        run(hostNameSchema, input, async (parsed): Promise<string> => {
          await client.deleteBastionHost(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.bastionHostName
          );
          return "deleted";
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
