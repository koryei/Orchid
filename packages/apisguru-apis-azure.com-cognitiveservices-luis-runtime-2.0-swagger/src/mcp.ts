import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type LuisResult } from "./client";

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

/** Semantic MCP server exposing every operation of the LUIS Runtime Client API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-luis-runtime-2.0-swagger";
const SERVER_VERSION = "0.0.1";

const queryFields = {
  timezoneOffset: z.number().optional().describe("The timezone offset for the location of the request"),
  verbose: z.boolean().optional().describe("If true, return all intents instead of just the top scoring intent"),
  staging: z.boolean().optional().describe("Use the staging endpoint slot"),
  spellCheck: z.boolean().optional().describe("Enable spell checking"),
  bingSpellCheckSubscriptionKey: z
    .string()
    .min(1)
    .optional()
    .describe("The subscription key to use when enabling Bing spell check"),
  log: z.boolean().optional().describe("Log query (default is true)"),
  appId: z.string().uuid().describe("The LUIS application ID (guid)"),
  subscriptionKey: z
    .string()
    .min(1)
    .optional()
    .describe("Subscription key overriding the client level Ocp-Apim-Subscription-Key"),
};

const resolveGetSchema = z
  .object({
    appId: queryFields.appId,
    q: z.string().min(1).max(500).describe("The utterance to predict"),
    timezoneOffset: queryFields.timezoneOffset,
    verbose: queryFields.verbose,
    staging: queryFields.staging,
    spellCheck: queryFields.spellCheck,
    bingSpellCheckSubscriptionKey: queryFields.bingSpellCheckSubscriptionKey,
    log: queryFields.log,
    subscriptionKey: queryFields.subscriptionKey,
  })
  .strict();

const resolvePostSchema = z
  .object({
    appId: queryFields.appId,
    query: z.string().min(1).max(500).describe("The utterance to predict"),
    timezoneOffset: queryFields.timezoneOffset,
    verbose: queryFields.verbose,
    staging: queryFields.staging,
    spellCheck: queryFields.spellCheck,
    bingSpellCheckSubscriptionKey: queryFields.bingSpellCheckSubscriptionKey,
    log: queryFields.log,
    subscriptionKey: queryFields.subscriptionKey,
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
      name: "resolve_query_get",
      description:
        "Get predictions for an utterance, as intents and entities, from GET /apps/{appId} using the q query parameter.",
      method: "GET",
      path: "/apps/{appId}",
      operationId: "Prediction_Resolve2",
      inputSchema: resolveGetSchema,
      handler: (input) =>
        run(resolveGetSchema, input, async (parsed): Promise<LuisResult> =>
          client.resolveQueryGet({
            appId: parsed.appId,
            q: parsed.q,
            timezoneOffset: parsed.timezoneOffset,
            verbose: parsed.verbose,
            staging: parsed.staging,
            spellCheck: parsed.spellCheck,
            bingSpellCheckSubscriptionKey: parsed.bingSpellCheckSubscriptionKey,
            log: parsed.log,
            subscriptionKey: parsed.subscriptionKey,
          })
        ),
    },
    {
      name: "resolve_query_post",
      description:
        "Get predictions for an utterance, as intents and entities, from POST /apps/{appId} with the utterance in the JSON body.",
      method: "POST",
      path: "/apps/{appId}",
      operationId: "Prediction_Resolve",
      inputSchema: resolvePostSchema,
      handler: (input) =>
        run(resolvePostSchema, input, async (parsed): Promise<LuisResult> =>
          client.resolveQueryPost({
            appId: parsed.appId,
            query: parsed.query,
            timezoneOffset: parsed.timezoneOffset,
            verbose: parsed.verbose,
            staging: parsed.staging,
            spellCheck: parsed.spellCheck,
            bingSpellCheckSubscriptionKey: parsed.bingSpellCheckSubscriptionKey,
            log: parsed.log,
            subscriptionKey: parsed.subscriptionKey,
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

export type { ClientOptions };
