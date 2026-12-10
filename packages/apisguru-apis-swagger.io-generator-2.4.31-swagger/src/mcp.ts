import { z } from "zod";
import { ApiError, OrchidClient, type CliOptions, type ClientOptions, type GeneratorInput, type ResponseCode } from "./client";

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

/** Tool listing entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Swagger Generator API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-swagger.io-generator-2.4.31-swagger";
const SERVER_VERSION = "2.4.31";

const languageSchema = z
  .string()
  .min(1)
  .describe("Target language of the client library, e.g. typescript-fetch or java");

const frameworkSchema = z
  .string()
  .min(1)
  .describe("Target framework of the server library, e.g. spring or nodejs-server");

const noParamsSchema = z.object({}).strict();

const getClientOptionsSchema = z.object({ language: languageSchema }).strict();

const getServerOptionsSchema = z.object({ framework: frameworkSchema }).strict();

const authorizationValueSchema = z
  .object({
    keyName: z.string().optional(),
    type: z.string().optional(),
    urlMatcher: z.object({}).strict().optional(),
    value: z.string().optional(),
  })
  .strict();

const securityDefinitionSchema = z
  .object({
    description: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const generatorInputSchema = z
  .object({
    authorizationValue: authorizationValueSchema.optional(),
    options: z.record(z.string()).optional(),
    securityDefinition: securityDefinitionSchema.optional(),
    spec: z.record(z.unknown()).optional(),
    swaggerUrl: z.string().min(1).optional(),
    usingFlattenSpec: z.boolean().optional(),
  })
  .strict();

const generateClientSchema = z
  .object({ language: languageSchema, body: generatorInputSchema })
  .strict();

const generateServerSchema = z
  .object({ framework: frameworkSchema, body: generatorInputSchema })
  .strict();

const downloadFileSchema = z
  .object({
    fileId: z.string().min(1).describe("One-shot file id returned by a generation operation"),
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
      name: "client_options",
      description:
        "List the languages supported by the client generator (GET /gen/clients).",
      method: "GET",
      path: "/gen/clients",
      operationId: "clientOptions",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (): Promise<string[]> => client.clientOptions()),
    },
    {
      name: "get_client_options",
      description:
        "Return the generator options (name, type, default, enum) for a client language (GET /gen/clients/{language}).",
      method: "GET",
      path: "/gen/clients/{language}",
      operationId: "getClientOptions",
      inputSchema: getClientOptionsSchema,
      handler: (input) =>
        run(getClientOptionsSchema, input, async (parsed): Promise<CliOptions> =>
          client.getClientOptions(parsed.language)
        ),
    },
    {
      name: "generate_client",
      description:
        "Generate a client library for a language from a spec location or inline spec (POST /gen/clients/{language}).",
      method: "POST",
      path: "/gen/clients/{language}",
      operationId: "generateClient",
      inputSchema: generateClientSchema,
      handler: (input) =>
        run(generateClientSchema, input, async (parsed): Promise<ResponseCode> =>
          client.generateClient(parsed.language, parsed.body as GeneratorInput)
        ),
    },
    {
      name: "download_file",
      description:
        "Download a pre-generated file by its one-shot fileId (GET /gen/download/{fileId}).",
      method: "GET",
      path: "/gen/download/{fileId}",
      operationId: "downloadFile",
      inputSchema: downloadFileSchema,
      handler: (input) =>
        run(downloadFileSchema, input, async (parsed): Promise<string> =>
          client.downloadFile(parsed.fileId)
        ),
    },
    {
      name: "server_options",
      description:
        "List the languages supported by the server generator (GET /gen/servers).",
      method: "GET",
      path: "/gen/servers",
      operationId: "serverOptions",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (): Promise<string[]> => client.serverOptions()),
    },
    {
      name: "get_server_options",
      description:
        "Return the generator options for a server framework (GET /gen/servers/{framework}).",
      method: "GET",
      path: "/gen/servers/{framework}",
      operationId: "getServerOptions",
      inputSchema: getServerOptionsSchema,
      handler: (input) =>
        run(getServerOptionsSchema, input, async (parsed): Promise<CliOptions> =>
          client.getServerOptions(parsed.framework)
        ),
    },
    {
      name: "generate_server",
      description:
        "Generate a server library for a framework from a spec location or inline spec (POST /gen/servers/{framework}).",
      method: "POST",
      path: "/gen/servers/{framework}",
      operationId: "generateServerForLanguage",
      inputSchema: generateServerSchema,
      handler: (input) =>
        run(generateServerSchema, input, async (parsed): Promise<ResponseCode> =>
          client.generateServerForLanguage(parsed.framework, parsed.body as GeneratorInput)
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
