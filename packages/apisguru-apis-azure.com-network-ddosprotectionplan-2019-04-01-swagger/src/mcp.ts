import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DdosProtectionPlan,
  type DdosProtectionPlanListResult,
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

/** Semantic MCP server exposing every operation of the DDoS Protection Plan API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-ddosprotectionplan-2019-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupName = z.string().min(1).describe("The name of the resource group.");

const ddosProtectionPlanName = z.string().min(1).describe("The name of the DDoS protection plan.");

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2019-04-01.");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .strict()
  .describe("Reference to another subresource.");

const planPropertiesSchema = z
  .object({
    provisioningState: z.string().optional().describe("The provisioning state of the DDoS protection plan resource."),
    resourceGuid: z
      .string()
      .optional()
      .describe("The resource GUID property of the DDoS protection plan resource."),
    virtualNetworks: z
      .array(subResourceSchema)
      .optional()
      .describe("The list of virtual networks associated with the DDoS protection plan resource."),
  })
  .strict()
  .describe("DDoS protection plan properties.");

const planSchema = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    properties: planPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict()
  .describe("A DDoS protection plan in a resource group.");

const listSchema = z.object({ subscriptionId, apiVersion }).strict();

const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const getSchema = z
  .object({ subscriptionId, resourceGroupName, ddosProtectionPlanName, apiVersion })
  .strict();

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags to merge onto the DDoS protection plan.");

const updateTagsSchema = z
  .object({ subscriptionId, resourceGroupName, ddosProtectionPlanName, tags: tagsSchema, apiVersion })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    ddosProtectionPlanName,
    plan: planSchema.describe("Parameters supplied to the create or update operation."),
    apiVersion,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "ddos_protection_plans_list",
      description:
        "Gets all DDoS protection plans in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans",
      operationId: "DdosProtectionPlans_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DdosProtectionPlanListResult> =>
          client.list(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "ddos_protection_plans_list_by_resource_group",
      description:
        "Gets all the DDoS protection plans in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans",
      operationId: "DdosProtectionPlans_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<DdosProtectionPlanListResult> =>
          client.listByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "ddos_protection_plans_get",
      description:
        "Gets information about the specified DDoS protection plan (GET .../ddosProtectionPlans/{ddosProtectionPlanName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
      operationId: "DdosProtectionPlans_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<DdosProtectionPlan> =>
          client.get(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "ddos_protection_plans_create_or_update",
      description:
        "Creates or updates a DDoS protection plan (PUT .../ddosProtectionPlans/{ddosProtectionPlanName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
      operationId: "DdosProtectionPlans_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<DdosProtectionPlan> =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
            },
            parsed.plan,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "ddos_protection_plans_update_tags",
      description:
        "Updates a DDoS protection plan's tags (PATCH .../ddosProtectionPlans/{ddosProtectionPlanName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
      operationId: "DdosProtectionPlans_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<DdosProtectionPlan> =>
          client.updateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
            },
            parsed.tags,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "ddos_protection_plans_delete",
      description: "Deletes the specified DDoS protection plan (DELETE .../ddosProtectionPlans/{ddosProtectionPlanName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
      operationId: "DdosProtectionPlans_Delete",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<void> =>
          client.delete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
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
