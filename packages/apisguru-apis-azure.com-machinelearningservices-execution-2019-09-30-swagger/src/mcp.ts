import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type RunDefinition,
  type StartRunResult,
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

/** Semantic MCP server exposing every operation of the Execution API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-execution-2019-09-30-swagger";
const SERVER_VERSION = "0.0.1";

const RUN_ID_PATTERN = /^[a-zA-Z0-9][\w-]{0,255}$/;

const workspaceShape = {
  subscriptionId: z.string().min(1).describe("The Azure Subscription ID (UUID)."),
  resourceGroupName: z.string().min(1).describe("The Name of the resource group in which the workspace is located."),
  workspaceName: z.string().min(1).describe("The name of the workspace."),
  experimentName: z.string().min(1).describe("The experiment name."),
};

const optionalRunId = z
  .string()
  .regex(RUN_ID_PATTERN)
  .optional()
  .describe("A run id. If not supplied a run id will be created automatically.");

const runDefinitionSchema: z.ZodType<RunDefinition> = z
  .object({
    snapshotId: z.string().uuid().optional().describe("Snapshot of the user project folder to execute."),
    runType: z.string().optional().describe('Run source property; defaults to "experiment".'),
    parentRunId: z.string().optional().describe("Parent run id scoping this run in history."),
    configuration: z
      .object({
        script: z.string().optional(),
        arguments: z.array(z.string()).optional(),
        target: z.string().optional(),
        framework: z.enum(["Python", "PySpark", "Cntk", "TensorFlow", "PyTorch"]).optional(),
        communicator: z.enum(["None", "ParameterServer", "Gloo", "Mpi", "Nccl"]).optional(),
        nodeCount: z.number().int().optional(),
        maxRunDurationSeconds: z.number().int().optional(),
        jobName: z.string().optional(),
        environment: z
          .object({
            name: z.string().optional(),
            version: z.string().optional(),
            inferencingStackVersion: z.string().optional(),
            environmentVariables: z.record(z.string()).optional(),
            python: z
              .object({
                interpreterPath: z.string().optional(),
                userManagedDependencies: z.boolean().optional(),
                condaDependencies: z.record(z.unknown()).optional(),
                baseCondaEnvironment: z.string().optional(),
              })
              .strict()
              .optional(),
            docker: z
              .object({
                enabled: z.boolean().optional(),
                baseImage: z.string().optional(),
                baseDockerfile: z.string().optional(),
                arguments: z.array(z.string()).optional(),
                sharedVolumes: z.boolean().optional(),
                baseImageRegistry: z
                  .object({
                    address: z.string().optional(),
                    username: z.string().optional(),
                    password: z.string().optional(),
                  })
                  .strict()
                  .optional(),
              })
              .strict()
              .optional(),
            spark: z
              .object({
                repositories: z.array(z.string()).optional(),
                precachePackages: z.boolean().optional(),
                packages: z
                  .array(
                    z
                      .object({
                        group: z.string().optional(),
                        artifact: z.string().optional(),
                        version: z.string().optional(),
                      })
                      .strict()
                  )
                  .optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
        dataReferences: z
          .record(
            z
              .object({
                dataStoreName: z.string().optional(),
                pathOnDataStore: z.string().optional(),
                pathOnCompute: z.string().optional(),
                mode: z.enum(["Mount", "Download", "Upload"]).optional(),
                overwrite: z.boolean().optional(),
              })
              .strict()
          )
          .optional(),
        mpi: z.object({ processCountPerNode: z.number().int().optional() }).strict().optional(),
        hdi: z.object({ yarnDeployMode: z.enum(["None", "Client", "Cluster"]).optional() }).strict().optional(),
        spark: z.object({ configuration: z.record(z.string()).optional() }).strict().optional(),
        tensorflow: z
          .object({ parameterServerCount: z.number().int().optional(), workerCount: z.number().int().optional() })
          .strict()
          .optional(),
        history: z
          .object({ directoriesToWatch: z.array(z.string()).optional(), outputCollection: z.boolean().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const cancelSchema = z.object({ ...workspaceShape, runId: z.string().regex(RUN_ID_PATTERN) }).strict();

const startRunSchema = z
  .object({
    ...workspaceShape,
    runId: optionalRunId,
    runDefinition: runDefinitionSchema,
  })
  .strict();

const startMultipartSchema = z
  .object({
    ...workspaceShape,
    runId: optionalRunId,
    runDefinitionFile: z.string().min(1).describe("The JSON file containing the RunDefinition."),
    projectZipFile: z.string().min(1).describe("The zip archive of the project folder with the source code."),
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

const BASE =
  "/execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "runs_cancel_run_with_uri",
      description: "Cancels a run within an experiment.",
      method: "POST",
      path: `${BASE}/runId/{runId}/cancel`,
      operationId: "Runs_CancelRunWithUri",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, async (parsed): Promise<StartRunResult> =>
          client.cancelRun({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
            runId: parsed.runId,
          })
        ),
    },
    {
      name: "runs_start_snapshot_run",
      description:
        "Starts an experiment run on the remote compute target using a definition.json and a snapshotId.",
      method: "POST",
      path: `${BASE}/snapshotrun`,
      operationId: "Runs_StartSnapshotRun",
      inputSchema: startRunSchema,
      handler: (input) =>
        run(startRunSchema, input, async (parsed): Promise<StartRunResult> =>
          client.startSnapshotRun({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
            runId: parsed.runId,
            body: parsed.runDefinition,
          })
        ),
    },
    {
      name: "runs_start_local_run",
      description: "Starts an experiment run on a local machine using a definition.json file.",
      method: "POST",
      path: `${BASE}/startlocalrun`,
      operationId: "Runs_StartLocalRun",
      inputSchema: startRunSchema,
      handler: (input) =>
        run(startRunSchema, input, async (parsed): Promise<{ byteLength: number }> => {
          const bytes = await client.startLocalRun({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
            runId: parsed.runId,
            body: parsed.runDefinition,
          });
          return { byteLength: bytes.byteLength };
        }),
    },
    {
      name: "runs_start_run",
      description:
        "Starts an experiment run on a remote compute target using a definition.json file and a project zip archive.",
      method: "POST",
      path: `${BASE}/startrun`,
      operationId: "Runs_StartRun",
      inputSchema: startMultipartSchema,
      handler: (input) =>
        run(startMultipartSchema, input, async (parsed): Promise<StartRunResult> =>
          client.startRun({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
            runId: parsed.runId,
            runDefinitionFile: parsed.runDefinitionFile,
            projectZipFile: parsed.projectZipFile,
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
