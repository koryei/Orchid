import { z } from "zod";
import {
  ApiError,
  LuisRuntimeClient,
  type ClientOptions,
  type PredictionFlags,
  type PredictionRequest,
  type PredictionResponse,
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

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-luis-runtime-3.0-preview-swagger";
const SERVER_VERSION = "0.0.1";

const appIdSchema = z.string().min(1).describe("The LUIS application ID (UUID)");
const slotNameSchema = z.string().min(1).describe("The application slot name, e.g. production or staging");
const versionIdSchema = z.string().min(1).describe("The LUIS application version ID");

const predictionFlags = {
  verbose: z
    .boolean()
    .optional()
    .describe("Return extra metadata for the entities predictions"),
  showAllIntents: z
    .boolean()
    .optional()
    .describe("Return every intent in the response instead of only the top intent"),
  log: z.boolean().optional().describe("Log the endpoint query"),
};

const predictionRequestSchema = z
  .object({
    query: z.string().describe("The query to predict"),
    dynamicLists: z
      .array(
        z
          .object({
            listEntityName: z.string().min(1),
            requestLists: z.array(
              z
                .object({
                  canonicalForm: z.string().min(1),
                  name: z.string().optional(),
                  synonyms: z.array(z.string()).optional(),
                })
                .strict()
            ),
          })
          .strict()
      )
      .optional()
      .describe("Dynamically created list entities for this request"),
    externalEntities: z
      .array(
        z
          .object({
            entityName: z.string().min(1),
            startIndex: z.number().int(),
            entityLength: z.number().int(),
            resolution: z.unknown().optional(),
          })
          .strict()
      )
      .optional()
      .describe("Externally predicted entities for this request"),
    options: z
      .object({
        datetimeReference: z.string().optional(),
        overridePredictions: z.boolean().optional(),
      })
      .strict()
      .optional()
      .describe("Custom options for the prediction request"),
  })
  .strict();

const slotGetSchema = z
  .object({
    appId: appIdSchema,
    slotName: slotNameSchema,
    query: z.string().min(1).describe("The query to predict"),
    ...predictionFlags,
  })
  .strict();

const slotPostSchema = z
  .object({
    appId: appIdSchema,
    slotName: slotNameSchema,
    body: predictionRequestSchema.describe("The prediction request parameters"),
    ...predictionFlags,
  })
  .strict();

const versionGetSchema = z
  .object({
    appId: appIdSchema,
    versionId: versionIdSchema,
    query: z.string().min(1).describe("The query to predict"),
    ...predictionFlags,
  })
  .strict();

const versionPostSchema = z
  .object({
    appId: appIdSchema,
    versionId: versionIdSchema,
    body: predictionRequestSchema.describe("The prediction request parameters"),
    ...predictionFlags,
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

function flagValues(parsed: PredictionFlags): PredictionFlags {
  return { verbose: parsed.verbose, showAllIntents: parsed.showAllIntents, log: parsed.log };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: LuisRuntimeClient): readonly McpTool[] {
  return [
    {
      name: "get_slot_prediction",
      description:
        "Get the predictions for an application slot via GET /apps/{appId}/slots/{slotName}/predict.",
      method: "GET",
      path: "/apps/{appId}/slots/{slotName}/predict",
      operationId: "Prediction_GetSlotPredictionGET",
      inputSchema: slotGetSchema,
      handler: (input) =>
        run(slotGetSchema, input, async (parsed): Promise<PredictionResponse> =>
          client.getSlotPrediction(
            parsed.appId,
            parsed.slotName,
            { query: parsed.query, ...flagValues(parsed) }
          )
        ),
    },
    {
      name: "post_slot_prediction",
      description:
        "Get the predictions for an application slot via POST /apps/{appId}/slots/{slotName}/predict.",
      method: "POST",
      path: "/apps/{appId}/slots/{slotName}/predict",
      operationId: "Prediction_GetSlotPrediction",
      inputSchema: slotPostSchema,
      handler: (input) =>
        run(slotPostSchema, input, async (parsed): Promise<PredictionResponse> =>
          client.postSlotPrediction(
            parsed.appId,
            parsed.slotName,
            parsed.body as PredictionRequest,
            flagValues(parsed)
          )
        ),
    },
    {
      name: "get_version_prediction",
      description:
        "Get the predictions for an application version via GET /apps/{appId}/versions/{versionId}/predict.",
      method: "GET",
      path: "/apps/{appId}/versions/{versionId}/predict",
      operationId: "Prediction_GetVersionPredictionGET",
      inputSchema: versionGetSchema,
      handler: (input) =>
        run(versionGetSchema, input, async (parsed): Promise<PredictionResponse> =>
          client.getVersionPrediction(
            parsed.appId,
            parsed.versionId,
            { query: parsed.query, ...flagValues(parsed) }
          )
        ),
    },
    {
      name: "post_version_prediction",
      description:
        "Get the predictions for an application version via POST /apps/{appId}/versions/{versionId}/predict.",
      method: "POST",
      path: "/apps/{appId}/versions/{versionId}/predict",
      operationId: "Prediction_GetVersionPrediction",
      inputSchema: versionPostSchema,
      handler: (input) =>
        run(versionPostSchema, input, async (parsed): Promise<PredictionResponse> =>
          client.postVersionPrediction(
            parsed.appId,
            parsed.versionId,
            parsed.body as PredictionRequest,
            flagValues(parsed)
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LuisRuntimeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LuisRuntimeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LuisRuntimeClient());

export type { ClientOptions };
