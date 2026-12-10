import { z } from "zod";
import {
  ApiError,
  OpenApiGeneratorClient,
  type CliOption,
  type ClientOptions,
  type GeneratorInput,
  type ResponseCode,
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

/** Semantic MCP server exposing every operation of the OpenAPI Generator API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openapi-generator.tech-6.5.0-openapi";
const SERVER_VERSION = "6.5.0";

/** Language or framework identifier used as a path segment. */
function generatorSegment(label: string, example: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(120)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, `${label} must be a plain generator identifier`)
    .describe(`${label} (example: ${example})`);
}

/** Download receipt identifier used as a path segment. */
const fileIdSegment: z.ZodString = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "fileId must be a plain identifier")
  .describe(
    "fileId returned by a POST generation operation (example: d40029be-eda6-4d62-b1ef-d05e2e91a72a)"
  );

const emptySchema = z.object({}).strict();

const languageSchema = z.object({ language: generatorSegment("language", "go") }).strict();

const frameworkSchema = z.object({ framework: generatorSegment("framework", "spring") }).strict();

const fileIdSchema = z.object({ fileId: fileIdSegment }).strict();

/** Zod mirror of the `AuthorizationValue` schema. */
const authorizationValueSchema = z
  .object({
    keyName: z.string().max(200).optional(),
    type: z.string().max(200).optional(),
    urlMatcher: z.record(z.unknown()).optional(),
    value: z.string().max(4096).optional(),
  })
  .strict()
  .describe("Optional authorization value used when fetching a remote specification");

/** Zod mirror of the `GeneratorInput` schema. */
const generatorInputSchema = z
  .object({
    authorizationValue: authorizationValueSchema.optional(),
    openAPIUrl: z
      .string()
      .url()
      .max(2048)
      .optional()
      .describe("URL of the OpenAPI specification to generate from"),
    options: z
      .record(z.string().max(4096))
      .optional()
      .describe("Generator CLI options as a string map (for example packageName)"),
    spec: z.record(z.unknown()).optional().describe("Inline OpenAPI specification document"),
  })
  .strict();

const generateClientSchema = z
  .object({
    language: generatorSegment("language", "go"),
    generatorInput: generatorInputSchema,
  })
  .strict();

const generateServerSchema = z
  .object({
    framework: generatorSegment("framework", "spring"),
    generatorInput: generatorInputSchema,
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

function toGeneratorInput(parsed: z.infer<typeof generatorInputSchema>): GeneratorInput {
  return parsed;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OpenApiGeneratorClient): readonly McpTool[] {
  return [
    {
      name: "client_options",
      description: "Gets languages supported by the client generator from GET /api/gen/clients.",
      method: "GET",
      path: "/api/gen/clients",
      operationId: "clientOptions",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string[]> => client.clientOptions()),
    },
    {
      name: "get_client_options",
      description: "Returns options for a client library from GET /api/gen/clients/{language}.",
      method: "GET",
      path: "/api/gen/clients/{language}",
      operationId: "getClientOptions",
      inputSchema: languageSchema,
      handler: (input) =>
        run(languageSchema, input, async (parsed): Promise<Record<string, CliOption>> =>
          client.getClientOptions(parsed.language)
        ),
    },
    {
      name: "generate_client",
      description:
        "Generates a client library from POST /api/gen/clients/{language} using a GeneratorInput options map.",
      method: "POST",
      path: "/api/gen/clients/{language}",
      operationId: "generateClient",
      inputSchema: generateClientSchema,
      handler: (input) =>
        run(generateClientSchema, input, async (parsed): Promise<ResponseCode> =>
          client.generateClient(parsed.language, toGeneratorInput(parsed.generatorInput))
        ),
    },
    {
      name: "download_file",
      description:
        "Downloads a pre-generated file from GET /api/gen/download/{fileId}. The fileId is single-use and produced by a POST generation operation.",
      method: "GET",
      path: "/api/gen/download/{fileId}",
      operationId: "downloadFile",
      inputSchema: fileIdSchema,
      handler: (input) =>
        run(fileIdSchema, input, async (parsed): Promise<string> => {
          const buffer = await client.downloadFile(parsed.fileId);
          return new TextDecoder().decode(buffer);
        }),
    },
    {
      name: "server_options",
      description: "Gets languages supported by the server generator from GET /api/gen/servers.",
      method: "GET",
      path: "/api/gen/servers",
      operationId: "serverOptions",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<string[]> => client.serverOptions()),
    },
    {
      name: "get_server_options",
      description: "Returns options for a server framework from GET /api/gen/servers/{framework}.",
      method: "GET",
      path: "/api/gen/servers/{framework}",
      operationId: "getServerOptions",
      inputSchema: frameworkSchema,
      handler: (input) =>
        run(frameworkSchema, input, async (parsed): Promise<Record<string, CliOption>> =>
          client.getServerOptions(parsed.framework)
        ),
    },
    {
      name: "generate_server_for_language",
      description:
        "Generates a server library from POST /api/gen/servers/{framework} using a GeneratorInput options map.",
      method: "POST",
      path: "/api/gen/servers/{framework}",
      operationId: "generateServerForLanguage",
      inputSchema: generateServerSchema,
      handler: (input) =>
        run(generateServerSchema, input, async (parsed): Promise<ResponseCode> =>
          client.generateServerForLanguage(parsed.framework, toGeneratorInput(parsed.generatorInput))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OpenApiGeneratorClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OpenApiGeneratorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OpenApiGeneratorClient());

export type { ClientOptions };
