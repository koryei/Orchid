import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Application,
  type ApplicationsListResponse,
  type ClientOptions,
  type DataTransfer,
  type DataTransfersListResponse,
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

/** Semantic MCP server exposing every operation of the Data Transfer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-admin-datatransfer_v1-openapi";
const SERVER_VERSION = "0.0.1";

const xgafvSchema = z.enum(["1", "2"]).optional();
const altSchema = z.enum(["json", "media", "proto"]).optional();

const commonShape = {
  xgafv: xgafvSchema.describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: altSchema.describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).optional().describe("API key for the project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return response with indentation."),
  quotaUser: z.string().max(40).optional().describe("Quota user identifier (max 40 characters)."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
};

const transferParamSchema = z
  .object({
    key: z.string().optional().describe("Transfer parameter type, e.g. PRIVACY_LEVEL."),
    value: z.array(z.string()).optional().describe("Transfer parameter values, e.g. PRIVATE or SHARED."),
  })
  .strict();

const applicationDataTransferSchema = z
  .object({
    applicationId: z.string().optional().describe("The application's ID."),
    applicationTransferParams: z.array(transferParamSchema).optional(),
    applicationTransferStatus: z.string().optional().describe("Current status of the transfer."),
  })
  .strict();

const dataTransferBodySchema = z
  .object({
    applicationDataTransfers: z.array(applicationDataTransferSchema).optional(),
    etag: z.string().optional(),
    id: z.string().optional(),
    kind: z.string().optional(),
    newOwnerUserId: z.string().optional().describe("User receiving the data."),
    oldOwnerUserId: z.string().optional().describe("User whose data is transferred."),
    overallTransferStatusCode: z.string().optional(),
    requestTime: z.string().optional(),
  })
  .strict();

const applicationsListSchema = z
  .object({
    ...commonShape,
    customerId: z.string().min(1).optional().describe("Immutable ID of the Google Workspace account."),
    maxResults: z
      .number()
      .int()
      .min(1)
      .max(500)
      .optional()
      .describe("Maximum number of results to return. Default is 100."),
    pageToken: z.string().min(1).optional().describe("Token specifying the next page in the list."),
  })
  .strict();

const applicationsGetSchema = z
  .object({
    ...commonShape,
    applicationId: z.string().min(1).describe("ID of the application resource to be retrieved."),
  })
  .strict();

const transfersListSchema = z
  .object({
    ...commonShape,
    customerId: z.string().min(1).optional().describe("Immutable ID of the Google Workspace account."),
    maxResults: z
      .number()
      .int()
      .min(1)
      .max(500)
      .optional()
      .describe("Maximum number of results to return. Default is 100."),
    newOwnerUserId: z.string().min(1).optional().describe("Destination user's profile ID."),
    oldOwnerUserId: z.string().min(1).optional().describe("Source user's profile ID."),
    pageToken: z.string().min(1).optional().describe("Token specifying the next page in the list."),
    status: z.string().min(1).optional().describe("Status of the transfer."),
  })
  .strict();

const transfersInsertSchema = z
  .object({
    ...commonShape,
    body: dataTransferBodySchema.describe("The data transfer request to insert."),
  })
  .strict();

const transfersGetSchema = z
  .object({
    ...commonShape,
    dataTransferId: z.string().min(1).describe("ID of the resource to be retrieved."),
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
      name: "datatransfer_applications_list",
      description:
        "Lists the applications available for data transfer for a customer (GET /admin/datatransfer/v1/applications).",
      method: "GET",
      path: "/admin/datatransfer/v1/applications",
      operationId: "datatransfer.applications.list",
      inputSchema: applicationsListSchema,
      handler: (input) =>
        run(
          applicationsListSchema,
          input,
          async (parsed): Promise<ApplicationsListResponse> => client.applicationsList(parsed)
        ),
    },
    {
      name: "datatransfer_applications_get",
      description:
        "Retrieves information about an application for the given application ID (GET /admin/datatransfer/v1/applications/{applicationId}).",
      method: "GET",
      path: "/admin/datatransfer/v1/applications/{applicationId}",
      operationId: "datatransfer.applications.get",
      inputSchema: applicationsGetSchema,
      handler: (input) =>
        run(
          applicationsGetSchema,
          input,
          async (parsed): Promise<Application> => client.applicationsGet(parsed)
        ),
    },
    {
      name: "datatransfer_transfers_list",
      description:
        "Lists the transfers for a customer by source user, destination user, or status (GET /admin/datatransfer/v1/transfers).",
      method: "GET",
      path: "/admin/datatransfer/v1/transfers",
      operationId: "datatransfer.transfers.list",
      inputSchema: transfersListSchema,
      handler: (input) =>
        run(
          transfersListSchema,
          input,
          async (parsed): Promise<DataTransfersListResponse> => client.transfersList(parsed)
        ),
    },
    {
      name: "datatransfer_transfers_insert",
      description:
        "Inserts a data transfer request (POST /admin/datatransfer/v1/transfers).",
      method: "POST",
      path: "/admin/datatransfer/v1/transfers",
      operationId: "datatransfer.transfers.insert",
      inputSchema: transfersInsertSchema,
      handler: (input) =>
        run(
          transfersInsertSchema,
          input,
          async (parsed): Promise<DataTransfer> => client.transfersInsert(parsed)
        ),
    },
    {
      name: "datatransfer_transfers_get",
      description:
        "Retrieves a data transfer request by its resource ID (GET /admin/datatransfer/v1/transfers/{dataTransferId}).",
      method: "GET",
      path: "/admin/datatransfer/v1/transfers/{dataTransferId}",
      operationId: "datatransfer.transfers.get",
      inputSchema: transfersGetSchema,
      handler: (input) =>
        run(
          transfersGetSchema,
          input,
          async (parsed): Promise<DataTransfer> => client.transfersGet(parsed)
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
