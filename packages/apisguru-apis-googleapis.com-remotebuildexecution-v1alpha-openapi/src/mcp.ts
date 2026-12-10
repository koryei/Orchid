import { z } from "zod";
import {
  ApiError,
  RemoteBuildExecutionClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
} from "./client";
import { toolNameFor } from "./naming";

export { toolNameFor };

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

/** Semantic MCP server exposing every operation of the Remote Build Execution API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-remotebuildexecution-v1alpha-openapi";
const SERVER_VERSION = "v1alpha";

const queryValue = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const querySchema = z.record(queryValue).optional();
const bodySchema = z.unknown().optional();

function pathSchema(key: string): z.ZodObject<Record<string, z.ZodString>> {
  const shape: Record<string, z.ZodString> = {};
  shape[key] = z.string().min(1);
  return z.object(shape).strict();
}

const namePath = pathSchema("name");
const parentPath = pathSchema("parent");

function inputSchema<Path extends z.ZodTypeAny>(
  path: Path
): z.ZodObject<{ path: Path; query: typeof querySchema; body: typeof bodySchema }> {
  return z
    .object({
      path,
      query: querySchema,
      body: bodySchema,
    })
    .strict();
}

const nameInput = inputSchema(namePath);
const parentInput = inputSchema(parentPath);

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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

interface Invocation {
  readonly path: Record<string, string>;
  readonly query?: Record<string, string | number | boolean | null> | undefined;
  readonly body?: unknown;
}

function invoke(
  client: RemoteBuildExecutionClient,
  endpoint: EndpointSpec,
  input: Invocation
): Promise<unknown> {
  return client.call(endpoint.operationId, {
    path: input.path,
    query: input.query,
    body: input.body,
  });
}

interface ToolDefinition {
  readonly endpoint: EndpointSpec;
  readonly description: string;
}

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    endpoint: SDK_ENDPOINTS[0] as EndpointSpec,
    description:
      "Deletes the specified worker pool via DELETE /v1alpha/{name}. Returns a long running operation.",
  },
  {
    endpoint: SDK_ENDPOINTS[1] as EndpointSpec,
    description:
      "Gets the latest state of a long-running operation via GET /v1alpha/{name} so clients can poll the result.",
  },
  {
    endpoint: SDK_ENDPOINTS[2] as EndpointSpec,
    description:
      "Updates an existing worker pool size and/or configuration via PATCH /v1alpha/{name}. Returns a long running operation.",
  },
  {
    endpoint: SDK_ENDPOINTS[3] as EndpointSpec,
    description:
      "Sends a test notification to the specified instance via POST /v1alpha/{name}:testNotify.",
  },
  {
    endpoint: SDK_ENDPOINTS[4] as EndpointSpec,
    description: "Lists instances in a project via GET /v1alpha/{parent}/instances.",
  },
  {
    endpoint: SDK_ENDPOINTS[5] as EndpointSpec,
    description:
      "Creates a new instance in the specified region via POST /v1alpha/{parent}/instances. Returns a long running operation.",
  },
  {
    endpoint: SDK_ENDPOINTS[6] as EndpointSpec,
    description:
      "Lists worker pools in an instance via GET /v1alpha/{parent}/workerpools, optionally filtered.",
  },
  {
    endpoint: SDK_ENDPOINTS[7] as EndpointSpec,
    description:
      "Creates a new worker pool with the specified size and configuration via POST /v1alpha/{parent}/workerpools. Returns a long running operation.",
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RemoteBuildExecutionClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map((definition): McpTool => {
    const schema = definition.endpoint.path.includes("{parent}") ? parentInput : nameInput;
    return {
      name: toolNameFor(definition.endpoint.operationId),
      description: definition.description,
      method: definition.endpoint.method,
      path: definition.endpoint.path,
      operationId: definition.endpoint.operationId,
      inputSchema: schema,
      handler: (input) =>
        run(schema, input, async (parsed): Promise<unknown> =>
          invoke(client, definition.endpoint, parsed as Invocation)
        ),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RemoteBuildExecutionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RemoteBuildExecutionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RemoteBuildExecutionClient());

export type { ClientOptions };
