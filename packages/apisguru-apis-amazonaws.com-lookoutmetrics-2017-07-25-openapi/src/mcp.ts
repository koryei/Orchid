/**
 * Semantic MCP server for the Amazon Lookout for Metrics API (2017-07-25).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client. Required request fields are enforced; additional AWS parameters are
 * forwarded unchanged.
 */
import { z } from "zod";
import { LookoutMetricsClient, type JsonObject } from "./client";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: LookoutMetricsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: LookoutMetricsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (input: z.infer<S>, client: LookoutMetricsClient) => Promise<unknown>;
}

let sharedClient: LookoutMetricsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): LookoutMetricsClient {
  if (sharedClient === null) {
    sharedClient = new LookoutMetricsClient();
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
    handler: (input: unknown, client?: LookoutMetricsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input);
      const active = client ?? getSharedClient();
      return spec.run(parsed, active);
    },
  };
}

const arnSchema = z
  .string()
  .min(20)
  .max(256)
  .regex(/^arn:([a-z\d-]+):.*:.*:.*:.+$/, "Must be a valid ARN.")
  .describe("Amazon Resource Name (ARN) of a Lookout for Metrics resource.");

const anomalyGroupIdSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(
    /^[a-z0-9]{8}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{12}$/,
    "Must be a lowercase UUID."
  )
  .describe("Identifier of an anomaly group.");

const metricNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9\-_]*/, "Must start with an alphanumeric character.")
  .describe("Name of a measure field.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(3000)
  .describe("Pagination token returned by a previous request.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return (1-100).");

const tagMapSchema = z
  .record(z.string().max(256))
  .refine((tags) => {
    const count = Object.keys(tags).length;
    return count >= 1 && count <= 50;
  }, "Tags must contain between 1 and 50 entries.")
  .describe("Map of tag key to tag value.");

const frequencySchema = z
  .enum(["P1D", "PT1H", "PT10M", "PT5M"])
  .describe("Interval at which a detector analyzes its source data.");

const aggregationFunctionSchema = z
  .enum(["AVG", "SUM"])
  .describe("Aggregation applied to the metric.");

const metricSchema = z
  .object({
    MetricName: z.string().min(1).max(63).describe("Name of the metric."),
    AggregationFunction: aggregationFunctionSchema,
    Namespace: z.string().min(1).max(255).optional().describe("Namespace for the metric."),
  })
  .passthrough()
  .describe("A calculation made by contrasting a measure and a dimension.");

const snsConfigurationSchema = z
  .object({
    RoleArn: arnSchema.describe("ARN of the IAM role that can publish to the SNS topic."),
    SnsTopicArn: arnSchema.describe("ARN of the target SNS topic."),
    SnsFormat: z.enum(["LONG_TEXT", "SHORT_TEXT", "JSON"]).optional().describe("SNS message format."),
  })
  .passthrough()
  .describe("SNS channel configuration for an alert action.");

const lambdaConfigurationSchema = z
  .object({
    RoleArn: arnSchema.describe("ARN of the IAM role allowed to invoke the function."),
    LambdaArn: arnSchema.describe("ARN of the Lambda function."),
  })
  .passthrough()
  .describe("Lambda channel configuration for an alert action.");

const actionSchema = z
  .object({
    SNSConfiguration: snsConfigurationSchema.optional(),
    LambdaConfiguration: lambdaConfigurationSchema.optional(),
  })
  .passthrough()
  .describe("Action performed when anomalies are detected.");

const alertFiltersSchema = z
  .object({
    MetricList: z
      .array(z.string().min(1).max(256))
      .min(1)
      .max(5)
      .optional()
      .describe("Measures to receive alerts for."),
    DimensionFilterList: z.array(z.unknown()).min(1).max(5).optional().describe("Dimension filters."),
  })
  .passthrough()
  .describe("Metric and dimension filters applied to an alert.");

const anomalyDetectorConfigSchema = z
  .object({
    AnomalyDetectorFrequency: frequencySchema.optional(),
  })
  .passthrough()
  .describe("Configuration of a detector.");

const timestampColumnSchema = z
  .object({
    ColumnName: z.string().min(1).max(63).optional().describe("Name of the timestamp column."),
    ColumnFormat: z.string().min(1).max(63).optional().describe("Format of the timestamp column."),
  })
  .passthrough()
  .describe("Column used to track time in a source data file.");

const metricSourceSchema = z
  .object({
    S3SourceConfig: z.record(z.unknown()).optional(),
    AppFlowConfig: z.record(z.unknown()).optional(),
    CloudWatchConfig: z.record(z.unknown()).optional(),
    RDSSourceConfig: z.record(z.unknown()).optional(),
    RedshiftSourceConfig: z.record(z.unknown()).optional(),
    AthenaSourceConfig: z.record(z.unknown()).optional(),
  })
  .passthrough()
  .describe("Source data used to generate metrics.");

const dimensionFilterSchema = z
  .object({
    Name: z.string().min(1).max(63).optional().describe("Dimension to filter on."),
    FilterList: z.array(z.unknown()).min(1).optional().describe("Filters applied to the dimension."),
  })
  .passthrough()
  .describe("Filter selecting a subset of dimension values.");

const feedbackSchema = z
  .object({
    AnomalyGroupId: anomalyGroupIdSchema.optional(),
    TimeSeriesId: z.string().min(1).max(520).optional().describe("Identifier of the metric."),
    IsAnomaly: z.boolean().optional().describe("Whether the metric is a legitimate anomaly."),
  })
  .passthrough()
  .describe("Feedback for an anomalous metric.");

const relationshipTypeSchema = z
  .enum(["CAUSE_OF_INPUT_ANOMALY_GROUP", "EFFECT_OF_INPUT_ANOMALY_GROUP"])
  .describe("Whether a measure is a potential cause or a downstream effect.");

/**
 * The spec declares `MaxResults`/`NextToken` both as string query parameters
 * and as numeric body fields, so the query aliases are lowercase here.
 */
const pageQueryFields = {
  maxResults: z
    .string()
    .optional()
    .describe("Pagination limit sent as the MaxResults query parameter."),
  nextToken: z
    .string()
    .optional()
    .describe("Pagination token sent as the NextToken query parameter."),
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "ActivateAnomalyDetector",
    description: "Activates an anomaly detector.",
    method: "POST",
    path: "/ActivateAnomalyDetector",
    inputSchema: z.object({ AnomalyDetectorArn: arnSchema }).passthrough(),
    run: (input, client) => client.activateAnomalyDetector(input),
  }),
  defineTool({
    name: "BackTestAnomalyDetector",
    description: "Runs a backtest for anomaly detection for the specified resource.",
    method: "POST",
    path: "/BackTestAnomalyDetector",
    inputSchema: z.object({ AnomalyDetectorArn: arnSchema }).passthrough(),
    run: (input, client) => client.backTestAnomalyDetector(input),
  }),
  defineTool({
    name: "CreateAlert",
    description: "Creates an alert for an anomaly detector.",
    method: "POST",
    path: "/CreateAlert",
    inputSchema: z
      .object({
        AlertName: z.string().min(1).max(63).describe("Name of the alert."),
        AlertSensitivityThreshold: z.number().int().min(0).max(100).optional(),
        AlertDescription: z.string().min(1).max(256).optional(),
        AnomalyDetectorArn: arnSchema.describe("Detector the alert is attached to."),
        Action: actionSchema,
        Tags: tagMapSchema.optional(),
        AlertFilters: alertFiltersSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => client.createAlert(input),
  }),
  defineTool({
    name: "CreateAnomalyDetector",
    description: "Creates an anomaly detector.",
    method: "POST",
    path: "/CreateAnomalyDetector",
    inputSchema: z
      .object({
        AnomalyDetectorName: z.string().min(1).max(63).describe("Name of the detector."),
        AnomalyDetectorDescription: z.string().min(1).max(256).optional(),
        AnomalyDetectorConfig: anomalyDetectorConfigSchema,
        KmsKeyArn: z.string().min(20).max(2048).optional().describe("KMS key used to encrypt data."),
        Tags: tagMapSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => client.createAnomalyDetector(input),
  }),
  defineTool({
    name: "CreateMetricSet",
    description: "Creates a dataset.",
    method: "POST",
    path: "/CreateMetricSet",
    inputSchema: z
      .object({
        AnomalyDetectorArn: arnSchema.describe("Detector that will use the dataset."),
        MetricSetName: z.string().min(1).max(63).describe("Name of the dataset."),
        MetricSetDescription: z.string().min(1).max(256).optional(),
        MetricList: z.array(metricSchema).min(1).describe("Metrics the dataset will contain."),
        Offset: z
          .number()
          .int()
          .min(0)
          .max(432000)
          .optional()
          .describe("Ingestion offset in seconds."),
        TimestampColumn: timestampColumnSchema.optional(),
        DimensionList: z.array(z.string().min(1).max(63)).min(1).optional(),
        MetricSetFrequency: frequencySchema.optional(),
        MetricSource: metricSourceSchema,
        Timezone: z.string().min(1).max(60).optional(),
        Tags: tagMapSchema.optional(),
        DimensionFilterList: z.array(dimensionFilterSchema).optional(),
      })
      .passthrough(),
    run: (input, client) => client.createMetricSet(input),
  }),
  defineTool({
    name: "DeactivateAnomalyDetector",
    description: "Deactivates an anomaly detector.",
    method: "POST",
    path: "/DeactivateAnomalyDetector",
    inputSchema: z.object({ AnomalyDetectorArn: arnSchema }).passthrough(),
    run: (input, client) => client.deactivateAnomalyDetector(input),
  }),
  defineTool({
    name: "DeleteAlert",
    description: "Deletes an alert.",
    method: "POST",
    path: "/DeleteAlert",
    inputSchema: z.object({ AlertArn: arnSchema }).passthrough(),
    run: (input, client) => client.deleteAlert(input),
  }),
  defineTool({
    name: "DeleteAnomalyDetector",
    description: "Deletes a detector together with all of its datasets and alerts.",
    method: "POST",
    path: "/DeleteAnomalyDetector",
    inputSchema: z.object({ AnomalyDetectorArn: arnSchema }).passthrough(),
    run: (input, client) => client.deleteAnomalyDetector(input),
  }),
  defineTool({
    name: "DescribeAlert",
    description: "Describes an alert.",
    method: "POST",
    path: "/DescribeAlert",
    inputSchema: z.object({ AlertArn: arnSchema }).passthrough(),
    run: (input, client) => client.describeAlert(input),
  }),
  defineTool({
    name: "DescribeAnomalyDetectionExecutions",
    description: "Returns information about the status of the specified anomaly detection jobs.",
    method: "POST",
    path: "/DescribeAnomalyDetectionExecutions",
    inputSchema: z
      .object({
        AnomalyDetectorArn: arnSchema,
        Timestamp: z.string().min(1).max(60).optional().describe("Timestamp of the detection job."),
        MaxResults: maxResultsSchema.optional(),
        NextToken: nextTokenSchema.optional(),
        ...pageQueryFields,
      })
      .passthrough(),
    run: (input, client) => {
      const { maxResults, nextToken, ...body } = input;
      return client.describeAnomalyDetectionExecutions(body, {
        MaxResults: maxResults,
        NextToken: nextToken,
      });
    },
  }),
  defineTool({
    name: "DescribeAnomalyDetector",
    description: "Describes a detector.",
    method: "POST",
    path: "/DescribeAnomalyDetector",
    inputSchema: z.object({ AnomalyDetectorArn: arnSchema }).passthrough(),
    run: (input, client) => client.describeAnomalyDetector(input),
  }),
  defineTool({
    name: "DescribeMetricSet",
    description: "Describes a dataset.",
    method: "POST",
    path: "/DescribeMetricSet",
    inputSchema: z.object({ MetricSetArn: arnSchema }).passthrough(),
    run: (input, client) => client.describeMetricSet(input),
  }),
  defineTool({
    name: "DetectMetricSetConfig",
    description: "Detects an Amazon S3 dataset's file format, interval and offset.",
    method: "POST",
    path: "/DetectMetricSetConfig",
    inputSchema: z
      .object({
        AnomalyDetectorArn: arnSchema,
        AutoDetectionMetricSource: z
          .object({ S3SourceConfig: z.record(z.unknown()).optional() })
          .passthrough()
          .describe("Source used for automatic detection."),
      })
      .passthrough(),
    run: (input, client) => client.detectMetricSetConfig(input),
  }),
  defineTool({
    name: "GetAnomalyGroup",
    description: "Returns details about a group of anomalous metrics.",
    method: "POST",
    path: "/GetAnomalyGroup",
    inputSchema: z
      .object({ AnomalyGroupId: anomalyGroupIdSchema, AnomalyDetectorArn: arnSchema })
      .passthrough(),
    run: (input, client) => client.getAnomalyGroup(input),
  }),
  defineTool({
    name: "GetDataQualityMetrics",
    description: "Returns details about the requested data quality metrics.",
    method: "POST",
    path: "/GetDataQualityMetrics",
    inputSchema: z
      .object({ AnomalyDetectorArn: arnSchema, MetricSetArn: arnSchema.optional() })
      .passthrough(),
    run: (input, client) => client.getDataQualityMetrics(input),
  }),
  defineTool({
    name: "GetFeedback",
    description: "Get feedback for an anomaly group.",
    method: "POST",
    path: "/GetFeedback",
    inputSchema: z
      .object({
        AnomalyDetectorArn: arnSchema,
        AnomalyGroupTimeSeriesFeedback: feedbackSchema,
        MaxResults: maxResultsSchema.optional(),
        NextToken: nextTokenSchema.optional(),
        ...pageQueryFields,
      })
      .passthrough(),
    run: (input, client) => {
      const { maxResults, nextToken, ...body } = input;
      return client.getFeedback(body, { MaxResults: maxResults, NextToken: nextToken });
    },
  }),
  defineTool({
    name: "GetSampleData",
    description: "Returns a selection of sample records from an Amazon S3 datasource.",
    method: "POST",
    path: "/GetSampleData",
    inputSchema: z
      .object({
        S3SourceConfig: z
          .object({
            RoleArn: arnSchema.optional(),
            TemplatedPathList: z.array(z.string().min(1).max(1024)).optional(),
            HistoricalDataPathList: z.array(z.string().min(1).max(1024)).optional(),
            FileFormatDescriptor: z.record(z.unknown()).optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough(),
    run: (input, client) => client.getSampleData(input),
  }),
  defineTool({
    name: "ListAlerts",
    description: "Lists the alerts attached to a detector.",
    method: "POST",
    path: "/ListAlerts",
    inputSchema: z
      .object({
        AnomalyDetectorArn: arnSchema.optional(),
        NextToken: nextTokenSchema.optional(),
        MaxResults: maxResultsSchema.optional(),
        ...pageQueryFields,
      })
      .passthrough(),
    run: (input, client) => {
      const { maxResults, nextToken, ...body } = input;
      return client.listAlerts(body, { MaxResults: maxResults, NextToken: nextToken });
    },
  }),
  defineTool({
    name: "ListAnomalyDetectors",
    description: "Lists the detectors in the current AWS Region.",
    method: "POST",
    path: "/ListAnomalyDetectors",
    inputSchema: z
      .object({
        MaxResults: maxResultsSchema.optional(),
        NextToken: nextTokenSchema.optional(),
        ...pageQueryFields,
      })
      .passthrough(),
    run: (input, client) => {
      const { maxResults, nextToken, ...body } = input;
      return client.listAnomalyDetectors(body, { MaxResults: maxResults, NextToken: nextToken });
    },
  }),
  defineTool({
    name: "ListAnomalyGroupRelatedMetrics",
    description: "Returns measures that are potential causes or effects of an anomaly group.",
    method: "POST",
    path: "/ListAnomalyGroupRelatedMetrics",
    inputSchema: z
      .object({
        AnomalyDetectorArn: arnSchema,
        AnomalyGroupId: anomalyGroupIdSchema,
        RelationshipTypeFilter: relationshipTypeSchema.optional(),
        MaxResults: maxResultsSchema.optional(),
        NextToken: nextTokenSchema.optional(),
        ...pageQueryFields,
      })
      .passthrough(),
    run: (input, client) => {
      const { maxResults, nextToken, ...body } = input;
      return client.listAnomalyGroupRelatedMetrics(body, {
        MaxResults: maxResults,
        NextToken: nextToken,
      });
    },
  }),
  defineTool({
    name: "ListAnomalyGroupSummaries",
    description: "Returns a list of anomaly groups.",
    method: "POST",
    path: "/ListAnomalyGroupSummaries",
    inputSchema: z
      .object({
        AnomalyDetectorArn: arnSchema,
        SensitivityThreshold: z.number().int().min(0).max(100),
        MaxResults: maxResultsSchema.optional(),
        NextToken: nextTokenSchema.optional(),
        ...pageQueryFields,
      })
      .passthrough(),
    run: (input, client) => {
      const { maxResults, nextToken, ...body } = input;
      return client.listAnomalyGroupSummaries(body, {
        MaxResults: maxResults,
        NextToken: nextToken,
      });
    },
  }),
  defineTool({
    name: "ListAnomalyGroupTimeSeries",
    description: "Gets a list of anomalous metrics for a measure in an anomaly group.",
    method: "POST",
    path: "/ListAnomalyGroupTimeSeries",
    inputSchema: z
      .object({
        AnomalyDetectorArn: arnSchema,
        AnomalyGroupId: anomalyGroupIdSchema,
        MetricName: metricNameSchema,
        MaxResults: maxResultsSchema.optional(),
        NextToken: nextTokenSchema.optional(),
        ...pageQueryFields,
      })
      .passthrough(),
    run: (input, client) => {
      const { maxResults, nextToken, ...body } = input;
      return client.listAnomalyGroupTimeSeries(body, {
        MaxResults: maxResults,
        NextToken: nextToken,
      });
    },
  }),
  defineTool({
    name: "ListMetricSets",
    description: "Lists the datasets in the current AWS Region.",
    method: "POST",
    path: "/ListMetricSets",
    inputSchema: z
      .object({
        AnomalyDetectorArn: arnSchema.optional(),
        MaxResults: maxResultsSchema.optional(),
        NextToken: nextTokenSchema.optional(),
        ...pageQueryFields,
      })
      .passthrough(),
    run: (input, client) => {
      const { maxResults, nextToken, ...body } = input;
      return client.listMetricSets(body, { MaxResults: maxResults, NextToken: nextToken });
    },
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Gets a list of tags for a detector, dataset or alert.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema.describe("ARN of the tagged resource.") }),
    run: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a detector, dataset or alert.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource to tag."),
      tags: tagMapSchema,
    }),
    run: (input, client) => client.tagResource(input.resourceArn, { Tags: input.tags }),
  }),
  defineTool({
    name: "PutFeedback",
    description: "Add feedback for an anomalous metric.",
    method: "POST",
    path: "/PutFeedback",
    inputSchema: z
      .object({
        AnomalyDetectorArn: arnSchema,
        AnomalyGroupTimeSeriesFeedback: feedbackSchema,
      })
      .passthrough(),
    run: (input, client) => client.putFeedback(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a detector, dataset or alert.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema.describe("ARN of the resource to untag."),
      tagKeys: z
        .array(z.string().min(1).max(128))
        .min(1)
        .max(50)
        .describe("Tag keys to remove; values are ignored."),
    }),
    run: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
  }),
  defineTool({
    name: "UpdateAlert",
    description: "Makes changes to an existing alert.",
    method: "POST",
    path: "/UpdateAlert",
    inputSchema: z
      .object({
        AlertArn: arnSchema,
        AlertDescription: z.string().min(1).max(256).optional(),
        AlertSensitivityThreshold: z.number().int().min(0).max(100).optional(),
        Action: actionSchema.optional(),
        AlertFilters: alertFiltersSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => client.updateAlert(input),
  }),
  defineTool({
    name: "UpdateAnomalyDetector",
    description: "Updates a detector.",
    method: "POST",
    path: "/UpdateAnomalyDetector",
    inputSchema: z
      .object({
        AnomalyDetectorArn: arnSchema,
        KmsKeyArn: z.string().min(20).max(2048).optional(),
        AnomalyDetectorDescription: z.string().min(1).max(256).optional(),
        AnomalyDetectorConfig: anomalyDetectorConfigSchema.optional(),
      })
      .passthrough(),
    run: (input, client) => client.updateAnomalyDetector(input),
  }),
  defineTool({
    name: "UpdateMetricSet",
    description: "Updates a dataset.",
    method: "POST",
    path: "/UpdateMetricSet",
    inputSchema: z
      .object({
        MetricSetArn: arnSchema,
        MetricSetDescription: z.string().min(1).max(256).optional(),
        MetricList: z.array(metricSchema).min(1).optional(),
        Offset: z.number().int().min(0).max(432000).optional(),
        TimestampColumn: timestampColumnSchema.optional(),
        DimensionList: z.array(z.string().min(1).max(63)).min(1).optional(),
        MetricSetFrequency: frequencySchema.optional(),
        MetricSource: metricSourceSchema.optional(),
        DimensionFilterList: z.array(dimensionFilterSchema).optional(),
      })
      .passthrough(),
    run: (input, client) => client.updateMetricSet(input),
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
  client?: LookoutMetricsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
