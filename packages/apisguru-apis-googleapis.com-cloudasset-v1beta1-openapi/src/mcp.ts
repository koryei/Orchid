import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BatchGetAssetsHistoryResponse,
  type ClientOptions,
  type ContentType,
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

/** Semantic MCP server exposing every operation of the Cloud Asset API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudasset-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token overriding the client token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).optional().describe("API key for the request."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for the caller."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
};

const contentTypeSchema = z
  .enum(["CONTENT_TYPE_UNSPECIFIED", "RESOURCE", "IAM_POLICY"])
  .optional()
  .describe("Asset content type to return.");

const getOperationSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("The name of the operation resource, e.g. projects/123/operations/abc."),
    ...commonFields,
  })
  .strict();

const batchGetAssetsHistorySchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe('Root asset name: "organizations/123", "projects/my-project-id" or "projects/12345".'),
    assetNames: z
      .array(z.string().min(1))
      .optional()
      .describe("Full names of the assets to fetch history for (max 100 per request)."),
    contentType: contentTypeSchema,
    readTimeWindowStartTime: z
      .string()
      .min(1)
      .optional()
      .describe("Start time of the time window (exclusive), RFC 3339."),
    readTimeWindowEndTime: z
      .string()
      .min(1)
      .optional()
      .describe("End time of the time window (inclusive), RFC 3339."),
    ...commonFields,
  })
  .strict();

const gcsDestinationSchema = z
  .object({
    uri: z.string().min(1).optional().describe('Cloud Storage object URI, e.g. "gs://bucket/object".'),
    uriPrefix: z.string().min(1).optional().describe('Cloud Storage URI prefix, e.g. "gs://bucket/prefix".'),
  })
  .strict();

const exportAssetsSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe('Root asset name: "organizations/123", "projects/my-project-id", "projects/12345" or "folders/123".'),
    readTime: z
      .string()
      .min(1)
      .optional()
      .describe("Timestamp to take an asset snapshot, RFC 3339."),
    assetTypes: z
      .array(z.string().min(1))
      .optional()
      .describe('Asset types to snapshot, e.g. ["google.compute.Disk"].'),
    contentType: contentTypeSchema,
    outputConfig: z
      .object({ gcsDestination: gcsDestinationSchema.optional() })
      .strict()
      .optional()
      .describe("Required in practice: where results are written (newline-delimited JSON)."),
    ...commonFields,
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
      name: "get_operation",
      description:
        "Get the latest state of a long-running Cloud Asset operation from GET /v1beta1/{name}; poll at the interval recommended by the API.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "cloudasset.projects.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(
          getOperationSchema,
          input,
          async (parsed): Promise<Operation> =>
            client.getOperation(
              parsed.name,
              {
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
              }
            )
        ),
    },
    {
      name: "batch_get_assets_history",
      description:
        "Batch get the update history of assets overlapping a time window from GET /v1beta1/{parent}:batchGetAssetsHistory.",
      method: "GET",
      path: "/v1beta1/{parent}:batchGetAssetsHistory",
      operationId: "cloudasset.projects.batchGetAssetsHistory",
      inputSchema: batchGetAssetsHistorySchema,
      handler: (input) =>
        run(
          batchGetAssetsHistorySchema,
          input,
          async (parsed): Promise<BatchGetAssetsHistoryResponse> =>
            client.batchGetAssetsHistory(
              parsed.parent,
              {
                assetNames: parsed.assetNames,
                contentType: parsed.contentType as ContentType | undefined,
                readTimeWindowStartTime: parsed.readTimeWindowStartTime,
                readTimeWindowEndTime: parsed.readTimeWindowEndTime,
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
              }
            )
        ),
    },
    {
      name: "export_assets",
      description:
        "Export assets with time and resource types to Cloud Storage from POST /v1beta1/{parent}:exportAssets, returning a long-running Operation.",
      method: "POST",
      path: "/v1beta1/{parent}:exportAssets",
      operationId: "cloudasset.projects.exportAssets",
      inputSchema: exportAssetsSchema,
      handler: (input) =>
        run(
          exportAssetsSchema,
          input,
          async (parsed): Promise<Operation> =>
            client.exportAssets(
              parsed.parent,
              {
                readTime: parsed.readTime,
                assetTypes: parsed.assetTypes,
                contentType: parsed.contentType as ContentType | undefined,
                outputConfig: parsed.outputConfig,
              },
              {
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
              }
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
