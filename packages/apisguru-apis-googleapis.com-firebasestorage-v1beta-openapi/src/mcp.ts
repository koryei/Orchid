import { z } from "zod";
import {
  ApiError,
  FirebaseStorageClient,
  type Bucket,
  type CommonParams,
  type Empty,
  type ListBucketsResponse,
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

/** Semantic MCP server exposing every operation of the Firebase Storage API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-firebasestorage-v1beta-openapi";
const SERVER_VERSION = "1.0.0";

const xgafvSchema = z.enum(["1", "2"]).optional().describe("V1 error format");
const accessTokenSchema = z.string().min(1).optional().describe("OAuth access token");
const altSchema = z.enum(["json", "media", "proto"]).optional().describe("Data format for response");
const callbackSchema = z.string().min(1).optional().describe("JSON-P callback name");
const fieldsSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Selector specifying which fields to include in a partial response");
const keySchema = z.string().min(1).optional().describe("API key identifying your project");
const oauthTokenSchema = z.string().min(1).optional().describe("OAuth 2.0 token for the current user");
const prettyPrintSchema = z.boolean().optional().describe("Return response with indentations and line breaks");
const quotaUserSchema = z
  .string()
  .min(1)
  .max(40)
  .optional()
  .describe("Arbitrary string for quota purposes, at most 40 characters");
const uploadProtocolSchema = z.string().min(1).optional().describe("Upload protocol for media (e.g. raw, multipart)");
const uploadTypeSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Legacy upload protocol for media (e.g. media, multipart)");

const commonShape = {
  dollarXgafv: xgafvSchema,
  accessToken: accessTokenSchema,
  alt: altSchema,
  callback: callbackSchema,
  fields: fieldsSchema,
  key: keySchema,
  oauthToken: oauthTokenSchema,
  prettyPrint: prettyPrintSchema,
  quotaUser: quotaUserSchema,
  uploadProtocol: uploadProtocolSchema,
  uploadType: uploadTypeSchema,
};

const commonSchema = z.object(commonShape);

/** Query parameters shared by every operation, as accepted by the MCP tools. */
type CommonInput = z.infer<typeof commonSchema>;

const resourceNameSchema = z
  .string()
  .min(3)
  .max(512)
  .describe(
    "Resource name, e.g. projects/{project_id_or_number}/buckets/{bucket_id} for a bucket or projects/{project_id_or_number} for a parent project"
  );

const getBucketSchema = z.object({ name: resourceNameSchema, ...commonShape }).strict();

const listBucketsSchema = z
  .object({
    parent: z
      .string()
      .min(3)
      .max(512)
      .describe("Required. Resource name of the parent Firebase project, projects/{project_id_or_number}"),
    pageSize: z.number().int().min(1).optional().describe("Maximum number of buckets to return"),
    pageToken: z
      .string()
      .min(1)
      .optional()
      .describe("Page token received from a previous ListBuckets call"),
    ...commonShape,
  })
  .strict();

const addFirebaseSchema = z
  .object({
    bucket: resourceNameSchema,
    body: z
      .object({})
      .strict()
      .optional()
      .describe("AddFirebaseRequest payload; the operation takes no fields"),
    ...commonShape,
  })
  .strict();

const removeFirebaseSchema = z
  .object({
    bucket: resourceNameSchema,
    body: z
      .object({})
      .strict()
      .optional()
      .describe("RemoveFirebaseRequest payload; the operation takes no fields"),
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

function commonParams(parsed: CommonInput): CommonParams {
  return {
    dollarXgafv: parsed.dollarXgafv,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FirebaseStorageClient): readonly McpTool[] {
  return [
    {
      name: "get_bucket",
      description: "Get a single storage bucket linked to a Firebase project by resource name (GET /v1beta/{name}).",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "firebasestorage.projects.buckets.get",
      inputSchema: getBucketSchema,
      handler: (input) =>
        run(getBucketSchema, input, async (parsed): Promise<Bucket> => client.getBucket(parsed.name, commonParams(parsed))),
    },
    {
      name: "list_buckets",
      description:
        "List the storage buckets linked to a Firebase project, with optional pagination (GET /v1beta/{parent}/buckets).",
      method: "GET",
      path: "/v1beta/{parent}/buckets",
      operationId: "firebasestorage.projects.buckets.list",
      inputSchema: listBucketsSchema,
      handler: (input) =>
        run(listBucketsSchema, input, async (parsed): Promise<ListBucketsResponse> =>
          client.listBuckets(parsed.parent, {
            ...commonParams(parsed),
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "add_firebase",
      description: "Link a Google Cloud Storage bucket to a Firebase project (POST /v1beta/{bucket}:addFirebase).",
      method: "POST",
      path: "/v1beta/{bucket}:addFirebase",
      operationId: "firebasestorage.projects.buckets.addFirebase",
      inputSchema: addFirebaseSchema,
      handler: (input) =>
        run(addFirebaseSchema, input, async (parsed): Promise<Bucket> =>
          client.addFirebase(parsed.bucket, parsed.body ?? {}, commonParams(parsed))
        ),
    },
    {
      name: "remove_firebase",
      description: "Unlink a Google Cloud Storage bucket from a Firebase project (POST /v1beta/{bucket}:removeFirebase).",
      method: "POST",
      path: "/v1beta/{bucket}:removeFirebase",
      operationId: "firebasestorage.projects.buckets.removeFirebase",
      inputSchema: removeFirebaseSchema,
      handler: (input) =>
        run(removeFirebaseSchema, input, async (parsed): Promise<Empty> =>
          client.removeFirebase(parsed.bucket, parsed.body ?? {}, commonParams(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FirebaseStorageClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FirebaseStorageClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FirebaseStorageClient());
