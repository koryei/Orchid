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

/** Semantic MCP server exposing every operation of the DDoS protection plan API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-ddosprotectionplan-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosProtectionPlans";
const PLAN_PATH = `${COLLECTION_PATH}/{ddosProtectionPlanName}`;
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ddosProtectionPlans";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const planNameSchema = z.string().min(1).describe("The name of the DDoS protection plan");

const subResourceSchema = z
  .object({ id: z.string().optional() })
  .describe("Reference to another subresource");

const planPropertiesSchema = z
  .object({
    provisioningState: z
      .string()
      .optional()
      .describe(
        "The provisioning state of the DDoS protection plan resource. Possible values are: 'Succeeded', 'Updating', 'Deleting', and 'Failed'."
      ),
    resourceGuid: z
      .string()
      .optional()
      .describe("The resource GUID property of the DDoS protection plan resource"),
    virtualNetworks: z
      .array(subResourceSchema)
      .optional()
      .describe("The list of virtual networks associated with the DDoS protection plan resource"),
  })
  .describe("DDoS protection plan properties");

const planSchema = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    properties: planPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
  })
  .describe("A DDoS protection plan in a resource group");

const subscriptionParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupParamsSchema = z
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
    ddosProtectionPlanName: planNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ddosProtectionPlanName: planNameSchema,
    apiVersion: apiVersionSchema,
    body: planSchema.describe("Parameters supplied to the create or update operation"),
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
      name: "ddos_protection_plans_list",
      description: `Gets all DDoS protection plans in a subscription from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "DdosProtectionPlans_List",
      inputSchema: subscriptionParamsSchema,
      handler: (input) =>
        run(
          subscriptionParamsSchema,
          input,
          async (parsed): Promise<DdosProtectionPlanListResult> =>
            client.ddosProtectionPlansList({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "ddos_protection_plans_list_by_resource_group",
      description: `Gets all the DDoS protection plans in a resource group from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "DdosProtectionPlans_ListByResourceGroup",
      inputSchema: resourceGroupParamsSchema,
      handler: (input) =>
        run(
          resourceGroupParamsSchema,
          input,
          async (parsed): Promise<DdosProtectionPlanListResult> =>
            client.ddosProtectionPlansListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "ddos_protection_plans_get",
      description: `Gets information about the specified DDoS protection plan from GET ${PLAN_PATH}.`,
      method: "GET",
      path: PLAN_PATH,
      operationId: "DdosProtectionPlans_Get",
      inputSchema: planParamsSchema,
      handler: (input) =>
        run(
          planParamsSchema,
          input,
          async (parsed): Promise<DdosProtectionPlan> =>
            client.ddosProtectionPlansGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "ddos_protection_plans_create_or_update",
      description: `Creates or updates a DDoS protection plan from PUT ${PLAN_PATH}.`,
      method: "PUT",
      path: PLAN_PATH,
      operationId: "DdosProtectionPlans_CreateOrUpdate",
      inputSchema: createOrUpdateParamsSchema,
      handler: (input) =>
        run(
          createOrUpdateParamsSchema,
          input,
          async (parsed): Promise<DdosProtectionPlan> =>
            client.ddosProtectionPlansCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "ddos_protection_plans_delete",
      description: `Deletes the specified DDoS protection plan from DELETE ${PLAN_PATH}.`,
      method: "DELETE",
      path: PLAN_PATH,
      operationId: "DdosProtectionPlans_Delete",
      inputSchema: planParamsSchema,
      handler: (input) =>
        run(
          planParamsSchema,
          input,
          async (parsed): Promise<undefined> => {
            await client.ddosProtectionPlansDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ddosProtectionPlanName: parsed.ddosProtectionPlanName,
              apiVersion: parsed.apiVersion,
            });
            return undefined;
          }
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
