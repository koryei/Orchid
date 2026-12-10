import { z } from "zod";
import {
  ApiError,
  SqlJobsClient,
  type Job,
  type JobAgent,
  type JobAgentListResult,
  type JobAgentUpdate,
  type JobCredential,
  type JobCredentialListResult,
  type JobExecution,
  type JobExecutionListResult,
  type JobListResult,
  type JobStep,
  type JobStepListResult,
  type JobTargetGroup,
  type JobTargetGroupListResult,
  type JobVersion,
  type JobVersionListResult,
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

/** Semantic MCP server exposing every operation of the Azure SQL jobs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-jobs-2017-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const AGENT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/jobAgents";
const AGENT_ITEM_PATH = `${AGENT_PATH}/{jobAgentName}`;
const JOB_PATH = `${AGENT_ITEM_PATH}/jobs/{jobName}`;
const EXECUTION_PATH = `${JOB_PATH}/executions/{jobExecutionId}`;
const STEP_EXECUTION_PATH = `${EXECUTION_PATH}/steps/{stepName}`;

const subscriptionIdSchema = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");
const jobAgentNameSchema = z.string().min(1).describe("The name of the job agent.");
const jobNameSchema = z.string().min(1).describe("The name of the job.");
const jobExecutionIdSchema = z.string().uuid().describe("The unique identifier of the job execution.");
const stepNameSchema = z.string().min(1).describe("The name of the job step.");
const targetIdSchema = z.string().uuid().describe("The unique identifier of the target execution.");
const credentialNameSchema = z.string().min(1).describe("The name of the credential.");
const targetGroupNameSchema = z.string().min(1).describe("The name of the target group.");
const jobVersionSchema = z.number().int().nonnegative().describe("The version number of the job.");

const agentPathShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
  jobAgentName: jobAgentNameSchema,
};

const agentPathSchema = z.object(agentPathShape).strict();
const credentialPathSchema = agentPathSchema.extend({ credentialName: credentialNameSchema });
const jobPathSchema = agentPathSchema.extend({ jobName: jobNameSchema });
const executionPathSchema = jobPathSchema.extend({ jobExecutionId: jobExecutionIdSchema });
const stepExecutionPathSchema = executionPathSchema.extend({ stepName: stepNameSchema });
const targetExecutionPathSchema = stepExecutionPathSchema.extend({ targetId: targetIdSchema });
const stepPathSchema = jobPathSchema.extend({ stepName: stepNameSchema });
const versionPathSchema = jobPathSchema.extend({ jobVersion: jobVersionSchema });
const versionStepPathSchema = versionPathSchema.extend({ stepName: stepNameSchema });
const targetGroupPathSchema = agentPathSchema.extend({ targetGroupName: targetGroupNameSchema });

const executionFilters = {
  createTimeMin: z.string().optional().describe("Only executions created at or after this time."),
  createTimeMax: z.string().optional().describe("Only executions created before this time."),
  endTimeMin: z.string().optional().describe("Only executions completed at or after this time."),
  endTimeMax: z.string().optional().describe("Only executions completed before this time."),
  isActive: z.boolean().optional().describe("Only active or only completed executions."),
  skip: z.number().int().nonnegative().optional().describe("The number of elements to skip."),
  top: z.number().int().positive().optional().describe("The number of elements to return."),
};

const agentExecutionListSchema = agentPathSchema.extend(executionFilters);
const jobExecutionListSchema = jobPathSchema.extend(executionFilters);
const stepExecutionListSchema = executionPathSchema.extend(executionFilters);
const targetExecutionListSchema = stepExecutionPathSchema.extend(executionFilters);
const jobExecutionTargetListSchema = executionPathSchema.extend(executionFilters);

const skuSchema = z
  .object({
    capacity: z.number().int().optional().describe("Capacity of the particular SKU."),
    family: z.string().optional().describe("The generation of hardware for the SKU."),
    name: z.string().optional().describe("The name of the SKU."),
    size: z.string().optional().describe("Size of the particular SKU."),
    tier: z.string().optional().describe("The tier or edition of the SKU."),
  })
  .strict();

const jobAgentSchema = z
  .object({
    location: z.string().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    sku: skuSchema.optional(),
    properties: z
      .object({
        databaseId: z.string().describe("Resource ID of the database to store job metadata in."),
        state: z.string().optional().describe("The state of the job agent."),
      })
      .strict()
      .optional(),
  })
  .strict();

const jobAgentUpdateSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict();

const jobCredentialSchema = z
  .object({
    properties: z
      .object({
        username: z.string().describe("The credential user name."),
        password: z.string().describe("The credential password."),
      })
      .strict(),
  })
  .strict();

const jobScheduleSchema = z
  .object({
    enabled: z.boolean().optional().describe("Whether or not the schedule is enabled."),
    endTime: z.string().optional().describe("Schedule end time."),
    interval: z.string().optional().describe("Recurring interval in ISO8601 duration format."),
    startTime: z.string().optional().describe("Schedule start time."),
    type: z.enum(["Once", "Recurring"]).optional().describe("Schedule interval type."),
  })
  .strict();

const jobSchema = z
  .object({
    properties: z
      .object({
        description: z.string().optional().describe("User-defined description of the job."),
        schedule: jobScheduleSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const jobStepActionSchema = z
  .object({
    source: z.enum(["Inline"]).optional().describe("The source of the action to execute."),
    type: z.enum(["TSql"]).optional().describe("Type of action being executed by the job step."),
    value: z.string().describe("The action value, for example the text of the T-SQL script."),
  })
  .strict();

const jobStepExecutionOptionsSchema = z
  .object({
    initialRetryIntervalSeconds: z.number().int().optional(),
    maximumRetryIntervalSeconds: z.number().int().optional(),
    retryAttempts: z.number().int().optional(),
    retryIntervalBackoffMultiplier: z.number().optional(),
    timeoutSeconds: z.number().int().optional(),
  })
  .strict();

const jobStepOutputSchema = z
  .object({
    credential: z.string().describe("The resource ID of the credential for the output destination."),
    databaseName: z.string().describe("The output destination database."),
    resourceGroupName: z.string().optional().describe("The output destination resource group."),
    schemaName: z.string().optional().describe("The output destination schema."),
    serverName: z.string().describe("The output destination server name."),
    subscriptionId: z.string().optional().describe("The output destination subscription id."),
    tableName: z.string().describe("The output destination table."),
    type: z.enum(["SqlDatabase"]).optional().describe("The output destination type."),
  })
  .strict();

const jobStepSchema = z
  .object({
    properties: z
      .object({
        action: jobStepActionSchema,
        credential: z.string().describe("The resource ID of the job credential used to connect to targets."),
        executionOptions: jobStepExecutionOptionsSchema.optional(),
        output: jobStepOutputSchema.optional(),
        stepId: z.number().int().optional().describe("The job step's index within the job."),
        targetGroup: z.string().describe("The resource ID of the target group to execute on."),
      })
      .strict(),
  })
  .strict();

const jobTargetSchema = z
  .object({
    databaseName: z.string().optional().describe("The target database name."),
    elasticPoolName: z.string().optional().describe("The target elastic pool name."),
    membershipType: z.enum(["Include", "Exclude"]).optional().describe("Include or exclude the target."),
    refreshCredential: z.string().optional().describe("Credential used to enumerate target databases."),
    serverName: z.string().optional().describe("The target server name."),
    shardMapName: z.string().optional().describe("The target shard map."),
    type: z
      .enum(["TargetGroup", "SqlDatabase", "SqlElasticPool", "SqlShardMap", "SqlServer"])
      .describe("The target type."),
  })
  .strict();

const jobTargetGroupSchema = z
  .object({
    properties: z
      .object({ members: z.array(jobTargetSchema).describe("Members of the target group.") })
      .strict(),
  })
  .strict();

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly run: (input: z.infer<Schema>) => Promise<unknown>;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function execute<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  run: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await run(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function defineTool<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: (input) => execute(config.schema, input, config.run),
  };
}

const JSON_NULL = null;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SqlJobsClient): readonly McpTool[] {
  return [
    defineTool({
      name: "job_agents_list_by_server",
      description: "Gets a list of job agents in a server.",
      method: "GET",
      path: AGENT_PATH,
      operationId: "JobAgents_ListByServer",
      schema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          serverName: serverNameSchema,
        })
        .strict(),
      run: async (input): Promise<JobAgentListResult> => client.listJobAgents(input),
    }),
    defineTool({
      name: "job_agents_get",
      description: "Gets a job agent.",
      method: "GET",
      path: AGENT_ITEM_PATH,
      operationId: "JobAgents_Get",
      schema: agentPathSchema,
      run: async (input): Promise<JobAgent> => client.getJobAgent(input),
    }),
    defineTool({
      name: "job_agents_create_or_update",
      description: "Creates or updates a job agent.",
      method: "PUT",
      path: AGENT_ITEM_PATH,
      operationId: "JobAgents_CreateOrUpdate",
      schema: agentPathSchema.extend({ body: jobAgentSchema.describe("The requested job agent resource state.") }),
      run: async (input): Promise<JobAgent> => client.createOrUpdateJobAgent(input, input.body),
    }),
    defineTool({
      name: "job_agents_update",
      description: "Updates a job agent.",
      method: "PATCH",
      path: AGENT_ITEM_PATH,
      operationId: "JobAgents_Update",
      schema: agentPathSchema.extend({ body: jobAgentUpdateSchema.describe("The update to the job agent.") }),
      run: async (input): Promise<JobAgent> => client.updateJobAgent(input, input.body as JobAgentUpdate),
    }),
    defineTool({
      name: "job_agents_delete",
      description: "Deletes a job agent.",
      method: "DELETE",
      path: AGENT_ITEM_PATH,
      operationId: "JobAgents_Delete",
      schema: agentPathSchema,
      run: async (input): Promise<null> => {
        await client.deleteJobAgent(input);
        return JSON_NULL;
      },
    }),
    defineTool({
      name: "job_credentials_list_by_agent",
      description: "Gets a list of jobs credentials.",
      method: "GET",
      path: `${AGENT_ITEM_PATH}/credentials`,
      operationId: "JobCredentials_ListByAgent",
      schema: agentPathSchema,
      run: async (input): Promise<JobCredentialListResult> => client.listCredentials(input),
    }),
    defineTool({
      name: "job_credentials_get",
      description: "Gets a jobs credential.",
      method: "GET",
      path: `${AGENT_ITEM_PATH}/credentials/{credentialName}`,
      operationId: "JobCredentials_Get",
      schema: credentialPathSchema,
      run: async (input): Promise<JobCredential> => client.getCredential(input),
    }),
    defineTool({
      name: "job_credentials_create_or_update",
      description: "Creates or updates a job credential.",
      method: "PUT",
      path: `${AGENT_ITEM_PATH}/credentials/{credentialName}`,
      operationId: "JobCredentials_CreateOrUpdate",
      schema: credentialPathSchema.extend({
        body: jobCredentialSchema.describe("The requested job credential state."),
      }),
      run: async (input): Promise<JobCredential> => client.createOrUpdateCredential(input, input.body),
    }),
    defineTool({
      name: "job_credentials_delete",
      description: "Deletes a job credential.",
      method: "DELETE",
      path: `${AGENT_ITEM_PATH}/credentials/{credentialName}`,
      operationId: "JobCredentials_Delete",
      schema: credentialPathSchema,
      run: async (input): Promise<null> => {
        await client.deleteCredential(input);
        return JSON_NULL;
      },
    }),
    defineTool({
      name: "job_executions_list_by_agent",
      description: "Lists all executions in a job agent.",
      method: "GET",
      path: `${AGENT_ITEM_PATH}/executions`,
      operationId: "JobExecutions_ListByAgent",
      schema: agentExecutionListSchema,
      run: async (input): Promise<JobExecutionListResult> => client.listAgentExecutions(input, input),
    }),
    defineTool({
      name: "jobs_list_by_agent",
      description: "Gets a list of jobs.",
      method: "GET",
      path: `${AGENT_ITEM_PATH}/jobs`,
      operationId: "Jobs_ListByAgent",
      schema: agentPathSchema,
      run: async (input): Promise<JobListResult> => client.listJobs(input),
    }),
    defineTool({
      name: "jobs_get",
      description: "Gets a job.",
      method: "GET",
      path: JOB_PATH,
      operationId: "Jobs_Get",
      schema: jobPathSchema,
      run: async (input): Promise<Job> => client.getJob(input),
    }),
    defineTool({
      name: "jobs_create_or_update",
      description: "Creates or updates a job.",
      method: "PUT",
      path: JOB_PATH,
      operationId: "Jobs_CreateOrUpdate",
      schema: jobPathSchema.extend({ body: jobSchema.describe("The requested job state.") }),
      run: async (input): Promise<Job> => client.createOrUpdateJob(input, input.body),
    }),
    defineTool({
      name: "jobs_delete",
      description: "Deletes a job.",
      method: "DELETE",
      path: JOB_PATH,
      operationId: "Jobs_Delete",
      schema: jobPathSchema,
      run: async (input): Promise<null> => {
        await client.deleteJob(input);
        return JSON_NULL;
      },
    }),
    defineTool({
      name: "job_executions_list_by_job",
      description: "Lists a job's executions.",
      method: "GET",
      path: `${JOB_PATH}/executions`,
      operationId: "JobExecutions_ListByJob",
      schema: jobExecutionListSchema,
      run: async (input): Promise<JobExecutionListResult> => client.listJobExecutions(input, input),
    }),
    defineTool({
      name: "job_executions_get",
      description: "Gets a job execution.",
      method: "GET",
      path: EXECUTION_PATH,
      operationId: "JobExecutions_Get",
      schema: executionPathSchema,
      run: async (input): Promise<JobExecution> => client.getExecution(input),
    }),
    defineTool({
      name: "job_executions_create_or_update",
      description: "Creates or updates a job execution.",
      method: "PUT",
      path: EXECUTION_PATH,
      operationId: "JobExecutions_CreateOrUpdate",
      schema: executionPathSchema,
      run: async (input): Promise<JobExecution> => client.createOrUpdateExecution(input),
    }),
    defineTool({
      name: "job_executions_cancel",
      description: "Requests cancellation of a job execution.",
      method: "POST",
      path: `${EXECUTION_PATH}/cancel`,
      operationId: "JobExecutions_Cancel",
      schema: executionPathSchema,
      run: async (input): Promise<null> => {
        await client.cancelExecution(input);
        return JSON_NULL;
      },
    }),
    defineTool({
      name: "job_step_executions_list_by_job_execution",
      description: "Lists the step executions of a job execution.",
      method: "GET",
      path: `${EXECUTION_PATH}/steps`,
      operationId: "JobStepExecutions_ListByJobExecution",
      schema: stepExecutionListSchema,
      run: async (input): Promise<JobExecutionListResult> => client.listStepExecutions(input, input),
    }),
    defineTool({
      name: "job_step_executions_get",
      description: "Gets a step execution of a job execution.",
      method: "GET",
      path: STEP_EXECUTION_PATH,
      operationId: "JobStepExecutions_Get",
      schema: stepExecutionPathSchema,
      run: async (input): Promise<JobExecution> => client.getStepExecution(input),
    }),
    defineTool({
      name: "job_target_executions_list_by_step",
      description: "Lists the target executions of a job step execution.",
      method: "GET",
      path: `${STEP_EXECUTION_PATH}/targets`,
      operationId: "JobTargetExecutions_ListByStep",
      schema: targetExecutionListSchema,
      run: async (input): Promise<JobExecutionListResult> => client.listTargetExecutionsByStep(input, input),
    }),
    defineTool({
      name: "job_target_executions_get",
      description: "Gets a target execution.",
      method: "GET",
      path: `${STEP_EXECUTION_PATH}/targets/{targetId}`,
      operationId: "JobTargetExecutions_Get",
      schema: targetExecutionPathSchema,
      run: async (input): Promise<JobExecution> => client.getTargetExecution(input),
    }),
    defineTool({
      name: "job_target_executions_list_by_job_execution",
      description: "Lists target executions for all steps of a job execution.",
      method: "GET",
      path: `${EXECUTION_PATH}/targets`,
      operationId: "JobTargetExecutions_ListByJobExecution",
      schema: jobExecutionTargetListSchema,
      run: async (input): Promise<JobExecutionListResult> =>
        client.listTargetExecutionsByJobExecution(input, input),
    }),
    defineTool({
      name: "job_executions_create",
      description: "Starts an elastic job execution.",
      method: "POST",
      path: `${JOB_PATH}/start`,
      operationId: "JobExecutions_Create",
      schema: jobPathSchema,
      run: async (input): Promise<JobExecution> => client.startJobExecution(input),
    }),
    defineTool({
      name: "job_steps_list_by_job",
      description: "Gets all job steps for a job's current version.",
      method: "GET",
      path: `${JOB_PATH}/steps`,
      operationId: "JobSteps_ListByJob",
      schema: jobPathSchema,
      run: async (input): Promise<JobStepListResult> => client.listJobSteps(input),
    }),
    defineTool({
      name: "job_steps_get",
      description: "Gets a job step in a job's current version.",
      method: "GET",
      path: `${JOB_PATH}/steps/{stepName}`,
      operationId: "JobSteps_Get",
      schema: stepPathSchema,
      run: async (input): Promise<JobStep> => client.getJobStep(input),
    }),
    defineTool({
      name: "job_steps_create_or_update",
      description: "Creates or updates a job step. This will implicitly create a new job version.",
      method: "PUT",
      path: `${JOB_PATH}/steps/{stepName}`,
      operationId: "JobSteps_CreateOrUpdate",
      schema: stepPathSchema.extend({ body: jobStepSchema.describe("The requested state of the job step.") }),
      run: async (input): Promise<JobStep> => client.createOrUpdateJobStep(input, input.body),
    }),
    defineTool({
      name: "job_steps_delete",
      description: "Deletes a job step. This will implicitly create a new job version.",
      method: "DELETE",
      path: `${JOB_PATH}/steps/{stepName}`,
      operationId: "JobSteps_Delete",
      schema: stepPathSchema,
      run: async (input): Promise<null> => {
        await client.deleteJobStep(input);
        return JSON_NULL;
      },
    }),
    defineTool({
      name: "job_versions_list_by_job",
      description: "Gets all versions of a job.",
      method: "GET",
      path: `${JOB_PATH}/versions`,
      operationId: "JobVersions_ListByJob",
      schema: jobPathSchema,
      run: async (input): Promise<JobVersionListResult> => client.listJobVersions(input),
    }),
    defineTool({
      name: "job_versions_get",
      description: "Gets a job version.",
      method: "GET",
      path: `${JOB_PATH}/versions/{jobVersion}`,
      operationId: "JobVersions_Get",
      schema: versionPathSchema,
      run: async (input): Promise<JobVersion> => client.getJobVersion(input),
    }),
    defineTool({
      name: "job_steps_list_by_version",
      description: "Gets all job steps in the specified job version.",
      method: "GET",
      path: `${JOB_PATH}/versions/{jobVersion}/steps`,
      operationId: "JobSteps_ListByVersion",
      schema: versionPathSchema,
      run: async (input): Promise<JobStepListResult> => client.listJobStepsByVersion(input),
    }),
    defineTool({
      name: "job_steps_get_by_version",
      description: "Gets the specified version of a job step.",
      method: "GET",
      path: `${JOB_PATH}/versions/{jobVersion}/steps/{stepName}`,
      operationId: "JobSteps_GetByVersion",
      schema: versionStepPathSchema,
      run: async (input): Promise<JobStep> => client.getJobStepByVersion(input),
    }),
    defineTool({
      name: "job_target_groups_list_by_agent",
      description: "Gets all target groups in an agent.",
      method: "GET",
      path: `${AGENT_ITEM_PATH}/targetGroups`,
      operationId: "JobTargetGroups_ListByAgent",
      schema: agentPathSchema,
      run: async (input): Promise<JobTargetGroupListResult> => client.listTargetGroups(input),
    }),
    defineTool({
      name: "job_target_groups_get",
      description: "Gets a target group.",
      method: "GET",
      path: `${AGENT_ITEM_PATH}/targetGroups/{targetGroupName}`,
      operationId: "JobTargetGroups_Get",
      schema: targetGroupPathSchema,
      run: async (input): Promise<JobTargetGroup> => client.getTargetGroup(input),
    }),
    defineTool({
      name: "job_target_groups_create_or_update",
      description: "Creates or updates a target group.",
      method: "PUT",
      path: `${AGENT_ITEM_PATH}/targetGroups/{targetGroupName}`,
      operationId: "JobTargetGroups_CreateOrUpdate",
      schema: targetGroupPathSchema.extend({
        body: jobTargetGroupSchema.describe("The requested state of the target group."),
      }),
      run: async (input): Promise<JobTargetGroup> => client.createOrUpdateTargetGroup(input, input.body),
    }),
    defineTool({
      name: "job_target_groups_delete",
      description: "Deletes a target group.",
      method: "DELETE",
      path: `${AGENT_ITEM_PATH}/targetGroups/{targetGroupName}`,
      operationId: "JobTargetGroups_Delete",
      schema: targetGroupPathSchema,
      run: async (input): Promise<null> => {
        await client.deleteTargetGroup(input);
        return JSON_NULL;
      },
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SqlJobsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SqlJobsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SqlJobsClient());
