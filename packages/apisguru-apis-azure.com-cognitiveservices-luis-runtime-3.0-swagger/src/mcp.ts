import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-luis-runtime-3.0-swagger";
const SERVER_VERSION = "3.0";

const appId = z.string().min(1).describe("The LUIS application id (GUID)");
const slotName = z.string().min(1).describe("The application slot name, e.g. production or staging");
const versionId = z.string().min(1).describe("The LUIS application version id, e.g. 0.1");
const query = z.string().min(1).describe("The natural language query to predict");
const verbose = z
  .boolean()
  .optional()
  .describe("Indicates whether to get extra metadata for the entities predictions or not");
const showAllIntents = z
  .boolean()
  .optional()
  .describe("Indicates whether to return all the intents in the response or just the top intent");
const log = z.boolean().optional().describe("Indicates whether to log the endpoint query or not");

const requestList = z
  .object({
    canonicalForm: z.string().describe("The canonical form of the sub-list"),
    name: z.string().optional().describe("The name of the sub-list"),
    synonyms: z.array(z.string()).optional().describe("The synonyms of the canonical form"),
  })
  .strict();

const dynamicList = z
  .object({
    listEntityName: z.string().describe("The name of the list entity to extend"),
    requestLists: z.array(requestList).describe("The lists to append on the extended list entity"),
  })
  .strict();

const externalEntity = z
  .object({
    entityLength: z.number().int().describe("The length of the predicted entity"),
    entityName: z.string().describe("The name of the entity to extend"),
    resolution: z.unknown().optional().describe("A user supplied custom resolution for the entity prediction"),
    score: z.number().optional().describe("A user supplied score for the entity prediction"),
    startIndex: z.number().int().describe("The start character index of the predicted entity"),
  })
  .strict();

const predictionRequest = z
  .object({
    dynamicLists: z.array(dynamicList).optional().describe("The dynamically created list entities for this request"),
    externalEntities: z.array(externalEntity).optional().describe("The externally predicted entities for this request"),
    options: z
      .object({
        datetimeReference: z
          .string()
          .optional()
          .describe("The reference DateTime used for predicting datetime entities"),
        preferExternalEntities: z
          .boolean()
          .optional()
          .describe("Whether external entities resolution overrides predictions if an overlap occurs"),
      })
      .strict()
      .optional(),
    query,
  })
  .strict();

const sharedQueryFields = { verbose, showAllIntents, log };

const slotPredictGetSchema = z.object({ appId, slotName, query, ...sharedQueryFields }).strict();
const slotPredictPostSchema = z
  .object({ appId, slotName, body: predictionRequest, ...sharedQueryFields })
  .strict();
const versionPredictGetSchema = z.object({ appId, versionId, query, ...sharedQueryFields }).strict();
const versionPredictPostSchema = z
  .object({ appId, versionId, body: predictionRequest, ...sharedQueryFields })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "prediction_get_slot_prediction_get",
      description:
        "Gets the predictions for an application slot, passing the query as a query-string parameter (GET /apps/{appId}/slots/{slotName}/predict).",
      method: "GET",
      path: "/apps/{appId}/slots/{slotName}/predict",
      operationId: "Prediction_GetSlotPredictionGET",
      inputSchema: slotPredictGetSchema,
      handler: (input) =>
        run(
          slotPredictGetSchema,
          input,
          async (parsed): Promise<PredictionResponse> =>
            client.getSlotPrediction(parsed.appId, parsed.slotName, {
              query: parsed.query,
              verbose: parsed.verbose,
              showAllIntents: parsed.showAllIntents,
              log: parsed.log,
            })
        ),
    },
    {
      name: "prediction_get_slot_prediction",
      description:
        "Gets the predictions for an application slot, passing the query in the JSON request body (POST /apps/{appId}/slots/{slotName}/predict).",
      method: "POST",
      path: "/apps/{appId}/slots/{slotName}/predict",
      operationId: "Prediction_GetSlotPrediction",
      inputSchema: slotPredictPostSchema,
      handler: (input) =>
        run(
          slotPredictPostSchema,
          input,
          async (parsed): Promise<PredictionResponse> =>
            client.getSlotPredictionPost(
              parsed.appId,
              parsed.slotName,
              parsed.body as PredictionRequest,
              { verbose: parsed.verbose, showAllIntents: parsed.showAllIntents, log: parsed.log }
            )
        ),
    },
    {
      name: "prediction_get_version_prediction_get",
      description:
        "Gets the predictions for an application version, passing the query as a query-string parameter (GET /apps/{appId}/versions/{versionId}/predict).",
      method: "GET",
      path: "/apps/{appId}/versions/{versionId}/predict",
      operationId: "Prediction_GetVersionPredictionGET",
      inputSchema: versionPredictGetSchema,
      handler: (input) =>
        run(
          versionPredictGetSchema,
          input,
          async (parsed): Promise<PredictionResponse> =>
            client.getVersionPrediction(parsed.appId, parsed.versionId, {
              query: parsed.query,
              verbose: parsed.verbose,
              showAllIntents: parsed.showAllIntents,
              log: parsed.log,
            })
        ),
    },
    {
      name: "prediction_get_version_prediction",
      description:
        "Gets the predictions for an application version, passing the query in the JSON request body (POST /apps/{appId}/versions/{versionId}/predict).",
      method: "POST",
      path: "/apps/{appId}/versions/{versionId}/predict",
      operationId: "Prediction_GetVersionPrediction",
      inputSchema: versionPredictPostSchema,
      handler: (input) =>
        run(
          versionPredictPostSchema,
          input,
          async (parsed): Promise<PredictionResponse> =>
            client.getVersionPredictionPost(
              parsed.appId,
              parsed.versionId,
              parsed.body as PredictionRequest,
              { verbose: parsed.verbose, showAllIntents: parsed.showAllIntents, log: parsed.log }
            )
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
