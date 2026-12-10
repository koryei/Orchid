import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Envelope,
  type FileResource,
  type LineResource,
  type OccurrenceResource,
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

/** Semantic MCP server exposing every operation of the Cnab Online API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-cnab-online.herokuapp.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const fileIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9._~-]+$/, "fileId must not contain path separators")
  .describe("Temporary id returned by the POST /file upload");

const uploadSchema = z
  .object({
    content: z.string().min(1).describe("CNAB file content (text or base64 encoded bytes)"),
    filename: z
      .string()
      .min(1)
      .max(255)
      .regex(/^[A-Za-z0-9._-]+$/, "filename must be a plain file name")
      .optional()
      .describe("File name reported to the API, e.g. retorno.txt"),
    contentType: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[A-Za-z0-9!#$&^_.+-]+\/[A-Za-z0-9!#$&^_.+-]+$/, "contentType must be a MIME type")
      .optional()
      .describe("MIME type of the uploaded payload"),
    encoding: z
      .enum(["utf8", "base64"])
      .optional()
      .describe("How the content string should be decoded before upload"),
  })
  .strict();

const getFileSchema = z.object({ fileId: fileIdSchema }).strict();
const getFileLinesSchema = z.object({ fileId: fileIdSchema }).strict();
const getFileOccurrencesSchema = z.object({ fileId: fileIdSchema }).strict();

/** Accepted input of the upload tool. */
type UploadInput = z.infer<typeof uploadSchema>;

/** Accepted input of the file-id tools. */
type FileIdInput = z.infer<typeof getFileSchema>;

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

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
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
      name: "upload_file",
      description:
        "Upload a CNAB bank return file to POST /file and get its temporary id, bank, company and generation date.",
      method: "POST",
      path: "/file",
      operationId: "post_file",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(
          uploadSchema,
          input,
          async (parsed: UploadInput): Promise<Envelope<FileResource>> =>
            client.uploadFile({
              file: parsed.encoding === "base64" ? decodeBase64(parsed.content) : parsed.content,
              filename: parsed.filename,
              contentType: parsed.contentType,
            })
        ),
    },
    {
      name: "get_file",
      description:
        "Fetch basic information (bank, company, account, name) of a processed CNAB file from GET /file/{fileId}.",
      method: "GET",
      path: "/file/{fileId}",
      operationId: "get_file",
      inputSchema: getFileSchema,
      handler: (input) =>
        run(
          getFileSchema,
          input,
          async (parsed: FileIdInput): Promise<Envelope<FileResource>> => client.getFile(parsed.fileId)
        ),
    },
    {
      name: "get_file_lines",
      description:
        "List every raw line of a processed CNAB file with the fields recognised on each line from GET /file/{fileId}/lines.",
      method: "GET",
      path: "/file/{fileId}/lines",
      operationId: "get_file_lines",
      inputSchema: getFileLinesSchema,
      handler: (input) =>
        run(
          getFileLinesSchema,
          input,
          async (parsed: FileIdInput): Promise<Envelope<readonly LineResource[]>> =>
            client.getFileLines(parsed.fileId)
        ),
    },
    {
      name: "get_file_occurrences",
      description:
        "List boleto settlements and other occurrences (values, dates, codes, rejections) of a processed CNAB file from GET /file/{fileId}/occurrences.",
      method: "GET",
      path: "/file/{fileId}/occurrences",
      operationId: "get_file_occurrences",
      inputSchema: getFileOccurrencesSchema,
      handler: (input) =>
        run(
          getFileOccurrencesSchema,
          input,
          async (parsed: FileIdInput): Promise<Envelope<readonly OccurrenceResource[]>> =>
            client.getFileOccurrences(parsed.fileId)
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
