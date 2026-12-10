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

/** Semantic MCP server exposing every operation of the Azure DDoS Protection Plan API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-ddosprotectionplan-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");

const ddosProtectionPlanNameSchema = z.string().min(1).describe("The name of the DDoS protection plan.");

const listSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const planParamsShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  ddosProtectionPlanName: ddosProtectionPlanNameSchema,
};

const getSchema = z.object(planParamsShape).strict();
const deleteSchema = z.object(planParamsShape).strict();

const subResourceSchema = z.object({ id: z.string().optional() }).strict();

const planBodySchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
        resourceGuid: z.string().optional(),
        virtualNetworks: z.array(subResourceSchema).optional(),
      })
      .strict()
      .optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({ ...planParamsShape, body: planBodySchema })
  .strict();

const updateTagsSchema = z
  .object({
    ...planParamsShape,
    body: z
      .object({ tags: z.record(z.string()).optional() })
      .strict()
      .describe("Tags object for patch operations."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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
          client.listDdosProtectionPlans(parsed.subscriptionId)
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
          client.listDdosProtectionPlansByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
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
          client.getDdosProtectionPlan(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ddosProtectionPlanName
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
          client.createOrUpdateDdosProtectionPlan(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ddosProtectionPlanName,
            parsed.body
          )
        ),
    },
    {
      name: "ddos_protection_plans_update_tags",
      description:
        "Update a DDoS protection plan tags (PATCH .../ddosProtectionPlans/{ddosProtectionPlanName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
      operationId: "DdosProtectionPlans_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<DdosProtectionPlan> =>
          client.updateDdosProtectionPlanTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ddosProtectionPlanName,
            parsed.body
          )
        ),
    },
    {
      name: "ddos_protection_plans_delete",
      description:
        "Deletes the specified DDoS protection plan (DELETE .../ddosProtectionPlans/{ddosProtectionPlanName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}",
      operationId: "DdosProtectionPlans_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.deleteDdosProtectionPlan(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.ddosProtectionPlanName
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
