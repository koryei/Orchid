import { z } from "zod";
import { ApiError, GeorgClient, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Georg API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nrm.se-georg-2.1-swagger";
const SERVER_VERSION = "0.0.1";

const searchFields = {
  text: z.string().min(1).optional().describe("Free-text query, e.g. a locality or taxon name"),
  sources: z.string().min(1).optional().describe("Comma separated data sources to query"),
  layers: z.string().min(1).optional().describe("Comma separated layers to query"),
  countryCode: z.string().min(2).max(3).optional().describe("ISO country code filter, e.g. SE"),
  size: z.number().int().positive().max(1000).optional().describe("Maximum number of hits"),
};

const searchSchema = z.object(searchFields).strict();
const autocompleteSchema = z.object(searchFields).strict();
const coordinatesSchema = z
  .object({
    coordinates: z.string().min(1).optional().describe("Coordinates in a supported textual form"),
  })
  .strict();
const reverseSchema = z
  .object({
    lat: z.number().min(-90).max(90).optional().describe("Latitude in decimal degrees"),
    lng: z.number().min(-180).max(180).optional().describe("Longitude in decimal degrees"),
  })
  .strict();
const uploadSchema = z
  .object({
    type: z.string().min(1).optional().describe("Upload variant understood by the service"),
    csv: z.string().min(1).optional().describe("Raw CSV content with Id and SourceLocality columns"),
    fileName: z.string().min(1).optional().describe("File name used for the uploaded CSV"),
  })
  .strict();

function textResult(data: JsonValue): McpToolResult {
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<JsonValue>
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
export function createMcpTools(client: GeorgClient): readonly McpTool[] {
  return [
    {
      name: "autocomplete",
      description: "Suggest completions for a partial free-text place query (GET /autocomplete).",
      method: "GET",
      path: "/autocomplete",
      operationId: "autoComplete",
      inputSchema: autocompleteSchema,
      handler: (input) => run(autocompleteSchema, input, (parsed) => client.autocomplete(parsed)),
    },
    {
      name: "search_coordinates",
      description: "Resolve coordinates supplied in a textual form (GET /coordinates).",
      method: "GET",
      path: "/coordinates",
      operationId: "searchCoordinates",
      inputSchema: coordinatesSchema,
      handler: (input) => run(coordinatesSchema, input, (parsed) => client.searchCoordinates(parsed)),
    },
    {
      name: "reverse_geocode",
      description: "Reverse geocode a latitude/longitude pair into a place (GET /reverse).",
      method: "GET",
      path: "/reverse",
      operationId: "getReverseGeoCode",
      inputSchema: reverseSchema,
      handler: (input) => run(reverseSchema, input, (parsed) => client.reverseGeocode(parsed)),
    },
    {
      name: "search",
      description: "Geocode a free-text place or taxon query (GET /search).",
      method: "GET",
      path: "/search",
      operationId: "search",
      inputSchema: searchSchema,
      handler: (input) => run(searchSchema, input, (parsed) => client.search(parsed)),
    },
    {
      name: "upload_file",
      description:
        "Upload a CSV file with Id and SourceLocality columns for batch geocoding (POST /upload).",
      method: "POST",
      path: "/upload",
      operationId: "uploadFile",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, (parsed) =>
          client.uploadFile({
            type: parsed.type,
            file: parsed.csv ? new Blob([parsed.csv], { type: "text/csv" }) : undefined,
            fileName: parsed.fileName,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GeorgClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GeorgClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GeorgClient());
