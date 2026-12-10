import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type NatGateway,
  type NatGatewayListResult,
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

/** Semantic MCP server exposing every operation of the NAT Gateway API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-natgateway-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/natGateways";
const ITEM_PATH = `${COLLECTION_PATH}/{natGatewayName}`;
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/natGateways";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const natGatewayNameSchema = z
  .string()
  .min(1)
  .describe("The name of the nat gateway");

const subResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
  })
  .strict();

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags as a string-to-string map");

const natGatewayPropertiesSchema = z
  .object({
    idleTimeoutInMinutes: z
      .number()
      .int()
      .optional()
      .describe("The idle timeout of the nat gateway."),
    provisioningState: z
      .string()
      .optional()
      .describe(
        "The provisioning state of the NatGateway resource. Possible values are: 'Updating', 'Deleting', and 'Failed'."
      ),
    publicIpAddresses: z
      .array(subResourceSchema)
      .optional()
      .describe("An array of public ip addresses associated with the nat gateway resource."),
    publicIpPrefixes: z
      .array(subResourceSchema)
      .optional()
      .describe("An array of public ip prefixes associated with the nat gateway resource."),
    resourceGuid: z
      .string()
      .optional()
      .describe("The resource GUID property of the nat gateway resource."),
    subnets: z
      .array(subResourceSchema)
      .optional()
      .describe("An array of references to the subnets using this nat gateway resource."),
  })
  .strict();

const natGatewaySkuSchema = z
  .object({
    name: z.enum(["Standard"]).optional().describe("Name of Nat Gateway SKU."),
  })
  .strict();

const natGatewaySchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type."),
    etag: z
      .string()
      .optional()
      .describe("A unique read-only string that changes whenever the resource is updated."),
    properties: natGatewayPropertiesSchema.optional(),
    sku: natGatewaySkuSchema.optional(),
    zones: z
      .array(z.string())
      .optional()
      .describe(
        "A list of availability zones denoting the zone in which Nat Gateway should be deployed."
      ),
  })
  .strict()
  .describe("Nat Gateway resource.");

const subscriptionScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const natGatewayGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    natGatewayName: natGatewayNameSchema,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const natGatewayDeleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    natGatewayName: natGatewayNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const natGatewayCreateOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    natGatewayName: natGatewayNameSchema,
    body: natGatewaySchema.describe(
      "Parameters supplied to the create or update nat gateway operation."
    ),
    apiVersion: apiVersionSchema,
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict()
  .describe("Tags object for patch operations.");

const natGatewayUpdateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    natGatewayName: natGatewayNameSchema,
    body: tagsObjectSchema.describe("Parameters supplied to update nat gateway tags."),
    apiVersion: apiVersionSchema,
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
      name: "nat_gateways_list_all",
      description: `Gets all the Nat Gateways in a subscription from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "NatGateways_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<NatGatewayListResult> =>
          client.natGatewaysListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "nat_gateways_list",
      description: `Gets all nat gateways in a resource group from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "NatGateways_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<NatGatewayListResult> =>
          client.natGatewaysList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "nat_gateways_get",
      description: `Gets the specified nat gateway in a specified resource group from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "NatGateways_Get",
      inputSchema: natGatewayGetSchema,
      handler: (input) =>
        run(natGatewayGetSchema, input, async (parsed): Promise<NatGateway> =>
          client.natGatewaysGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            natGatewayName: parsed.natGatewayName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "nat_gateways_create_or_update",
      description: `Creates or updates a nat gateway from PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "NatGateways_CreateOrUpdate",
      inputSchema: natGatewayCreateOrUpdateSchema,
      handler: (input) =>
        run(natGatewayCreateOrUpdateSchema, input, async (parsed): Promise<NatGateway> =>
          client.natGatewaysCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            natGatewayName: parsed.natGatewayName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "nat_gateways_update_tags",
      description: `Updates nat gateway tags from PATCH ${ITEM_PATH}.`,
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "NatGateways_UpdateTags",
      inputSchema: natGatewayUpdateTagsSchema,
      handler: (input) =>
        run(natGatewayUpdateTagsSchema, input, async (parsed): Promise<NatGateway> =>
          client.natGatewaysUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            natGatewayName: parsed.natGatewayName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "nat_gateways_delete",
      description: `Deletes the specified nat gateway from DELETE ${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "NatGateways_Delete",
      inputSchema: natGatewayDeleteSchema,
      handler: (input) =>
        run(natGatewayDeleteSchema, input, async (parsed): Promise<undefined> =>
          client.natGatewaysDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            natGatewayName: parsed.natGatewayName,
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
