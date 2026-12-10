import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Evaluation,
  type EvaluationContract,
  type LogsProperties,
  type ModelProperties,
  type PolicyContract,
  type RankRequest,
  type RankResponse,
  type ServiceConfiguration,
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

/** Semantic MCP server exposing every operation of Azure Personalizer. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-personalizer-v1.0-swagger";
const SERVER_VERSION = "0.0.1";

const POLICY_PATH = "/configurations/policy";
const SERVICE_PATH = "/configurations/service";
const EVALUATIONS_PATH = "/evaluations";
const EVALUATION_PATH = "/evaluations/{evaluationId}";
const ACTIVATE_PATH = "/events/{eventId}/activate";
const REWARD_PATH = "/events/{eventId}/reward";
const LOGS_PATH = "/logs";
const LOG_PROPERTIES_PATH = "/logs/properties";
const MODEL_PATH = "/model";
const MODEL_PROPERTIES_PATH = "/model/properties";
const RANK_PATH = "/rank";

const idSchema = z.string().min(1).max(256);

const policySchema = z
  .object({
    name: z.string().min(1).max(256).describe("Name of the Learning settings"),
    arguments: z.string().min(1).max(1024).describe("Arguments of the Learning settings"),
  })
  .strict();

const serviceConfigurationSchema = z
  .object({
    rewardWaitTime: z.string().describe("Time span waited before a request is given the default reward"),
    defaultReward: z.number().min(-1).max(1).describe("Reward given when none is received in time"),
    rewardAggregation: z.string().max(256).describe("Function used to aggregate multiple rewards"),
    explorationPercentage: z.number().min(0).max(1).describe("Percentage of rank responses that explore"),
    modelExportFrequency: z.string().describe("How often the most updated trained model is used"),
    logRetentionDays: z
      .number()
      .int()
      .min(-1)
      .max(2147483647)
      .describe("Number of days historical logs are kept; -1 keeps them forever"),
    logMirrorEnabled: z.boolean().optional().describe("Whether log mirroring is enabled"),
    logMirrorSasUri: z
      .string()
      .optional()
      .describe("Azure storage container SAS URI used for log mirroring"),
  })
  .strict();

const evaluationContractSchema = z
  .object({
    name: z.string().min(1).max(256).describe("The name of the evaluation"),
    startTime: z.string().describe("The start time of the evaluation"),
    endTime: z.string().describe("The end time of the evaluation"),
    policies: z.array(policySchema).describe("Additional Learning settings to evaluate"),
    enableOfflineExperimentation: z
      .boolean()
      .optional()
      .describe("True if the evaluation should explore for more optimal Learning settings"),
  })
  .strict();

const rewardSchema = z
  .object({
    value: z.number().min(-1).max(1).describe("Reward to assign to the action, between -1 and 1"),
  })
  .strict();

const rankableActionSchema = z
  .object({
    id: idSchema.describe("Id of the action"),
    features: z
      .array(z.record(z.unknown()))
      .describe("List of dictionaries containing features"),
  })
  .strict();

const rankRequestSchema = z
  .object({
    actions: z.array(rankableActionSchema).min(1).describe("The set of actions to pick from"),
    contextFeatures: z
      .array(z.record(z.unknown()))
      .optional()
      .describe("Features of the context as a dictionary of dictionaries"),
    deferActivation: z
      .boolean()
      .optional()
      .describe("Send true when the ranked action may not be shown to the user"),
    eventId: idSchema.optional().describe("Optional unique event id for this Rank call"),
    excludedActions: z
      .array(z.string())
      .optional()
      .describe("The set of action ids to exclude from ranking"),
  })
  .strict();

const evaluationIdSchema = z
  .object({ evaluationId: idSchema.describe("Id of the evaluation") })
  .strict();

const eventIdSchema = z
  .object({ eventId: idSchema.describe("Id of the event") })
  .strict();

const rewardEventSchema = z
  .object({
    eventId: idSchema.describe("Id of the event the reward applies to"),
    value: z.number().min(-1).max(1).describe("Reward value between -1 and 1"),
  })
  .strict();

const emptySchema = z.object({}).strict();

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

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "policy_get",
      description: `Gets the Learning settings currently used by the Personalizer service (GET ${POLICY_PATH}).`,
      method: "GET",
      path: POLICY_PATH,
      operationId: "Policy_Get",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<PolicyContract> => client.getPolicy()),
    },
    {
      name: "policy_reset",
      description: `Resets the Learning settings to default (DELETE ${POLICY_PATH}).`,
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "Policy_Reset",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<PolicyContract> => client.resetPolicy()),
    },
    {
      name: "policy_update",
      description: `Updates the Learning settings used to train models (PUT ${POLICY_PATH}).`,
      method: "PUT",
      path: POLICY_PATH,
      operationId: "Policy_Update",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<PolicyContract> => client.updatePolicy(parsed)),
    },
    {
      name: "service_configuration_get",
      description: `Gets the Personalizer service configuration (GET ${SERVICE_PATH}).`,
      method: "GET",
      path: SERVICE_PATH,
      operationId: "ServiceConfiguration_Get",
      inputSchema: emptySchema,
      handler: (input) =>
        run(
          emptySchema,
          input,
          async (): Promise<ServiceConfiguration> => client.getServiceConfiguration()
        ),
    },
    {
      name: "service_configuration_update",
      description: `Updates the Personalizer service configuration (PUT ${SERVICE_PATH}).`,
      method: "PUT",
      path: SERVICE_PATH,
      operationId: "ServiceConfiguration_Update",
      inputSchema: serviceConfigurationSchema,
      handler: (input) =>
        run(
          serviceConfigurationSchema,
          input,
          async (parsed): Promise<ServiceConfiguration> => client.updateServiceConfiguration(parsed)
        ),
    },
    {
      name: "evaluations_list",
      description: `Lists all submitted evaluations (GET ${EVALUATIONS_PATH}).`,
      method: "GET",
      path: EVALUATIONS_PATH,
      operationId: "Evaluations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<readonly Evaluation[]> => client.listEvaluations()),
    },
    {
      name: "evaluations_create",
      description: `Submits a new evaluation job (POST ${EVALUATIONS_PATH}).`,
      method: "POST",
      path: EVALUATIONS_PATH,
      operationId: "Evaluations_Create",
      inputSchema: evaluationContractSchema,
      handler: (input) =>
        run(
          evaluationContractSchema,
          input,
          async (parsed: EvaluationContract): Promise<Evaluation> => client.createEvaluation(parsed)
        ),
    },
    {
      name: "evaluations_get",
      description: `Gets the evaluation associated with the id (GET ${EVALUATION_PATH}).`,
      method: "GET",
      path: EVALUATION_PATH,
      operationId: "Evaluations_Get",
      inputSchema: evaluationIdSchema,
      handler: (input) =>
        run(evaluationIdSchema, input, async (parsed): Promise<Evaluation> =>
          client.getEvaluation(parsed.evaluationId)
        ),
    },
    {
      name: "evaluations_delete",
      description: `Deletes the evaluation associated with the id (DELETE ${EVALUATION_PATH}).`,
      method: "DELETE",
      path: EVALUATION_PATH,
      operationId: "Evaluations_Delete",
      inputSchema: evaluationIdSchema,
      handler: (input) =>
        run(evaluationIdSchema, input, async (parsed): Promise<void> =>
          client.deleteEvaluation(parsed.evaluationId)
        ),
    },
    {
      name: "events_activate",
      description: `Reports that an event was displayed and a reward is expected (POST ${ACTIVATE_PATH}).`,
      method: "POST",
      path: ACTIVATE_PATH,
      operationId: "Events_Activate",
      inputSchema: eventIdSchema,
      handler: (input) =>
        run(eventIdSchema, input, async (parsed): Promise<void> => client.activateEvent(parsed.eventId)),
    },
    {
      name: "events_reward",
      description: `Reports the reward that resulted from the ranked action (POST ${REWARD_PATH}).`,
      method: "POST",
      path: REWARD_PATH,
      operationId: "Events_Reward",
      inputSchema: rewardEventSchema,
      handler: (input) =>
        run(rewardEventSchema, input, async (parsed): Promise<void> =>
          client.rewardEvent(parsed.eventId, { value: parsed.value })
        ),
    },
    {
      name: "log_delete",
      description: `Deletes all generated logs (DELETE ${LOGS_PATH}).`,
      method: "DELETE",
      path: LOGS_PATH,
      operationId: "Log_Delete",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<void> => client.deleteLogs()),
    },
    {
      name: "log_get_properties",
      description: `Gets properties of the generated logs (GET ${LOG_PROPERTIES_PATH}).`,
      method: "GET",
      path: LOG_PROPERTIES_PATH,
      operationId: "Log_GetProperties",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<LogsProperties> => client.getLogProperties()),
    },
    {
      name: "model_get",
      description: `Downloads the model file generated by the service (GET ${MODEL_PATH}).`,
      method: "GET",
      path: MODEL_PATH,
      operationId: "Model_Get",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<{ byteLength: number; base64: string }> => {
          const buffer = await client.getModel();
          return { byteLength: buffer.byteLength, base64: toBase64(buffer) };
        }),
    },
    {
      name: "model_reset",
      description: `Resets the model file generated by the service (DELETE ${MODEL_PATH}).`,
      method: "DELETE",
      path: MODEL_PATH,
      operationId: "Model_Reset",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<void> => client.resetModel()),
    },
    {
      name: "model_get_properties",
      description: `Gets properties of the model file (GET ${MODEL_PROPERTIES_PATH}).`,
      method: "GET",
      path: MODEL_PROPERTIES_PATH,
      operationId: "Model_GetProperties",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<ModelProperties> => client.getModelProperties()),
    },
    {
      name: "rank",
      description: `Ranks the provided actions for the provided context (POST ${RANK_PATH}).`,
      method: "POST",
      path: RANK_PATH,
      operationId: "Rank",
      inputSchema: rankRequestSchema,
      handler: (input) =>
        run(rankRequestSchema, input, async (parsed: RankRequest): Promise<RankResponse> =>
          client.rank(parsed)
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
