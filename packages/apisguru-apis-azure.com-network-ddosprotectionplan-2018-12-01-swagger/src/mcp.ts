import { z } from "zod";
import {
  ApiError,
  DdosProtectionPlanClient,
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

/** Semantic MCP server exposing every operation of the Azure DDoS Protection Plan API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-ddosprotectionplan-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";
const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const PLAN_PATH = `${RESOURCE_GROUP_BASE}/ddosProtectionPlans/{ddosProtectionPlanName}`;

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
  .describe("Client API version override (defaults to 2018-12-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const ddosProtectionPlanNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the DDoS protection plan");

const tagsSchema = z.record(z.string()).describe("Resource tags as a string-to-string map");

const planSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: z.record(z.unknown()).optional().describe("DDoS protection plan properties"),
  })
  .strict()
  .describe("DDoS protection plan resource to create or update");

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

const planParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ddosProtectionPlanName: ddosProtectionPlanNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ddosProtectionPlanName: ddosProtectionPlanNameSchema,
    ddosProtectionPlan: planSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ddosProtectionPlanName: ddosProtectionPlanNameSchema,
    tags: tagsSchema,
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
export function createMcpTools(client: DdosProtectionPlanClient): readonly McpTool[] {
  return [
    {
      name: "ddos_protection_plans_list",
      description: "Gets all DDoS protection plans in a subscription.",
      method: "GET",
      path: `${PROVIDER_BASE}/ddosProtectionPlans`,
      operationId: "DdosProtectionPlans_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<DdosProtectionPlanListResult> =>
          client.listDdosProtectionPlans({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "ddos_protection_plans_list_by_resource_group",
      description: "Gets all the DDoS protection plans in a resource group.",
      method: "GET",
      path: `${RESOURCE_GROUP_BASE}/ddosProtectionPlans`,
      operationId: "DdosProtectionPlans_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<DdosProtectionPlanListResult> =>
          client.listDdosProtectionPlansByResourceGroup(parsed.resourceGroupName, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "ddos_protection_plans_get",
      description: "Gets information about the specified DDoS protection plan.",
      method: "GET",
      path: PLAN_PATH,
      operationId: "DdosProtectionPlans_Get",
      inputSchema: planParamsSchema,
      handler: (input) =>
        run(planParamsSchema, input, async (parsed): Promise<DdosProtectionPlan> =>
          client.getDdosProtectionPlan(
            {
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "ddos_protection_plans_create_or_update",
      description: "Creates or updates a DDoS protection plan (long running operation).",
      method: "PUT",
      path: PLAN_PATH,
      operationId: "DdosProtectionPlans_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<DdosProtectionPlan> => {
          const body: DdosProtectionPlan = parsed.ddosProtectionPlan;
          return client.createOrUpdateDdosProtectionPlan(
            {
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "ddos_protection_plans_update_tags",
      description: "Updates the tags of a DDoS protection plan (long running operation).",
      method: "PATCH",
      path: PLAN_PATH,
      operationId: "DdosProtectionPlans_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<DdosProtectionPlan> => {
          const body: TagsObject = { tags: parsed.tags };
          return client.updateDdosProtectionPlanTags(
            {
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "ddos_protection_plans_delete",
      description: "Deletes the specified DDoS protection plan (long running operation).",
      method: "DELETE",
      path: PLAN_PATH,
      operationId: "DdosProtectionPlans_Delete",
      inputSchema: planParamsSchema,
      handler: (input) =>
        run(planParamsSchema, input, async (parsed): Promise<null> => {
          await client.deleteDdosProtectionPlan(
            {
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DdosProtectionPlanClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DdosProtectionPlanClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DdosProtectionPlanClient());

export type { ClientOptions };
