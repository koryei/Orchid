import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BastionHost,
  type BastionHostListResult,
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

/** Semantic MCP server exposing every operation of the Azure Bastion Host RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-bastionhost-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const HOSTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts";
const GROUP_HOSTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts";
const HOST_PATH = `${GROUP_HOSTS_PATH}/{bastionHostName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const bastionHostNameSchema = z.string().min(1).describe("The name of the Bastion Host");

const subResourceSchema = z
  .object({ id: z.string().optional() })
  .describe("Reference to another subresource");

const bastionHostSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("Unique read-only string that changes whenever the resource is updated"),
    properties: z
      .object({
        dnsName: z.string().optional().describe("FQDN for the endpoint on which bastion host is accessible"),
        ipConfigurations: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              etag: z.string().optional(),
              properties: z
                .object({
                  privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                  publicIPAddress: subResourceSchema,
                  subnet: subResourceSchema,
                })
                .optional(),
            })
          )
          .optional()
          .describe("IP configuration of the Bastion Host resource"),
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
      })
      .optional()
      .describe("Properties of the Bastion Host"),
  })
  .describe("Bastion Host resource");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hostSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    bastionHostName: bastionHostNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    bastionHostName: bastionHostNameSchema,
    apiVersion: apiVersionSchema,
    body: bastionHostSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    bastionHostName: bastionHostNameSchema,
    apiVersion: apiVersionSchema,
    body: z
      .object({ tags: z.record(z.string()).optional() })
      .describe("Tags object for patch operations"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "bastion_hosts_list",
      description: `Lists all Bastion Hosts in a subscription from GET ${HOSTS_PATH}.`,
      method: "GET",
      path: HOSTS_PATH,
      operationId: "BastionHosts_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<BastionHostListResult> =>
          client.bastionHostsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bastion_hosts_list_by_resource_group",
      description: `Lists all Bastion Hosts in a resource group from GET ${GROUP_HOSTS_PATH}.`,
      method: "GET",
      path: GROUP_HOSTS_PATH,
      operationId: "BastionHosts_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<BastionHostListResult> =>
            client.bastionHostsListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "bastion_hosts_get",
      description: `Gets the specified Bastion Host from GET ${HOST_PATH}.`,
      method: "GET",
      path: HOST_PATH,
      operationId: "BastionHosts_Get",
      inputSchema: hostSchema,
      handler: (input) =>
        run(hostSchema, input, async (parsed): Promise<BastionHost> =>
          client.bastionHostsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            bastionHostName: parsed.bastionHostName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bastion_hosts_create_or_update",
      description: `Creates or updates the specified Bastion Host via PUT ${HOST_PATH}.`,
      method: "PUT",
      path: HOST_PATH,
      operationId: "BastionHosts_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<BastionHost> =>
          client.bastionHostsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            bastionHostName: parsed.bastionHostName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "bastion_hosts_update_tags",
      description: `Updates Bastion Host tags via PATCH ${HOST_PATH}.`,
      method: "PATCH",
      path: HOST_PATH,
      operationId: "BastionHosts_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<BastionHost> =>
          client.bastionHostsUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            bastionHostName: parsed.bastionHostName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "bastion_hosts_delete",
      description: `Deletes the specified Bastion Host via DELETE ${HOST_PATH}.`,
      method: "DELETE",
      path: HOST_PATH,
      operationId: "BastionHosts_Delete",
      inputSchema: hostSchema,
      handler: (input) =>
        run(hostSchema, input, async (parsed): Promise<undefined> =>
          client.bastionHostsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            bastionHostName: parsed.bastionHostName,
            apiVersion: parsed.apiVersion,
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
