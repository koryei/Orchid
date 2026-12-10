import { z } from "zod";
import {
  ApiError,
  NlpCloudClient,
  type ClientOptions,
  type DependenciesOut,
  type EntitiesOut,
  type SentenceDependenciesOut,
  type VersionOut,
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

/** Semantic MCP server exposing every operation of the NLPCloud spaCy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-nlpcloud.io-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const emptySchema = z.object({}).strict();

/** Body schema shared by the three analysis endpoints (`UserRequestIn`). */
const userRequestSchema = z
  .object({
    text: z
      .string()
      .min(1)
      .max(1_000_000)
      .describe("Text to analyse with the en_core_web_sm spaCy pipeline."),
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
export function createMcpTools(client: NlpCloudClient): readonly McpTool[] {
  return [
    {
      name: "read_root",
      description:
        "Read the root of the en_core_web_sm spaCy model service from GET /v1/en_core_web_sm/.",
      method: "GET",
      path: "/v1/en_core_web_sm/",
      operationId: "read_root_v1_en_core_web_sm__get",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.readRoot()),
    },
    {
      name: "read_dependencies",
      description:
        "Extract tokens and labelled dependency arcs from a text via POST /v1/en_core_web_sm/dependencies.",
      method: "POST",
      path: "/v1/en_core_web_sm/dependencies",
      operationId: "read_dependencies_v1_en_core_web_sm_dependencies_post",
      inputSchema: userRequestSchema,
      handler: (input) =>
        run(userRequestSchema, input, async (parsed): Promise<DependenciesOut> =>
          client.readDependencies({ text: parsed.text })
        ),
    },
    {
      name: "read_entities",
      description:
        "Run named-entity recognition over a text via POST /v1/en_core_web_sm/entities.",
      method: "POST",
      path: "/v1/en_core_web_sm/entities",
      operationId: "read_entities_v1_en_core_web_sm_entities_post",
      inputSchema: userRequestSchema,
      handler: (input) =>
        run(userRequestSchema, input, async (parsed): Promise<EntitiesOut> =>
          client.readEntities({ text: parsed.text })
        ),
    },
    {
      name: "read_sentence_dependencies",
      description:
        "Split a text into sentences and analyse each one via POST /v1/en_core_web_sm/sentence-dependencies.",
      method: "POST",
      path: "/v1/en_core_web_sm/sentence-dependencies",
      operationId: "read_sentence_dependencies_v1_en_core_web_sm_sentence_dependencies_post",
      inputSchema: userRequestSchema,
      handler: (input) =>
        run(userRequestSchema, input, async (parsed): Promise<SentenceDependenciesOut> =>
          client.readSentenceDependencies({ text: parsed.text })
        ),
    },
    {
      name: "read_version",
      description:
        "Read the spaCy version backing the model from GET /v1/en_core_web_sm/version.",
      method: "GET",
      path: "/v1/en_core_web_sm/version",
      operationId: "read_version_v1_en_core_web_sm_version_get",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<VersionOut> => client.readVersion()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NlpCloudClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NlpCloudClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NlpCloudClient());

export type { ClientOptions };
