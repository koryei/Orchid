import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ProjectScan,
  type ScanFile,
  type ScansEnvelope,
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

/** Semantic MCP server exposing every operation of the VersionEye API V1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-versioneye.com-v1-openapi";
const SERVER_VERSION = "1.0.0";

const perPageSchema = z
  .union([z.string().min(1), z.number().int().positive()])
  .optional()
  .describe("Page size, forwarded verbatim as the per_page query parameter");

const listScansSchema = z
  .object({
    name: z.string().min(1).optional().describe("Filter scans by project name"),
    perPage: perPageSchema,
  })
  .strict();

const getScanSchema = z
  .object({
    id: z.string().min(1).describe("Project scan identifier"),
  })
  .strict();

const getScanFileSchema = z
  .object({
    id: z.string().min(1).describe("Project scan identifier"),
    fileId: z.string().min(1).describe("Scan file identifier"),
    perPage: perPageSchema,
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
      name: "list_scans",
      description:
        "Retrieve all project scans, optionally filtered by project name and page size (GET /api/v1/scans).",
      method: "GET",
      path: "/api/v1/scans",
      operationId: "listScans",
      inputSchema: listScansSchema,
      handler: (input) =>
        run(listScansSchema, input, async (parsed): Promise<ScansEnvelope> =>
          client.listScans({ name: parsed.name, perPage: parsed.perPage })
        ),
    },
    {
      name: "get_scan",
      description: "Retrieve one project scan result by its identifier (GET /api/v1/scans/{id}).",
      method: "GET",
      path: "/api/v1/scans/{id}",
      operationId: "getScan",
      inputSchema: getScanSchema,
      handler: (input) =>
        run(getScanSchema, input, async (parsed): Promise<ProjectScan> => client.getScan(parsed.id)),
    },
    {
      name: "get_scan_file",
      description:
        "Retrieve a file object of a scan including every dependency it declares (GET /api/v1/scans/{id}/files/{file_id}).",
      method: "GET",
      path: "/api/v1/scans/{id}/files/{file_id}",
      operationId: "getScanFile",
      inputSchema: getScanFileSchema,
      handler: (input) =>
        run(getScanFileSchema, input, async (parsed): Promise<ScanFile> =>
          client.getScanFile(parsed.id, parsed.fileId, { perPage: parsed.perPage })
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
