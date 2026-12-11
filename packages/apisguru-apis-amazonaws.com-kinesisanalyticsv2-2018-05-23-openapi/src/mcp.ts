/**
 * Semantic MCP server for the Amazon Kinesis Analytics API
 * (kinesisanalyticsv2, 2018-05-23).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  KinesisAnalyticsClient,
  operationPath,
  type JsonObject,
  type RuntimeEnvironment,
} from "./client";
import {
  MAX_DEPTH,
  MAX_PAYLOAD_BYTES,
  UnsafeInputError,
  assertNoUnsafeKeys,
  redact,
} from "./guard";

const applicationName = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("The Kinesis Data Analytics application name.");

const applicationVersionId = z
  .number()
  .int()
  .min(1)
  .max(999999999)
  .describe("The application version ID, obtained from DescribeApplication.");

const conditionalToken = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9+/=_-]+$/)
  .describe("Strong-concurrency token returned by DescribeApplication.");

const configId = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("A configuration identifier: input, output, reference, VPC or log option ID.");

const resourceArn = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:/)
  .describe("The ARN of the Kinesis Data Analytics application.");

const roleArn = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:/)
  .describe("The IAM service execution role ARN assumed by the application.");

const timestamp = z
  .string()
  .min(1)
  .max(64)
  .describe("An RFC 3339 timestamp, for example 2024-01-01T00:00:00Z.");

const nextToken = z
  .string()
  .min(1)
  .max(512)
  .describe("Pagination token returned by a previous truncated response.");

const pageLimit = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("The maximum number of results to return, 1-50.");

const snapshotName = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9_.-]+$/)
  .describe("The application snapshot identifier.");

const tagList = z
  .array(
    z
      .object({
        Key: z.string().min(1).max(128).describe("The tag key."),
        Value: z.string().max(256).describe("The optional tag value.").optional(),
      })
      .strict()
  )
  .min(1)
  .max(200)
  .describe("Key-value tags to assign to the application.");

const tagKeys = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(200)
  .describe("The tag keys to remove from the application.");

/**
 * Bounded structural pre-scan for free-form configuration values.
 *
 * Runs iteratively (never recursively) before Zod sees the value, so a hostile
 * payload with thousands of nesting levels or prototype-pollution keys is
 * refused without risking a stack overflow, and without Zod walking it first.
 */
function assertBoundedStructure(value: unknown): void {
  assertNoUnsafeKeys(value);
  let nodes = 0;
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  while (stack.length > 0) {
    const next = stack.pop();
    if (next === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_BYTES || next.depth > MAX_DEPTH) {
      throw new UnsafeInputError("nested configuration is too large or too deeply nested");
    }
    if (next.value === null || typeof next.value !== "object") {
      continue;
    }
    for (const child of Object.values(next.value as Record<string, unknown>)) {
      stack.push({ value: child, depth: next.depth + 1 });
    }
  }
}

/**
 * Free-form nested configuration.
 *
 * The raw value is inspected before any parsing, because Zod's record parser
 * would silently drop an own `__proto__` key while copying. Prototype-pollution
 * keys and excessive nesting are therefore refused at the schema boundary.
 */
const nestedConfig = z
  .unknown()
  .superRefine((value, ctx) => {
    try {
      assertBoundedStructure(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "unsafe nested configuration",
      });
    }
  })
  .pipe(z.record(z.string(), z.unknown()))
  .describe("A nested JSON configuration object as documented by the Kinesis Analytics API.");

const runtimeEnvironment = z
  .enum([
    "SQL-1_0",
    "FLINK-1_6",
    "FLINK-1_8",
    "ZEPPELIN-FLINK-1_0",
    "FLINK-1_11",
    "FLINK-1_13",
    "ZEPPELIN-FLINK-2_0",
    "FLINK-1_15",
    "ZEPPELIN-FLINK-3_0",
  ])
  .describe("The runtime environment of the application.");

const applicationMode = z
  .enum(["STREAMING", "INTERACTIVE"])
  .describe("STREAMING for Flink applications, INTERACTIVE for Studio notebooks.");

const urlType = z
  .enum(["FLINK_DASHBOARD_URL", "ZEPPELIN_UI_URL"])
  .describe("The extension URL type to create.");

const cloudWatchLoggingOption = z
  .object({ LogStreamARN: z.string().min(1).max(2048).describe("The CloudWatch log stream ARN.") })
  .strict()
  .describe("The CloudWatch log stream that monitors application configuration errors.");

const inputProcessingConfiguration = z
  .object({
    InputLambdaProcessor: z
      .object({ ResourceARN: z.string().min(1).max(2048).describe("The Lambda ARN.") })
      .strict()
      .describe("The Lambda function that preprocesses records."),
  })
  .strict()
  .describe("The input processor applied before the application code runs.");

