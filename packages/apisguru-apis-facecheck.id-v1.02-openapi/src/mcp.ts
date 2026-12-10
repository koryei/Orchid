import { z } from "zod";
import {
  ApiError,
  FaceCheckClient,
  type BrowserJsonResponse,
  type ClientOptions,
  type InfoResponse,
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

/** Semantic MCP server exposing every operation of the FaceCheck.ID API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-facecheck.id-v1.02-openapi";
const SERVER_VERSION = "v1.02";

/** Opaque identifier segment (search id, picture id). */
const identifier = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(512)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

const emptySchema = z.object({}).strict();

const deletePicSchema = z
  .object({
    id_search: identifier("id_search", "3vdi8t-s_8DAAA7D5E784616").optional(),
    id_pic: identifier("id_pic", "8cf3d1aa-7b1f").optional(),
  })
  .strict();

const searchSchema = z
  .object({
    demo: z
      .boolean()
      .describe("true = searches only the first 100,000 faces, good for testing/debugging")
      .optional(),
    id_captcha: z.string().describe("Captcha identifier (captcha is not used)").optional(),
    id_search: identifier("id_search", "3vdi8t-s_8DAAA7D5E784616").optional(),
    status_only: z.boolean().describe("true = don't submit a new search").optional(),
    with_progress: z
      .boolean()
      .describe("true = return immediately with a progress. False waits until search is finished.")
      .optional(),
  })
  .strict();

const uploadPicSchema = z
  .object({
    id_search: identifier("id_search", "3vdi8t-s_8DAAA7D5E784616").optional(),
    images: z
      .array(z.string().min(1).max(8_000_000))
      .describe("Base64 or data-URL encoded images sent as multipart file parts")
      .optional(),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FaceCheckClient): readonly McpTool[] {
  return [
    {
      name: "delete_pic",
      description:
        "Remove an image from a search request via POST /api/delete_pic using the id_search and id_pic query parameters.",
      method: "POST",
      path: "/api/delete_pic",
      operationId: "post_api_delete_pic",
      inputSchema: deletePicSchema,
      handler: (input) =>
        run(
          deletePicSchema,
          input,
          async (parsed): Promise<BrowserJsonResponse> =>
            client.deletePic({ id_search: parsed.id_search, id_pic: parsed.id_pic })
        ),
    },
    {
      name: "get_info",
      description:
        "Returns remaining search credits, search engine online status, and number of indexed faces via POST /api/info.",
      method: "POST",
      path: "/api/info",
      operationId: "post_api_info",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<InfoResponse> => client.getInfo()),
    },
    {
      name: "search",
      description:
        "Submit or poll a facial recognition reverse image search via POST /api/search with optional demo, status_only and with_progress flags.",
      method: "POST",
      path: "/api/search",
      operationId: "post_api_search",
      inputSchema: searchSchema,
      handler: (input) =>
        run(
          searchSchema,
          input,
          async (parsed): Promise<BrowserJsonResponse> =>
            client.search({
              demo: parsed.demo,
              id_captcha: parsed.id_captcha,
              id_search: parsed.id_search,
              status_only: parsed.status_only,
              with_progress: parsed.with_progress,
            })
        ),
    },
    {
      name: "upload_pic",
      description:
        "Upload one or more images for an existing search via POST /api/upload_pic (multipart/form-data with id_search and images).",
      method: "POST",
      path: "/api/upload_pic",
      operationId: "post_api_upload_pic",
      inputSchema: uploadPicSchema,
      handler: (input) =>
        run(
          uploadPicSchema,
          input,
          async (parsed): Promise<BrowserJsonResponse> =>
            client.uploadPic({ id_search: parsed.id_search, images: parsed.images })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FaceCheckClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FaceCheckClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FaceCheckClient());

export type { ClientOptions };
