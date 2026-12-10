import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-hyperdrive-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const armScopeSchema = z
  .string()
  .min(1)
  .describe(
    "ARM scope: subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}"
  );

const generatorConfigSchema = z
  .object({
    name: z.enum(["RANDOM", "GRID", "BAYESIANOPTIMIZATION"]).describe("Hyperparameter sampling method."),
    parameter_space: z
      .record(z.array(z.unknown()).min(2).max(2))
      .describe("Dictionary mapping parameter names to [expression type, expression parameters] pairs."),
  })
  .strict();

const policyConfigSchema = z
  .object({
    name: z.enum(["Default", "Bandit", "MedianStopping", "TruncationSelection"]).describe("Early termination policy type."),
    properties: z.record(z.unknown()).optional().describe("Policy specific configuration properties."),
  })
  .strict();

const experimentBaseShape = {
  description: z.string().max(511).nullable().optional().describe("Description of the HyperDrive run."),
  generator_config: generatorConfigSchema,
  max_concurrent_jobs: z.number().int().min(1).max(100).optional().describe("Maximum number of concurrent runs."),
  max_duration_minutes: z.number().int().min(1).max(43200).optional().describe("Maximum duration of the run in minutes."),
  max_total_jobs: z.number().int().min(1).max(1000).optional().describe("Maximum number of runs."),
  name: z.string().min(1).max(255).describe("Name of the HyperDrive run."),
  platform: z.literal("AML").describe("Platform of the HyperDrive run."),
  platform_config: z.record(z.unknown()).describe("Platform configuration describing the run definition."),
  policy_config: policyConfigSchema,
  primary_metric_config: z
    .object({
      goal: z.enum(["MAXIMIZE", "MINIMIZE"]).describe("Optimization direction for the primary metric."),
      name: z.string().min(1).describe("Name of the primary metric reported by runs."),
    })
    .strict(),
  study_id: z.number().int().min(0).nullable().optional().describe("Study id of the HyperDrive run."),
} as const;

const createExperimentSchema = z
  .object({
    armScope: armScopeSchema,
    config: z
      .object({
        ...experimentBaseShape,
        user: z.string().min(1).max(255).describe("User creating the HyperDrive run."),
      })
      .strict()
      .describe("The '#/definitions/HyperDriveCreateExperiment' configuration document."),
  })
  .strict();

const cancelExperimentSchema = z
  .object({
    armScope: armScopeSchema,
    runId: z.string().min(1).describe("HyperDrive run id to cancel."),
    runHistoryHost: z.string().min(1).optional().describe("The host for run location."),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "hyper_drive_create_experiment",
      description:
        "Create a HyperDrive experiment by uploading a HyperDriveCreateExperiment configuration document to POST /hyperdrive/v1.0/{armScope}/runs.",
      method: "POST",
      path: "/hyperdrive/v1.0/{armScope}/runs",
      operationId: "HyperDrive_CreateExperiment",
      inputSchema: createExperimentSchema,
      handler: (input) =>
        run(
          createExperimentSchema,
          input,
          async (parsed): Promise<HyperDriveExperimentResponse> =>
            client.createExperiment(parsed as CreateExperimentParams)
        ),
    },
    {
      name: "hyper_drive_cancel_experiment",
      description:
        "Cancel a running HyperDrive experiment via POST /hyperdrive/v1.0/{armScope}/runs/{runId}/cancel.",
      method: "POST",
      path: "/hyperdrive/v1.0/{armScope}/runs/{runId}/cancel",
      operationId: "HyperDrive_CancelExperiment",
      inputSchema: cancelExperimentSchema,
      handler: (input) =>
        run(
          cancelExperimentSchema,
          input,
          async (parsed): Promise<HyperDriveCancelExperimentResponse> =>
            client.cancelExperiment(parsed as CancelExperimentParams)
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
