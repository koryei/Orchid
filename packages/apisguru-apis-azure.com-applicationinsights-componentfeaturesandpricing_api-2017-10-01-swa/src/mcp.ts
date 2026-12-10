import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationInsightsComponentPricingPlan,
  type ClientOptions,
  type ComponentParams,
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

/** Semantic MCP server exposing every operation of the pricing plan API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-componentfeaturesandpricing_api-2017-10-01-swa";
const SERVER_VERSION = "0.0.1";

const PRICING_PLAN_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/components/{resourceName}/pricingPlans/current";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group. The name is case insensitive.");

const resourceNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Application Insights component resource.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation (defaults to 2017-10-01).");

const pricingPlanPropertiesSchema = z
  .object({
    cap: z.number().optional().describe("Daily data volume cap in GB."),
    maxHistoryCap: z.number().optional().describe("Maximum daily data volume cap that the user can set."),
    planType: z.string().optional().describe("Pricing Plan Type Name."),
    resetHour: z.number().int().optional().describe("Daily data volume cap UTC reset hour."),
    stopSendNotificationWhenHitCap: z
      .boolean()
      .optional()
      .describe("Do not send a notification email when the daily data volume cap is met."),
    stopSendNotificationWhenHitThreshold: z.boolean().optional().describe("Reserved, not used for now."),
    warningThreshold: z.number().int().optional().describe("Reserved, not used for now."),
  })
  .strict();

const pricingPlanBodySchema = z
  .object({
    id: z.string().optional().describe("Azure resource Id."),
    name: z.string().optional().describe("Azure resource name."),
    type: z.string().optional().describe("Azure resource type."),
    properties: pricingPlanPropertiesSchema.optional(),
  })
  .strict();

const componentScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const componentScopeWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    body: pricingPlanBodySchema,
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

function scope(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  resourceName: string;
}): ComponentParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    resourceName: parsed.resourceName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "component_current_pricing_plan_get",
      description:
        "Returns the current pricing plan setting for an Application Insights component from GET .../pricingPlans/current.",
      method: "GET",
      path: PRICING_PLAN_PATH,
      operationId: "ComponentCurrentPricingPlan_Get",
      inputSchema: componentScopeSchema,
      handler: (input) =>
        run(componentScopeSchema, input, async (parsed): Promise<ApplicationInsightsComponentPricingPlan> =>
          client.componentCurrentPricingPlanGet(scope(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "component_current_pricing_plan_update",
      description: "Updates the current pricing plan for an Application Insights component via PATCH.",
      method: "PATCH",
      path: PRICING_PLAN_PATH,
      operationId: "ComponentCurrentPricingPlan_Update",
      inputSchema: componentScopeWithBodySchema,
      handler: (input) =>
        run(componentScopeWithBodySchema, input, async (parsed): Promise<ApplicationInsightsComponentPricingPlan> =>
          client.componentCurrentPricingPlanUpdate(scope(parsed), parsed.body, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "component_current_pricing_plan_create_and_update",
      description: "Replaces the current pricing plan for an Application Insights component via PUT.",
      method: "PUT",
      path: PRICING_PLAN_PATH,
      operationId: "ComponentCurrentPricingPlan_CreateAndUpdate",
      inputSchema: componentScopeWithBodySchema,
      handler: (input) =>
        run(componentScopeWithBodySchema, input, async (parsed): Promise<ApplicationInsightsComponentPricingPlan> =>
          client.componentCurrentPricingPlanCreateAndUpdate(scope(parsed), parsed.body, {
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
