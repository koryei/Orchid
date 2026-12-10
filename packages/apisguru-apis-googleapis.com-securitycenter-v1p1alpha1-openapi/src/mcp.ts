import { z } from "zod";
import {
  ApiError,
  SecurityCenterClient,
  type ClientOptions,
  type Empty,
  type ListOperationsResponse,
  type Operation,
  type QueryParams,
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

/** Semantic MCP server exposing every operation of the Security Command Center API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-securitycenter-v1p1alpha1-openapi";
const SERVER_VERSION = "v1p1alpha1";

/**
 * A Google resource name such as `organizations/123/operations/abc`.
 * Slashes are allowed between segments; traversal and control characters are not.
 */
const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .refine((value) => !/[\r\n\u0000]/.test(value), "must not contain control characters")
  .refine((value) => !value.includes(".."), "must not contain parent-directory segments")
  .refine((value) => !value.includes("\\"), "must not contain backslashes")
  .refine((value) => !/^\/|^[a-z]+:/i.test(value), "must be a relative resource name")
  .describe("Required. Resource name, for example organizations/123/operations/abc");

const commonQuery = {
  callback: z.string().max(1024).optional().describe("JSONP callback name."),
  fields: z.string().max(4096).optional().describe("Partial response field selector."),
  key: z.string().max(512).optional().describe("API key."),
  oauth_token: z.string().max(4096).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return indented, pretty JSON."),
  quotaUser: z.string().max(40).optional().describe("Quota bucket identifier."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Response data format."),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().max(4096).optional().describe("OAuth access token."),
  uploadType: z.string().max(64).optional().describe("Legacy upload protocol."),
  upload_protocol: z.string().max(64).optional().describe("Upload protocol."),
};

const nameSchema = z.object({ name: resourceName, ...commonQuery }).strict();

const listSchema = z
  .object({
    name: resourceName,
    filter: z.string().max(1024).optional().describe("The standard list filter."),
    pageSize: z.number().int().min(1).max(1000).optional().describe("The standard list page size."),
    pageToken: z.string().max(4096).optional().describe("The standard list page token."),
    ...commonQuery,
  })
  .strict();

const cancelSchema = z.object({ name: resourceName, ...commonQuery }).strict();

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

/** Collect the defined system query parameters of a parsed tool input. */
function systemQuery(parsed: QueryParams): QueryParams {
  const out: QueryParams = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (key === "name" || value === undefined) continue;
    out[key === "xgafv" ? "$.xgafv" : key] = value;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SecurityCenterClient): readonly McpTool[] {
  return [
    {
      name: "organizations_operations_delete",
      description:
        "Deletes a long-running operation. The client is no longer interested in the result; the operation is not cancelled. Bound to DELETE /v1p1alpha1/{name}.",
      method: "DELETE",
      path: "/v1p1alpha1/{name}",
      operationId: "securitycenter.organizations.operations.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed): Promise<Empty> =>
          client.deleteOperation(parsed.name, systemQuery(parsed))
        ),
    },
    {
      name: "organizations_operations_list",
      description:
        "Lists operations that match the specified filter in the request, returning a page of operations and the next page token. Bound to GET /v1p1alpha1/{name}.",
      method: "GET",
      path: "/v1p1alpha1/{name}",
      operationId: "securitycenter.organizations.operations.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListOperationsResponse> =>
          client.listOperations(parsed.name, {
            ...systemQuery(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "organizations_operations_cancel",
      description:
        "Starts asynchronous cancellation on a long-running operation. On success the operation becomes an operation with an error status of CANCELLED. Bound to POST /v1p1alpha1/{name}:cancel.",
      method: "POST",
      path: "/v1p1alpha1/{name}:cancel",
      operationId: "securitycenter.organizations.operations.cancel",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, async (parsed): Promise<Empty> =>
          client.cancelOperation(parsed.name, systemQuery(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SecurityCenterClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SecurityCenterClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SecurityCenterClient());

export type { ClientOptions, Empty, ListOperationsResponse, Operation };
