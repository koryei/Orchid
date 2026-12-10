import { z } from "zod";
import { LuisRuntimeClient, type LuisRuntimeClientConfig } from "./client.js";
import type { LuisResult } from "./types.js";

const azureRegionSchema = z
  .enum([
    "westus",
    "westeurope",
    "southeastasia",
    "eastus2",
    "westcentralus",
    "westus2",
    "eastus",
    "southcentralus",
    "northeurope",
    "eastasia",
    "australiaeast",
    "brazilsouth",
  ])
  .describe("Supported Azure region for the Cognitive Services endpoint.");

const predictionOptionsShape = {
  timezoneOffset: z.number().optional().describe("The timezone offset for the location of the request."),
  verbose: z.boolean().optional().describe("If true, return all intents instead of just the top scoring intent."),
  staging: z.boolean().optional().describe("Use the staging endpoint slot."),
  spellCheck: z.boolean().optional().describe("Enable spell checking."),
  "bing-spell-check-subscription-key": z
    .string()
    .optional()
    .describe("The subscription key to use when enabling bing spell check."),
  log: z.boolean().optional().describe("Log query (default is true)."),
  azureRegion: azureRegionSchema.optional(),
};

const appIdSchema = z.string().min(1).describe("The LUIS application ID (guid).");

/** Strict input schema of the `Prediction_Resolve2` MCP tool. */
export const resolve2InputSchema = z
  .object({
    appId: appIdSchema,
    q: z.string().max(500).describe("The utterance to predict."),
    ...predictionOptionsShape,
  })
  .strict();

/** Strict input schema of the `Prediction_Resolve` MCP tool. */
export const resolveInputSchema = z
  .object({
    appId: appIdSchema,
    q: z.string().max(500).describe("The utterance to predict."),
    ...predictionOptionsShape,
  })
  .strict();

/** A semantic MCP tool: metadata, a strict Zod input schema and an executable handler. */
export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput, client: LuisRuntimeClient) => Promise<TOutput>;
}

/** Strip UI-only fields and build the SDK query options. */
function toQueryOptions(input: z.infer<typeof resolveInputSchema>): {
  timezoneOffset?: number;
  verbose?: boolean;
  staging?: boolean;
  spellCheck?: boolean;
  "bing-spell-check-subscription-key"?: string;
  log?: boolean;
} {
  return {
    timezoneOffset: input.timezoneOffset,
    verbose: input.verbose,
    staging: input.staging,
    spellCheck: input.spellCheck,
    "bing-spell-check-subscription-key": input["bing-spell-check-subscription-key"],
    log: input.log,
  };
}

const resolve2Tool: McpTool<z.infer<typeof resolve2InputSchema>, LuisResult> = {
  name: "Prediction_Resolve2",
  description:
    "Gets predictions for a given utterance over GET, returning intents, entities and sentiment for the LUIS app.",
  method: "GET",
  path: "/{appId}",
  operationId: "Prediction_Resolve2",
  inputSchema: resolve2InputSchema,
  handler: (input, client) =>
    client.resolve2({
      appId: input.appId,
      q: input.q,
      ...toQueryOptions(input),
    }),
};

const resolveTool: McpTool<z.infer<typeof resolveInputSchema>, LuisResult> = {
  name: "Prediction_Resolve",
  description:
    "Gets predictions for a given utterance over POST, returning intents, entities and sentiment for the LUIS app.",
  method: "POST",
  path: "/{appId}",
  operationId: "Prediction_Resolve",
  inputSchema: resolveInputSchema,
  handler: (input, client) =>
    client.resolve(
      {
        appId: input.appId,
        ...toQueryOptions(input),
      },
      input.q
    ),
};

/** Every MCP tool exposed by the LUIS runtime server, covering 100% of OpenAPI operations. */
export const MCP_TOOLS = [resolve2Tool, resolveTool] as const;

/** Look up an MCP tool by its operation name. */
export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return (MCP_TOOLS as readonly McpTool<unknown, unknown>[]).find((tool) => tool.name === name);
}

/** Result of a single MCP tool invocation. */
export interface McpCallResult<TOutput> {
  readonly content: Array<{ type: "json"; json: TOutput }>;
}

/** Minimal semantic MCP server executing the LUIS runtime tools against the SDK client. */
export class LuisRuntimeMcpServer {
  private readonly client: LuisRuntimeClient;

  constructor(config: LuisRuntimeClientConfig = {}) {
    this.client = new LuisRuntimeClient(config);
  }

  /** Names of the tools this server exposes. */
  listTools(): Array<{ name: string; description: string; method: string; path: string }> {
    return MCP_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      method: tool.method,
      path: tool.path,
    }));
  }

  /** Validate the input against the tool's strict schema and execute its handler. */
  async callTool<TOutput>(name: string, input: unknown): Promise<McpCallResult<TOutput>> {
    const tool = findTool(name);
    if (!tool) {
      throw new Error(`Unknown MCP tool: ${name}`);
    }
    const parsed = tool.inputSchema.parse(input);
    const json = (await tool.handler(parsed, this.client)) as TOutput;
    return { content: [{ type: "json", json }] };
  }
}
