import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CanonicalSupportPlanResponseEnvelope,
  type CanonicalSupportPlanStatus,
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

/** Semantic MCP server exposing every operation of the Azure Addons RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-addons-addons-2017-05-15-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Addons/operations";
const PLAN_TYPES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes";
const PLAN_TYPE_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Addons/supportProviders/{providerName}/supportPlanTypes/{planTypeName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-05-15");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const providerNameSchema = z
  .string()
  .min(1)
  .describe('The support plan type. For now the only valid type is "canonical"');

const planTypeNameSchema = z
  .enum(["Essential", "Standard", "Advanced"])
  .describe("The Canonical support plan type");

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const canonicalSupportPlanTypesGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    providerName: providerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const supportPlanTypesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    providerName: providerNameSchema,
    planTypeName: planTypeNameSchema,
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
      name: "operations_list",
      description:
        "Lists all of the available Addons RP operations from GET /providers/Microsoft.Addons/operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "canonical_support_plan_types_get",
      description:
        "Returns the Canonical Support Plans as well as whether they are enabled or not for the subscription from GET " +
        `${PLAN_TYPES_PATH}.`,
      method: "GET",
      path: PLAN_TYPES_PATH,
      operationId: "CanonicalSupportPlanTypes_Get",
      inputSchema: canonicalSupportPlanTypesGetSchema,
      handler: (input) =>
        run(
          canonicalSupportPlanTypesGetSchema,
          input,
          async (parsed): Promise<CanonicalSupportPlanStatus> =>
            client.canonicalSupportPlanTypesGet({
              subscriptionId: parsed.subscriptionId,
              providerName: parsed.providerName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "support_plan_types_get",
      description:
        "Returns whether or not the canonical support plan of type {type} is enabled for the subscription from GET " +
        `${PLAN_TYPE_PATH}.`,
      method: "GET",
      path: PLAN_TYPE_PATH,
      operationId: "SupportPlanTypes_Get",
      inputSchema: supportPlanTypesSchema,
      handler: (input) =>
        run(
          supportPlanTypesSchema,
          input,
          async (parsed): Promise<CanonicalSupportPlanResponseEnvelope> =>
            client.supportPlanTypesGet({
              subscriptionId: parsed.subscriptionId,
              providerName: parsed.providerName,
              planTypeName: parsed.planTypeName as PlanTypeName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "support_plan_types_create_or_update",
      description:
        "Creates or updates the Canonical support plan of type {type} for the subscription from PUT " +
        `${PLAN_TYPE_PATH}.`,
      method: "PUT",
      path: PLAN_TYPE_PATH,
      operationId: "SupportPlanTypes_CreateOrUpdate",
      inputSchema: supportPlanTypesSchema,
      handler: (input) =>
        run(
          supportPlanTypesSchema,
          input,
          async (parsed): Promise<CanonicalSupportPlanResponseEnvelope> =>
            client.supportPlanTypesCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              providerName: parsed.providerName,
              planTypeName: parsed.planTypeName as PlanTypeName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "support_plan_types_delete",
      description:
        "Cancels the Canonical support plan of type {type} for the subscription from DELETE " +
        `${PLAN_TYPE_PATH}.`,
      method: "DELETE",
      path: PLAN_TYPE_PATH,
      operationId: "SupportPlanTypes_Delete",
      inputSchema: supportPlanTypesSchema,
      handler: (input) =>
        run(
          supportPlanTypesSchema,
          input,
          async (parsed): Promise<CanonicalSupportPlanResponseEnvelope | undefined> =>
            client.supportPlanTypesDelete({
              subscriptionId: parsed.subscriptionId,
              providerName: parsed.providerName,
              planTypeName: parsed.planTypeName as PlanTypeName,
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

export type { ClientOptions };
