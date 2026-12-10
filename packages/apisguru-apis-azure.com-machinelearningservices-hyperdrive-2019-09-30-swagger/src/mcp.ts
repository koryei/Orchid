import { z } from "zod";
import {
  ApiError,
  HyperDriveClient,
  type CancelExperimentParams,
  type ClientOptions,
  type CreateExperimentParams,
  type HyperDriveCancelExperimentResponse,
  type HyperDriveExperimentResponse,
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

/** Semantic MCP server exposing every operation of the HyperDrive API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-hyperdrive-2019-09-30-swagger";
const SERVER_VERSION = "0.1.0";

const armScopeSchema = z
  .string()
  .min(1)
  .describe(
    "ARM scope: subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}"
  );

const createExperimentSchema = z
  .object({
    armScope: armScopeSchema,
    config: z
      .string()
      .min(2)
      .describe(
        "JSON-serialized HyperDriveCreateExperiment document sent as the multipart 'config' file part"
      ),
    configFileName: z
      .string()
      .min(1)
      .optional()
      .describe("Filename reported for the multipart config part (default config.json)"),
  })
  .strict();

const cancelExperimentSchema = z
  .object({
    armScope: armScopeSchema,
    runId: z.string().min(1).describe("Hyperdrive run id to cancel, e.g. demorun_1558388311"),
    runHistoryHost: z
      .string()
      .min(1)
      .optional()
      .describe("Optional RunHistoryHost header for the run location host"),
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
export function createMcpTools(client: HyperDriveClient): readonly McpTool[] {
  return [
    {
      name: "hyperparameter_tuning_create_experiment",
      description:
        "Create a HyperDrive experiment by uploading the JSON experiment configuration to POST /hyperdrive/v1.0/{armScope}/runs.",
      method: "POST",
      path: "/hyperdrive/v1.0/{armScope}/runs",
      operationId: "HyperparameterTuning_CreateExperiment",
      inputSchema: createExperimentSchema,
      handler: (input) =>
        run(createExperimentSchema, input, async (parsed): Promise<HyperDriveExperimentResponse> => {
          const params: CreateExperimentParams = {
            armScope: parsed.armScope,
            config: parsed.config,
            ...(parsed.configFileName === undefined
              ? {}
              : { configFileName: parsed.configFileName }),
          };
          return client.createExperiment(params);
        }),
    },
    {
      name: "hyperparameter_tuning_cancel_experiment",
      description:
        "Cancel a running HyperDrive experiment via POST /hyperdrive/v1.0/{armScope}/runs/{runId}/cancel.",
      method: "POST",
      path: "/hyperdrive/v1.0/{armScope}/runs/{runId}/cancel",
      operationId: "HyperparameterTuning_CancelExperiment",
      inputSchema: cancelExperimentSchema,
      handler: (input) =>
        run(
          cancelExperimentSchema,
          input,
          async (parsed): Promise<HyperDriveCancelExperimentResponse> => {
            const params: CancelExperimentParams = {
              armScope: parsed.armScope,
              runId: parsed.runId,
              ...(parsed.runHistoryHost === undefined
                ? {}
                : { runHistoryHost: parsed.runHistoryHost }),
            };
            return client.cancelExperiment(params);
          }
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HyperDriveClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HyperDriveClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HyperDriveClient());

export type { ClientOptions };
