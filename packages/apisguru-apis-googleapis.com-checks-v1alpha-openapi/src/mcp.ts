import { z } from "zod";
import {
  ApiError,
  ChecksClient,
  type CommonParams,
  type Empty,
  type ListAppsResponse,
  type ListOperationsResponse,
  type ListReportsResponse,
  type Operation,
  type Report,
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

/** Semantic MCP server exposing every operation of the Checks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-checks-v1alpha-openapi";
const SERVER_VERSION = "1.0.0";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for fields to include in the response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string for quota purposes (max 40 characters)"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw or multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media or multipart)"),
};

const commonShapeSchema = z.object(commonShape);
type CommonInput = z.infer<typeof commonShapeSchema>;

const nameSchema = z.string().min(1).describe("Resource name, e.g. accounts/123/apps/456/operations/789");
const parentSchema = z.string().min(1).describe("Resource name of the parent, e.g. accounts/123");
const pageSizeSchema = z.number().int().min(1).optional().describe("Maximum number of results per page");
const pageTokenSchema = z.string().min(1).optional().describe("Page token from a previous list call");

const deleteOperationInput = z.object({ name: nameSchema, ...commonShape }).strict();

const getReportInput = z
  .object({
    name: nameSchema,
    checksFilter: z
      .string()
      .min(1)
      .optional()
      .describe("AIP-160 filter for checks within the report, e.g. state = FAILED"),
    ...commonShape,
  })
  .strict();

const listOperationsInput = z
  .object({
    name: nameSchema,
    filter: z.string().min(1).optional().describe("The standard list filter"),
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const cancelOperationInput = z.object({ name: nameSchema, ...commonShape }).strict();

const waitOperationInput = z
  .object({
    name: nameSchema,
    timeout: z
      .string()
      .min(2)
      .optional()
      .describe("Maximum duration to wait as a google-duration string, e.g. 30s"),
    ...commonShape,
  })
  .strict();

const listAppsInput = z
  .object({
    parent: parentSchema,
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const listReportsInput = z
  .object({
    parent: parentSchema,
    checksFilter: z.string().min(1).optional().describe("AIP-160 filter for checks within reports"),
    filter: z.string().min(1).optional().describe("AIP-160 filter for reports"),
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const analyzeUploadInput = z
  .object({
    parent: parentSchema,
    body: z
      .union([z.string().min(1), z.instanceof(Uint8Array), z.instanceof(ArrayBuffer)])
      .describe("The uploaded app binary payload"),
    contentType: z.string().min(1).optional().describe("Content type of the upload"),
    ...commonShape,
  })
  .strict();

function common(params: CommonInput): CommonParams {
  return {
    xgafv: params.xgafv,
    accessToken: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauthToken: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    uploadProtocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
export function createMcpTools(client: ChecksClient): readonly McpTool[] {
  return [
    {
      name: "delete_operation",
      description:
        "Delete a long-running operation when the client is no longer interested in its result (DELETE /v1alpha/{name}).",
      method: "DELETE",
      path: "/v1alpha/{name}",
      operationId: "checks.accounts.apps.operations.delete",
      inputSchema: deleteOperationInput,
      handler: (input) =>
        run(deleteOperationInput, input, async (parsed): Promise<Empty> =>
          client.deleteOperation({ ...common(parsed), name: parsed.name })
        ),
    },
    {
      name: "get_report",
      description:
        "Get a privacy report for an app, optionally filtering the checks it contains with an AIP-160 expression (GET /v1alpha/{name}).",
      method: "GET",
      path: "/v1alpha/{name}",
      operationId: "checks.accounts.apps.reports.get",
      inputSchema: getReportInput,
      handler: (input) =>
        run(getReportInput, input, async (parsed): Promise<Report> =>
          client.getReport({ ...common(parsed), name: parsed.name, checksFilter: parsed.checksFilter })
        ),
    },
    {
      name: "list_operations",
      description:
        "List long-running operations matching a standard list filter (GET /v1alpha/{name}/operations).",
      method: "GET",
      path: "/v1alpha/{name}/operations",
      operationId: "checks.accounts.apps.operations.list",
      inputSchema: listOperationsInput,
      handler: (input) =>
        run(listOperationsInput, input, async (parsed): Promise<ListOperationsResponse> =>
          client.listOperations({
            ...common(parsed),
            name: parsed.name,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "cancel_operation",
      description:
        "Start asynchronous cancellation of a long-running operation (POST /v1alpha/{name}:cancel).",
      method: "POST",
      path: "/v1alpha/{name}:cancel",
      operationId: "checks.accounts.apps.operations.cancel",
      inputSchema: cancelOperationInput,
      handler: (input) =>
        run(cancelOperationInput, input, async (parsed): Promise<Empty> =>
          client.cancelOperation({ ...common(parsed), name: parsed.name })
        ),
    },
    {
      name: "wait_operation",
      description:
        "Wait until a long-running operation is done or a timeout elapses, returning the latest state (POST /v1alpha/{name}:wait).",
      method: "POST",
      path: "/v1alpha/{name}:wait",
      operationId: "checks.accounts.apps.operations.wait",
      inputSchema: waitOperationInput,
      handler: (input) =>
        run(waitOperationInput, input, async (parsed): Promise<Operation> =>
          client.waitOperation({ ...common(parsed), name: parsed.name }, { timeout: parsed.timeout })
        ),
    },
    {
      name: "list_apps",
      description: "List the apps registered under an account (GET /v1alpha/{parent}/apps).",
      method: "GET",
      path: "/v1alpha/{parent}/apps",
      operationId: "checks.accounts.apps.list",
      inputSchema: listAppsInput,
      handler: (input) =>
        run(listAppsInput, input, async (parsed): Promise<ListAppsResponse> =>
          client.listApps({
            ...common(parsed),
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "list_reports",
      description:
        "List privacy reports for an app, with optional AIP-160 filters for reports and their checks (GET /v1alpha/{parent}/reports).",
      method: "GET",
      path: "/v1alpha/{parent}/reports",
      operationId: "checks.accounts.apps.reports.list",
      inputSchema: listReportsInput,
      handler: (input) =>
        run(listReportsInput, input, async (parsed): Promise<ListReportsResponse> =>
          client.listReports({
            ...common(parsed),
            parent: parsed.parent,
            checksFilter: parsed.checksFilter,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "analyze_upload",
      description:
        "Analyze an uploaded app bundle and return the long-running operation that produces a report (POST /v1alpha/{parent}/reports:analyzeUpload).",
      method: "POST",
      path: "/v1alpha/{parent}/reports:analyzeUpload",
      operationId: "checks.media.upload",
      inputSchema: analyzeUploadInput,
      handler: (input) =>
        run(analyzeUploadInput, input, async (parsed): Promise<Operation> =>
          client.analyzeUpload({
            ...common(parsed),
            parent: parsed.parent,
            body: parsed.body,
            contentType: parsed.contentType,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ChecksClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ChecksClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ChecksClient());
