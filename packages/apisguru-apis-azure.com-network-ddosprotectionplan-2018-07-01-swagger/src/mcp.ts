import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

/** Semantic MCP server exposing every operation of the DDoS Protection Plans API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-ddosprotectionplan-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans";
const PLAN_BASE = `${GROUP_BASE}/{ddosProtectionPlanName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const planNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the DDoS protection plan.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-07-01).");

const subResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
  })
  .strict();

const planPropertiesSchema = z
  .object({
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    resourceGuid: z.string().optional().describe("The resource GUID property of the plan."),
    virtualNetworks: z
      .array(subResourceSchema)
      .optional()
      .describe("The list of virtual networks associated with the plan."),
  })
  .strict();

const planBodySchema = z
  .object({
    location: z.string().min(1).optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: planPropertiesSchema.optional().describe("DDoS protection plan properties."),
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const planSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ddosProtectionPlanName: planNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const planWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ddosProtectionPlanName: planNameSchema,
    body: planBodySchema,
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

async function execute<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  call: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await call(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "ddos_protection_plans_list",
      description: "Gets all DDoS protection plans in a subscription.",
      method: "GET",
      path: SUB_BASE,
      operationId: "DdosProtectionPlans_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        execute(subscriptionSchema, input, async (parsed): Promise<DdosProtectionPlanListResult> =>
          client.ddosProtectionPlansList(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "ddos_protection_plans_list_by_resource_group",
      description: "Gets all the DDoS protection plans in a resource group.",
      method: "GET",
      path: GROUP_BASE,
      operationId: "DdosProtectionPlans_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        execute(resourceGroupSchema, input, async (parsed): Promise<DdosProtectionPlanListResult> =>
          client.ddosProtectionPlansListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "ddos_protection_plans_delete",
      description: "Deletes the specified DDoS protection plan (long running operation).",
      method: "DELETE",
      path: PLAN_BASE,
      operationId: "DdosProtectionPlans_Delete",
      inputSchema: planSchema,
      handler: (input) =>
        execute(planSchema, input, async (parsed): Promise<void> =>
          client.ddosProtectionPlansDelete(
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
      name: "ddos_protection_plans_get",
      description: "Gets information about the specified DDoS protection plan.",
      method: "GET",
      path: PLAN_BASE,
      operationId: "DdosProtectionPlans_Get",
      inputSchema: planSchema,
      handler: (input) =>
        execute(planSchema, input, async (parsed): Promise<DdosProtectionPlan> =>
          client.ddosProtectionPlansGet(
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
      description: "Creates or updates a DDoS protection plan (long running operation).",
      method: "PUT",
      path: PLAN_BASE,
      operationId: "DdosProtectionPlans_CreateOrUpdate",
      inputSchema: planWithBodySchema,
      handler: (input) =>
        execute(planWithBodySchema, input, async (parsed): Promise<DdosProtectionPlan> => {
          const body: DdosProtectionPlan = parsed.body;
          return client.ddosProtectionPlansCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
