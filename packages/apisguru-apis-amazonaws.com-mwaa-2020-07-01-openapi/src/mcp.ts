/**
 * Semantic MCP server for the Amazon MWAA API (2020-07-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MwaaClient,
  type CreateEnvironmentInput,
  type JsonObject,
  type ListEnvironmentsQuery,
  type LoggingConfigurationInput,
  type MetricDatum,
  type ModuleLoggingConfigurationInput,
  type NetworkConfiguration,
  type PublishMetricsInput,
  type TagMap,
  type TagResourceInput,
  type UpdateEnvironmentInput,
  type UpdateNetworkConfigurationInput,
} from "./client";

const environmentNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z][0-9a-zA-Z-_]*$/)
  .describe("The name of the Amazon MWAA environment, e.g. MyMWAAEnvironment.");

const environmentArnSchema = z
  .string()
  .min(1)
  .max(1224)
  .regex(/^arn:aws(-[a-z]+)?:airflow:[a-z0-9-]+:\d{12}:environment\/\w+/)
  .describe(
    "The ARN of the environment, e.g. arn:aws:airflow:us-east-1:123456789012:environment/MyMWAAEnvironment."
  );

const nextTokenSchema = z
  .string()
  .max(2048)
  .describe("Pagination token returned by a previous truncated list response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(25)
  .describe("Maximum number of environments to return per page (1-25).");

const tagMapSchema = z
  .record(
    z.string().min(1).max(50).describe("A tag key."),
    z.string().min(1).max(256).describe("A tag value.")
  )
  .describe("A map of 1-50 tag keys to tag values.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128).describe("A tag key to remove."))
  .max(50)
  .describe("The tag keys to remove from the environment (at most 50).");

const weeklyMaintenanceWindowSchema = z
  .string()
  .min(1)
  .max(9)
  .regex(/(MON|TUE|WED|THU|FRI|SAT|SUN):([01]\d|2[0-3]):(00|30)/)
  .describe("Weekly maintenance start in UTC 24-hour form, e.g. TUE:03:30 (30-minute steps).");

const airflowConfigurationOptionsSchema = z
  .record(z.string(), z.string().max(65536))
  .describe("Apache Airflow configuration options as a key-value map.");

const moduleLoggingSchema = z
  .object({
    Enabled: z.boolean().describe("Whether this log type is published to CloudWatch Logs."),
    LogLevel: z
      .enum(["CRITICAL", "ERROR", "WARNING", "INFO", "DEBUG"])
      .describe("The CloudWatch log level for this log type."),
  })
  .describe("Enables a log type and defines the level to publish.");

const loggingConfigurationInputSchema = z
  .object({
    DagProcessingLogs: moduleLoggingSchema.optional(),
    SchedulerLogs: moduleLoggingSchema.optional(),
    TaskLogs: moduleLoggingSchema.optional(),
    WebserverLogs: moduleLoggingSchema.optional(),
    WorkerLogs: moduleLoggingSchema.optional(),
  })
  .describe("The Airflow log types to send to CloudWatch Logs.");

const networkConfigurationSchema = z
  .object({
    SecurityGroupIds: z
      .array(z.string().min(1).max(1024))
      .min(1)
      .max(5)
      .describe("Security group IDs attached to the environment VPC.")
      .optional(),
    SubnetIds: z
      .array(z.string().min(1).max(1024))
      .max(2)
      .describe("Subnet IDs of the environment VPC.")
      .optional(),
  })
  .describe("The VPC networking components used by the environment.");

const updateNetworkConfigurationSchema = z
  .object({
    SecurityGroupIds: z
      .array(z.string().min(1).max(1024))
      .min(1)
      .max(5)
      .describe("Security group IDs attached to the same VPC as the subnets."),
  })
  .describe("The VPC networking components replaced by UpdateEnvironment.");

const webserverAccessModeSchema = z
  .enum(["PRIVATE_ONLY", "PUBLIC_ONLY"])
  .describe("The Airflow web server access mode.");

const dimensionSchema = z
  .object({
    Name: z.string().describe("The dimension name."),
    Value: z.string().describe("The dimension value."),
  })
  .describe("One CloudWatch metric dimension.");

const statisticSetSchema = z
  .object({
    Maximum: z.number().describe("The maximum value of the sample set.").optional(),
    Minimum: z.number().describe("The minimum value of the sample set.").optional(),
    SampleCount: z.number().int().describe("The number of samples used.").optional(),
    Sum: z.number().describe("The sum of values for the sample set.").optional(),
  })
  .describe("Statistical values describing a metric.");

const metricDatumSchema = z
  .object({
    MetricName: z.string().describe("The name of the metric."),
    Timestamp: z.string().describe("The time the metric data was received (ISO-8601)."),
    Dimensions: z.array(dimensionSchema).describe("The dimensions of the metric.").optional(),
    StatisticValues: statisticSetSchema.describe("The statistical values of the metric.").optional(),
    Unit: z
      .enum([
        "Seconds",
        "Microseconds",
        "Milliseconds",
        "Bytes",
        "Kilobytes",
        "Megabytes",
        "Gigabytes",
        "Terabytes",
        "Bits",
        "Kilobits",
        "Megabits",
        "Gigabits",
        "Terabits",
        "Percent",
        "Count",
        "Bytes/Second",
        "Kilobytes/Second",
        "Megabytes/Second",
        "Gigabytes/Second",
        "Terabytes/Second",
        "Bits/Second",
        "Kilobits/Second",
        "Megabits/Second",
        "Gigabits/Second",
        "Terabits/Second",
        "Count/Second",
        "None",
      ])
      .describe("The unit used to store the metric.")
      .optional(),
    Value: z.number().describe("The value for the metric.").optional(),
  })
  .describe("One metric datum published to CloudWatch.");

/** Field set shared by CreateEnvironment and UpdateEnvironment bodies. */
const environmentFields = {
  AirflowConfigurationOptions: airflowConfigurationOptionsSchema.optional(),
  AirflowVersion: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[0-9a-z.]+$/)
    .describe("The Apache Airflow version, e.g. 2.5.1.")
    .optional(),
  DagS3Path: z
    .string()
    .min(1)
    .max(1024)
    .describe("The relative path to the DAGs folder in your S3 bucket, e.g. dags.")
    .optional(),
  EnvironmentClass: z
    .string()
    .min(1)
    .max(1024)
    .describe("The environment class, e.g. mw1.small, mw1.medium or mw1.large.")
    .optional(),
  ExecutionRoleArn: z
    .string()
    .min(1)
    .max(1224)
    .describe("The ARN of the execution role that grants MWAA access to AWS resources.")
    .optional(),
  LoggingConfiguration: loggingConfigurationInputSchema.optional(),
  MaxWorkers: z.number().int().min(1).describe("The maximum number of workers.").optional(),
  MinWorkers: z.number().int().min(1).describe("The minimum number of workers.").optional(),
  PluginsS3ObjectVersion: z
    .string()
    .min(1)
    .max(1024)
    .describe("The version of the plugins.zip file in S3.")
    .optional(),
  PluginsS3Path: z
    .string()
    .min(1)
    .max(1024)
    .describe("The relative path to plugins.zip in S3.")
    .optional(),
  RequirementsS3ObjectVersion: z
    .string()
    .min(1)
    .max(1024)
    .describe("The version of requirements.txt in S3.")
    .optional(),
  RequirementsS3Path: z
    .string()
    .min(1)
    .max(1024)
    .describe("The relative path to requirements.txt in S3.")
    .optional(),
  Schedulers: z
    .number()
    .int()
    .max(5)
    .describe("The number of Airflow schedulers (2-5 on Airflow v2, 1 on v1).")
    .optional(),
  StartupScriptS3ObjectVersion: z
    .string()
    .min(1)
    .max(1024)
    .describe("The version of the startup shell script in S3.")
    .optional(),
  StartupScriptS3Path: z
    .string()
    .min(1)
    .max(1024)
    .describe("The relative path to the startup shell script in S3.")
    .optional(),
  WebserverAccessMode: webserverAccessModeSchema.optional(),
  WeeklyMaintenanceWindowStart: weeklyMaintenanceWindowSchema.optional(),
};

