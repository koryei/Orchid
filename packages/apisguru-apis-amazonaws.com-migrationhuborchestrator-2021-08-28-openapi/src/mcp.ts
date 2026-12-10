/**
 * Semantic MCP server for the AWS Migration Hub Orchestrator API
 * (migrationhuborchestrator, 2021-08-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 *
 * Schemas are hostile-input safe: every string, array and record is length
 * bounded, prototype-polluting keys are rejected before parsing, and each
 * payload is size and depth checked before Zod ever runs.
 */
import { z } from "zod";
import {
  MigrationHubOrchestratorClient,
  type CreateWorkflowRequest,
  type CreateWorkflowStepGroupRequest,
  type CreateWorkflowStepRequest,
  type JsonObject,
  type ListTemplatesQuery,
  type ListWorkflowsQuery,
  type PaginatedQuery,
  type PlatformCommand,
  type PlatformScriptKey,
  type StepInput,
  type StepInputParameters,
  type TagResourceRequest,
  type UpdateWorkflowRequest,
  type UpdateWorkflowStepGroupRequest,
  type UpdateWorkflowStepRequest,
  type WorkflowStepAutomationConfiguration,
  type WorkflowStepOutput,
} from "./client";
import { assertBoundedPayload, isDangerousKey } from "./guard";

/** Depth, node and size budget applied to every inbound tool payload. */
const MCP_INPUT_LIMITS = { maxDepth: 12, maxNodes: 5_000, maxBytes: 262_144, maxString: 4_096 };

/**
 * A string-keyed record that rejects `__proto__`, `constructor` and
 * `prototype` keys on the raw input, before Zod builds the parsed object
 * (prototype-pollution guard).
 */
function safeRecord<V extends z.ZodTypeAny>(
  key: z.ZodType<string>,
  value: V,
  description: string
): z.ZodType<Record<string, z.infer<V>>> {
  const guard = z.custom<Record<string, unknown>>(
    (input) => {
      if (input === null || typeof input !== "object") {
        return true;
      }
      return !Object.keys(input).some((entry) => isDangerousKey(entry));
    },
    { message: "Record contains an unsafe key (__proto__, constructor or prototype)" }
  );
  const schema = guard.pipe(z.record(key, value)).describe(description);
  return schema as unknown as z.ZodType<Record<string, z.infer<V>>>;
}

const idSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9-]+$/)
  .describe("A migration workflow, step group or step ID (alphanumerics and hyphens).");

const nameSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("A resource name of 1-100 characters.");

const descriptionSchema = z
  .string()
  .max(500)
  .describe("An optional description of at most 500 characters.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Pagination token obtained from a previous truncated list response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(0)
  .max(100)
  .describe("Maximum number of results to return, between 0 and 100.");

const resourceArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(
    /^arn:aws:migrationhub-orchestrator:[a-z0-9-]{1,32}:[0-9]{1,20}:workflow\/[A-Za-z0-9._/-]{1,512}$/
  )
  .describe(
    "The ARN of the resource, e.g. arn:aws:migrationhub-orchestrator:us-east-1:123456789012:workflow/wf-1234."
  );

const tagMapSchema = safeRecord(
  z.string().min(1).max(128),
  z.string().max(256),
  "A collection of labels, in the form of key:value pairs."
);

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("One or more tag keys. Specify only the tag keys, not the tag values.");

const stringListSchema = z
  .array(z.string().max(100))
  .max(100)
  .describe("A list of string values.");

const stepActionTypeSchema = z
  .enum(["MANUAL", "AUTOMATED"])
  .describe("The action type of the step.");

const stepStatusSchema = z
  .enum([
    "AWAITING_DEPENDENCIES",
    "READY",
    "IN_PROGRESS",
    "COMPLETED",
    "FAILED",
    "PAUSED",
    "USER_ATTENTION_REQUIRED",
  ])
  .describe("The status of the step.");

const workflowStatusSchema = z
  .enum([
    "CREATING",
    "NOT_STARTED",
    "CREATION_FAILED",
    "STARTING",
    "IN_PROGRESS",
    "WORKFLOW_FAILED",
    "PAUSED",
    "PAUSING",
    "PAUSING_FAILED",
    "USER_ATTENTION_REQUIRED",
    "DELETING",
    "DELETION_FAILED",
    "DELETED",
    "COMPLETED",
  ])
  .describe("The status of the migration workflow.");

const stepInputSchema = z
  .object({
    integerValue: z.number().int().optional(),
    stringValue: z.string().max(100).optional(),
    listOfStringsValue: stringListSchema.optional(),
    mapOfStringValue: tagMapSchema.optional(),
  })
  .describe("A value supplied to a workflow step input parameter.");

const inputParametersSchema = safeRecord(
  z.string().min(1).max(100),
  stepInputSchema,
  "The input parameters required by the workflow, keyed by parameter name."
);

const platformScriptKeySchema = z
  .object({
    linux: z.string().max(1024).optional(),
    windows: z.string().max(1024).optional(),
  })
  .describe("The script location for a particular operating system.");

const platformCommandSchema = z
  .object({
    linux: z.string().max(4096).optional(),
    windows: z.string().max(4096).optional(),
  })
  .describe("The command to run on a particular operating system.");

const automationConfigurationSchema = z
  .object({
    scriptLocationS3Bucket: z.string().max(63).optional(),
    scriptLocationS3Key: platformScriptKeySchema.optional(),
    command: platformCommandSchema.optional(),
    runEnvironment: z.enum(["AWS", "ONPREMISE"]).optional(),
    targetType: z.enum(["SINGLE", "ALL", "NONE"]).optional(),
  })
  .describe("The custom script to run tests on source or target environments.");

const stepOutputSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    dataType: z.enum(["STRING", "INTEGER", "STRINGLIST", "STRINGMAP"]).optional(),
    required: z.boolean().optional(),
    value: z
      .object({
        integerValue: z.number().int().optional(),
        stringValue: z.string().max(100).optional(),
        listOfStringValue: stringListSchema.optional(),
      })
      .optional(),
  })
  .describe("An output produced by a workflow step.");

