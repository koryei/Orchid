import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BatchUpdatePresentationRequest,
  type CommonParams,
  type Page,
  type Presentation,
  type Thumbnail,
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

/** Semantic MCP server exposing every operation of the Google Slides API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-slides-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return an indented response"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier, at most 40 characters"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw or multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media or multipart)"),
};

const jsonBody = z.record(z.unknown()).describe("JSON request body forwarded to the API");

const createPresentationSchema = z
  .object({
    presentation: jsonBody.optional().describe("Presentation to create (title and optional presentationId)"),
    ...commonFields,
  })
  .strict();

const getPresentationSchema = z
  .object({
    presentationId: z.string().min(1).describe("The ID of the presentation to retrieve"),
    ...commonFields,
  })
  .strict();

const getPageSchema = z
  .object({
    presentationId: z.string().min(1).describe("The ID of the presentation to retrieve"),
    pageObjectId: z.string().min(1).describe("The object ID of the page to retrieve"),
    ...commonFields,
  })
  .strict();

const getPageThumbnailSchema = z
  .object({
    presentationId: z.string().min(1).describe("The ID of the presentation to retrieve"),
    pageObjectId: z.string().min(1).describe("The object ID of the page whose thumbnail to retrieve"),
    mimeType: z.enum(["PNG"]).optional().describe("Mime type of the thumbnail image, defaults to PNG"),
    thumbnailSize: z
      .enum(["THUMBNAIL_SIZE_UNSPECIFIED", "LARGE", "MEDIUM", "SMALL"])
      .optional()
      .describe("Thumbnail image size"),
    ...commonFields,
  })
  .strict();

const batchUpdateSchema = z
  .object({
    presentationId: z.string().min(1).describe("The presentation to apply the updates to"),
    requests: z
      .array(z.record(z.unknown()))
      .optional()
      .describe("A list of updates to apply to the presentation"),
    writeControl: z.record(z.unknown()).optional().describe("Control over how write requests are executed"),
    ...commonFields,
  })
  .strict();

function commonParams(input: z.infer<typeof createPresentationSchema>): CommonParams {
  const params: CommonParams = {};
  if (input.xgafv !== undefined) params.xgafv = input.xgafv;
  if (input.accessToken !== undefined) params.accessToken = input.accessToken;
  if (input.alt !== undefined) params.alt = input.alt;
  if (input.callback !== undefined) params.callback = input.callback;
  if (input.fields !== undefined) params.fields = input.fields;
  if (input.key !== undefined) params.key = input.key;
  if (input.oauthToken !== undefined) params.oauthToken = input.oauthToken;
  if (input.prettyPrint !== undefined) params.prettyPrint = input.prettyPrint;
  if (input.quotaUser !== undefined) params.quotaUser = input.quotaUser;
  if (input.uploadProtocol !== undefined) params.uploadProtocol = input.uploadProtocol;
  if (input.uploadType !== undefined) params.uploadType = input.uploadType;
  return params;
}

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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "slides_presentations_create",
      description:
        "Creates a blank presentation from the given title (and optional presentationId) via POST /v1/presentations.",
      method: "POST",
      path: "/v1/presentations",
      operationId: "slides.presentations.create",
      inputSchema: createPresentationSchema,
      handler: (input) =>
        run(createPresentationSchema, input, async (parsed): Promise<Presentation> =>
          client.createPresentation(
            (parsed.presentation ?? {}) as Presentation,
            commonParams(parsed)
          )
        ),
    },
    {
      name: "slides_presentations_get",
      description: "Gets the latest version of the specified presentation via GET /v1/presentations/{presentationId}.",
      method: "GET",
      path: "/v1/presentations/{presentationId}",
      operationId: "slides.presentations.get",
      inputSchema: getPresentationSchema,
      handler: (input) =>
        run(getPresentationSchema, input, async (parsed): Promise<Presentation> =>
          client.getPresentation(parsed.presentationId, commonParams(parsed))
        ),
    },
    {
      name: "slides_presentations_pages_get",
      description:
        "Gets the latest version of a page in the presentation via GET /v1/presentations/{presentationId}/pages/{pageObjectId}.",
      method: "GET",
      path: "/v1/presentations/{presentationId}/pages/{pageObjectId}",
      operationId: "slides.presentations.pages.get",
      inputSchema: getPageSchema,
      handler: (input) =>
        run(getPageSchema, input, async (parsed): Promise<Page> =>
          client.getPage(parsed.presentationId, parsed.pageObjectId, commonParams(parsed))
        ),
    },
    {
      name: "slides_presentations_pages_get_thumbnail",
      description:
        "Generates a thumbnail of a page and returns its image URL via GET /v1/presentations/{presentationId}/pages/{pageObjectId}/thumbnail.",
      method: "GET",
      path: "/v1/presentations/{presentationId}/pages/{pageObjectId}/thumbnail",
      operationId: "slides.presentations.pages.getThumbnail",
      inputSchema: getPageThumbnailSchema,
      handler: (input) =>
        run(getPageThumbnailSchema, input, async (parsed): Promise<Thumbnail> => {
          const params = {
            ...commonParams(parsed),
            ...(parsed.mimeType !== undefined ? { mimeType: parsed.mimeType } : {}),
            ...(parsed.thumbnailSize !== undefined ? { thumbnailSize: parsed.thumbnailSize } : {}),
          };
          return client.getPageThumbnail(parsed.presentationId, parsed.pageObjectId, params);
        }),
    },
    {
      name: "slides_presentations_batch_update",
      description:
        "Applies one or more updates to the presentation atomically via POST /v1/presentations/{presentationId}:batchUpdate.",
      method: "POST",
      path: "/v1/presentations/{presentationId}:batchUpdate",
      operationId: "slides.presentations.batchUpdate",
      inputSchema: batchUpdateSchema,
      handler: (input) =>
        run(batchUpdateSchema, input, async (parsed) => {
          const body: BatchUpdatePresentationRequest = {
            ...(parsed.requests !== undefined ? { requests: parsed.requests } : {}),
            ...(parsed.writeControl !== undefined ? { writeControl: parsed.writeControl } : {}),
          };
          return client.batchUpdate(parsed.presentationId, body, commonParams(parsed));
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
