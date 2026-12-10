/**
 * Semantic MCP server for the Amazon Forecast Service API.
 *
 * Each tool mirrors exactly one OpenAPI operation: it carries a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK
 * client, so the tool surface covers 100% of the specification.
 */
import { z } from "zod";
import {
  ForecastClient,
  OPERATION_NAMES,
  operationPath,
  type FetchLike,
  type ForecastOperation,
  type JsonValue,
  type OperationInput,
} from "./client";

export interface McpToolResult {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: Record<string, JsonValue>;
  isError?: boolean;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: ForecastOperation;
  inputSchema: z.ZodType<Record<string, unknown>>;
  handler: (input: unknown) => Promise<McpToolResult>;
}

const arn = z
  .string()
  .min(1)
  .describe("Amazon Resource Name, e.g. arn:aws:forecast:us-east-1:123456789012:dataset/mydataset");
const name = z.string().min(1).max(63).describe("Resource name, 1-63 characters");
const timestamp = z.string().describe("ISO-8601 timestamp");
const tagList = z.array(z.object({ Key: z.string(), Value: z.string() }));
const filters = z.array(z.object({ Key: z.string(), Value: z.string(), Condition: z.string() }));
const s3Config = z.object({
  Path: z.string().describe("S3 path, e.g. s3://bucket/prefix"),
  RoleArn: z.string(),
  KMSKeyArn: z.string().optional(),
});
const destination = z.object({ S3Config: s3Config });
const dataSource = z.object({ S3Config: s3Config });
const schemaAttributes = z.array(
  z.object({ AttributeName: z.string(), AttributeType: z.enum(["string", "integer", "float", "timestamp"]) }),
);
const domain = z.enum([
  "RETAIL",
  "CUSTOM",
  "INVENTORY_PLANNING",
  "EC2_CAPACITY",
  "WORK_FORCE",
  "WEB_TRAFFIC",
  "METRICS",
]);
const datasetType = z.enum(["TARGET_TIME_SERIES", "RELATED_TIME_SERIES", "ITEM_METADATA"]);
const explainabilityConfig = z.object({
  TimeSeriesGranularity: z.enum(["ALL", "SPECIFIC"]),
  TimePointGranularity: z.enum(["ALL", "SPECIFIC"]),
});

const optionalFields: z.ZodRawShape = {
  MaxResults: z.number().int().min(1).max(100).optional().describe("Pagination limit (query parameter)"),
  NextToken: z.string().optional().describe("Pagination token (query parameter)"),
  Filters: filters.optional(),
  Format: z.enum(["CSV", "PARQUET"]).optional(),
  Tags: tagList.optional(),
  ForecastTypes: z.array(z.string()).optional(),
  ForecastFrequency: z.string().optional(),
  ForecastDimensions: z.array(z.string()).optional(),
  DataFrequency: z.string().optional(),
  EncryptionConfig: z.object({ RoleArn: z.string(), KMSKeyArn: z.string() }).optional(),
  TimeZone: z.string().optional(),
  TimestampFormat: z.string().optional(),
  UseGeolocationForTimeZone: z.boolean().optional(),
  GeolocationFormat: z.string().optional(),
  ImportMode: z.enum(["FULL", "INCREMENTAL"]).optional(),
  ReferencePredictorArn: arn.optional(),
  OptimizationMetric: z.enum(["WAPE", "RMSE", "AverageWeightedQuantileLoss", "MASE", "MAPE"]).optional(),
  ExplainPredictor: z.boolean().optional(),
  EnableVisualization: z.boolean().optional(),
  StartDateTime: timestamp.optional(),
  EndDateTime: timestamp.optional(),
  PerformAutoML: z.boolean().optional(),
  PerformHPO: z.boolean().optional(),
  AlgorithmArn: arn.optional(),
  TrainingParameters: z.record(z.string(), z.string()).optional(),
  EvaluationParameters: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
  HPOConfig: z.record(z.string(), z.unknown()).optional(),
  DataConfig: z.record(z.string(), z.unknown()).optional(),
  MonitorConfig: z.record(z.string(), z.unknown()).optional(),
  TimeAlignmentBoundary: z.record(z.string(), z.string()).optional(),
  TimeSeriesSelector: z.record(z.string(), z.unknown()).optional(),
  TimeSeriesTransformations: z.array(z.record(z.string(), z.unknown())).optional(),
  TimeSeriesReplacementsDataSource: z.record(z.string(), z.unknown()).optional(),
};

