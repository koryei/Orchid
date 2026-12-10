import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DdosProtectionPlan,
  type DdosProtectionPlanListResult,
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

/** Semantic MCP server exposing every operation of the DDoS protection plan API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-ddosprotectionplan-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const PLAN_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans/{ddosProtectionPlanName}";

const subscriptionIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client default");
const resourceGroupField = z.string().min(1).describe("Name of the resource group");
const planNameField = z.string().min(1).describe("Name of the DDoS protection plan");
const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2019-02-01");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const planBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        virtualNetworks: z.array(z.object({ id: z.string().optional() })).optional(),
      })
      .optional()
      .describe("DDoS protection plan properties"),
  })
  .strict()
  .describe("DDoS protection plan resource payload");

const listSchema = z
  .object({ subscriptionId: subscriptionIdField, apiVersion: apiVersionField })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupField,
    apiVersion: apiVersionField,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupField,
    ddosProtectionPlanName: planNameField,
    apiVersion: apiVersionField,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupField,
    ddosProtectionPlanName: planNameField,
    apiVersion: apiVersionField,
    body: planBodySchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupField,
    ddosProtectionPlanName: planNameField,
    apiVersion: apiVersionField,
    body: z.object({ tags: tagsSchema.optional() }).strict().describe("Tags object for patch operations"),
  })
  .strict();

const deleteSchema = getSchema;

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
      name: "ddos_protection_plans_list",
      description:
        "Gets all DDoS protection plans in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans",
      operationId: "DdosProtectionPlans_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<DdosProtectionPlanListResult> =>
            client.list({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "ddos_protection_plans_list_by_resource_group",
      description:
        "Gets all DDoS protection plans in a resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans",
      operationId: "DdosProtectionPlans_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<DdosProtectionPlanListResult> =>
            client.listByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "ddos_protection_plans_get",
      description: `Gets information about a DDoS protection plan (GET ${PLAN_PATH}).`,
      method: "GET",
      path: PLAN_PATH,
      operationId: "DdosProtectionPlans_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<DdosProtectionPlan> =>
            client.get({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "ddos_protection_plans_create_or_update",
      description: `Creates or updates a DDoS protection plan (PUT ${PLAN_PATH}).`,
      method: "PUT",
      path: PLAN_PATH,
      operationId: "DdosProtectionPlans_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<DdosProtectionPlan> =>
            client.createOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "ddos_protection_plans_update_tags",
      description: `Updates DDoS protection plan tags (PATCH ${PLAN_PATH}).`,
      method: "PATCH",
      path: PLAN_PATH,
      operationId: "DdosProtectionPlans_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<DdosProtectionPlan> =>
            client.updateTags({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as TagsObject,
            })
        ),
    },
    {
      name: "ddos_protection_plans_delete",
      description: `Deletes a DDoS protection plan (DELETE ${PLAN_PATH}).`,
      method: "DELETE",
      path: PLAN_PATH,
      operationId: "DdosProtectionPlans_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ddosProtectionPlanName: parsed.ddosProtectionPlanName,
            apiVersion: parsed.apiVersion,
          });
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
