import { z } from "zod";
import {
  ApiError,
  AZURE_REGIONS,
  OrchidClient,
  type ClientOptions,
  type LuisResult,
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

/** Semantic MCP server exposing every operation of the LUIS Runtime API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-luis-runtime-v2.0-swagger";
const SERVER_VERSION = "2.0.0";

const appIdSchema = z
  .string()
  .min(1)
  .describe("The LUIS application ID (guid)");

const utteranceSchema = z
  .string()
  .min(1)
  .max(500)
  .describe("The utterance to predict (maximum 500 characters)");

const predictionQueryShape = {
  timezoneOffset: z.number().optional().describe("The timezone offset for the location of the request"),
  verbose: z.boolean().optional().describe("If true, return all intents instead of just the top scoring intent"),
  staging: z.boolean().optional().describe("Use the staging endpoint slot"),
  spellCheck: z.boolean().optional().describe("Enable spell checking"),
  bingSpellCheckSubscriptionKey: z
    .string()
    .min(1)
    .optional()
    .describe("The subscription key to use when enabling bing spell check"),
  log: z.boolean().optional().describe("Log query (default is true)"),
} as const;

const getSchema = z
  .object({
    appId: appIdSchema,
    q: utteranceSchema,
    ...predictionQueryShape,
  })
  .strict();

const postSchema = z
  .object({
    appId: appIdSchema,
    query: utteranceSchema,
    ...predictionQueryShape,
  })
  .strict();

const regionSchema = z
  .enum(AZURE_REGIONS)
  .optional()
  .describe("Azure region for the Cognitive Services endpoint (default westus)");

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
      name: "prediction_resolve2",
      description:
        "Get predictions (intents and entities) for an utterance from GET /{appId}, passing the utterance as the q query parameter.",
      method: "GET",
      path: "/{appId}",
      operationId: "Prediction_Resolve2",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<LuisResult> =>
          client.resolveViaGet({
            appId: parsed.appId,
            q: parsed.q,
            timezoneOffset: parsed.timezoneOffset,
            verbose: parsed.verbose,
            staging: parsed.staging,
            spellCheck: parsed.spellCheck,
            bingSpellCheckSubscriptionKey: parsed.bingSpellCheckSubscriptionKey,
            log: parsed.log,
          })
        ),
    },
    {
      name: "prediction_resolve",
      description:
        "Get predictions (intents and entities) for an utterance from POST /{appId}, passing the utterance as a JSON request body.",
      method: "POST",
      path: "/{appId}",
      operationId: "Prediction_Resolve",
      inputSchema: postSchema,
      handler: (input) =>
        run(postSchema, input, async (parsed): Promise<LuisResult> =>
          client.resolve({
            appId: parsed.appId,
            query: parsed.query,
            timezoneOffset: parsed.timezoneOffset,
            verbose: parsed.verbose,
            staging: parsed.staging,
            spellCheck: parsed.spellCheck,
            bingSpellCheckSubscriptionKey: parsed.bingSpellCheckSubscriptionKey,
            log: parsed.log,
          })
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

export { regionSchema };
export type { ClientOptions };