const outputsSchema = z.array(stepOutputSchema).max(100).describe("The outputs of a step.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MigrationHubOrchestratorClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MigrationHubOrchestratorClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: MigrationHubOrchestratorClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: MigrationHubOrchestratorClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MigrationHubOrchestratorClient {
  if (sharedClient === null) {
    sharedClient = new MigrationHubOrchestratorClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: MigrationHubOrchestratorClient): Promise<unknown> => {
      assertBoundedPayload(input, MCP_INPUT_LIMITS);
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const workflowPath = "/migrationworkflow/{id}";
const stepPath = "/workflowstep/{id}";
const stepGroupPath = "/workflowstepgroup/{id}#workflowId";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateWorkflow",
    description: "Create a migration workflow to orchestrate your migrations.",
    method: "POST",
    path: "/migrationworkflow/",
    inputSchema: z.object({
      name: nameSchema,
      description: descriptionSchema.optional(),
      templateId: nameSchema,
      applicationConfigurationId: nameSchema,
      inputParameters: inputParametersSchema,
      stepTargets: stringListSchema.optional(),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateWorkflowRequest = {
        name: input.name,
        templateId: input.templateId,
        applicationConfigurationId: input.applicationConfigurationId,
        inputParameters: input.inputParameters as StepInputParameters,
      };
      if (input.description !== undefined) body.description = input.description;
      if (input.stepTargets !== undefined) body.stepTargets = input.stepTargets;
      if (input.tags !== undefined) body.tags = input.tags;
      return client.createWorkflow(body);
    },
  }),
  defineTool({
    name: "CreateWorkflowStep",
    description: "Create a step in a migration workflow.",
    method: "POST",
    path: "/workflowstep",
    inputSchema: z.object({
      name: nameSchema,
      stepGroupId: idSchema,
      workflowId: idSchema,
      stepActionType: stepActionTypeSchema,
      description: descriptionSchema.optional(),
      workflowStepAutomationConfiguration: automationConfigurationSchema.optional(),
      stepTarget: stringListSchema.optional(),
      outputs: outputsSchema.optional(),
      previous: stringListSchema.optional(),
      next: stringListSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateWorkflowStepRequest = {
        name: input.name,
        stepGroupId: input.stepGroupId,
        workflowId: input.workflowId,
        stepActionType: input.stepActionType,
      };
      if (input.description !== undefined) body.description = input.description;
      if (input.workflowStepAutomationConfiguration !== undefined) {
        body.workflowStepAutomationConfiguration =
          input.workflowStepAutomationConfiguration as WorkflowStepAutomationConfiguration;
      }
      if (input.stepTarget !== undefined) body.stepTarget = input.stepTarget;
      if (input.outputs !== undefined) body.outputs = input.outputs as WorkflowStepOutput[];
      if (input.previous !== undefined) body.previous = input.previous;
      if (input.next !== undefined) body.next = input.next;
      return client.createWorkflowStep(body);
    },
  }),
  defineTool({
    name: "CreateWorkflowStepGroup",
    description: "Create a step group in a migration workflow.",
    method: "POST",
    path: "/workflowstepgroups",
    inputSchema: z.object({
      workflowId: idSchema,
      name: nameSchema,
      description: descriptionSchema.optional(),
      next: stringListSchema.optional(),
      previous: stringListSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateWorkflowStepGroupRequest = {
        workflowId: input.workflowId,
        name: input.name,
      };
      if (input.description !== undefined) body.description = input.description;
      if (input.next !== undefined) body.next = input.next;
      if (input.previous !== undefined) body.previous = input.previous;
      return client.createWorkflowStepGroup(body);
    },
  }),
  defineTool({
    name: "DeleteWorkflow",
    description: "Delete a migration workflow. Pause a running workflow before deleting it.",
    method: "DELETE",
    path: workflowPath,
    inputSchema: z.object({ id: idSchema }),
    handler: (input, client) => client.deleteWorkflow(input.id),
  }),
  defineTool({
    name: "GetWorkflow",
    description: "Get a migration workflow and its current status.",
    method: "GET",
    path: workflowPath,
    inputSchema: z.object({ id: idSchema }),
    handler: (input, client) => client.getWorkflow(input.id),
  }),
  defineTool({
    name: "UpdateWorkflow",
    description: "Update a migration workflow.",
    method: "POST",
    path: workflowPath,
    inputSchema: z.object({
      id: idSchema,
      name: nameSchema.optional(),
      description: descriptionSchema.optional(),
      inputParameters: inputParametersSchema.optional(),
      stepTargets: stringListSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateWorkflowRequest = {};
      if (input.name !== undefined) body.name = input.name;
      if (input.description !== undefined) body.description = input.description;
      if (input.inputParameters !== undefined) {
        body.inputParameters = input.inputParameters as StepInputParameters;
      }
      if (input.stepTargets !== undefined) body.stepTargets = input.stepTargets;
      return client.updateWorkflow(input.id, body);
    },
  }),
  defineTool({
    name: "DeleteWorkflowStep",
    description: "Delete a step in a migration workflow. Pause the workflow first.",
    method: "DELETE",
    path: `${stepPath}#stepGroupId&workflowId`,
    inputSchema: z.object({
      id: idSchema,
      stepGroupId: idSchema,
      workflowId: idSchema,
    }),
    handler: (input, client) =>
      client.deleteWorkflowStep(input.id, {
        stepGroupId: input.stepGroupId,
        workflowId: input.workflowId,
      }),
  }),
  defineTool({
    name: "DeleteWorkflowStepGroup",
    description: "Delete a step group in a migration workflow.",
    method: "DELETE",
    path: stepGroupPath,
    inputSchema: z.object({ id: idSchema, workflowId: idSchema }),
    handler: (input, client) =>
      client.deleteWorkflowStepGroup(input.id, { workflowId: input.workflowId }),
  }),
  defineTool({
    name: "GetWorkflowStepGroup",
    description: "Get the step group of a migration workflow.",
    method: "GET",
    path: stepGroupPath,
    inputSchema: z.object({ id: idSchema, workflowId: idSchema }),
    handler: (input, client) =>
      client.getWorkflowStepGroup(input.id, { workflowId: input.workflowId }),
  }),
  defineTool({
    name: "UpdateWorkflowStepGroup",
    description: "Update a step group in a migration workflow.",
    method: "POST",
    path: stepGroupPath,
    inputSchema: z.object({
      id: idSchema,
      workflowId: idSchema,
      name: nameSchema.optional(),
      description: descriptionSchema.optional(),
      next: stringListSchema.optional(),
      previous: stringListSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateWorkflowStepGroupRequest = {};
      if (input.name !== undefined) body.name = input.name;
      if (input.description !== undefined) body.description = input.description;
      if (input.next !== undefined) body.next = input.next;
      if (input.previous !== undefined) body.previous = input.previous;
      return client.updateWorkflowStepGroup(input.id, { workflowId: input.workflowId }, body);
    },
  }),
  defineTool({
    name: "GetTemplate",
    description: "Get the template you want to use for creating a migration workflow.",
    method: "GET",
    path: "/migrationworkflowtemplate/{id}",
    inputSchema: z.object({ id: nameSchema }),
    handler: (input, client) => client.getTemplate(input.id),
  }),
  defineTool({
    name: "GetTemplateStep",
    description: "Get a specific step in a template.",
    method: "GET",
    path: "/templatestep/{id}#templateId&stepGroupId",
    inputSchema: z.object({
      id: idSchema,
      templateId: nameSchema,
      stepGroupId: idSchema,
    }),
    handler: (input, client) =>
      client.getTemplateStep(input.id, {
        templateId: input.templateId,
        stepGroupId: input.stepGroupId,
      }),
  }),
  defineTool({
    name: "GetTemplateStepGroup",
    description: "Get a step group in a template.",
    method: "GET",
    path: "/templates/{templateId}/stepgroups/{id}",
    inputSchema: z.object({ templateId: nameSchema, id: idSchema }),
    handler: (input, client) => client.getTemplateStepGroup(input.templateId, input.id),
  }),
  defineTool({
    name: "GetWorkflowStep",
    description: "Get a step in the migration workflow.",
    method: "GET",
    path: `${stepPath}#workflowId&stepGroupId`,
    inputSchema: z.object({
      id: idSchema,
      workflowId: idSchema,
      stepGroupId: idSchema,
    }),
    handler: (input, client) =>
      client.getWorkflowStep(input.id, {
        workflowId: input.workflowId,
        stepGroupId: input.stepGroupId,
      }),
  }),
  defineTool({
    name: "ListPlugins",
    description: "List AWS Migration Hub Orchestrator plugins.",
    method: "GET",
    path: "/plugins",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const query: PaginatedQuery = {};
      if (input.maxResults !== undefined) query.maxResults = input.maxResults;
      if (input.nextToken !== undefined) query.nextToken = input.nextToken;
      return client.listPlugins(query);
    },
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "List the tags added to a resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Tag a resource by specifying its Amazon Resource Name (ARN).",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input, client) => {
      const body: TagResourceRequest = { tags: input.tags };
      return client.tagResource(input.resourceArn, body);
    },
  }),
  defineTool({
    name: "ListTemplateStepGroups",
    description: "List the step groups in a template.",
    method: "GET",
    path: "/templatestepgroups/{templateId}",
    inputSchema: z.object({
      templateId: nameSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const query: PaginatedQuery = {};
      if (input.maxResults !== undefined) query.maxResults = input.maxResults;
      if (input.nextToken !== undefined) query.nextToken = input.nextToken;
      return client.listTemplateStepGroups(input.templateId, query);
    },
  }),
  defineTool({
    name: "ListTemplateSteps",
    description: "List the steps in a template.",
    method: "GET",
    path: "/templatesteps#templateId&stepGroupId",
    inputSchema: z.object({
      templateId: nameSchema,
      stepGroupId: idSchema,
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listTemplateSteps({
        templateId: input.templateId,
        stepGroupId: input.stepGroupId,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
  }),
  defineTool({
    name: "ListTemplates",
    description: "List the templates available to create a migration workflow.",
    method: "GET",
    path: "/migrationworkflowtemplates",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      name: nameSchema.optional(),
    }),
    handler: (input, client) => {
      const query: ListTemplatesQuery = {};
      if (input.maxResults !== undefined) query.maxResults = input.maxResults;
      if (input.nextToken !== undefined) query.nextToken = input.nextToken;
      if (input.name !== undefined) query.name = input.name;
      return client.listTemplates(query);
    },
  }),
  defineTool({
    name: "ListWorkflowStepGroups",
    description: "List the step groups in a migration workflow.",
    method: "GET",
    path: "/workflowstepgroups#workflowId",
    inputSchema: z.object({
      workflowId: idSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.listWorkflowStepGroups({
        workflowId: input.workflowId,
        nextToken: input.nextToken,
        maxResults: input.maxResults,
      }),
  }),
  defineTool({
    name: "ListWorkflowSteps",
    description: "List the steps in a workflow.",
    method: "GET",
    path: "/workflow/{workflowId}/workflowstepgroups/{stepGroupId}/workflowsteps",
    inputSchema: z.object({
      workflowId: idSchema,
      stepGroupId: idSchema,
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => {
      const query: PaginatedQuery = {};
      if (input.nextToken !== undefined) query.nextToken = input.nextToken;
      if (input.maxResults !== undefined) query.maxResults = input.maxResults;
      return client.listWorkflowSteps(input.workflowId, input.stepGroupId, query);
    },
  }),
  defineTool({
    name: "ListWorkflows",
    description: "List the migration workflows.",
    method: "GET",
    path: "/migrationworkflows",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      templateId: nameSchema.optional(),
      adsApplicationConfigurationName: nameSchema.optional(),
      status: workflowStatusSchema.optional(),
      name: nameSchema.optional(),
    }),
    handler: (input, client) => {
      const query: ListWorkflowsQuery = {};
      if (input.maxResults !== undefined) query.maxResults = input.maxResults;
      if (input.nextToken !== undefined) query.nextToken = input.nextToken;
      if (input.templateId !== undefined) query.templateId = input.templateId;
      if (input.adsApplicationConfigurationName !== undefined) {
        query.adsApplicationConfigurationName = input.adsApplicationConfigurationName;
      }
      if (input.status !== undefined) query.status = input.status;
      if (input.name !== undefined) query.name = input.name;
      return client.listWorkflows(query);
    },
  }),
  defineTool({
    name: "RetryWorkflowStep",
    description: "Retry a failed step in a migration workflow.",
    method: "POST",
    path: "/retryworkflowstep/{id}#workflowId&stepGroupId",
    inputSchema: z.object({
      id: idSchema,
      workflowId: idSchema,
      stepGroupId: idSchema,
    }),
    handler: (input, client) =>
      client.retryWorkflowStep(input.id, {
        workflowId: input.workflowId,
        stepGroupId: input.stepGroupId,
      }),
  }),
  defineTool({
    name: "StartWorkflow",
    description: "Start a migration workflow.",
    method: "POST",
    path: "/migrationworkflow/{id}/start",
    inputSchema: z.object({ id: idSchema }),
    handler: (input, client) => client.startWorkflow(input.id),
  }),
  defineTool({
    name: "StopWorkflow",
    description: "Stop an ongoing migration workflow.",
    method: "POST",
    path: "/migrationworkflow/{id}/stop",
    inputSchema: z.object({ id: idSchema }),
    handler: (input, client) => client.stopWorkflow(input.id),
  }),
  defineTool({
    name: "UntagResource",
    description: "Deletes the tags for a resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({ resourceArn: resourceArnSchema, tagKeys: tagKeysSchema }),
    handler: (input, client) => client.untagResource(input.resourceArn, { tagKeys: input.tagKeys }),
  }),
  defineTool({
    name: "UpdateWorkflowStep",
    description: "Update a step in a migration workflow.",
    method: "POST",
    path: stepPath,
    inputSchema: z.object({
      id: idSchema,
      stepGroupId: idSchema,
      workflowId: idSchema,
      name: nameSchema.optional(),
      description: descriptionSchema.optional(),
      stepActionType: stepActionTypeSchema.optional(),
      workflowStepAutomationConfiguration: automationConfigurationSchema.optional(),
      stepTarget: stringListSchema.optional(),
      outputs: outputsSchema.optional(),
      previous: stringListSchema.optional(),
      next: stringListSchema.optional(),
      status: stepStatusSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateWorkflowStepRequest = {
        stepGroupId: input.stepGroupId,
        workflowId: input.workflowId,
      };
      if (input.name !== undefined) body.name = input.name;
      if (input.description !== undefined) body.description = input.description;
      if (input.stepActionType !== undefined) body.stepActionType = input.stepActionType;
      if (input.workflowStepAutomationConfiguration !== undefined) {
        body.workflowStepAutomationConfiguration =
          input.workflowStepAutomationConfiguration as WorkflowStepAutomationConfiguration;
      }
      if (input.stepTarget !== undefined) body.stepTarget = input.stepTarget;
      if (input.outputs !== undefined) body.outputs = input.outputs as WorkflowStepOutput[];
      if (input.previous !== undefined) body.previous = input.previous;
      if (input.next !== undefined) body.next = input.next;
      if (input.status !== undefined) body.status = input.status;
      return client.updateWorkflowStep(input.id, body);
    },
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: MigrationHubOrchestratorClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

export type {
  PlatformCommand,
  PlatformScriptKey,
  StepInput,
  WorkflowStepAutomationConfiguration,
  WorkflowStepOutput,
};
