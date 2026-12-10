import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type DocumentResult } from "./client";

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

/** Semantic MCP server exposing every operation of the text analytics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-text2data.org-v3.4-swagger";
const SERVER_VERSION = "3.4.0";

const probeSchema = z
  .object({
    privateKey: z.string().min(1).optional().describe("API key used for authentication"),
    secret: z.string().optional().describe("API secret paired with the API key"),
  })
  .strict();

const documentSchema = z
  .object({
    DocumentText: z.string().min(1).describe("Document text to analyse"),
    PrivateKey: z.string().min(1).describe("API key used for authentication"),
    Secret: z.string().optional().describe("API secret paired with the API key"),
    DocumentLanguage: z.string().optional().describe("Two letter language code of the document"),
    IsTwitterContent: z.boolean().optional().describe("Treat the document as a tweet"),
    RequestIdentifier: z.string().optional().describe("Caller supplied correlation identifier"),
    SerializeFormat: z.number().int().optional().describe("Serialization format of the result"),
    UserCategoryModelName: z.string().optional().describe("Custom category model name"),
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
      name: "analyze_probe",
      description:
        "Test the sentiment analysis response without an API key from GET /v3/Analyze.",
      method: "GET",
      path: "/v3/Analyze",
      operationId: "Analyze_Get",
      inputSchema: probeSchema,
      handler: (input) =>
        run(probeSchema, input, async (parsed): Promise<DocumentResult> =>
          client.analyzeProbe(parsed)
        ),
    },
    {
      name: "analyze",
      description:
        "Run sentiment analysis over a document, returning polarity, magnitude and themes from POST /v3/Analyze.",
      method: "POST",
      path: "/v3/Analyze",
      operationId: "Analyze_Post",
      inputSchema: documentSchema,
      handler: (input) =>
        run(documentSchema, input, async (parsed): Promise<DocumentResult> => client.analyze(parsed)),
    },
    {
      name: "categorize_probe",
      description:
        "Test the categorization response without an API key from GET /v3/Categorize.",
      method: "GET",
      path: "/v3/Categorize",
      operationId: "Categorize_Get",
      inputSchema: probeSchema,
      handler: (input) =>
        run(probeSchema, input, async (parsed): Promise<DocumentResult> =>
          client.categorizeProbe(parsed)
        ),
    },
    {
      name: "categorize",
      description:
        "Categorize a document into automatic and user-defined categories from POST /v3/Categorize.",
      method: "POST",
      path: "/v3/Categorize",
      operationId: "Categorize_Post",
      inputSchema: documentSchema,
      handler: (input) =>
        run(documentSchema, input, async (parsed): Promise<DocumentResult> =>
          client.categorize(parsed)
        ),
    },
    {
      name: "extract_probe",
      description: "Test the extraction response without an API key from GET /v3/Extract.",
      method: "GET",
      path: "/v3/Extract",
      operationId: "Extract_Get",
      inputSchema: probeSchema,
      handler: (input) =>
        run(probeSchema, input, async (parsed): Promise<DocumentResult> => client.extractProbe(parsed)),
    },
    {
      name: "extract",
      description:
        "Extract keywords, entities, citations and parts of speech from a document via POST /v3/Extract.",
      method: "POST",
      path: "/v3/Extract",
      operationId: "Extract_Post",
      inputSchema: documentSchema,
      handler: (input) =>
        run(documentSchema, input, async (parsed): Promise<DocumentResult> => client.extract(parsed)),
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