const requiredFields: Record<ForecastOperation, z.ZodRawShape> = {
  CreateAutoPredictor: { PredictorName: name },
  CreateDataset: {
    DatasetName: name,
    Domain: domain,
    DatasetType: datasetType,
    Schema: z.object({ Attributes: schemaAttributes }),
  },
  CreateDatasetGroup: { DatasetGroupName: name, Domain: domain },
  CreateDatasetImportJob: { DatasetImportJobName: name, DatasetArn: arn, DataSource: dataSource },
  CreateExplainability: {
    ExplainabilityName: name,
    ResourceArn: arn,
    ExplainabilityConfig: explainabilityConfig,
  },
  CreateExplainabilityExport: {
    ExplainabilityExportName: name,
    ExplainabilityArn: arn,
    Destination: destination,
  },
  CreateForecast: { ForecastName: name, PredictorArn: arn },
  CreateForecastExportJob: { ForecastExportJobName: name, ForecastArn: arn, Destination: destination },
  CreateMonitor: { MonitorName: name, ResourceArn: arn },
  CreatePredictor: {
    PredictorName: name,
    ForecastHorizon: z.number().int().min(1).max(500),
    InputDataConfig: z.object({ DatasetGroupArn: arn }),
    FeaturizationConfig: z.object({
      ForecastFrequency: z.string(),
      ForecastDimensions: z.array(z.string()).optional(),
      Featurizations: z.array(z.record(z.string(), z.unknown())).optional(),
    }),
  },
  CreatePredictorBacktestExportJob: {
    PredictorBacktestExportJobName: name,
    PredictorArn: arn,
    Destination: destination,
  },
  CreateWhatIfAnalysis: { WhatIfAnalysisName: name, ForecastArn: arn },
  CreateWhatIfForecast: { WhatIfForecastName: name, WhatIfAnalysisArn: arn },
  CreateWhatIfForecastExport: {
    WhatIfForecastExportName: name,
    WhatIfForecastArns: z.array(arn).min(1),
    Destination: destination,
  },
  DeleteDataset: { DatasetArn: arn },
  DeleteDatasetGroup: { DatasetGroupArn: arn },
  DeleteDatasetImportJob: { DatasetImportJobArn: arn },
  DeleteExplainability: { ExplainabilityArn: arn },
  DeleteExplainabilityExport: { ExplainabilityExportArn: arn },
  DeleteForecast: { ForecastArn: arn },
  DeleteForecastExportJob: { ForecastExportJobArn: arn },
  DeleteMonitor: { MonitorArn: arn },
  DeletePredictor: { PredictorArn: arn },
  DeletePredictorBacktestExportJob: { PredictorBacktestExportJobArn: arn },
  DeleteResourceTree: { ResourceArn: arn },
  DeleteWhatIfAnalysis: { WhatIfAnalysisArn: arn },
  DeleteWhatIfForecast: { WhatIfForecastArn: arn },
  DeleteWhatIfForecastExport: { WhatIfForecastExportArn: arn },
  DescribeAutoPredictor: { PredictorArn: arn },
  DescribeDataset: { DatasetArn: arn },
  DescribeDatasetGroup: { DatasetGroupArn: arn },
  DescribeDatasetImportJob: { DatasetImportJobArn: arn },
  DescribeExplainability: { ExplainabilityArn: arn },
  DescribeExplainabilityExport: { ExplainabilityExportArn: arn },
  DescribeForecast: { ForecastArn: arn },
  DescribeForecastExportJob: { ForecastExportJobArn: arn },
  DescribeMonitor: { MonitorArn: arn },
  DescribePredictor: { PredictorArn: arn },
  DescribePredictorBacktestExportJob: { PredictorBacktestExportJobArn: arn },
  DescribeWhatIfAnalysis: { WhatIfAnalysisArn: arn },
  DescribeWhatIfForecast: { WhatIfForecastArn: arn },
  DescribeWhatIfForecastExport: { WhatIfForecastExportArn: arn },
  GetAccuracyMetrics: { PredictorArn: arn },
  ListDatasetGroups: {},
  ListDatasetImportJobs: {},
  ListDatasets: {},
  ListExplainabilities: {},
  ListExplainabilityExports: {},
  ListForecastExportJobs: {},
  ListForecasts: {},
  ListMonitorEvaluations: { MonitorArn: arn },
  ListMonitors: {},
  ListPredictorBacktestExportJobs: {},
  ListPredictors: {},
  ListTagsForResource: { ResourceArn: arn },
  ListWhatIfAnalyses: {},
  ListWhatIfForecastExports: {},
  ListWhatIfForecasts: {},
  ResumeResource: { ResourceArn: arn },
  StopResource: { ResourceArn: arn },
  TagResource: { ResourceArn: arn, Tags: tagList.min(1) },
  UntagResource: { ResourceArn: arn, TagKeys: z.array(z.string()).min(1) },
  UpdateDatasetGroup: { DatasetGroupArn: arn, DatasetArns: z.array(arn).min(1) },
};

