import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the groov View API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-opto22.com-groov-r4.2a-swagger";
const SERVER_VERSION = "0.0.1";

const apiKeyField = z.string().min(1).optional().describe("Per-call API key overriding the client key");
const tagIdField = z.number().int().describe("Unique id of the tag");
const noParamsSchema = z.object({ apiKey: apiKeyField }).strict();
const logLevelField = z
  .enum(["TRACE", "DEBUG", "INFO", "WARN", "ERROR", "FATAL"])
  .optional()
  .describe("How verbose the log should be (default INFO)");

const deviceTagsSchema = z
  .object({
    id: z.number().int().describe("ID of the data store device"),
    apiKey: apiKeyField,
  })
  .strict();

const batchReadSchema = z
  .object({
    tags: z
      .array(
        z
          .object({
            id: tagIdField,
            index: z.number().int().optional().describe("For array tags, index to start reading at"),
            count: z.number().int().optional().describe("For array tags, number of elements to read"),
          })
          .strict()
      )
      .min(1)
      .describe("Tags (optionally array windows) to read"),
    apiKey: apiKeyField,
  })
  .strict();

const readTagSchema = z
  .object({
    id: tagIdField,
    index: z.number().int().optional().describe("Table index to start reading at (default 0)"),
    count: z.number().int().optional().describe("Number of elements to read from a table (default 1)"),
    apiKey: apiKeyField,
  })
  .strict();

const writeTagSchema = z
  .object({
    id: tagIdField,
    value: z
      .union([z.string(), z.number(), z.boolean()])
      .describe("Value to write; must be a string, number or boolean"),
    index: z.number().int().optional().describe("For array tags, index to write the value to (default 0)"),
    apiKey: apiKeyField,
  })
  .strict();

const logSchema = z
  .object({
    minimumLogLevel: logLevelField,
    lastTimestamp: z
      .number()
      .int()
      .optional()
      .describe("Earliest time to include, milliseconds since January 1 1970 UTC"),
    filter: z.string().optional().describe("Optional string to search for in the log"),
    apiKey: apiKeyField,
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
      name: "groov_info",
      description: "Get information about the groov View installation (GET /info). No authorization required.",
      method: "GET",
      path: "/info",
      operationId: "groovInfo",
      inputSchema: noParamsSchema,
      handler: (input) => run(noParamsSchema, input, async () => client.groovInfo()),
    },
    {
      name: "list_devices",
      description: "List the devices available in the data store (GET /v1/data-store/devices).",
      method: "GET",
      path: "/v1/data-store/devices",
      operationId: "listDevices",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed) => client.listDevices({ apiKey: parsed.apiKey })),
    },
    {
      name: "list_device_tags",
      description: "List the tags of one data store device (GET /v1/data-store/devices/{id}/tags).",
      method: "GET",
      path: "/v1/data-store/devices/{id}/tags",
      operationId: "listDeviceTags",
      inputSchema: deviceTagsSchema,
      handler: (input) =>
        run(deviceTagsSchema, input, async (parsed) =>
          client.listDeviceTags(parsed.id, { apiKey: parsed.apiKey })
        ),
    },
    {
      name: "batch_read_tags",
      description: "Read several selected tags from the data store in one call (POST /v1/data-store/read).",
      method: "POST",
      path: "/v1/data-store/read",
      operationId: "batchReadTags",
      inputSchema: batchReadSchema,
      handler: (input) =>
        run(batchReadSchema, input, async (parsed) =>
          client.batchReadTags(parsed.tags, { apiKey: parsed.apiKey })
        ),
    },
    {
      name: "read_tag",
      description: "Read the current value of a single tag, optionally an array window (GET /v1/data-store/read/{id}).",
      method: "GET",
      path: "/v1/data-store/read/{id}",
      operationId: "readTag",
      inputSchema: readTagSchema,
      handler: (input) =>
        run(readTagSchema, input, async (parsed) =>
          client.readTag(parsed.id, { index: parsed.index, count: parsed.count, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "list_all_tags",
      description: "List every data store tag defined in the project (GET /v1/data-store/tags).",
      method: "GET",
      path: "/v1/data-store/tags",
      operationId: "listAllTags",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed) => client.listAllTags({ apiKey: parsed.apiKey })),
    },
    {
      name: "write_tag",
      description: "Write a new value to a tag, optionally at an array index (POST /v1/data-store/write/{id}).",
      method: "POST",
      path: "/v1/data-store/write/{id}",
      operationId: "writeTag",
      inputSchema: writeTagSchema,
      handler: (input) =>
        run(writeTagSchema, input, async (parsed) =>
          client.writeTag(parsed.id, parsed.value, { index: parsed.index, apiKey: parsed.apiKey })
        ),
    },
    {
      name: "download_log_json",
      description: "Download the complete groov View log as JSON (GET /v1/logging/groovLogs.json).",
      method: "GET",
      path: "/v1/logging/groovLogs.json",
      operationId: "downloadLogJson",
      inputSchema: logSchema,
      handler: (input) =>
        run(logSchema, input, async (parsed) =>
          client.downloadLogJson(
            {
              minimumLogLevel: parsed.minimumLogLevel,
              lastTimestamp: parsed.lastTimestamp,
              filter: parsed.filter,
            },
            { apiKey: parsed.apiKey }
          )
        ),
    },
    {
      name: "download_log_text",
      description: "Download the complete groov View log as plain text (GET /v1/logging/groovLogs.txt).",
      method: "GET",
      path: "/v1/logging/groovLogs.txt",
      operationId: "downloadLogText",
      inputSchema: logSchema,
      handler: (input) =>
        run(logSchema, input, async (parsed) =>
          client.downloadLogText(
            {
              minimumLogLevel: parsed.minimumLogLevel,
              lastTimestamp: parsed.lastTimestamp,
              filter: parsed.filter,
            },
            { apiKey: parsed.apiKey }
          )
        ),
    },
    {
      name: "who_am_i",
      description: "Get information about the user you are authenticated as (GET /whoami).",
      method: "GET",
      path: "/whoami",
      operationId: "whoAmI",
      inputSchema: noParamsSchema,
      handler: (input) => run(noParamsSchema, input, async (parsed) => client.whoAmI({ apiKey: parsed.apiKey })),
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
