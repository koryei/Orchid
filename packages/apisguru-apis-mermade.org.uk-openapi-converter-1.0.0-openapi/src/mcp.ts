import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ValidationResult } from "./client";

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

/** Semantic MCP server exposing every operation of the converter API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mermade.org.uk-openapi-converter-1.0.0-openapi";
const SERVER_VERSION = "0.0.1";

const urlSchema = z
  .string()
  .min(1)
  .describe("Absolute http(s) URL of the definition to retrieve");

const badgeSchema = z.object({ url: urlSchema }).strict();

const convertUrlSchema = z.object({ url: urlSchema }).strict();

const convertSchema = z
  .object({
    source: z.string().min(1).optional().describe("The text of a Swagger 2.0 definition to convert"),
    filename: z.string().min(1).optional().describe("The file to upload and convert"),
    validate: z.literal("on").optional().describe("Set to on to validate the converted definition"),
  })
  .strict();

const statusSchema = z.object({}).strict();

const validateUrlSchema = z.object({ url: urlSchema }).strict();

const validateSchema = z
  .object({
    source: z.string().min(1).optional().describe("The text of an OpenAPI 3.0.x definition to validate"),
    filename: z.string().min(1).optional().describe("The file to upload and validate"),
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
      name: "get_badge",
      description:
        "Return a redirect to a badge svg file depending on a source definition's validity (GET /badge).",
      method: "GET",
      path: "/badge",
      operationId: "getBadge",
      inputSchema: badgeSchema,
      handler: (input) =>
        run(badgeSchema, input, async (parsed): Promise<string> => {
          const response = await client.getBadge(parsed.url);
          return `${response.status} ${response.headers.get("Location") ?? response.url}`;
        }),
    },
    {
      name: "convert_url",
      description: "Convert a Swagger 2.0 definition retrieved from a URL to OpenAPI 3.0.x (GET /convert).",
      method: "GET",
      path: "/convert",
      operationId: "convertUrl",
      inputSchema: convertUrlSchema,
      handler: (input) =>
        run(convertUrlSchema, input, async (parsed): Promise<unknown> => client.convertUrl(parsed.url)),
    },
    {
      name: "convert",
      description: "Convert a Swagger 2.0 definition passed in the body to OpenAPI 3.0.x (POST /convert).",
      method: "POST",
      path: "/convert",
      operationId: "convert",
      inputSchema: convertSchema,
      handler: (input) =>
        run(convertSchema, input, async (parsed): Promise<unknown> =>
          client.convert({ source: parsed.source, filename: parsed.filename, validate: parsed.validate })
        ),
    },
    {
      name: "get_status",
      description: "Get the status of the converter API (GET /status).",
      method: "GET",
      path: "/status",
      operationId: "getStatus",
      inputSchema: statusSchema,
      handler: (input) => run(statusSchema, input, async (): Promise<unknown> => client.getStatus()),
    },
    {
      name: "validate_url",
      description: "Validate an OpenAPI 3.0.x definition retrieved from a URL (GET /validate).",
      method: "GET",
      path: "/validate",
      operationId: "validateUrl",
      inputSchema: validateUrlSchema,
      handler: (input) =>
        run(validateUrlSchema, input, async (parsed): Promise<ValidationResult> =>
          client.validateUrl(parsed.url)
        ),
    },
    {
      name: "validate",
      description: "Validate an OpenAPI 3.0.x definition supplied in the request body (POST /validate).",
      method: "POST",
      path: "/validate",
      operationId: "validate",
      inputSchema: validateSchema,
      handler: (input) =>
        run(validateSchema, input, async (parsed): Promise<ValidationResult> =>
          client.validate({ source: parsed.source, filename: parsed.filename })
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