const input = z
  .object({
    NamePrefix: z.string().min(1).max(32).describe("Prefix of the in-application stream names."),
    InputSchema: nestedConfig.describe("Format of the streaming source records and column mapping."),
    InputProcessingConfiguration: inputProcessingConfiguration.optional(),
    KinesisStreamsInput: nestedConfig.optional().describe("A Kinesis data stream source."),
    KinesisFirehoseInput: nestedConfig.optional().describe("A Kinesis Data Firehose source."),
    InputParallelism: nestedConfig.optional().describe("Number of in-application streams to create."),
  })
  .strict()
  .describe("The streaming source and its in-application stream mapping.");

const output = z
  .object({
    Name: z.string().min(1).max(32).describe("The in-application stream name."),
    DestinationSchema: nestedConfig.describe("The data format written to the destination."),
    KinesisStreamsOutput: nestedConfig.optional(),
    KinesisFirehoseOutput: nestedConfig.optional(),
    LambdaOutput: nestedConfig.optional(),
  })
  .strict()
  .describe("An output configuration: in-application stream plus destination.");

const referenceDataSource = z
  .object({
    TableName: z.string().min(1).max(32).describe("The in-application table to create."),
    ReferenceSchema: nestedConfig.describe("How S3 reference data maps to table columns."),
    S3ReferenceDataSource: nestedConfig.optional(),
  })
  .strict()
  .describe("A reference data source backed by an Amazon S3 object.");

const vpcConfiguration = z
  .object({
    SubnetIds: z.array(z.string().min(1)).min(1).max(16).describe("The subnet IDs."),
    SecurityGroupIds: z.array(z.string().min(1)).min(1).max(5).describe("The security group IDs."),
  })
  .strict()
  .describe("The VPC parameters used by the application.");

const maintenanceConfigurationUpdate = z
  .object({
    ApplicationMaintenanceWindowStartTimeUpdate: z
      .string()
      .max(5)
      .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/)
      .describe("The new maintenance window start time in hh:mm."),
  })
  .strict()
  .describe("The maintenance configuration update to apply.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: KinesisAnalyticsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: KinesisAnalyticsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly operationId: string;
  readonly description: string;
  readonly inputSchema: S;
  readonly run: (input: z.infer<S>, client: KinesisAnalyticsClient) => Promise<unknown>;
}

