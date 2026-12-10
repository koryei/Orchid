import { z } from "zod";
import {
  ApiError,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  KinesisAnalyticsClient,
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

/** Semantic MCP server exposing every Kinesis Analytics operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-kinesisanalytics-2015-08-14-openapi";
const SERVER_VERSION = "2015-08-14";

const applicationName = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_.-]+$/, "ApplicationName must match [a-zA-Z0-9_.-]+")
  .describe("Name of the Kinesis Analytics application");

const versionId = z
  .number()
  .int()
  .min(1)
  .max(999999999)
  .describe("Current application version ID from DescribeApplication");

const record = z.record(z.unknown());
const arn = z.string().min(1).max(2048).describe("Amazon Resource Name (ARN)");
const tagKey = z.string().min(1).max(128);
const tagValue = z.string().max(256);
const tag = z.object({ Key: tagKey, Value: tagValue.optional() }).strict();

const addCloudWatchLoggingOptionSchema = z
  .object({
    ApplicationName: applicationName,
    CurrentApplicationVersionId: versionId,
    CloudWatchLoggingOption: z
      .object({ LogStreamARN: arn, RoleARN: arn })
      .strict()
      .describe("CloudWatch log stream ARN and IAM role ARN"),
  })
  .strict();

const addApplicationInputSchema = z
  .object({
    ApplicationName: applicationName,
    CurrentApplicationVersionId: versionId,
    Input: record.describe("Input configuration to add"),
  })
  .strict();

const addInputProcessingConfigurationSchema = z
  .object({
    ApplicationName: applicationName,
    CurrentApplicationVersionId: versionId,
    InputId: z.string().min(1).max(50).describe("Input configuration ID"),
    InputProcessingConfiguration: record.describe("Input processing configuration to add"),
  })
  .strict();

const addApplicationOutputSchema = z
  .object({
    ApplicationName: applicationName,
    CurrentApplicationVersionId: versionId,
    Output: record.describe("Output configuration to add"),
  })
  .strict();

const addReferenceDataSourceSchema = z
  .object({
    ApplicationName: applicationName,
    CurrentApplicationVersionId: versionId,
    ReferenceDataSource: record.describe("Reference data source configuration"),
  })
  .strict();

const createApplicationSchema = z
  .object({
    ApplicationName: applicationName,
    ApplicationDescription: z.string().max(1024).optional(),
    Inputs: z.array(record).optional(),
    Outputs: z.array(record).optional(),
    CloudWatchLoggingOptions: z.array(record).optional(),
    ApplicationCode: z.string().max(102400).optional(),
    Tags: z.array(tag).min(1).max(200).optional(),
  })
  .strict();

const deleteApplicationSchema = z
  .object({
    ApplicationName: applicationName,
    CreateTimestamp: z
      .string()
      .min(1)
      .describe("Creation timestamp of the application (ISO-8601 date-time)"),
  })
  .strict();

const deleteCloudWatchLoggingOptionSchema = z
  .object({
    ApplicationName: applicationName,
    CurrentApplicationVersionId: versionId,
    CloudWatchLoggingOptionId: z.string().min(1).max(50).describe("CloudWatch logging option ID"),
  })
  .strict();

const deleteInputProcessingConfigurationSchema = z
  .object({
    ApplicationName: applicationName,
    CurrentApplicationVersionId: versionId,
    InputId: z.string().min(1).max(50).describe("Input configuration ID"),
  })
  .strict();

const deleteApplicationOutputSchema = z
  .object({
    ApplicationName: applicationName,
    CurrentApplicationVersionId: versionId,
    OutputId: z.string().min(1).max(50).describe("Output configuration ID"),
  })
  .strict();

const deleteReferenceDataSourceSchema = z
  .object({
    ApplicationName: applicationName,
    CurrentApplicationVersionId: versionId,
    ReferenceId: z.string().min(1).max(50).describe("Reference data source ID"),
  })
  .strict();

const describeApplicationSchema = z.object({ ApplicationName: applicationName }).strict();

const discoverInputSchemaSchema = z
  .object({
    ResourceARN: arn.optional(),
    RoleARN: arn.optional(),
    InputStartingPositionConfiguration: record.optional(),
    S3Configuration: record.optional(),
    InputProcessingConfiguration: record.optional(),
  })
  .strict();

const listApplicationsSchema = z
  .object({
    Limit: z.number().int().min(1).max(50).optional().describe("Maximum number of applications to list"),
    ExclusiveStartApplicationName: applicationName.optional(),
  })
  .strict();

const listTagsForResourceSchema = z.object({ ResourceARN: arn }).strict();

const startApplicationSchema = z
  .object({
    ApplicationName: applicationName,
    InputConfigurations: z.array(record).min(1).describe("Input configurations to start consuming"),
  })
  .strict();

const stopApplicationSchema = z.object({ ApplicationName: applicationName }).strict();

const tagResourceSchema = z
  .object({
    ResourceARN: arn,
    Tags: z.array(tag).min(1).max(200),
  })
  .strict();

const untagResourceSchema = z
  .object({
    ResourceARN: arn,
    TagKeys: z.array(tagKey).min(1).max(200),
  })
  .strict();

const updateApplicationSchema = z
  .object({
    ApplicationName: applicationName,
    CurrentApplicationVersionId: versionId,
    ApplicationUpdate: record.describe("Updates to apply to the application"),
  })
  .strict();

/** Tool name for an operation: snake_case of the PascalCase operation ID. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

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
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input: ${detail}`));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function endpointPath(operationId: string): string {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found.path;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: KinesisAnalyticsClient): readonly McpTool[] {
  return [
    {
      name: toolName("AddApplicationCloudWatchLoggingOption"),
      description:
        "Adds a CloudWatch log stream to monitor configuration errors of a Kinesis Analytics application.",
      method: "POST",
      path: endpointPath("AddApplicationCloudWatchLoggingOption"),
      operationId: "AddApplicationCloudWatchLoggingOption",
      inputSchema: addCloudWatchLoggingOptionSchema,
      handler: (input) =>
        run(addCloudWatchLoggingOptionSchema, input, (parsed) =>
          client.AddApplicationCloudWatchLoggingOption(parsed)
        ),
    },
    {
      name: toolName("AddApplicationInput"),
      description: "Adds a streaming source to an existing Kinesis Analytics application.",
      method: "POST",
      path: endpointPath("AddApplicationInput"),
      operationId: "AddApplicationInput",
      inputSchema: addApplicationInputSchema,
      handler: (input) =>
        run(addApplicationInputSchema, input, (parsed) => client.AddApplicationInput(parsed)),
    },
    {
      name: toolName("AddApplicationInputProcessingConfiguration"),
      description:
        "Adds an InputProcessingConfiguration (AWS Lambda preprocessor) to an application input.",
      method: "POST",
      path: endpointPath("AddApplicationInputProcessingConfiguration"),
      operationId: "AddApplicationInputProcessingConfiguration",
      inputSchema: addInputProcessingConfigurationSchema,
      handler: (input) =>
        run(addInputProcessingConfigurationSchema, input, (parsed) =>
          client.AddApplicationInputProcessingConfiguration(parsed)
        ),
    },
    {
      name: toolName("AddApplicationOutput"),
      description: "Adds an external destination (Kinesis, Firehose or Lambda) to an application.",
      method: "POST",
      path: endpointPath("AddApplicationOutput"),
      operationId: "AddApplicationOutput",
      inputSchema: addApplicationOutputSchema,
      handler: (input) =>
        run(addApplicationOutputSchema, input, (parsed) => client.AddApplicationOutput(parsed)),
    },
    {
      name: toolName("AddApplicationReferenceDataSource"),
      description: "Adds a reference data source (an S3 object mapped to an in-application table).",
      method: "POST",
      path: endpointPath("AddApplicationReferenceDataSource"),
      operationId: "AddApplicationReferenceDataSource",
      inputSchema: addReferenceDataSourceSchema,
      handler: (input) =>
        run(addReferenceDataSourceSchema, input, (parsed) =>
          client.AddApplicationReferenceDataSource(parsed)
        ),
    },
    {
      name: toolName("CreateApplication"),
      description: "Creates a Kinesis Analytics application with optional inputs, outputs and code.",
      method: "POST",
      path: endpointPath("CreateApplication"),
      operationId: "CreateApplication",
      inputSchema: createApplicationSchema,
      handler: (input) =>
        run(createApplicationSchema, input, (parsed) => client.CreateApplication(parsed)),
    },
    {
      name: toolName("DeleteApplication"),
      description: "Deletes an application and all of its application artifacts.",
      method: "POST",
      path: endpointPath("DeleteApplication"),
      operationId: "DeleteApplication",
      inputSchema: deleteApplicationSchema,
      handler: (input) =>
        run(deleteApplicationSchema, input, (parsed) => client.DeleteApplication(parsed)),
    },
    {
      name: toolName("DeleteApplicationCloudWatchLoggingOption"),
      description: "Deletes a CloudWatch log stream from an application configuration.",
      method: "POST",
      path: endpointPath("DeleteApplicationCloudWatchLoggingOption"),
      operationId: "DeleteApplicationCloudWatchLoggingOption",
      inputSchema: deleteCloudWatchLoggingOptionSchema,
      handler: (input) =>
        run(deleteCloudWatchLoggingOptionSchema, input, (parsed) =>
          client.DeleteApplicationCloudWatchLoggingOption(parsed)
        ),
    },
    {
      name: toolName("DeleteApplicationInputProcessingConfiguration"),
      description: "Deletes an InputProcessingConfiguration from an application input.",
      method: "POST",
      path: endpointPath("DeleteApplicationInputProcessingConfiguration"),
      operationId: "DeleteApplicationInputProcessingConfiguration",
      inputSchema: deleteInputProcessingConfigurationSchema,
      handler: (input) =>
        run(deleteInputProcessingConfigurationSchema, input, (parsed) =>
          client.DeleteApplicationInputProcessingConfiguration(parsed)
        ),
    },
    {
      name: toolName("DeleteApplicationOutput"),
      description: "Deletes an output destination configuration from an application.",
      method: "POST",
      path: endpointPath("DeleteApplicationOutput"),
      operationId: "DeleteApplicationOutput",
      inputSchema: deleteApplicationOutputSchema,
      handler: (input) =>
        run(deleteApplicationOutputSchema, input, (parsed) => client.DeleteApplicationOutput(parsed)),
    },
    {
      name: toolName("DeleteApplicationReferenceDataSource"),
      description: "Deletes a reference data source configuration from an application.",
      method: "POST",
      path: endpointPath("DeleteApplicationReferenceDataSource"),
      operationId: "DeleteApplicationReferenceDataSource",
      inputSchema: deleteReferenceDataSourceSchema,
      handler: (input) =>
        run(deleteReferenceDataSourceSchema, input, (parsed) =>
          client.DeleteApplicationReferenceDataSource(parsed)
        ),
    },
    {
      name: toolName("DescribeApplication"),
      description: "Returns detailed information about a specific Kinesis Analytics application.",
      method: "POST",
      path: endpointPath("DescribeApplication"),
      operationId: "DescribeApplication",
      inputSchema: describeApplicationSchema,
      handler: (input) =>
        run(describeApplicationSchema, input, (parsed) => client.DescribeApplication(parsed)),
    },
    {
      name: toolName("DiscoverInputSchema"),
      description: "Infers a schema from sample records on a streaming source or S3 object.",
      method: "POST",
      path: endpointPath("DiscoverInputSchema"),
      operationId: "DiscoverInputSchema",
      inputSchema: discoverInputSchemaSchema,
      handler: (input) =>
        run(discoverInputSchemaSchema, input, (parsed) => client.DiscoverInputSchema(parsed)),
    },
    {
      name: toolName("ListApplications"),
      description: "Lists the Kinesis Analytics applications in the account, with pagination.",
      method: "POST",
      path: endpointPath("ListApplications"),
      operationId: "ListApplications",
      inputSchema: listApplicationsSchema,
      handler: (input) =>
        run(listApplicationsSchema, input, (parsed) => client.ListApplications(parsed)),
    },
    {
      name: toolName("ListTagsForResource"),
      description: "Retrieves the key-value tags assigned to an application.",
      method: "POST",
      path: endpointPath("ListTagsForResource"),
      operationId: "ListTagsForResource",
      inputSchema: listTagsForResourceSchema,
      handler: (input) =>
        run(listTagsForResourceSchema, input, (parsed) => client.ListTagsForResource(parsed)),
    },
    {
      name: toolName("StartApplication"),
      description: "Starts an application so it consumes, processes and writes its input data.",
      method: "POST",
      path: endpointPath("StartApplication"),
      operationId: "StartApplication",
      inputSchema: startApplicationSchema,
      handler: (input) =>
        run(startApplicationSchema, input, (parsed) => client.StartApplication(parsed)),
    },
    {
      name: toolName("StopApplication"),
      description: "Stops a running application from processing input data.",
      method: "POST",
      path: endpointPath("StopApplication"),
      operationId: "StopApplication",
      inputSchema: stopApplicationSchema,
      handler: (input) =>
        run(stopApplicationSchema, input, (parsed) => client.StopApplication(parsed)),
    },
    {
      name: toolName("TagResource"),
      description: "Adds one or more key-value tags to a Kinesis Analytics application.",
      method: "POST",
      path: endpointPath("TagResource"),
      operationId: "TagResource",
      inputSchema: tagResourceSchema,
      handler: (input) => run(tagResourceSchema, input, (parsed) => client.TagResource(parsed)),
    },
    {
      name: toolName("UntagResource"),
      description: "Removes one or more tags from a Kinesis Analytics application.",
      method: "POST",
      path: endpointPath("UntagResource"),
      operationId: "UntagResource",
      inputSchema: untagResourceSchema,
      handler: (input) => run(untagResourceSchema, input, (parsed) => client.UntagResource(parsed)),
    },
    {
      name: toolName("UpdateApplication"),
      description: "Updates an existing application's code, input or output configuration.",
      method: "POST",
      path: endpointPath("UpdateApplication"),
      operationId: "UpdateApplication",
      inputSchema: updateApplicationSchema,
      handler: (input) =>
        run(updateApplicationSchema, input, (parsed) => client.UpdateApplication(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KinesisAnalyticsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KinesisAnalyticsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KinesisAnalyticsClient());

/** Operations exposed as MCP tools, in OpenAPI order. */
export const MCP_OPERATION_IDS: readonly string[] = OPERATION_IDS;

export type { ClientOptions };
