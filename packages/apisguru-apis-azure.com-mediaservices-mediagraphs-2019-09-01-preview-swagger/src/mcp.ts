import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type MediaGraph,
  type MediaGraphCollection,
  type MediaGraphOperationResult,
  type MediaGraphOperationStatus,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Media Graphs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-mediagraphs-2019-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const GRAPHS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Media/mediaServices/{accountName}/mediaGraphs";
const GRAPH_PATH = `${GRAPHS_PATH}/{mediaGraphName}`;
const OPERATION_RESULT_PATH = `${GRAPH_PATH}/operationResults/{operationId}`;
const OPERATION_STATUS_PATH = `${GRAPH_PATH}/operationsStatus/{operationId}`;
const START_PATH = `${GRAPH_PATH}/start`;
const STOP_PATH = `${GRAPH_PATH}/stop`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The Version of the API to be used with the client request, e.g. 2019-09-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The unique identifier for a Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the Azure subscription");

const accountNameSchema = z.string().min(1).describe("The Media Services account name");

const mediaGraphNameSchema = z.string().min(1).describe("The Media Graph name");

const operationIdSchema = z.string().min(1).describe("The operation ID");

const graphScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
  apiVersion: apiVersionSchema,
};

const graphShape = {
  ...graphScopeShape,
  mediaGraphName: mediaGraphNameSchema,
};

const credentialsSchema = z
  .object({
    username: z.string().describe("User name"),
    password: z.string().describe("Password credential"),
  })
  .strict();

const sinkSchema = z
  .object({
    "@odata.type": z.string().min(1).describe("The discriminator for derived types"),
    name: z.string().describe("Sink name"),
    inputs: z.array(z.string()).describe("Sink inputs"),
    assetName: z.string().optional().describe("Asset name"),
  })
  .strict();

const sourceSchema = z
  .object({
    "@odata.type": z.string().min(1).describe("The discriminator for derived types"),
    name: z.string().describe("Source name"),
    rtspUrl: z.string().optional().describe("RTSP URL"),
    credentials: credentialsSchema.optional(),
  })
  .strict();

const graphPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Media Graph description"),
    sinks: z.array(sinkSchema).describe("Media Graph sinks"),
    sources: z.array(sourceSchema).describe("Media Graph sources"),
  })
  .strict();

const mediaGraphSchema = z
  .object({
    properties: graphPropertiesSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    ...graphScopeShape,
    top: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe(
        "A non-negative integer n that limits the number of items returned from a collection"
      ),
  })
  .strict();

const graphSchema = z.object(graphShape).strict();

const createOrUpdateSchema = z
  .object({
    ...graphShape,
    body: mediaGraphSchema.describe("The request parameters"),
  })
  .strict();

const operationSchema = z
  .object({
    ...graphShape,
    operationId: operationIdSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "media_graphs_list",
      description:
        `Lists Media Graphs in the Media Services account from GET ${GRAPHS_PATH}.`,
      method: "GET",
      path: GRAPHS_PATH,
      operationId: "MediaGraphs_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<MediaGraphCollection> =>
          client.mediaGraphsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            apiVersion: parsed.apiVersion,
            top: parsed.top,
          })
        ),
    },
    {
      name: "media_graphs_get",
      description: `Gets the details of a Media Graph in the Media Services account from GET ${GRAPH_PATH}.`,
      method: "GET",
      path: GRAPH_PATH,
      operationId: "MediaGraphs_Get",
      inputSchema: graphSchema,
      handler: (input) =>
        run(graphSchema, input, async (parsed): Promise<MediaGraph> =>
          client.mediaGraphsGet(parsed)
        ),
    },
    {
      name: "media_graphs_create_or_update",
      description:
        `Creates or updates a Media Graph in the Media Services account from PUT ${GRAPH_PATH}.`,
      method: "PUT",
      path: GRAPH_PATH,
      operationId: "MediaGraphs_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<MediaGraph> =>
          client.mediaGraphsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            mediaGraphName: parsed.mediaGraphName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "media_graphs_delete",
      description: `Deletes a Media Graph in the Media Services account from DELETE ${GRAPH_PATH}.`,
      method: "DELETE",
      path: GRAPH_PATH,
      operationId: "MediaGraphs_Delete",
      inputSchema: graphSchema,
      handler: (input) =>
        run(graphSchema, input, async (parsed): Promise<unknown> =>
          client.mediaGraphsDelete(parsed)
        ),
    },
    {
      name: "media_graphs_start",
      description:
        `Starts a Media Graph in the Media Services account from POST ${START_PATH}.`,
      method: "POST",
      path: START_PATH,
      operationId: "MediaGraphs_Start",
      inputSchema: graphSchema,
      handler: (input) =>
        run(graphSchema, input, async (parsed): Promise<unknown> =>
          client.mediaGraphsStart(parsed)
        ),
    },
    {
      name: "media_graphs_stop",
      description:
        `Stops a Media Graph in the Media Services account from POST ${STOP_PATH}.`,
      method: "POST",
      path: STOP_PATH,
      operationId: "MediaGraphs_Stop",
      inputSchema: graphSchema,
      handler: (input) =>
        run(graphSchema, input, async (parsed): Promise<unknown> =>
          client.mediaGraphsStop(parsed)
        ),
    },
    {
      name: "operation_results_get",
      description:
        `Gets the operation result of a Media Graph in the Media Services account from GET ${OPERATION_RESULT_PATH}.`,
      method: "GET",
      path: OPERATION_RESULT_PATH,
      operationId: "OperationResults_Get",
      inputSchema: operationSchema,
      handler: (input) =>
        run(operationSchema, input, async (parsed): Promise<MediaGraphOperationResult> =>
          client.operationResultsGet(parsed)
        ),
    },
    {
      name: "operations_status_get",
      description:
        `Gets the operation status of a Media Graph in the Media Services account from GET ${OPERATION_STATUS_PATH}.`,
      method: "GET",
      path: OPERATION_STATUS_PATH,
      operationId: "OperationsStatus_Get",
      inputSchema: operationSchema,
      handler: (input) =>
        run(operationSchema, input, async (parsed): Promise<MediaGraphOperationStatus> =>
          client.operationsStatusGet(parsed)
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