let sharedClient: KinesisAnalyticsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): KinesisAnalyticsClient {
  if (sharedClient === null) {
    sharedClient = new KinesisAnalyticsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.operationId,
    description: spec.description,
    method: "POST",
    path: operationPath(spec.operationId),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: KinesisAnalyticsClient): Promise<unknown> => {
      assertBoundedStructure(input);
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.run(parsed, active).catch((error: unknown) => {
        throw new UnsafeInputError(
          redact(error instanceof Error ? error.message : "tool execution failed")
        );
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    operationId: "AddApplicationCloudWatchLoggingOption",
    description: "Adds a CloudWatch log stream to monitor application configuration errors.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CloudWatchLoggingOption: cloudWatchLoggingOption,
        CurrentApplicationVersionId: applicationVersionId.optional(),
        ConditionalToken: conditionalToken.optional(),
      })
      .strict(),
    run: (input, client) => client.addApplicationCloudWatchLoggingOption(input),
  }),
  defineTool({
    operationId: "AddApplicationInput",
    description: "Adds a streaming source to a SQL-based Kinesis Data Analytics application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CurrentApplicationVersionId: applicationVersionId,
        Input: input,
      })
      .strict(),
    run: (input, client) => client.addApplicationInput(input),
  }),
  defineTool({
    operationId: "AddApplicationInputProcessingConfiguration",
    description: "Adds an input processing configuration to a SQL-based application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CurrentApplicationVersionId: applicationVersionId,
        InputId: configId,
        InputProcessingConfiguration: inputProcessingConfiguration,
      })
      .strict(),
    run: (input, client) => client.addApplicationInputProcessingConfiguration(input),
  }),
  defineTool({
    operationId: "AddApplicationOutput",
    description: "Adds an external destination to a SQL-based Kinesis Data Analytics application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CurrentApplicationVersionId: applicationVersionId,
        Output: output,
      })
      .strict(),
    run: (input, client) => client.addApplicationOutput(input),
  }),
  defineTool({
    operationId: "AddApplicationReferenceDataSource",
    description: "Adds a reference data source to an existing SQL-based application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CurrentApplicationVersionId: applicationVersionId,
        ReferenceDataSource: referenceDataSource,
      })
      .strict(),
    run: (input, client) => client.addApplicationReferenceDataSource(input),
  }),
  defineTool({
    operationId: "AddApplicationVpcConfiguration",
    description: "Adds a Virtual Private Cloud configuration to the application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        VpcConfiguration: vpcConfiguration,
        CurrentApplicationVersionId: applicationVersionId.optional(),
        ConditionalToken: conditionalToken.optional(),
      })
      .strict(),
    run: (input, client) => client.addApplicationVpcConfiguration(input),
  }),
  defineTool({
    operationId: "CreateApplication",
    description: "Creates a Kinesis Data Analytics application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        RuntimeEnvironment: runtimeEnvironment,
        ServiceExecutionRole: roleArn,
        ApplicationDescription: z
          .string()
          .max(1024)
          .describe("A summary description of the application.")
          .optional(),
        ApplicationConfiguration: nestedConfig.optional(),
        CloudWatchLoggingOptions: z.array(cloudWatchLoggingOption).optional(),
        Tags: tagList.optional(),
        ApplicationMode: applicationMode.optional(),
      })
      .strict(),
    run: (input, client) => client.createApplication(input),
  }),
  defineTool({
    operationId: "CreateApplicationPresignedUrl",
    description: "Creates a URL used to connect to an application's extension.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        UrlType: urlType,
        SessionExpirationDurationInSeconds: z
          .number()
          .int()
          .min(1800)
          .max(43200)
          .describe("How long the URL stays valid, 1800-43200 seconds.")
          .optional(),
      })
      .strict(),
    run: (input, client) => client.createApplicationPresignedUrl(input),
  }),
  defineTool({
    operationId: "CreateApplicationSnapshot",
    description: "Creates a snapshot of the application's state data.",
    inputSchema: z
      .object({ ApplicationName: applicationName, SnapshotName: snapshotName })
      .strict(),
    run: (input, client) => client.createApplicationSnapshot(input),
  }),
  defineTool({
    operationId: "DeleteApplication",
    description: "Deletes the specified application, halting execution first.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CreateTimestamp: timestamp.describe(
          "The application creation timestamp reported by DescribeApplication."
        ),
      })
      .strict(),
    run: (input, client) => client.deleteApplication(input),
  }),
  defineTool({
    operationId: "DeleteApplicationCloudWatchLoggingOption",
    description: "Deletes a CloudWatch log stream from an application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CloudWatchLoggingOptionId: configId,
        CurrentApplicationVersionId: applicationVersionId.optional(),
        ConditionalToken: conditionalToken.optional(),
      })
      .strict(),
    run: (input, client) => client.deleteApplicationCloudWatchLoggingOption(input),
  }),
  defineTool({
    operationId: "DeleteApplicationInputProcessingConfiguration",
    description: "Deletes an input processing configuration from an input.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CurrentApplicationVersionId: applicationVersionId,
        InputId: configId,
      })
      .strict(),
    run: (input, client) => client.deleteApplicationInputProcessingConfiguration(input),
  }),
  defineTool({
    operationId: "DeleteApplicationOutput",
    description: "Deletes an output destination configuration from an application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CurrentApplicationVersionId: applicationVersionId,
        OutputId: configId,
      })
      .strict(),
    run: (input, client) => client.deleteApplicationOutput(input),
  }),
  defineTool({
    operationId: "DeleteApplicationReferenceDataSource",
    description: "Deletes a reference data source configuration from an application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CurrentApplicationVersionId: applicationVersionId,
        ReferenceId: configId,
      })
      .strict(),
    run: (input, client) => client.deleteApplicationReferenceDataSource(input),
  }),
  defineTool({
    operationId: "DeleteApplicationSnapshot",
    description: "Deletes a snapshot of application state.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        SnapshotName: snapshotName,
        SnapshotCreationTimestamp: timestamp,
      })
      .strict(),
    run: (input, client) => client.deleteApplicationSnapshot(input),
  }),
  defineTool({
    operationId: "DeleteApplicationVpcConfiguration",
    description: "Removes a VPC configuration from an application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        VpcConfigurationId: configId,
        CurrentApplicationVersionId: applicationVersionId.optional(),
        ConditionalToken: conditionalToken.optional(),
      })
      .strict(),
    run: (input, client) => client.deleteApplicationVpcConfiguration(input),
  }),
  defineTool({
    operationId: "DescribeApplication",
    description: "Returns information about a specific Kinesis Data Analytics application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        IncludeAdditionalDetails: z
          .boolean()
          .describe("Include verbose details such as the job plan.")
          .optional(),
      })
      .strict(),
    run: (input, client) => client.describeApplication(input),
  }),
  defineTool({
    operationId: "DescribeApplicationSnapshot",
    description: "Returns information about a snapshot of application state data.",
    inputSchema: z
      .object({ ApplicationName: applicationName, SnapshotName: snapshotName })
      .strict(),
    run: (input, client) => client.describeApplicationSnapshot(input),
  }),
  defineTool({
    operationId: "DescribeApplicationVersion",
    description: "Describes a specified version of the application.",
    inputSchema: z
      .object({ ApplicationName: applicationName, ApplicationVersionId: applicationVersionId })
      .strict(),
    run: (input, client) => client.describeApplicationVersion(input),
  }),
  defineTool({
    operationId: "DiscoverInputSchema",
    description: "Infers a schema from sample records on a streaming source or S3 object.",
    inputSchema: z
      .object({
        ServiceExecutionRole: roleArn,
        ResourceARN: z
          .string()
          .min(1)
          .max(2048)
          .describe("The ARN of the streaming source.")
          .optional(),
        InputStartingPositionConfiguration: nestedConfig.optional(),
        S3Configuration: nestedConfig.optional(),
        InputProcessingConfiguration: inputProcessingConfiguration.optional(),
      })
      .strict(),
    run: (input, client) => client.discoverInputSchema(input),
  }),
  defineTool({
    operationId: "ListApplicationSnapshots",
    description: "Lists information about the current application snapshots.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        Limit: pageLimit.optional(),
        NextToken: nextToken.optional(),
      })
      .strict(),
    run: (input, client) => client.listApplicationSnapshots(input),
  }),
  defineTool({
    operationId: "ListApplicationVersions",
    description: "Lists all versions of the specified application, including rolled-back ones.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        Limit: pageLimit.optional(),
        NextToken: nextToken.optional(),
      })
      .strict(),
    run: (input, client) => client.listApplicationVersions(input),
  }),
  defineTool({
    operationId: "ListApplications",
    description: "Returns a list of Kinesis Data Analytics applications in the account.",
    inputSchema: z
      .object({ Limit: pageLimit.optional(), NextToken: nextToken.optional() })
      .strict(),
    run: (input, client) => client.listApplications(input),
  }),
  defineTool({
    operationId: "ListTagsForResource",
    description: "Retrieves the key-value tags assigned to the application.",
    inputSchema: z.object({ ResourceARN: resourceArn }).strict(),
    run: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    operationId: "RollbackApplication",
    description: "Reverts the application to the previous running version.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CurrentApplicationVersionId: applicationVersionId,
      })
      .strict(),
    run: (input, client) => client.rollbackApplication(input),
  }),
  defineTool({
    operationId: "StartApplication",
    description: "Starts the specified Kinesis Data Analytics application.",
    inputSchema: z
      .object({ ApplicationName: applicationName, RunConfiguration: nestedConfig.optional() })
      .strict(),
    run: (input, client) => client.startApplication(input),
  }),
  defineTool({
    operationId: "StopApplication",
    description: "Stops the application from processing data.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        Force: z
          .boolean()
          .describe("Stop without taking a snapshot, which may lose data.")
          .optional(),
      })
      .strict(),
    run: (input, client) => client.stopApplication(input),
  }),
  defineTool({
    operationId: "TagResource",
    description: "Adds one or more key-value tags to a Kinesis Data Analytics application.",
    inputSchema: z.object({ ResourceARN: resourceArn, Tags: tagList }).strict(),
    run: (input, client) => client.tagResource(input),
  }),
  defineTool({
    operationId: "UntagResource",
    description: "Removes one or more tags from a Kinesis Data Analytics application.",
    inputSchema: z.object({ ResourceARN: resourceArn, TagKeys: tagKeys }).strict(),
    run: (input, client) => client.untagResource(input),
  }),
  defineTool({
    operationId: "UpdateApplication",
    description: "Updates an existing application's code, input or output configuration.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        CurrentApplicationVersionId: applicationVersionId.optional(),
        ApplicationConfigurationUpdate: nestedConfig.optional(),
        ServiceExecutionRoleUpdate: roleArn.optional(),
        RunConfigurationUpdate: nestedConfig.optional(),
        CloudWatchLoggingOptionUpdates: z.array(nestedConfig).optional(),
        ConditionalToken: conditionalToken.optional(),
      })
      .strict(),
    run: (input, client) => client.updateApplication(input),
  }),
  defineTool({
    operationId: "UpdateApplicationMaintenanceConfiguration",
    description: "Updates the maintenance configuration of the application.",
    inputSchema: z
      .object({
        ApplicationName: applicationName,
        ApplicationMaintenanceConfigurationUpdate: maintenanceConfigurationUpdate,
      })
      .strict(),
    run: (input, client) => client.updateApplicationMaintenanceConfiguration(input),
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
  client?: KinesisAnalyticsClient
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

/** The runtime environments understood by the service. */
export const RUNTIME_ENVIRONMENTS: readonly RuntimeEnvironment[] = [
  "SQL-1_0",
  "FLINK-1_6",
  "FLINK-1_8",
  "ZEPPELIN-FLINK-1_0",
  "FLINK-1_11",
  "FLINK-1_13",
  "ZEPPELIN-FLINK-2_0",
  "FLINK-1_15",
  "ZEPPELIN-FLINK-3_0",
];
