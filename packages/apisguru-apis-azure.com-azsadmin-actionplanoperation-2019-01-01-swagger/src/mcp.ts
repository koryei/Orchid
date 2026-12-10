import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ActionPlanOperationResourceEntity,
  type ActionPlanOperationsList,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Action Plan Operations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-actionplanoperation-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Deployment.Admin/locations/global/actionPlans/{planId}/operations";
const GET_PATH = `${LIST_PATH}/{operationId}`;

const scopeFields = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials that uniquely identify the Azure subscription."),
  planId: z.string().min(1).describe("Identifier of the action plan."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Client API version, defaults to 2019-01-01."),
};

const listOperationsSchema = z.object(scopeFields).strict();

const getOperationSchema = z
  .object({
    ...scopeFields,
    operationId: z.string().min(1).describe("Identifier of the action plan operation."),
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
      name: "action_plan_operations_list",
      description:
        "Lists the action plan operations for a plan in the global Deployment Admin location.",
      method: "GET",
      path: LIST_PATH,
      operationId: "ActionPlanOperations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<ActionPlanOperationsList> =>
          client.listOperations({
            subscriptionId: parsed.subscriptionId,
            planId: parsed.planId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "action_plan_operations_get",
      description: "Gets the specified action plan operation by its identifier.",
      method: "GET",
      path: GET_PATH,
      operationId: "ActionPlanOperations_Get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(
          getOperationSchema,
          input,
          async (parsed): Promise<ActionPlanOperationResourceEntity> =>
            client.getOperation({
              subscriptionId: parsed.subscriptionId,
              planId: parsed.planId,
              operationId: parsed.operationId,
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