const kmsKeySchema = z
  .string()
  .min(1)
  .max(1224)
  .describe("The KMS key id, ARN or alias used to encrypt environment data.");

const sourceBucketArnSchema = z
  .string()
  .min(1)
  .max(1224)
  .regex(/^arn:aws(-[a-z]+)?:s3:::[a-z0-9.\-]+$/)
  .describe("The ARN of the S3 bucket holding DAG code, e.g. arn:aws:s3:::my-airflow-bucket.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: MwaaClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MwaaClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MwaaClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: MwaaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MwaaClient {
  if (sharedClient === null) {
    sharedClient = new MwaaClient();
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
    handler: (input: unknown, client?: MwaaClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const environmentPath = "/environments/{Name}";
const tagsPath = "/tags/{ResourceArn}";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateCliToken",
    description: "Creates a CLI token for the Apache Airflow CLI of an environment.",
    method: "POST",
    path: "/clitoken/{Name}",
    inputSchema: z.object({ Name: environmentNameSchema }),
    handler: (input, client) => client.createCliToken(input.Name),
  }),
  defineTool({
    name: "CreateEnvironment",
    description: "Creates an Amazon Managed Workflows for Apache Airflow (MWAA) environment.",
    method: "PUT",
    path: environmentPath,
    inputSchema: z.object({
      Name: environmentNameSchema,
      DagS3Path: z
        .string()
        .min(1)
        .max(1024)
        .describe("The relative path to the DAGs folder in your S3 bucket, e.g. dags."),
      ExecutionRoleArn: z
        .string()
        .min(1)
        .max(1224)
        .describe("The ARN of the execution role that grants MWAA access to AWS resources."),
      NetworkConfiguration: networkConfigurationSchema,
      SourceBucketArn: sourceBucketArnSchema,
      AirflowConfigurationOptions: airflowConfigurationOptionsSchema.optional(),
      AirflowVersion: environmentFields.AirflowVersion,
      EnvironmentClass: environmentFields.EnvironmentClass,
      KmsKey: kmsKeySchema.optional(),
      LoggingConfiguration: loggingConfigurationInputSchema.optional(),
      MaxWorkers: environmentFields.MaxWorkers,
      MinWorkers: environmentFields.MinWorkers,
      PluginsS3ObjectVersion: environmentFields.PluginsS3ObjectVersion,
      PluginsS3Path: environmentFields.PluginsS3Path,
      RequirementsS3ObjectVersion: environmentFields.RequirementsS3ObjectVersion,
      RequirementsS3Path: environmentFields.RequirementsS3Path,
      Schedulers: environmentFields.Schedulers,
      StartupScriptS3ObjectVersion: environmentFields.StartupScriptS3ObjectVersion,
      StartupScriptS3Path: environmentFields.StartupScriptS3Path,
      Tags: tagMapSchema.optional(),
      WebserverAccessMode: webserverAccessModeSchema.optional(),
      WeeklyMaintenanceWindowStart: weeklyMaintenanceWindowSchema.optional(),
    }),
    handler: (input, client) => {
      const logConfig = input.LoggingConfiguration;
      const network: NetworkConfiguration = {};
      if (input.NetworkConfiguration.SecurityGroupIds !== undefined) {
        network.SecurityGroupIds = input.NetworkConfiguration.SecurityGroupIds;
      }
      if (input.NetworkConfiguration.SubnetIds !== undefined) {
        network.SubnetIds = input.NetworkConfiguration.SubnetIds;
      }
      const body: CreateEnvironmentInput = {
        DagS3Path: input.DagS3Path,
        ExecutionRoleArn: input.ExecutionRoleArn,
        NetworkConfiguration: network,
        SourceBucketArn: input.SourceBucketArn,
      };
      if (input.AirflowConfigurationOptions !== undefined) {
        body.AirflowConfigurationOptions = input.AirflowConfigurationOptions;
      }
      if (input.AirflowVersion !== undefined) {
        body.AirflowVersion = input.AirflowVersion;
      }
      if (input.EnvironmentClass !== undefined) {
        body.EnvironmentClass = input.EnvironmentClass;
      }
      if (input.KmsKey !== undefined) {
        body.KmsKey = input.KmsKey;
      }
      if (logConfig !== undefined) {
        body.LoggingConfiguration = logConfig as LoggingConfigurationInput;
      }
      if (input.MaxWorkers !== undefined) {
        body.MaxWorkers = input.MaxWorkers;
      }
      if (input.MinWorkers !== undefined) {
        body.MinWorkers = input.MinWorkers;
      }
      if (input.PluginsS3ObjectVersion !== undefined) {
        body.PluginsS3ObjectVersion = input.PluginsS3ObjectVersion;
      }
      if (input.PluginsS3Path !== undefined) {
        body.PluginsS3Path = input.PluginsS3Path;
      }
      if (input.RequirementsS3ObjectVersion !== undefined) {
        body.RequirementsS3ObjectVersion = input.RequirementsS3ObjectVersion;
      }
      if (input.RequirementsS3Path !== undefined) {
        body.RequirementsS3Path = input.RequirementsS3Path;
      }
      if (input.Schedulers !== undefined) {
        body.Schedulers = input.Schedulers;
      }
      if (input.StartupScriptS3ObjectVersion !== undefined) {
        body.StartupScriptS3ObjectVersion = input.StartupScriptS3ObjectVersion;
      }
      if (input.StartupScriptS3Path !== undefined) {
        body.StartupScriptS3Path = input.StartupScriptS3Path;
      }
      if (input.Tags !== undefined) {
        body.Tags = input.Tags;
      }
      if (input.WebserverAccessMode !== undefined) {
        body.WebserverAccessMode = input.WebserverAccessMode;
      }
      if (input.WeeklyMaintenanceWindowStart !== undefined) {
        body.WeeklyMaintenanceWindowStart = input.WeeklyMaintenanceWindowStart;
      }
      return client.createEnvironment(input.Name, body);
    },
  }),
  defineTool({
    name: "DeleteEnvironment",
    description: "Deletes an Amazon Managed Workflows for Apache Airflow (MWAA) environment.",
    method: "DELETE",
    path: environmentPath,
    inputSchema: z.object({ Name: environmentNameSchema }),
    handler: (input, client) => client.deleteEnvironment(input.Name),
  }),
  defineTool({
    name: "GetEnvironment",
    description: "Describes an Amazon Managed Workflows for Apache Airflow (MWAA) environment.",
    method: "GET",
    path: environmentPath,
    inputSchema: z.object({ Name: environmentNameSchema }),
    handler: (input, client) => client.getEnvironment(input.Name),
  }),
  defineTool({
    name: "UpdateEnvironment",
    description: "Updates an Amazon Managed Workflows for Apache Airflow (MWAA) environment.",
    method: "PATCH",
    path: environmentPath,
    inputSchema: z.object({
      Name: environmentNameSchema,
      AirflowConfigurationOptions: airflowConfigurationOptionsSchema.optional(),
      AirflowVersion: environmentFields.AirflowVersion,
      DagS3Path: environmentFields.DagS3Path,
      EnvironmentClass: environmentFields.EnvironmentClass,
      ExecutionRoleArn: environmentFields.ExecutionRoleArn,
      LoggingConfiguration: loggingConfigurationInputSchema.optional(),
      MaxWorkers: environmentFields.MaxWorkers,
      MinWorkers: environmentFields.MinWorkers,
      NetworkConfiguration: updateNetworkConfigurationSchema.optional(),
      PluginsS3ObjectVersion: environmentFields.PluginsS3ObjectVersion,
      PluginsS3Path: environmentFields.PluginsS3Path,
      RequirementsS3ObjectVersion: environmentFields.RequirementsS3ObjectVersion,
      RequirementsS3Path: environmentFields.RequirementsS3Path,
      Schedulers: environmentFields.Schedulers,
      SourceBucketArn: sourceBucketArnSchema.optional(),
      StartupScriptS3ObjectVersion: environmentFields.StartupScriptS3ObjectVersion,
      StartupScriptS3Path: environmentFields.StartupScriptS3Path,
      WebserverAccessMode: webserverAccessModeSchema.optional(),
      WeeklyMaintenanceWindowStart: weeklyMaintenanceWindowSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateEnvironmentInput = {};
      if (input.AirflowConfigurationOptions !== undefined) {
        body.AirflowConfigurationOptions = input.AirflowConfigurationOptions;
      }
      if (input.AirflowVersion !== undefined) {
        body.AirflowVersion = input.AirflowVersion;
      }
      if (input.DagS3Path !== undefined) {
        body.DagS3Path = input.DagS3Path;
      }
      if (input.EnvironmentClass !== undefined) {
        body.EnvironmentClass = input.EnvironmentClass;
      }
      if (input.ExecutionRoleArn !== undefined) {
        body.ExecutionRoleArn = input.ExecutionRoleArn;
      }
      if (input.LoggingConfiguration !== undefined) {
        body.LoggingConfiguration = input.LoggingConfiguration;
      }
      if (input.MaxWorkers !== undefined) {
        body.MaxWorkers = input.MaxWorkers;
      }
      if (input.MinWorkers !== undefined) {
        body.MinWorkers = input.MinWorkers;
      }
      if (input.NetworkConfiguration !== undefined) {
        const network: UpdateNetworkConfigurationInput = {
          SecurityGroupIds: input.NetworkConfiguration.SecurityGroupIds,
        };
        body.NetworkConfiguration = network;
      }
      if (input.PluginsS3ObjectVersion !== undefined) {
        body.PluginsS3ObjectVersion = input.PluginsS3ObjectVersion;
      }
      if (input.PluginsS3Path !== undefined) {
        body.PluginsS3Path = input.PluginsS3Path;
      }
      if (input.RequirementsS3ObjectVersion !== undefined) {
        body.RequirementsS3ObjectVersion = input.RequirementsS3ObjectVersion;
      }
      if (input.RequirementsS3Path !== undefined) {
        body.RequirementsS3Path = input.RequirementsS3Path;
      }
      if (input.Schedulers !== undefined) {
        body.Schedulers = input.Schedulers;
      }
      if (input.SourceBucketArn !== undefined) {
        body.SourceBucketArn = input.SourceBucketArn;
      }
      if (input.StartupScriptS3ObjectVersion !== undefined) {
        body.StartupScriptS3ObjectVersion = input.StartupScriptS3ObjectVersion;
      }
      if (input.StartupScriptS3Path !== undefined) {
        body.StartupScriptS3Path = input.StartupScriptS3Path;
      }
      if (input.WebserverAccessMode !== undefined) {
        body.WebserverAccessMode = input.WebserverAccessMode;
      }
      if (input.WeeklyMaintenanceWindowStart !== undefined) {
        body.WeeklyMaintenanceWindowStart = input.WeeklyMaintenanceWindowStart;
      }
      return client.updateEnvironment(input.Name, body);
    },
  }),
  defineTool({
    name: "CreateWebLoginToken",
    description: "Creates a web login token for the Apache Airflow web UI of an environment.",
    method: "POST",
    path: "/webtoken/{Name}",
    inputSchema: z.object({ Name: environmentNameSchema }),
    handler: (input, client) => client.createWebLoginToken(input.Name),
  }),
  defineTool({
    name: "ListEnvironments",
    description: "Lists the Amazon Managed Workflows for Apache Airflow (MWAA) environments.",
    method: "GET",
    path: "/environments",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const query: ListEnvironmentsQuery = {};
      if (input.MaxResults !== undefined) {
        query.MaxResults = input.MaxResults;
      }
      if (input.NextToken !== undefined) {
        query.NextToken = input.NextToken;
      }
      return client.listEnvironments(query);
    },
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tag pairs associated to an Amazon MWAA environment.",
    method: "GET",
    path: tagsPath,
    inputSchema: z.object({ ResourceArn: environmentArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.ResourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates tag pairs to an Amazon MWAA environment.",
    method: "POST",
    path: tagsPath,
    inputSchema: z.object({ ResourceArn: environmentArnSchema, Tags: tagMapSchema }),
    handler: (input, client) => {
      const body: TagResourceInput = { Tags: input.Tags as TagMap };
      return client.tagResource(input.ResourceArn, body);
    },
  }),
  defineTool({
    name: "PublishMetrics",
    description: "Publishes environment health metrics to Amazon CloudWatch.",
    method: "POST",
    path: "/metrics/environments/{EnvironmentName}",
    inputSchema: z.object({
      EnvironmentName: environmentNameSchema,
      MetricData: z
        .array(metricDatumSchema)
        .describe("The metric data to publish to CloudWatch."),
    }),
    handler: (input, client) => {
      const body: PublishMetricsInput = { MetricData: input.MetricData as MetricDatum[] };
      return client.publishMetrics(input.EnvironmentName, body);
    },
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tag pairs from an Amazon MWAA environment.",
    method: "DELETE",
    path: `${tagsPath}#tagKeys`,
    inputSchema: z.object({ ResourceArn: environmentArnSchema, tagKeys: tagKeysSchema }),
    handler: (input, client) => client.untagResource(input.ResourceArn, input.tagKeys),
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
  client?: MwaaClient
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
