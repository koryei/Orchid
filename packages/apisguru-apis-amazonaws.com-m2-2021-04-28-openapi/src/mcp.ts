/**
 * Semantic MCP server for AWS Mainframe Modernization (m2, 2021-04-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { M2Client, type JsonObject } from "./client";
import { makeHandler } from "./define-tool";

const applicationId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^\S{1,80}$/)
  .describe("Unique identifier of the application.");
const environmentId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^\S{1,80}$/)
  .describe("Unique identifier of the runtime environment.");
const executionId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^\S{1,80}$/)
  .describe("Unique identifier of the batch job execution.");
const deploymentId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^\S{1,80}$/)
  .describe("Unique identifier of the deployment.");
const taskId = z
  .string()
  .min(1)
  .max(80)
  .regex(/^\S{1,80}$/)
  .describe("Task identifier returned by CreateDataSetImportTask.");
const dataSetName = z
  .string()
  .min(1)
  .max(200)
  .regex(/^\S{1,200}$/)
  .describe("Name of the data set.");
const applicationVersion = z.number().int().min(1).describe("Specific version of the application.");
const resourceArn = z.string().min(1).describe("Amazon Resource Name (ARN) of the resource.");
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(2000)
  .optional()
  .describe("Maximum number of items to return, between 1 and 2000.");
const nextToken = z
  .string()
  .min(1)
  .max(2000)
  .regex(/^\S{1,2000}$/)
  .optional()
  .describe("Opaque pagination token from a previous truncated response.");
const engineType = z.enum(["microfocus", "bluage"]).describe("Target platform engine type.");
const definitions = z
  .object({
    content: z.string().min(1).max(65000).optional().describe("Inline application definition JSON."),
    s3Location: z.string().min(1).max(2000).optional().describe("S3 URI holding the definition."),
  })
  .describe("Application definition, inline content or an S3 location.");
const tagMap = z
  .record(z.string().max(128), z.string().max(256))
  .describe("Tag key to tag value map (max 200 entries).");
const nameSchema = z
  .string()
  .min(2)
  .max(60)
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{1,59}$/)
  .describe("Unique name within the account.");
const entityNameList = z
  .array(nameSchema)
  .min(1)
  .max(10)
  .optional()
  .describe("Names to filter the list on (1-10 entries).");
const clientToken = z.string().min(1).max(128).optional().describe("Idempotency token.");
const pagination = { maxResults, nextToken };

/** Context handed to every MCP tool handler. */
export type McpToolContext = {
  readonly client: M2Client;
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export type McpTool = {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: M2Client) => Promise<unknown>;
};

type ToolSpec<S extends z.ZodTypeAny> = {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly invoke: (input: z.infer<S>, client: M2Client) => Promise<unknown>;
};

let sharedClient: M2Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): M2Client {
  if (sharedClient === null) {
    sharedClient = new M2Client();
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
    handler: makeHandler(
      spec.inputSchema,
      (client?: M2Client) => client ?? getSharedClient(),
      spec.invoke
    ),
  };
}

