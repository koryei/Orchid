import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CommonParams,
  type ExportAssetsRequest,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudasset-v1p7beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format selector ($.xgafv)"),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key for the request"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier, max 40 characters"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media uploads"),
} as const;

const commonSchema = z.object(commonShape).strict();

const getOperationSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("The name of the operation resource, e.g. projects/123/operations/abc"),
    ...commonShape,
  })
  .strict();

const gcsDestinationSchema = z
  .object({
    uri: z.string().min(1).optional().describe("gs://bucket/object URI of the output object"),
    uriPrefix: z.string().min(1).optional().describe("gs://bucket/prefix URI prefix for shards"),
  })
  .strict();

const partitionSpecSchema = z
  .object({
    partitionKey: z
      .enum(["PARTITION_KEY_UNSPECIFIED", "READ_TIME", "REQUEST_TIME"])
      .optional()
      .describe("The partition key for the BigQuery partitioned table"),
  })
  .strict();

const bigQueryDestinationSchema = z
  .object({
    dataset: z.string().min(1).optional().describe("projects/{project}/datasets/{dataset} target"),
    table: z.string().min(1).optional().describe("BigQuery table receiving the snapshot"),
    force: z.boolean().optional().describe("Overwrite the destination table when it exists"),
    partitionSpec: partitionSpecSchema.optional().describe("Optional partitioning specification"),
    separateTablesPerAssetType: z
      .boolean()
      .optional()
      .describe("Write one table per asset type instead of a single table"),
  })
  .strict();

const outputConfigSchema = z
  .object({
    gcsDestination: gcsDestinationSchema.optional().describe("Destination on Cloud Storage"),
    bigqueryDestination: bigQueryDestinationSchema
      .optional()
      .describe("Destination on BigQuery"),
  })
  .strict();

const exportAssetsSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        'Required. Root asset parent: "organizations/123", "projects/my-project" or "folders/123"'
      ),
    readTime: z
      .string()
      .min(1)
      .optional()
      .describe("Timestamp of the asset snapshot, within the last 35 days"),
    assetTypes: z
      .array(z.string().min(1))
      .optional()
      .describe('Asset type filters such as "compute.googleapis.com/Disk"'),
    contentType: z
      .enum([
        "CONTENT_TYPE_UNSPECIFIED",
        "RESOURCE",
        "IAM_POLICY",
        "ORG_POLICY",
        "ACCESS_POLICY",
        "RELATIONSHIP",
      ])
      .optional()
      .describe("Asset content type to export"),
    outputConfig: outputConfigSchema.optional().describe("Where the export results are written"),
    relationshipTypes: z
      .array(z.string().min(1))
      .optional()
      .describe("Relationship types to export, only valid with contentType=RELATIONSHIP"),
    ...commonShape,
  })
  .strict();

type CommonInput = z.infer<typeof commonSchema>;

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

function commonOf(parsed: CommonInput): CommonParams {
  const out: CommonParams = {};
  if (parsed.xgafv !== undefined) out.xgafv = parsed.xgafv;
  if (parsed.accessToken !== undefined) out.accessToken = parsed.accessToken;
  if (parsed.alt !== undefined) out.alt = parsed.alt;
  if (parsed.callback !== undefined) out.callback = parsed.callback;
  if (parsed.fields !== undefined) out.fields = parsed.fields;
  if (parsed.key !== undefined) out.key = parsed.key;
  if (parsed.oauthToken !== undefined) out.oauthToken = parsed.oauthToken;
  if (parsed.prettyPrint !== undefined) out.prettyPrint = parsed.prettyPrint;
  if (parsed.quotaUser !== undefined) out.quotaUser = parsed.quotaUser;
  if (parsed.uploadProtocol !== undefined) out.uploadProtocol = parsed.uploadProtocol;
  if (parsed.uploadType !== undefined) out.uploadType = parsed.uploadType;
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "cloudasset_operations_get",
      description:
        "Get the latest state of a long-running Cloud Asset operation by resource name (GET /v1p7beta1/{name}).",
      method: "GET",
      path: "/v1p7beta1/{name}",
      operationId: "cloudasset.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed): Promise<Operation> =>
          client.getOperation(parsed.name, commonOf(parsed))
        ),
    },
    {
      name: "cloudasset_export_assets",
      description:
        "Export Cloud Asset Inventory assets under a parent to Cloud Storage or BigQuery, returning a long-running operation (POST /v1p7beta1/{parent}:exportAssets).",
      method: "POST",
      path: "/v1p7beta1/{parent}:exportAssets",
      operationId: "cloudasset.exportAssets",
      inputSchema: exportAssetsSchema,
      handler: (input) =>
        run(exportAssetsSchema, input, async (parsed): Promise<Operation> => {
          const body: ExportAssetsRequest = {};
          if (parsed.readTime !== undefined) body.readTime = parsed.readTime;
          if (parsed.assetTypes !== undefined) body.assetTypes = parsed.assetTypes;
          if (parsed.contentType !== undefined) body.contentType = parsed.contentType;
          if (parsed.outputConfig !== undefined) body.outputConfig = parsed.outputConfig;
          if (parsed.relationshipTypes !== undefined) {
            body.relationshipTypes = parsed.relationshipTypes;
          }
          return client.exportAssets(parsed.parent, body, commonOf(parsed));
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

export type { ClientOptions };
