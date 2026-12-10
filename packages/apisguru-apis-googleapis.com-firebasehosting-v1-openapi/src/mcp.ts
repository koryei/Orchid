import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CancelOperationRequest,
  type EmptyMessage,
  type ListOperationsResponse,
  type Operation,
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

/** Semantic MCP server exposing every operation of the Firebase Hosting API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-firebasehosting-v1-openapi";
const SERVER_VERSION = "1.0.0";

const nameSchema = z
  .string()
  .min(1)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._\-/]*$/, "Resource name must be a slash-separated identifier")
  .describe("Operation resource name, e.g. projects/my-project/operations/abc123");

const xgafvSchema = z.enum(["1", "2"]).optional().describe("V1 error format");

const accessTokenSchema = z.string().min(1).optional().describe("OAuth access token");

const altSchema = z.enum(["json", "media", "proto"]).optional().describe("Data format for the response");

const callbackSchema = z
  .string()
  .min(1)
  .optional()
  .describe("JavaScript callback function name for a JSON-P response wrapper");

const fieldsSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Selector specifying which fields to include in a partial response");

const keySchema = z.string().min(1).optional().describe("API key identifying the calling project");

const oauthTokenSchema = z.string().min(1).optional().describe("OAuth 2.0 token for the current user");

const prettyPrintSchema = z.boolean().optional().describe("Return the response with indentations and line breaks");

const quotaUserSchema = z
  .string()
  .max(40)
  .optional()
  .describe("Alternate quota identity for server-side applications, at most 40 characters");

const uploadTypeSchema = z.string().min(1).optional().describe("Legacy upload protocol, e.g. media");

const uploadProtocolSchema = z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart");

const commonShape = {
  xgafv: xgafvSchema,
  accessToken: accessTokenSchema,
  alt: altSchema,
  callback: callbackSchema,
  fields: fieldsSchema,
  key: keySchema,
  oauthToken: oauthTokenSchema,
  prettyPrint: prettyPrintSchema,
  quotaUser: quotaUserSchema,
  uploadType: uploadTypeSchema,
  uploadProtocol: uploadProtocolSchema,
};

const listOperationsInputSchema = z
  .object({
    name: nameSchema.describe("The name of the operation's parent resource"),
    filter: z.string().min(1).optional().describe("The standard list filter"),
    pageSize: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("The standard list page size"),
    pageToken: z.string().min(1).optional().describe("The standard list page token"),
    ...commonShape,
  })
  .strict();

const deleteOperationInputSchema = z
  .object({
    name: nameSchema.describe("The name of the operation resource to delete"),
    ...commonShape,
  })
  .strict();

const cancelOperationInputSchema = z
  .object({
    name: nameSchema.describe("The name of the operation resource to cancel"),
    body: z
      .record(z.string(), z.unknown())
      .optional()
      .describe("Optional CancelOperationRequest JSON payload"),
    ...commonShape,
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

function commonQuery(parsed: z.infer<typeof listOperationsInputSchema>): {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  uploadProtocol?: string;
} {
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
    uploadType: parsed.uploadType,
    uploadProtocol: parsed.uploadProtocol,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_operations",
      description:
        "List long-running operations that match a filter under a parent resource. Returns operations plus the next page token (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "firebasehosting.operations.list",
      inputSchema: listOperationsInputSchema,
      handler: (input) =>
        run(
          listOperationsInputSchema,
          input,
          async (parsed): Promise<ListOperationsResponse> =>
            client.listOperations({
              name: parsed.name,
              filter: parsed.filter,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
              ...commonQuery(parsed),
            })
        ),
    },
    {
      name: "delete_operation",
      description:
        "Delete a long-running operation resource. Not supported for CustomDomain resources, which return an error (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "firebasehosting.projects.sites.customDomains.operations.delete",
      inputSchema: deleteOperationInputSchema,
      handler: (input) =>
        run(deleteOperationInputSchema, input, async (parsed): Promise<EmptyMessage> =>
          client.deleteOperation({ name: parsed.name, ...commonQuery(parsed) })
        ),
    },
    {
      name: "cancel_operation",
      description:
        "Start asynchronous cancellation of a long-running operation. The server makes a best effort to cancel (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "firebasehosting.projects.sites.customDomains.operations.cancel",
      inputSchema: cancelOperationInputSchema,
      handler: (input) =>
        run(cancelOperationInputSchema, input, async (parsed): Promise<EmptyMessage> => {
          const body: CancelOperationRequest = parsed.body ?? {};
          return client.cancelOperation({ name: parsed.name, body, ...commonQuery(parsed) });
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

export type { Operation };
