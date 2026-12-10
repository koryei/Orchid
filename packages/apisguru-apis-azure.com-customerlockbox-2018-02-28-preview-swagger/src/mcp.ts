import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Approval,
  type ClientOptions,
  type LockboxRequestResponse,
  type OperationListResult,
  type RequestListResult,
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

/** Semantic MCP server exposing every operation of the Customer Lockbox RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-customerlockbox-2018-02-28-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.CustomerLockbox/operations";
const REQUESTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests";
const REQUEST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests/{requestId}";
const UPDATE_APPROVAL_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.CustomerLockbox/requests/{requestId}/UpdateApproval";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to be used with the HTTP request, e.g. 2018-02-28-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Azure subscription ID, a GUID-formatted string such as 00000000-0000-0000-0000-000000000000");

const requestIdSchema = z.string().min(1).describe("The Lockbox request ID");

const filterSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The $filter OData query parameter; only filtering by request status is supported");

const approvalSchema = z
  .object({
    decision: z
      .enum(["Approve", "Deny"])
      .optional()
      .describe("Approval decision to apply to the Lockbox request"),
    reason: z.string().optional().describe("Reason of the decision"),
  })
  .strict()
  .describe("The approval object used to update the request status");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const requestsListSchema = z
  .object({ subscriptionId: subscriptionIdSchema, filter: filterSchema })
  .strict();

const requestsGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    requestId: requestIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const requestsUpdateStatusSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    requestId: requestIdSchema,
    body: approvalSchema,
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
      description: `Lists all the available REST API operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "requests_list",
      description:
        "Lists all of the Lockbox requests in the given subscription from GET " +
        `${REQUESTS_PATH}, optionally filtered by request status.`,
      method: "GET",
      path: REQUESTS_PATH,
      operationId: "Requests_List",
      inputSchema: requestsListSchema,
      handler: (input) =>
        run(requestsListSchema, input, async (parsed): Promise<RequestListResult> =>
          client.requestsList({ subscriptionId: parsed.subscriptionId, filter: parsed.filter })
        ),
    },
    {
      name: "requests_get",
      description: `Gets a single Customer Lockbox request from GET ${REQUEST_PATH}.`,
      method: "GET",
      path: REQUEST_PATH,
      operationId: "Requests_Get",
      inputSchema: requestsGetSchema,
      handler: (input) =>
        run(requestsGetSchema, input, async (parsed): Promise<LockboxRequestResponse> =>
          client.requestsGet({
            subscriptionId: parsed.subscriptionId,
            requestId: parsed.requestId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "requests_update_status",
      description:
        "Updates the Customer Lockbox request approval status from POST " + `${UPDATE_APPROVAL_PATH}.`,
      method: "POST",
      path: UPDATE_APPROVAL_PATH,
      operationId: "Requests_UpdateStatus",
      inputSchema: requestsUpdateStatusSchema,
      handler: (input) =>
        run(requestsUpdateStatusSchema, input, async (parsed): Promise<Approval> =>
          client.requestsUpdateStatus({
            subscriptionId: parsed.subscriptionId,
            requestId: parsed.requestId,
            body: { decision: parsed.body.decision, reason: parsed.body.reason },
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
