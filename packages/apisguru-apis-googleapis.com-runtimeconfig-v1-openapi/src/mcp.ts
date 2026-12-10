import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CancelOperationRequest,
  type ClientOptions,
  type CommonParams,
  type Empty,
  type ListOperationsResponse,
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

/** Semantic MCP server exposing every operation of the Cloud Runtime Configuration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-runtimeconfig-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonSchema = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket (max 40 characters)"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const nameField = z
  .string()
  .min(1)
  .describe("The operation resource name, e.g. projects/demo/operations/abc");

const deleteSchema = z
  .object({
    name: nameField,
    ...commonSchema,
  })
  .strict();

const listSchema = z
  .object({
    name: nameField.describe("The name of the operation's parent resource"),
    filter: z.string().min(1).optional().describe("The standard list filter"),
    pageSize: z.number().int().positive().optional().describe("The standard list page size"),
    pageToken: z.string().min(1).optional().describe("The standard list page token"),
    ...commonSchema,
  })
  .strict();

const cancelSchema = z
  .object({
    name: nameField,
    body: z
      .object({})
      .passthrough()
      .optional()
      .describe("CancelOperationRequest payload (the request message is empty)"),
    ...commonSchema,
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

function commonParams(parsed: z.infer<typeof deleteSchema>): CommonParams {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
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
      name: "delete_operation",
      description:
        "Deletes a long-running operation via DELETE /v1/{name}. The client is no longer interested in the result; the operation is not cancelled.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "runtimeconfig.operations.delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<Empty> =>
          client.deleteOperation(parsed.name, commonParams(parsed))
        ),
    },
    {
      name: "list_operations",
      description:
        "Lists operations that match the specified filter via GET /v1/{name}, returning operations and an optional next page token.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "runtimeconfig.operations.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListOperationsResponse> =>
          client.listOperations(parsed.name, {
            ...commonParams(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "cancel_operation",
      description:
        "Starts asynchronous cancellation of a long-running operation via POST /v1/{name}:cancel. Success is best effort.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "runtimeconfig.operations.cancel",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, async (parsed): Promise<Empty> =>
          client.cancelOperation(
            parsed.name,
            (parsed.body ?? {}) as CancelOperationRequest,
            commonParams(parsed)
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