const verbHints: Record<string, string> = {
  Create: "Create",
  Delete: "Delete",
  Describe: "Describe",
  List: "List",
  Get: "Get",
  Update: "Update",
  Resume: "Resume",
  Stop: "Stop",
  Tag: "Tag",
  Untag: "Untag",
};

const describeOperation = (operationId: ForecastOperation): string => {
  const known = Object.keys(verbHints).find((verb) => operationId.startsWith(verb));
  const verb = known ? verbHints[known] : "Call";
  const resource = known ? operationId.slice(known.length) : operationId;
  return `${verb} Amazon Forecast ${resource} by calling the ${operationId} operation.`;
};

const toBody = (input: Record<string, unknown>): {
  body: OperationInput;
  query: Record<string, string | number | undefined>;
} => {
  const body: OperationInput = {};
  const query: Record<string, string | number | undefined> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    if (key === "MaxResults" || key === "NextToken") {
      query[key] = value as string | number;
      continue;
    }
    body[key] = value as JsonValue;
  }
  return { body, query };
};

const makeTool = (client: ForecastClient, operationId: ForecastOperation): McpTool => {
  const inputSchema = z.object({ ...optionalFields, ...requiredFields[operationId] }) as z.ZodType<
    Record<string, unknown>
  >;
  const path = operationPath(operationId);
  return {
    name: `forecast_${operationId}`,
    description: describeOperation(operationId),
    method: "POST",
    path,
    operationId,
    inputSchema,
    handler: async (raw: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(raw ?? {});
      if (!parsed.success) {
        return {
          content: [{ type: "text", text: `Invalid input for ${operationId}: ${parsed.error.message}` }],
          structuredContent: { error: parsed.error.message, operationId },
          isError: true,
        };
      }
      const { body, query } = toBody(parsed.data);
      const result = await client.request(operationId, body, { query });
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
        structuredContent: result,
      };
    },
  };
};

export interface McpServerConfig {
  client?: ForecastClient;
  region?: string;
  endpoint?: string;
  headers?: Record<string, string>;
  fetch?: FetchLike;
}

export interface McpServer {
  tools: McpTool[];
  listTools: () => Array<Pick<McpTool, "name" | "description" | "inputSchema">>;
  callTool: (toolName: string, input: unknown) => Promise<McpToolResult>;
}

/** Tools for every operation in the specification, in declaration order. */
export const MCP_TOOLS: McpTool[] = (() => {
  const client = new ForecastClient();
  return OPERATION_NAMES.map((operationId) => makeTool(client, operationId));
})();

/** Creates an MCP server, optionally bound to a configured client. */
export const createMcpServer = (config: McpServerConfig = {}): McpServer => {
  const client =
    config.client ??
    new ForecastClient({
      region: config.region,
      endpoint: config.endpoint,
      headers: config.headers,
      fetch: config.fetch,
    });
  const tools = OPERATION_NAMES.map((operationId) => makeTool(client, operationId));
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    tools,
    listTools: () =>
      tools.map(({ name: toolName, description, inputSchema }) => ({ name: toolName, description, inputSchema })),
    callTool: async (toolName: string, input: unknown): Promise<McpToolResult> => {
      const tool = byName.get(toolName);
      if (!tool) {
        return {
          content: [{ type: "text", text: `Unknown tool: ${toolName}` }],
          structuredContent: { error: `Unknown tool: ${toolName}` },
          isError: true,
        };
      }
      return tool.handler(input);
    },
  };
};
