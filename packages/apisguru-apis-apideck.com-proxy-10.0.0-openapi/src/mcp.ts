import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonValue,
  type ProxyBody,
  type ProxyResult,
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

/** Semantic MCP server exposing every operation of the Apideck Proxy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-proxy-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const jsonValueSchema: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ])
);

const bodySchema = z
  .union([z.record(z.string(), jsonValueSchema), z.array(jsonValueSchema), z.string()])
  .describe("Body forwarded to the downstream service");

const headerRecordSchema = z
  .record(z.string(), z.string())
  .refine((value) => !Object.keys(value).some((key) => /[\r\n]/.test(value[key] ?? "")), {
    message: "Header values must not contain CRLF sequences",
  })
  .describe("Extra headers forwarded verbatim to the proxy");

const baseShape = {
  downstreamUrl: z
    .string()
    .url()
    .describe("Downstream URL forwarded to the upstream service, e.g. https://api.close.com/api/v1/lead"),
  downstreamMethod: z
    .string()
    .min(1)
    .optional()
    .describe("Downstream method override; defaults to the upstream method"),
  downstreamAuthorization: z
    .string()
    .min(1)
    .optional()
    .describe("Downstream authorization header; skips Vault token injection"),
  serviceId: z
    .string()
    .min(1)
    .optional()
    .describe("Service id (e.g. pipedrive) when a consumer has several integrations"),
  consumerId: z.string().min(1).optional().describe("Consumer id override for this call"),
  appId: z.string().min(1).optional().describe("Application id override for this call"),
  headers: headerRecordSchema.optional(),
  signal: z.custom<AbortSignal>().optional().describe("Abort signal for the call"),
};

const readSchema = z.object(baseShape).strict();

const writeSchema = z
  .object({
    ...baseShape,
    body: bodySchema.optional(),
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

function summarize(result: ProxyResult): JsonValue {
  return {
    status: result.status,
    requestId: result.requestId,
    data: result.data ?? null,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<ProxyResult>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(summarize(await execute(parsed)));
  } catch (error) {
    return errorResult(error);
  }
}

function toBody(body: z.infer<typeof bodySchema> | undefined): ProxyBody | undefined {
  return body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_proxy",
      description:
        "Proxy a downstream DELETE request and inject Vault-stored credentials (DELETE /proxy).",
      method: "DELETE",
      path: "/proxy",
      operationId: "deleteProxy",
      inputSchema: readSchema,
      handler: (input) => run(readSchema, input, async (parsed) => client.deleteProxy(parsed)),
    },
    {
      name: "get_proxy",
      description:
        "Proxy a downstream GET request and inject Vault-stored credentials (GET /proxy).",
      method: "GET",
      path: "/proxy",
      operationId: "getProxy",
      inputSchema: readSchema,
      handler: (input) => run(readSchema, input, async (parsed) => client.getProxy(parsed)),
    },
    {
      name: "options_proxy",
      description:
        "Proxy a downstream OPTIONS request and inject Vault-stored credentials (OPTIONS /proxy).",
      method: "OPTIONS",
      path: "/proxy",
      operationId: "optionsProxy",
      inputSchema: readSchema,
      handler: (input) => run(readSchema, input, async (parsed) => client.optionsProxy(parsed)),
    },
    {
      name: "patch_proxy",
      description:
        "Proxy a downstream PATCH request with a JSON body (PATCH /proxy).",
      method: "PATCH",
      path: "/proxy",
      operationId: "patchProxy",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed) =>
          client.patchProxy({ ...parsed, body: toBody(parsed.body) })
        ),
    },
    {
      name: "post_proxy",
      description: "Proxy a downstream POST request with a JSON body (POST /proxy).",
      method: "POST",
      path: "/proxy",
      operationId: "postProxy",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed) =>
          client.postProxy({ ...parsed, body: toBody(parsed.body) })
        ),
    },
    {
      name: "put_proxy",
      description: "Proxy a downstream PUT request with a JSON body (PUT /proxy).",
      method: "PUT",
      path: "/proxy",
      operationId: "putProxy",
      inputSchema: writeSchema,
      handler: (input) =>
        run(writeSchema, input, async (parsed) =>
          client.putProxy({ ...parsed, body: toBody(parsed.body) })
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