const noInput = z.object({}).describe("This operation takes no parameters.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelBatchJobExecution",
    description: "Cancels the running of a specific batch job execution.",
    method: "POST",
    path: "/applications/{applicationId}/batch-job-executions/{executionId}/cancel",
    inputSchema: z.object({ applicationId, executionId }),
    invoke: (input, client) => client.cancelBatchJobExecution(input),
  }),
  defineTool({
    name: "CreateApplication",
    description:
      "Creates a new application. Requires an existing runtime environment and application definition file.",
    method: "POST",
    path: "/applications",
    inputSchema: z.object({
      definition: definitions,
      engineType,
      name: nameSchema,
      clientToken,
      description: z.string().max(500).optional().describe("Description of the application."),
      kmsKeyId: z.string().optional().describe("Customer managed key identifier."),
      roleArn: z.string().optional().describe("ARN of the role the application assumes."),
      tags: tagMap.optional(),
    }),
    invoke: (input, client) => client.createApplication(input),
  }),
  defineTool({
    name: "ListApplications",
    description:
      "Lists the applications associated with the account, optionally filtered by runtime environment.",
    method: "GET",
    path: "/applications",
    inputSchema: z.object({
      environmentId: environmentId.optional(),
      ...pagination,
      names: entityNameList,
    }),
    invoke: (input, client) => client.listApplications(input),
  }),
  defineTool({
    name: "CreateDataSetImportTask",
    description: "Starts a data set import task for a specific application.",
    method: "POST",
    path: "/applications/{applicationId}/dataset-import-task",
    inputSchema: z.object({
      applicationId,
      importConfig: z
        .object({
          dataSets: z
            .array(z.record(z.string(), z.unknown()))
            .min(1)
            .max(100)
            .optional()
            .describe("Data sets to import."),
          s3Location: z
            .string()
            .min(1)
            .max(2000)
            .optional()
            .describe("S3 location of the data sets."),
        })
        .describe("Identifies the data sets to import."),
      clientToken,
    }),
    invoke: (input, client) =>
      client.createDataSetImportTask({ applicationId: input.applicationId }, input),
  }),
  defineTool({
    name: "CreateDeployment",
    description:
      "Creates and starts a deployment to deploy an application into a runtime environment.",
    method: "POST",
    path: "/applications/{applicationId}/deployments",
    inputSchema: z.object({ applicationId, applicationVersion, environmentId, clientToken }),
    invoke: (input, client) =>
      client.createDeployment(
        { applicationId: input.applicationId },
        {
          applicationVersion: input.applicationVersion,
          environmentId: input.environmentId,
          clientToken: input.clientToken,
        }
      ),
  }),
  defineTool({
    name: "ListDeployments",
    description: "Returns a list of all deployments of a specific application.",
    method: "GET",
    path: "/applications/{applicationId}/deployments",
    inputSchema: z.object({ applicationId, ...pagination }),
    invoke: (input, client) =>
      client.listDeployments(
        { applicationId: input.applicationId },
        { maxResults: input.maxResults, nextToken: input.nextToken }
      ),
  }),
  defineTool({
    name: "CreateEnvironment",
    description: "Creates a runtime environment for a given runtime engine.",
    method: "POST",
    path: "/environments",
    inputSchema: z.object({
      engineType,
      instanceType: z
        .string()
        .min(1)
        .max(20)
        .regex(/^\S{1,20}$/)
        .describe("Instance type, e.g. m5.large."),
      name: nameSchema,
      clientToken,
      description: z.string().max(500).optional(),
      engineVersion: z
        .string()
        .min(1)
        .max(10)
        .regex(/^\S{1,10}$/)
        .optional(),
      highAvailabilityConfig: z
        .object({ desiredCapacity: z.number().int().min(1).max(100) })
        .optional()
        .describe("High availability configuration."),
      kmsKeyId: z.string().optional(),
      preferredMaintenanceWindow: z
        .string()
        .min(1)
        .max(50)
        .regex(/^\S{1,50}$/)
        .optional(),
      publiclyAccessible: z.boolean().optional(),
      securityGroupIds: z.array(z.string().min(1).max(50)).optional(),
      storageConfigurations: z.array(z.record(z.string(), z.unknown())).optional(),
      subnetIds: z.array(z.string().min(1).max(50)).optional(),
      tags: tagMap.optional(),
    }),
    invoke: (input, client) => client.createEnvironment(input),
  }),
  defineTool({
    name: "ListEnvironments",
    description: "Lists the runtime environments.",
    method: "GET",
    path: "/environments",
    inputSchema: z.object({
      engineType: engineType.optional(),
      ...pagination,
      names: entityNameList,
    }),
    invoke: (input, client) => client.listEnvironments(input),
  }),
  defineTool({
    name: "DeleteApplication",
    description: "Deletes a specific application. You cannot delete a running application.",
    method: "DELETE",
    path: "/applications/{applicationId}",
    inputSchema: z.object({ applicationId }),
    invoke: (input, client) => client.deleteApplication(input),
  }),
  defineTool({
    name: "GetApplication",
    description: "Describes the details of a specific application.",
    method: "GET",
    path: "/applications/{applicationId}",
    inputSchema: z.object({ applicationId }),
    invoke: (input, client) => client.getApplication(input),
  }),
  defineTool({
    name: "UpdateApplication",
    description: "Updates an application and creates a new version.",
    method: "PATCH",
    path: "/applications/{applicationId}",
    inputSchema: z.object({
      applicationId,
      currentApplicationVersion: applicationVersion,
      definition: definitions.optional(),
      description: z.string().max(500).optional(),
    }),
    invoke: (input, client) =>
      client.updateApplication(
        { applicationId: input.applicationId },
        {
          currentApplicationVersion: input.currentApplicationVersion,
          definition: input.definition,
          description: input.description,
        }
      ),
  }),
  defineTool({
    name: "DeleteApplicationFromEnvironment",
    description: "Deletes a specific application from the runtime environment it was deployed to.",
    method: "DELETE",
    path: "/applications/{applicationId}/environment/{environmentId}",
    inputSchema: z.object({ applicationId, environmentId }),
    invoke: (input, client) => client.deleteApplicationFromEnvironment(input),
  }),
  defineTool({
    name: "DeleteEnvironment",
    description: "Deletes a specific runtime environment that contains no deployed applications.",
    method: "DELETE",
    path: "/environments/{environmentId}",
    inputSchema: z.object({ environmentId }),
    invoke: (input, client) => client.deleteEnvironment(input),
  }),
  defineTool({
    name: "GetEnvironment",
    description: "Describes a specific runtime environment.",
    method: "GET",
    path: "/environments/{environmentId}",
    inputSchema: z.object({ environmentId }),
    invoke: (input, client) => client.getEnvironment(input),
  }),
  defineTool({
    name: "UpdateEnvironment",
    description: "Updates the configuration details for a specific runtime environment.",
    method: "PATCH",
    path: "/environments/{environmentId}",
    inputSchema: z.object({
      environmentId,
      applyDuringMaintenanceWindow: z.boolean().optional(),
      desiredCapacity: z.number().int().min(0).max(100).optional(),
      engineVersion: z
        .string()
        .min(1)
        .max(10)
        .regex(/^\S{1,10}$/)
        .optional(),
      instanceType: z
        .string()
        .min(1)
        .max(20)
        .regex(/^\S{1,20}$/)
        .optional(),
      preferredMaintenanceWindow: z.string().min(1).max(50).optional(),
    }),
    invoke: (input, client) =>
      client.updateEnvironment(
        { environmentId: input.environmentId },
        {
          applyDuringMaintenanceWindow: input.applyDuringMaintenanceWindow,
          desiredCapacity: input.desiredCapacity,
          engineVersion: input.engineVersion,
          instanceType: input.instanceType,
          preferredMaintenanceWindow: input.preferredMaintenanceWindow,
        }
      ),
  }),
  defineTool({
    name: "GetApplicationVersion",
    description: "Returns details about a specific version of a specific application.",
    method: "GET",
    path: "/applications/{applicationId}/versions/{applicationVersion}",
    inputSchema: z.object({ applicationId, applicationVersion }),
    invoke: (input, client) => client.getApplicationVersion(input),
  }),
  defineTool({
    name: "GetBatchJobExecution",
    description: "Gets the details of a specific batch job execution for a specific application.",
    method: "GET",
    path: "/applications/{applicationId}/batch-job-executions/{executionId}",
    inputSchema: z.object({ applicationId, executionId }),
    invoke: (input, client) => client.getBatchJobExecution(input),
  }),
  defineTool({
    name: "GetDataSetDetails",
    description: "Gets the details of a specific data set.",
    method: "GET",
    path: "/applications/{applicationId}/datasets/{dataSetName}",
    inputSchema: z.object({ applicationId, dataSetName }),
    invoke: (input, client) => client.getDataSetDetails(input),
  }),
  defineTool({
    name: "GetDataSetImportTask",
    description: "Gets the status of a data set import task initiated with CreateDataSetImportTask.",
    method: "GET",
    path: "/applications/{applicationId}/dataset-import-tasks/{taskId}",
    inputSchema: z.object({ applicationId, taskId }),
    invoke: (input, client) => client.getDataSetImportTask(input),
  }),
  defineTool({
    name: "GetDeployment",
    description: "Gets details of a specific deployment with a given deployment identifier.",
    method: "GET",
    path: "/applications/{applicationId}/deployments/{deploymentId}",
    inputSchema: z.object({ applicationId, deploymentId }),
    invoke: (input, client) => client.getDeployment(input),
  }),
  defineTool({
    name: "GetSignedBluinsightsUrl",
    description: "Gets a single sign-on URL that can be used to connect to AWS Blu Insights.",
    method: "GET",
    path: "/signed-bi-url",
    inputSchema: noInput,
    invoke: (_input, client) => client.getSignedBluinsightsUrl(),
  }),
  defineTool({
    name: "ListApplicationVersions",
    description: "Returns a list of the application versions for a specific application.",
    method: "GET",
    path: "/applications/{applicationId}/versions",
    inputSchema: z.object({ applicationId, ...pagination }),
    invoke: (input, client) =>
      client.listApplicationVersions(
        { applicationId: input.applicationId },
        { maxResults: input.maxResults, nextToken: input.nextToken }
      ),
  }),
  defineTool({
    name: "ListBatchJobDefinitions",
    description:
      "Lists the available batch job definitions based on the resources uploaded during application creation.",
    method: "GET",
    path: "/applications/{applicationId}/batch-job-definitions",
    inputSchema: z.object({
      applicationId,
      ...pagination,
      prefix: z
        .string()
        .max(200)
        .optional()
        .describe("File name prefix for file batch job definitions."),
    }),
    invoke: (input, client) =>
      client.listBatchJobDefinitions(
        { applicationId: input.applicationId },
        { maxResults: input.maxResults, nextToken: input.nextToken, prefix: input.prefix }
      ),
  }),
  defineTool({
    name: "ListBatchJobExecutions",
    description: "Lists historical, current, and scheduled batch job executions for an application.",
    method: "GET",
    path: "/applications/{applicationId}/batch-job-executions",
    inputSchema: z.object({
      applicationId,
      executionIds: z.array(z.string().min(1).max(80)).min(1).max(10).optional(),
      jobName: z
        .string()
        .min(1)
        .max(100)
        .regex(/^\S{1,100}$/)
        .optional(),
      ...pagination,
      startedAfter: z
        .string()
        .datetime()
        .optional()
        .describe("Only executions started after this instant."),
      startedBefore: z
        .string()
        .datetime()
        .optional()
        .describe("Only executions started before this instant."),
      status: z
        .enum([
          "Submitting",
          "Holding",
          "Dispatching",
          "Running",
          "Cancelling",
          "Cancelled",
          "Succeeded",
          "Failed",
          "Succeeded With Warning",
        ])
        .optional(),
    }),
    invoke: (input, client) =>
      client.listBatchJobExecutions(
        { applicationId: input.applicationId },
        {
          executionIds: input.executionIds,
          jobName: input.jobName,
          maxResults: input.maxResults,
          nextToken: input.nextToken,
          startedAfter: input.startedAfter,
          startedBefore: input.startedBefore,
          status: input.status,
        }
      ),
  }),
  defineTool({
    name: "ListDataSetImportHistory",
    description: "Lists the data set imports for the specified application.",
    method: "GET",
    path: "/applications/{applicationId}/dataset-import-tasks",
    inputSchema: z.object({ applicationId, ...pagination }),
    invoke: (input, client) =>
      client.listDataSetImportHistory(
        { applicationId: input.applicationId },
        { maxResults: input.maxResults, nextToken: input.nextToken }
      ),
  }),
  defineTool({
    name: "ListDataSets",
    description: "Lists the data sets imported for a specific application.",
    method: "GET",
    path: "/applications/{applicationId}/datasets",
    inputSchema: z.object({
      applicationId,
      ...pagination,
      prefix: z
        .string()
        .min(1)
        .max(200)
        .regex(/^\S{1,200}$/)
        .optional()
        .describe("Data set name prefix filter."),
    }),
    invoke: (input, client) =>
      client.listDataSets(
        { applicationId: input.applicationId },
        { maxResults: input.maxResults, nextToken: input.nextToken, prefix: input.prefix }
      ),
  }),
  defineTool({
    name: "ListEngineVersions",
    description: "Lists the available engine versions.",
    method: "GET",
    path: "/engine-versions",
    inputSchema: z.object({ engineType: engineType.optional(), ...pagination }),
    invoke: (input, client) => client.listEngineVersions(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags for the specified resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn }),
    invoke: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds one or more tags to the specified resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn, tags: tagMap }),
    invoke: (input, client) =>
      client.tagResource({ resourceArn: input.resourceArn }, { tags: input.tags }),
  }),
  defineTool({
    name: "StartApplication",
    description: "Starts an application that is currently stopped.",
    method: "POST",
    path: "/applications/{applicationId}/start",
    inputSchema: z.object({ applicationId }),
    invoke: (input, client) => client.startApplication(input),
  }),
  defineTool({
    name: "StartBatchJob",
    description: "Starts a batch job and returns the unique identifier of this execution.",
    method: "POST",
    path: "/applications/{applicationId}/batch-job",
    inputSchema: z.object({
      applicationId,
      batchJobIdentifier: z
        .object({
          fileBatchJobIdentifier: z
            .object({ fileName: z.string().min(1), folderPath: z.string().optional() })
            .optional(),
          scriptBatchJobIdentifier: z.object({ scriptName: z.string().min(1) }).optional(),
        })
        .describe("Identifies a specific batch job."),
      jobParams: z
        .record(z.string().max(8), z.string().max(44))
        .optional()
        .describe("Batch job parameters."),
    }),
    invoke: (input, client) =>
      client.startBatchJob(
        { applicationId: input.applicationId },
        { batchJobIdentifier: input.batchJobIdentifier, jobParams: input.jobParams }
      ),
  }),
  defineTool({
    name: "StopApplication",
    description: "Stops a running application.",
    method: "POST",
    path: "/applications/{applicationId}/stop",
    inputSchema: z.object({ applicationId, forceStop: z.boolean().optional() }),
    invoke: (input, client) =>
      client.stopApplication({ applicationId: input.applicationId }, { forceStop: input.forceStop }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from the specified resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn,
      tagKeys: z.array(z.string().min(1).max(128)).min(1).describe("Keys of the tags to remove."),
    }),
    invoke: (input, client) =>
      client.untagResource({ resourceArn: input.resourceArn }, { tagKeys: input.tagKeys }),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export function callTool(name: string, input: JsonObject, client?: M2Client): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    return Promise.reject(new Error(`Unknown MCP tool: ${name}`));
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
