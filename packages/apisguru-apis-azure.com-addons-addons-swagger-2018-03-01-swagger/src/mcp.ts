import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CanonicalSupportPlanInfo,
  type CanonicalSupportPlanResponseEnvelope,
  type ClientOptions,
  type OperationList,
  type PlanTypeName,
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

/** Semantic MCP server exposing every operation of the Azure Addons Resource Provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-addons-addons-swagger-2018-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const PATH_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-03-01)");

const planTypeNameSchema: z.ZodType<PlanTypeName> = z
  .enum(["Essential", "Standard", "Advanced"])
  .describe("The Canonical support plan type");

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const listInfoSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const planSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    providerName: z
      .string()
      .min(1)
      .max(256)
      .regex(/^[0-9a-zA-Z._-]+$/)
      .describe('The support plan type. For now the only valid type is "canonical"'),
    planTypeName: planTypeNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
      name: "operations_list",
      description: "Lists all of the available Addons RP operations from GET /providers/Microsoft.Addons/operations.",
      method: "GET",
      path: "/providers/Microsoft.Addons/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "support_plan_types_list_info",
      description:
        "Returns the canonical support plan information for all types for the subscription from POST listSupportPlanInfo.",
      method: "POST",
      path: `${PATH_BASE}/canonical/listSupportPlanInfo`,
      operationId: "SupportPlanTypes_ListInfo",
      inputSchema: listInfoSchema,
      handler: (input) =>
        run(listInfoSchema, input, async (parsed): Promise<CanonicalSupportPlanInfo> =>
          client.supportPlanTypesListInfo(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "support_plan_types_delete",
      description: "Cancels the Canonical support plan of type {type} for the subscription (long running operation).",
      method: "DELETE",
      path: `${PATH_BASE}/{providerName}/supportPlanTypes/{planTypeName}`,
      operationId: "SupportPlanTypes_Delete",
      inputSchema: planSchema,
      handler: (input) =>
        run(planSchema, input, async (parsed): Promise<CanonicalSupportPlanResponseEnvelope | undefined> =>
          client.supportPlanTypesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              providerName: parsed.providerName,
              planTypeName: parsed.planTypeName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "support_plan_types_get",
      description:
        "Returns whether or not the canonical support plan of type {type} is enabled for the subscription.",
      method: "GET",
      path: `${PATH_BASE}/{providerName}/supportPlanTypes/{planTypeName}`,
      operationId: "SupportPlanTypes_Get",
      inputSchema: planSchema,
      handler: (input) =>
        run(planSchema, input, async (parsed): Promise<CanonicalSupportPlanResponseEnvelope> =>
          client.supportPlanTypesGet(
            {
              subscriptionId: parsed.subscriptionId,
              providerName: parsed.providerName,
              planTypeName: parsed.planTypeName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "support_plan_types_create_or_update",
      description:
        "Creates or updates the Canonical support plan of type {type} for the subscription (long running operation).",
      method: "PUT",
      path: `${PATH_BASE}/{providerName}/supportPlanTypes/{planTypeName}`,
      operationId: "SupportPlanTypes_CreateOrUpdate",
      inputSchema: planSchema,
      handler: (input) =>
        run(planSchema, input, async (parsed): Promise<CanonicalSupportPlanResponseEnvelope> =>
          client.supportPlanTypesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              providerName: parsed.providerName,
              planTypeName: parsed.planTypeName,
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
