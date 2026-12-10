import { z } from "zod";
import { ApiError, ExecutionClient, type StartRunResult } from "./client";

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

/** Semantic MCP server exposing every operation of the Execution Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearningservices-execution-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const EXPERIMENT_BASE =
  "/execution/v1.0/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/experiments/{experimentName}";

const identifier = (label: string, max: number): z.ZodString =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, `${label} must be an alphanumeric identifier`)
    .describe(label);

const subscriptionIdSchema = z
  .string()
  .regex(
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/,
    "subscriptionId must be a UUID"
  )
  .describe("The Azure Subscription ID");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: identifier("The name of the resource group", 90),
  workspaceName: identifier("The name of the workspace", 260),
  experimentName: z.string().min(1).max(255).describe("The experiment name"),
};

const runIdSchema = z
  .string()
  .regex(/^[a-zA-Z0-9][\w-]{0,255}$/, "runId must match ^[a-zA-Z0-9][\\w-]{0,255}$")
  .describe("The run identifier");

const startQueryShape = {
  runId: runIdSchema.optional().describe("A run id; created automatically when omitted"),
};

const registrySchema = z
  .object({
    address: z.string().optional(),
    password: z.string().optional(),
    username: z.string().optional(),
  })
  .strict();

const dataReferenceSchema = z
  .object({
    dataStoreName: z.string().optional(),
    mode: z.enum(["Mount", "Download", "Upload"]).optional(),
    overwrite: z.boolean().optional(),
    pathOnCompute: z.string().optional(),
    pathOnDataStore: z.string().optional(),
  })
  .strict();

const environmentDefinitionSchema = z
  .object({
    docker: z
      .object({
        arguments: z.array(z.string()).optional(),
        baseDockerfile: z.string().optional(),
        baseImage: z.string().optional(),
        baseImageRegistry: registrySchema.optional(),
        enabled: z.boolean().optional(),
        sharedVolumes: z.boolean().optional(),
      })
      .strict()
      .optional(),
    environmentVariables: z.record(z.string()).optional(),
    inferencingStackVersion: z.string().optional(),
    name: z.string().optional(),
    python: z
      .object({
        baseCondaEnvironment: z.string().optional(),
        condaDependencies: z.record(z.unknown()).optional(),
        interpreterPath: z.string().optional(),
        userManagedDependencies: z.boolean().optional(),
      })
      .strict()
      .optional(),
    spark: z
      .object({
        packages: z
          .array(
            z
              .object({
                artifact: z.string().optional(),
                group: z.string().optional(),
                version: z.string().optional(),
              })
              .strict()
          )
          .optional(),
        precachePackages: z.boolean().optional(),
        repositories: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
    version: z.string().optional(),
  })
  .strict();

const runDefinitionSchema = z
  .object({
    configuration: z
      .object({
        arguments: z.array(z.string()).optional(),
        communicator: z.enum(["None", "ParameterServer", "Gloo", "Mpi", "Nccl"]).optional(),
        dataReferences: z.record(dataReferenceSchema).optional(),
        environment: environmentDefinitionSchema.optional(),
        framework: z.enum(["Python", "PySpark", "Cntk", "TensorFlow", "PyTorch"]).optional(),
        hdi: z
          .object({ yarnDeployMode: z.enum(["None", "Client", "Cluster"]).optional() })
          .strict()
          .optional(),
        history: z
          .object({
            directoriesToWatch: z.array(z.string()).optional(),
            outputCollection: z.boolean().optional(),
          })
          .strict()
          .optional(),
        jobName: z.string().optional(),
        maxRunDurationSeconds: z.number().int().optional(),
        mpi: z.object({ processCountPerNode: z.number().int().optional() }).strict().optional(),
        nodeCount: z.number().int().optional(),
        script: z.string().optional(),
        spark: z.object({ configuration: z.record(z.string()).optional() }).strict().optional(),
        target: z.string().optional(),
        tensorflow: z
          .object({
            parameterServerCount: z.number().int().optional(),
            workerCount: z.number().int().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional()
      .describe("Execution configuration of the run"),
    parentRunId: z.string().optional().describe("Parent run id, when this run is a child"),
    runType: z.string().optional().describe("Run source, defaults to experiment"),
    snapshotId: z.string().uuid().optional().describe("Uploaded snapshot of the project folder"),
  })
  .strict();

const cancelRunSchema = z.object({ ...scopeShape, runId: runIdSchema }).strict();

const snapshotRunSchema = z
  .object({ ...scopeShape, ...startQueryShape, runDefinition: runDefinitionSchema })
  .strict();

const localRunSchema = z
  .object({ ...scopeShape, ...startQueryShape, runDefinition: runDefinitionSchema })
  .strict();

const startRunSchema = z
  .object({
    ...scopeShape,
    ...startQueryShape,
    runDefinitionFile: z.string().min(1).describe("The JSON text of the RunDefinition file"),
    projectZipFile: z.string().min(1).describe("Base64 encoded zip archive of the project folder"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  if (data instanceof ArrayBuffer) {
    return { content: [{ type: "text", text: `binary:${data.byteLength}` }] };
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

function decodeBase64(value: string): ArrayBuffer {
  const binary = atob(value);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return buffer;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ExecutionClient): readonly McpTool[] {
  return [
    {
      name: "cancel_run_with_uri",
      description:
        "Cancel a run that belongs to an experiment using its run id (POST .../runId/{runId}/cancel).",
      method: "POST",
      path: `${EXPERIMENT_BASE}/runId/{runId}/cancel`,
      operationId: "Execution_CancelRunWithUri",
      inputSchema: cancelRunSchema,
      handler: (input) =>
        run(cancelRunSchema, input, async (parsed): Promise<StartRunResult> =>
          client.cancelRunWithUri({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
            runId: parsed.runId,
          })
        ),
    },
    {
      name: "start_snapshot_run",
      description:
        "Start an experiment run on a remote compute target from a run definition that references an already uploaded snapshot (POST .../snapshotrun).",
      method: "POST",
      path: `${EXPERIMENT_BASE}/snapshotrun`,
      operationId: "Execution_StartSnapshotRun",
      inputSchema: snapshotRunSchema,
      handler: (input) =>
        run(snapshotRunSchema, input, async (parsed): Promise<StartRunResult> =>
          client.startSnapshotRun(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
            },
            parsed.runDefinition,
            parsed.runId === undefined ? {} : { runId: parsed.runId }
          )
        ),
    },
    {
      name: "start_local_run",
      description:
        "Start an experiment run on the local machine from a run definition; the source code and configuration travel inside the definition (POST .../startlocalrun).",
      method: "POST",
      path: `${EXPERIMENT_BASE}/startlocalrun`,
      operationId: "Execution_StartLocalRun",
      inputSchema: localRunSchema,
      handler: (input) =>
        run(localRunSchema, input, async (parsed) =>
          client.startLocalRun(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
            },
            parsed.runDefinition,
            parsed.runId === undefined ? {} : { runId: parsed.runId }
          )
        ),
    },
    {
      name: "start_run",
      description:
        "Start an experiment run on a remote compute target by uploading the run definition JSON and the zipped project as multipart form data (POST .../startrun).",
      method: "POST",
      path: `${EXPERIMENT_BASE}/startrun`,
      operationId: "Execution_StartRun",
      inputSchema: startRunSchema,
      handler: (input) =>
        run(startRunSchema, input, async (parsed): Promise<StartRunResult> =>
          client.startRun(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              experimentName: parsed.experimentName,
            },
            {
              runDefinitionFile: parsed.runDefinitionFile,
              projectZipFile: new Blob([decodeBase64(parsed.projectZipFile)], {
                type: "application/zip",
              }),
            },
            parsed.runId === undefined ? {} : { runId: parsed.runId }
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ExecutionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ExecutionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ExecutionClient());
