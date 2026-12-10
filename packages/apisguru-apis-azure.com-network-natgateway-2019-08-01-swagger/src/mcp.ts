import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NatGateway,
  type NatGatewayListResult,
  type TagsObject,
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

/** Semantic MCP server exposing every operation of the Azure Network Nat Gateways API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-natgateway-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/natGateways";
const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways";
const NAT_GATEWAY_BASE = `${RESOURCE_GROUP_BASE}/{natGatewayName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-08-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const natGatewayNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the nat gateway");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a map of string keys to string values");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict()
  .describe("Reference to another subresource");

const natGatewayPropertiesSchema = z
  .object({
    idleTimeoutInMinutes: z.number().int().optional().describe("The idle timeout of the nat gateway"),
    provisioningState: z
      .enum(["Succeeded", "Updating", "Deleting", "Failed"])
      .optional()
      .describe("The current provisioning state"),
    publicIpAddresses: z.array(subResourceSchema).optional().describe("Public IP addresses of the nat gateway"),
    publicIpPrefixes: z.array(subResourceSchema).optional().describe("Public IP prefixes of the nat gateway"),
    resourceGuid: z.string().optional().describe("The resource GUID property of the NAT gateway resource"),
    subnets: z.array(subResourceSchema).optional().describe("Subnets using this nat gateway resource"),
  })
  .strict()
  .describe("Nat Gateway properties");

const natGatewaySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: natGatewayPropertiesSchema.optional(),
    sku: z
      .object({ name: z.enum(["Standard"]).optional().describe("Name of Nat Gateway SKU") })
      .strict()
      .optional()
      .describe("SKU of nat gateway"),
    zones: z
      .array(z.string())
      .optional()
      .describe("A list of availability zones denoting the zone in which Nat Gateway should be deployed"),
  })
  .strict()
  .describe("Nat Gateway resource");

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

const natGatewayParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    natGatewayName: natGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getNatGatewaySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    natGatewayName: natGatewayNameSchema,
    $expand: z.string().min(1).optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    natGatewayName: natGatewayNameSchema,
    tags: tagsSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    natGatewayName: natGatewayNameSchema,
    natGateway: natGatewaySchema,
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
      name: "nat_gateways_list_all",
      description: "Gets all the Nat Gateways in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "NatGateways_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<NatGatewayListResult> =>
          client.listAll({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "nat_gateways_list",
      description: "Gets all nat gateways in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_BASE,
      operationId: "NatGateways_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<NatGatewayListResult> =>
          client.list(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "nat_gateways_delete",
      description: "Deletes the specified nat gateway (long running operation).",
      method: "DELETE",
      path: NAT_GATEWAY_BASE,
      operationId: "NatGateways_Delete",
      inputSchema: natGatewayParamsSchema,
      handler: (input) =>
        run(natGatewayParamsSchema, input, async (parsed): Promise<null> => {
          await client.delete(
            { resourceGroupName: parsed.resourceGroupName, natGatewayName: parsed.natGatewayName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "nat_gateways_get",
      description: "Gets the specified nat gateway in a specified resource group.",
      method: "GET",
      path: NAT_GATEWAY_BASE,
      operationId: "NatGateways_Get",
      inputSchema: getNatGatewaySchema,
      handler: (input) =>
        run(getNatGatewaySchema, input, async (parsed): Promise<NatGateway> =>
          client.get(
            { resourceGroupName: parsed.resourceGroupName, natGatewayName: parsed.natGatewayName },
            { apiVersion: parsed.apiVersion, expand: parsed.$expand }
          )
        ),
    },
    {
      name: "nat_gateways_update_tags",
      description: "Updates nat gateway tags.",
      method: "PATCH",
      path: NAT_GATEWAY_BASE,
      operationId: "NatGateways_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<NatGateway> => {
          const body: TagsObject = { tags: parsed.tags };
          return client.updateTags(
            { resourceGroupName: parsed.resourceGroupName, natGatewayName: parsed.natGatewayName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "nat_gateways_create_or_update",
      description: "Creates or updates a nat gateway (long running operation).",
      method: "PUT",
      path: NAT_GATEWAY_BASE,
      operationId: "NatGateways_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<NatGateway> =>
          client.createOrUpdate(
            { resourceGroupName: parsed.resourceGroupName, natGatewayName: parsed.natGatewayName },
            parsed.natGateway,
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
