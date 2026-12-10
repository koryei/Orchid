import { z } from "zod";
import { ApiError, ApisGuruClient, type ApisDirectory, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the APIs.guru directory API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apis.guru-2.2.0-openapi";
const SERVER_VERSION = "2.2.0";

/** Path/identifier segment shared by provider, service and api parameters. */
const segment = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

const emptySchema = z.object({}).strict();

const providerSchema = z.object({ provider: segment("provider", "apis.guru") }).strict();

const getApiSchema = z
  .object({ provider: segment("provider", "apis.guru"), api: segment("api", "2.1.0") })
  .strict();

const getServiceApiSchema = z
  .object({
    provider: segment("provider", "googleapis.com"),
    service: segment("service", "drive"),
    api: segment("api", "v3"),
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
export function createMcpTools(client: ApisGuruClient): readonly McpTool[] {
  return [
    {
      name: "list_apis",
      description:
        "List every API in the directory with links to its OpenAPI definitions and cached info from GET /list.json.",
      method: "GET",
      path: "/list.json",
      operationId: "listAPIs",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ApisDirectory> => client.listApis()),
    },
    {
      name: "get_metrics",
      description: "Get basic directory-wide metrics (specs, APIs, endpoints, providers) from GET /metrics.json.",
      method: "GET",
      path: "/metrics.json",
      operationId: "getMetrics",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getMetrics()),
    },
    {
      name: "get_providers",
      description: "List all provider names in the directory from GET /providers.json.",
      method: "GET",
      path: "/providers.json",
      operationId: "getProviders",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.getProviders()),
    },
    {
      name: "get_api",
      description:
        "Retrieve one version of a particular API without a serviceName from GET /specs/{provider}/{api}.json.",
      method: "GET",
      path: "/specs/{provider}/{api}.json",
      operationId: "getAPI",
      inputSchema: getApiSchema,
      handler: (input) =>
        run(getApiSchema, input, async (parsed) => client.getApi(parsed.provider, parsed.api)),
    },
    {
      name: "get_service_api",
      description:
        "Retrieve one version of a particular API with a serviceName from GET /specs/{provider}/{service}/{api}.json.",
      method: "GET",
      path: "/specs/{provider}/{service}/{api}.json",
      operationId: "getServiceAPI",
      inputSchema: getServiceApiSchema,
      handler: (input) =>
        run(getServiceApiSchema, input, async (parsed) =>
          client.getServiceApi(parsed.provider, parsed.service, parsed.api)
        ),
    },
    {
      name: "get_provider",
      description: "List all APIs of a particular provider from GET /{provider}.json.",
      method: "GET",
      path: "/{provider}.json",
      operationId: "getProvider",
      inputSchema: providerSchema,
      handler: (input) =>
        run(providerSchema, input, async (parsed): Promise<ApisDirectory> =>
          client.getProvider(parsed.provider)
        ),
    },
    {
      name: "get_services",
      description: "List all serviceNames of a particular provider from GET /{provider}/services.json.",
      method: "GET",
      path: "/{provider}/services.json",
      operationId: "getServices",
      inputSchema: providerSchema,
      handler: (input) =>
        run(providerSchema, input, async (parsed) => client.getServices(parsed.provider)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApisGuruClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApisGuruClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApisGuruClient());

export type { ClientOptions };
