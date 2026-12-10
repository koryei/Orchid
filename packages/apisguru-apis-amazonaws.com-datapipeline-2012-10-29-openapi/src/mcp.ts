/**
 * Semantic MCP server for the AWS Data Pipeline API (2012-10-29).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import { DataPipelineClient, type Id, type JsonObject, type TaskId } from "./client";

const idSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("AWS Data Pipeline identifier, e.g. df-06372391ZG65EXAMPLE.");

const taskIdSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Task identifier returned by PollForTask.");

const markerSchema = z
  .string()
  .describe("Pagination token returned by a previous truncated response.");

const fieldSchema = z
  .object({
    key: z.string().min(1).max(256).describe("The field identifier."),
    stringValue: z.string().max(10240).optional().describe("The field value as a string."),
    refValue: z
      .string()
      .min(1)
      .max(256)
      .optional()
      .describe("The field value as a reference to another object."),
  })
  .describe("A key-value pair describing one property of a pipeline object.");

const pipelineObjectSchema = z
  .object({
    id: idSchema,
    name: idSchema,
    fields: z.array(fieldSchema).describe("Key-value pairs that define the object."),
  })
  .describe("A logical, physical or attempt pipeline object.");

const parameterAttributeSchema = z
  .object({ key: z.string().min(1).max(256), stringValue: z.string().max(10240) })
  .describe("One attribute of a parameter object.");

const parameterObjectSchema = z
  .object({
    id: z.string().min(1).max(256),
    attributes: z.array(parameterAttributeSchema),
  })
  .describe("A parameter object used by a pipeline definition.");

const parameterValueSchema = z
  .object({
    id: z.string().min(1).max(256),
    stringValue: z.string().max(10240),
  })
  .describe("A parameter value supplied to a pipeline definition.");

const tagSchema = z
  .object({
    key: z.string().min(1).max(128).describe("The tag key."),
    value: z.string().max(256).describe("The tag value."),
  })
  .describe("A user-defined tag associated with a pipeline.");

const operatorTypeSchema = z
  .enum(["EQ", "REF_EQ", "LE", "GE", "BETWEEN"])
  .describe("Logical comparison performed by the selector.");

const querySchema = z
  .object({
    selectors: z
      .array(
        z.object({
          fieldName: z.string().optional().describe("Field the operator applies to."),
          operator: z
            .object({
              type: operatorTypeSchema.optional(),
              values: z.array(z.string()).optional().describe("Values compared against."),
            })
            .optional(),
        })
      )
      .optional()
      .describe("Selectors that must all match. At most ten are allowed."),
  })
  .describe("Query that defines the objects to be returned.");

const instanceIdentitySchema = z
  .object({
    document: z.string().optional().describe("EC2 instance identity document."),
    signature: z.string().optional().describe("Signature of the identity document."),
  })
  .describe("Identity information for the EC2 instance hosting the task runner.");

const taskStatusSchema = z
  .enum(["FINISHED", "FAILED", "FALSE"])
  .describe("Final status of the task: FINISHED, FAILED or FALSE.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DataPipelineClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: DataPipelineClient) => Promise<unknown>;
}

let sharedClient: DataPipelineClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DataPipelineClient {
  if (sharedClient === null) {
    sharedClient = new DataPipelineClient();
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
    handler: (input: unknown, client?: DataPipelineClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "ActivatePipeline",
    description:
      "Validates the specified pipeline and starts processing its tasks, optionally resuming from a timestamp.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.ActivatePipeline",
    inputSchema: z.object({
      pipelineId: idSchema,
      parameterValues: z.array(parameterValueSchema).optional(),
      startTimestamp: z.string().optional().describe("ISO-8601 date-time to resume from."),
    }),
    handler: (input, client) => client.activatePipeline(input),
  }),
  defineTool({
    name: "AddTags",
    description: "Adds or modifies tags for the specified pipeline.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.AddTags",
    inputSchema: z.object({ pipelineId: idSchema, tags: z.array(tagSchema).max(10) }),
    handler: (input, client) => client.addTags(input),
  }),
  defineTool({
    name: "CreatePipeline",
    description: "Creates a new, empty pipeline; use PutPipelineDefinition to populate it.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.CreatePipeline",
    inputSchema: z.object({
      name: idSchema.describe("Name for the pipeline."),
      uniqueId: idSchema.describe("Client-chosen idempotency identifier."),
      description: z.string().max(1024).optional(),
      tags: z.array(tagSchema).max(10).optional(),
    }),
    handler: (input, client) => client.createPipeline(input),
  }),
  defineTool({
    name: "DeactivatePipeline",
    description:
      "Deactivates the specified running pipeline, optionally cancelling running objects.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.DeactivatePipeline",
    inputSchema: z.object({
      pipelineId: idSchema,
      cancelActive: z.boolean().optional().describe("Cancel running objects; defaults to true."),
    }),
    handler: (input, client) => client.deactivatePipeline(input),
  }),
  defineTool({
    name: "DeletePipeline",
    description: "Deletes a pipeline, its definition and its run history. This cannot be undone.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.DeletePipeline",
    inputSchema: z.object({ pipelineId: idSchema }),
    handler: (input, client) => client.deletePipeline(input),
  }),
  defineTool({
    name: "DescribeObjects",
    description:
      "Gets the object definitions for a set of objects associated with the pipeline.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.DescribeObjects",
    inputSchema: z.object({
      pipelineId: idSchema,
      objectIds: z.array(idSchema).describe("Up to 25 object identifiers."),
      evaluateExpressions: z.boolean().optional(),
      marker: markerSchema.optional(),
    }),
    handler: (input, client) => client.describeObjects(input),
  }),
  defineTool({
    name: "DescribePipelines",
    description: "Retrieves metadata about one or more pipelines.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.DescribePipelines",
    inputSchema: z.object({ pipelineIds: z.array(idSchema).describe("Up to 25 pipeline IDs.") }),
    handler: (input, client) => client.describePipelines(input),
  }),
  defineTool({
    name: "EvaluateExpression",
    description: "Evaluates a string expression in the context of the specified object.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.EvaluateExpression",
    inputSchema: z.object({
      pipelineId: idSchema,
      objectId: idSchema,
      expression: z.string().max(20971520).describe("The expression to evaluate."),
    }),
    handler: (input, client) => client.evaluateExpression(input),
  }),
  defineTool({
    name: "GetPipelineDefinition",
    description: "Gets the definition of the specified pipeline.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.GetPipelineDefinition",
    inputSchema: z.object({
      pipelineId: idSchema,
      version: z
        .string()
        .optional()
        .describe("Pipeline definition version: latest (default) or active."),
    }),
    handler: (input, client) => client.getPipelineDefinition(input),
  }),
  defineTool({
    name: "ListPipelines",
    description: "Lists the pipeline identifiers for all active pipelines you can access.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.ListPipelines",
    inputSchema: z.object({ marker: markerSchema.optional() }),
    handler: (input, client) => client.listPipelines(input),
  }),
  defineTool({
    name: "PollForTask",
    description:
      "Receives a task to perform from AWS Data Pipeline, long-polling up to 90 seconds when the queue is empty.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.PollForTask",
    inputSchema: z.object({
      workerGroup: z.string().max(1024).describe("Exact, case-sensitive worker group to poll."),
      hostname: idSchema.optional(),
      instanceIdentity: instanceIdentitySchema.optional(),
    }),
    handler: (input, client) => client.pollForTask(input),
  }),
  defineTool({
    name: "PutPipelineDefinition",
    description:
      "Adds tasks, schedules and preconditions to the pipeline and validates the configuration.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.PutPipelineDefinition",
    inputSchema: z.object({
      pipelineId: idSchema,
      pipelineObjects: z.array(pipelineObjectSchema),
      parameterObjects: z.array(parameterObjectSchema).optional(),
      parameterValues: z.array(parameterValueSchema).optional(),
    }),
    handler: (input, client) => client.putPipelineDefinition(input),
  }),
  defineTool({
    name: "QueryObjects",
    description: "Queries the pipeline for the names of objects that match a set of conditions.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.QueryObjects",
    inputSchema: z.object({
      pipelineId: idSchema,
      sphere: z
        .string()
        .min(1)
        .describe("Whether the query applies to COMPONENT, INSTANCE or ATTEMPT objects."),
      query: querySchema.optional(),
      marker: markerSchema.optional(),
      limit: z.number().int().min(1).optional().describe("Maximum number of names to return."),
    }),
    handler: (input, client) => client.queryObjects(input),
  }),
  defineTool({
    name: "RemoveTags",
    description: "Removes existing tags from the specified pipeline.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.RemoveTags",
    inputSchema: z.object({
      pipelineId: idSchema,
      tagKeys: z.array(z.string()).min(1).describe("Keys of the tags to remove."),
    }),
    handler: (input, client) => client.removeTags(input),
  }),
  defineTool({
    name: "ReportTaskProgress",
    description:
      "Acknowledges that a task was received and reports progress so ownership is maintained.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.ReportTaskProgress",
    inputSchema: z.object({ taskId: taskIdSchema, fields: z.array(fieldSchema).optional() }),
    handler: (input, client) => client.reportTaskProgress(input),
  }),
  defineTool({
    name: "ReportTaskRunnerHeartbeat",
    description:
      "Reports every 15 minutes that a task runner is operational so the service can detect failures.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.ReportTaskRunnerHeartbeat",
    inputSchema: z.object({
      taskrunnerId: idSchema.describe("Unique task runner identifier."),
      workerGroup: z.string().max(1024).optional(),
      hostname: idSchema.optional(),
    }),
    handler: (input, client) => client.reportTaskRunnerHeartbeat(input),
  }),
  defineTool({
    name: "SetStatus",
    description:
      "Requests that the status of the specified physical or logical pipeline objects be updated.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.SetStatus",
    inputSchema: z.object({
      pipelineId: idSchema,
      objectIds: z
        .array(idSchema)
        .describe("Objects to update; do not mix components and instances."),
      status: z
        .string()
        .min(1)
        .describe(
          "PAUSE or RESUME for components; TRY_CANCEL, RERUN or MARK_FINISHED for instances."
        ),
    }),
    handler: (input, client) => client.setStatus(input),
  }),
  defineTool({
    name: "SetTaskStatus",
    description: "Notifies AWS Data Pipeline that a task is completed with its final status.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.SetTaskStatus",
    inputSchema: z.object({
      taskId: taskIdSchema,
      taskStatus: taskStatusSchema,
      errorId: z.string().optional().describe("Error code recorded on the physical attempt."),
      errorMessage: z.string().optional().describe("Human readable error description."),
      errorStackTrace: z.string().optional().describe("Stack trace associated with the error."),
    }),
    handler: (input, client) => client.setTaskStatus(input),
  }),
  defineTool({
    name: "ValidatePipelineDefinition",
    description:
      "Validates the specified pipeline definition to ensure it is well formed and runnable.",
    method: "POST",
    path: "/#X-Amz-Target=DataPipeline.ValidatePipelineDefinition",
    inputSchema: z.object({
      pipelineId: idSchema,
      pipelineObjects: z.array(pipelineObjectSchema),
      parameterObjects: z.array(parameterObjectSchema).optional(),
      parameterValues: z.array(parameterValueSchema).optional(),
    }),
    handler: (input, client) => client.validatePipelineDefinition(input),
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
  client?: DataPipelineClient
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

/** Pipeline identifier, re-exported for tool consumers. */
export type DataPipelineId = Id;
/** Task identifier, re-exported for tool consumers. */
export type DataPipelineTaskId = TaskId;
