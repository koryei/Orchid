/**
 * Semantic MCP server for Amazon Fraud Detector (2019-11-15).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a typed Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import {
  FraudDetectorClient,
  TARGET_PREFIX,
  type ApiResult,
  type JsonObject,
  type OperationId,
} from "./client";
import { toQueryParams } from "./mcp.patch";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: FraudDetectorClient) => Promise<unknown>;
}

const str = z.string();
const strList = z.array(z.string());
const num = z.number().int();
const bool = z.boolean();
const map = z.record(z.string(), z.string());
const tags = z.array(z.object({ key: str.optional(), value: str.optional() }));
const entities = z.array(z.object({ entityType: str, entityId: str }));
const rule = z.object({ detectorId: str, ruleId: str, ruleVersion: str });
const ruleList = z.array(rule);
const modelVersions = z.array(
  z.object({ modelId: str, modelType: str, modelVersionNumber: str, arn: str.optional() })
);
const trainingDataSchema = z.object({
  modelVariables: strList,
  labelSchema: z
    .object({
      labelMapper: z.record(z.string(), strList).optional(),
      unlabeledEventsTreatment: str.optional(),
    })
    .optional(),
});
const externalEventsDetail = z.object({ dataLocation: str, dataAccessRoleArn: str });
const ingestedEventsDetail = z.object({
  ingestedEventsTimeWindow: z.object({ startTime: str, endTime: str }),
});
const variableEntries = z.array(
  z.object({
    name: str.optional(),
    dataType: str.optional(),
    dataSource: str.optional(),
    defaultValue: str.optional(),
    description: str.optional(),
    variableType: str.optional(),
  })
);
const filterCondition = z.object({ value: str.optional() });
const predictionTimeRange = z.object({ startTime: str, endTime: str });
const modelInputConfiguration = z.object({
  eventTypeName: str.optional(),
  format: str.optional(),
  useEventVariables: bool,
  jsonInputTemplate: str.optional(),
  csvInputTemplate: str.optional(),
});
const modelOutputConfiguration = z.object({
  format: str,
  jsonKeyToVariableMap: map.optional(),
  csvIndexToVariableMap: map.optional(),
});
const eventOrchestration = z.object({ eventBridgeEnabled: bool });
const dataBlobMap = z.record(
  z.string(),
  z.object({ byteBuffer: str.optional(), contentType: str.optional() })
);

/** Reusable field schemas referenced by the operation table by name. */
const KINDS: Readonly<Record<string, z.ZodTypeAny>> = {
  str,
  strList,
  num,
  bool,
  map,
  tags,
  entities,
  rule,
  ruleList,
  modelVersions,
  trainingDataSchema,
  externalEventsDetail,
  ingestedEventsDetail,
  variableEntries,
  filterCondition,
  predictionTimeRange,
  modelInputConfiguration,
  modelOutputConfiguration,
  eventOrchestration,
  dataBlobMap,
};

interface OperationSpec {
  readonly id: OperationId;
  readonly summary: string;
  readonly fields: readonly string[];
}

const OPERATIONS: readonly OperationSpec[] = [
  {
    id: "BatchCreateVariable",
    summary: "Creates a batch of variables.",
    fields: ["variableEntries:variableEntries", "tags?:tags"],
  },
  {
    id: "BatchGetVariable",
    summary: "Gets a batch of variables by name.",
    fields: ["names:strList"],
  },
  {
    id: "CancelBatchImportJob",
    summary: "Cancels an in-progress batch import job.",
    fields: ["jobId:str"],
  },
  {
    id: "CancelBatchPredictionJob",
    summary: "Cancels the specified batch prediction job.",
    fields: ["jobId:str"],
  },
  {
    id: "CreateBatchImportJob",
    summary: "Creates a batch import job from an S3 input to an S3 output.",
    fields: [
      "jobId:str",
      "inputPath:str",
      "outputPath:str",
      "eventTypeName:str",
      "iamRoleArn:str",
      "tags?:tags",
    ],
  },
  {
    id: "CreateBatchPredictionJob",
    summary: "Creates a batch prediction job for an event type and detector.",
    fields: [
      "jobId:str",
      "inputPath:str",
      "outputPath:str",
      "eventTypeName:str",
      "detectorName:str",
      "detectorVersion?:str",
      "iamRoleArn:str",
      "tags?:tags",
    ],
  },
  {
    id: "CreateDetectorVersion",
    summary: "Creates a draft detector version from rules and models.",
    fields: [
      "detectorId:str",
      "description?:str",
      "externalModelEndpoints?:strList",
      "rules:ruleList",
      "modelVersions?:modelVersions",
      "ruleExecutionMode?:str",
      "tags?:tags",
    ],
  },
  {
    id: "CreateList",
    summary: "Creates a list of input data for a variable.",
    fields: ["name:str", "elements?:strList", "variableType?:str", "description?:str", "tags?:tags"],
  },
  {
    id: "CreateModel",
    summary: "Creates a model of the specified model type.",
    fields: ["modelId:str", "modelType:str", "description?:str", "eventTypeName:str", "tags?:tags"],
  },
  {
    id: "CreateModelVersion",
    summary: "Creates a version of a model for training.",
    fields: [
      "modelId:str",
      "modelType:str",
      "trainingDataSource:str",
      "trainingDataSchema:trainingDataSchema",
      "externalEventsDetail?:externalEventsDetail",
      "ingestedEventsDetail?:ingestedEventsDetail",
      "tags?:tags",
    ],
  },
  {
    id: "CreateRule",
    summary: "Creates a rule for the specified detector.",
    fields: [
      "ruleId:str",
      "detectorId:str",
      "description?:str",
      "expression:str",
      "language:str",
      "outcomes:strList",
      "tags?:tags",
    ],
  },
  {
    id: "CreateVariable",
    summary: "Creates a variable used by event types and rules.",
    fields: [
      "name:str",
      "dataType:str",
      "dataSource:str",
      "defaultValue:str",
      "description?:str",
      "variableType?:str",
      "tags?:tags",
    ],
  },
  {
    id: "DeleteBatchImportJob",
    summary: "Deletes a batch import job record.",
    fields: ["jobId:str"],
  },
  {
    id: "DeleteBatchPredictionJob",
    summary: "Deletes a batch prediction job.",
    fields: ["jobId:str"],
  },
  {
    id: "DeleteDetector",
    summary: "Deletes a detector after its versions and rules are removed.",
    fields: ["detectorId:str"],
  },
  {
    id: "DeleteDetectorVersion",
    summary: "Deletes a non-active detector version.",
    fields: ["detectorId:str", "detectorVersionId:str"],
  },
  {
    id: "DeleteEntityType",
    summary: "Deletes an entity type that is not used by an event type.",
    fields: ["name:str"],
  },
  {
    id: "DeleteEvent",
    summary: "Deletes the specified event.",
    fields: ["eventId:str", "eventTypeName:str", "deleteAuditHistory?:bool"],
  },
  {
    id: "DeleteEventType",
    summary: "Deletes an event type that is not in use.",
    fields: ["name:str"],
  },
  {
    id: "DeleteEventsByEventType",
    summary: "Deletes all events of a particular event type.",
    fields: ["eventTypeName:str"],
  },
  {
    id: "DeleteExternalModel",
    summary: "Removes a SageMaker model from Fraud Detector.",
    fields: ["modelEndpoint:str"],
  },
  {
    id: "DeleteLabel",
    summary: "Deletes a label that is not in use.",
    fields: ["name:str"],
  },
  {
    id: "DeleteList",
    summary: "Deletes a list that is not used in a rule.",
    fields: ["name:str"],
  },
  {
    id: "DeleteModel",
    summary: "Deletes a model that is not associated with a detector version.",
    fields: ["modelId:str", "modelType:str"],
  },
  {
    id: "DeleteModelVersion",
    summary: "Deletes a model version that is not in use.",
    fields: ["modelId:str", "modelType:str", "modelVersionNumber:str"],
  },
  {
    id: "DeleteOutcome",
    summary: "Deletes an outcome that is not used in a rule version.",
    fields: ["name:str"],
  },
  {
    id: "DeleteRule",
    summary: "Deletes a rule that is not used by a detector version.",
    fields: ["rule:rule"],
  },
  {
    id: "DeleteVariable",
    summary: "Deletes a variable that is not in use.",
    fields: ["name:str"],
  },
  {
    id: "DescribeDetector",
    summary: "Gets all versions for a specified detector.",
    fields: ["detectorId:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "DescribeModelVersions",
    summary: "Gets model version details for a model type, id or version.",
    fields: [
      "modelId?:str",
      "modelVersionNumber?:str",
      "modelType?:str",
      "nextToken?:str",
      "maxResults?:num",
    ],
  },
  {
    id: "GetBatchImportJobs",
    summary: "Gets all batch import jobs or one job by ID.",
    fields: ["jobId?:str", "maxResults?:num", "nextToken?:str"],
  },
  {
    id: "GetBatchPredictionJobs",
    summary: "Gets all batch prediction jobs or one job by ID.",
    fields: ["jobId?:str", "maxResults?:num", "nextToken?:str"],
  },
  {
    id: "GetDeleteEventsByEventTypeStatus",
    summary: "Retrieves the status of a DeleteEventsByEventType action.",
    fields: ["eventTypeName:str"],
  },
  {
    id: "GetDetectorVersion",
    summary: "Gets a particular detector version.",
    fields: ["detectorId:str", "detectorVersionId:str"],
  },
  {
    id: "GetDetectors",
    summary: "Gets all detectors or a single detector by ID.",
    fields: ["detectorId?:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "GetEntityTypes",
    summary: "Gets all entity types or one by name.",
    fields: ["name?:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "GetEvent",
    summary: "Retrieves details of a stored event.",
    fields: ["eventId:str", "eventTypeName:str"],
  },
  {
    id: "GetEventPrediction",
    summary: "Evaluates an event against a detector version.",
    fields: [
      "detectorId:str",
      "detectorVersionId?:str",
      "eventId:str",
      "eventTypeName:str",
      "entities:entities",
      "eventTimestamp:str",
      "eventVariables:map",
      "externalModelEndpointDataBlobs?:dataBlobMap",
    ],
  },
  {
    id: "GetEventPredictionMetadata",
    summary: "Gets details of a past fraud prediction.",
    fields: [
      "eventId:str",
      "eventTypeName:str",
      "detectorId:str",
      "detectorVersionId:str",
      "predictionTimestamp:str",
    ],
  },
  {
    id: "GetEventTypes",
    summary: "Gets all event types or one by name.",
    fields: ["name?:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "GetExternalModels",
    summary: "Gets details of imported SageMaker models.",
    fields: ["modelEndpoint?:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "GetKMSEncryptionKey",
    summary: "Gets the KMS key used to encrypt Fraud Detector content.",
    fields: [],
  },
  {
    id: "GetLabels",
    summary: "Gets all labels or one label by name.",
    fields: ["name?:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "GetListElements",
    summary: "Gets all the elements in the specified list.",
    fields: ["name:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "GetListsMetadata",
    summary: "Gets metadata of all lists or of one list.",
    fields: ["name?:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "GetModelVersion",
    summary: "Gets the details of a model version.",
    fields: ["modelId:str", "modelType:str", "modelVersionNumber:str"],
  },
  {
    id: "GetModels",
    summary: "Gets one or more models.",
    fields: ["modelId?:str", "modelType?:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "GetOutcomes",
    summary: "Gets one or more outcomes.",
    fields: ["name?:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "GetRules",
    summary: "Gets rules of a detector, optionally a single rule version.",
    fields: ["ruleId?:str", "detectorId:str", "ruleVersion?:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "GetVariables",
    summary: "Gets all variables or a specific variable.",
    fields: ["name?:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "ListEventPredictions",
    summary: "Lists past predictions filtered by detector, event or time range.",
    fields: [
      "eventId?:filterCondition",
      "eventType?:filterCondition",
      "detectorId?:filterCondition",
      "detectorVersionId?:filterCondition",
      "predictionTimeRange?:predictionTimeRange",
      "nextToken?:str",
      "maxResults?:num",
    ],
  },
  {
    id: "ListTagsForResource",
    summary: "Lists all tags associated with a resource.",
    fields: ["resourceARN:str", "nextToken?:str", "maxResults?:num"],
  },
  {
    id: "PutDetector",
    summary: "Creates or updates a detector.",
    fields: ["detectorId:str", "description?:str", "eventTypeName:str", "tags?:tags"],
  },
  {
    id: "PutEntityType",
    summary: "Creates or updates an entity type.",
    fields: ["name:str", "description?:str", "tags?:tags"],
  },
  {
    id: "PutEventType",
    summary: "Creates or updates an event type.",
    fields: [
      "name:str",
      "description?:str",
      "eventVariables:strList",
      "labels?:strList",
      "entityTypes:strList",
      "eventIngestion?:str",
      "tags?:tags",
      "eventOrchestration?:eventOrchestration",
    ],
  },
  {
    id: "PutExternalModel",
    summary: "Creates or updates a SageMaker model endpoint.",
    fields: [
      "modelEndpoint:str",
      "modelSource:str",
      "invokeModelEndpointRoleArn:str",
      "inputConfiguration:modelInputConfiguration",
      "outputConfiguration:modelOutputConfiguration",
      "modelEndpointStatus:str",
      "tags?:tags",
    ],
  },
  {
    id: "PutKMSEncryptionKey",
    summary: "Specifies the KMS key used to encrypt content.",
    fields: ["kmsEncryptionKeyArn:str"],
  },
  {
    id: "PutLabel",
    summary: "Creates or updates a label.",
    fields: ["name:str", "description?:str", "tags?:tags"],
  },
  {
    id: "PutOutcome",
    summary: "Creates or updates an outcome.",
    fields: ["name:str", "description?:str", "tags?:tags"],
  },
  {
    id: "SendEvent",
    summary: "Stores events without generating fraud predictions.",
    fields: [
      "eventId:str",
      "eventTypeName:str",
      "eventTimestamp:str",
      "eventVariables:map",
      "assignedLabel?:str",
      "labelTimestamp?:str",
      "entities:entities",
    ],
  },
  {
    id: "TagResource",
    summary: "Assigns tags to a resource.",
    fields: ["resourceARN:str", "tags:tags"],
  },
  {
    id: "UntagResource",
    summary: "Removes tags from a resource.",
    fields: ["resourceARN:str", "tagKeys:strList"],
  },
  {
    id: "UpdateDetectorVersion",
    summary: "Updates a draft detector version.",
    fields: [
      "detectorId:str",
      "detectorVersionId:str",
      "externalModelEndpoints:strList",
      "rules:ruleList",
      "description?:str",
      "modelVersions?:modelVersions",
      "ruleExecutionMode?:str",
    ],
  },
  {
    id: "UpdateDetectorVersionMetadata",
    summary: "Updates a detector version description.",
    fields: ["detectorId:str", "detectorVersionId:str", "description:str"],
  },
  {
    id: "UpdateDetectorVersionStatus",
    summary: "Promotes or demotes a detector version status.",
    fields: ["detectorId:str", "detectorVersionId:str", "status:str"],
  },
  {
    id: "UpdateEventLabel",
    summary: "Updates the specified event with a new label.",
    fields: ["eventId:str", "eventTypeName:str", "assignedLabel:str", "labelTimestamp:str"],
  },
  {
    id: "UpdateList",
    summary: "Updates a list, appending, replacing or removing elements.",
    fields: ["name:str", "elements?:strList", "description?:str", "updateMode?:str", "variableType?:str"],
  },
  {
    id: "UpdateModel",
    summary: "Updates a model description.",
    fields: ["modelId:str", "modelType:str", "description?:str"],
  },
  {
    id: "UpdateModelVersion",
    summary: "Retrains a model version and produces a minor version.",
    fields: [
      "modelId:str",
      "modelType:str",
      "majorVersionNumber:str",
      "externalEventsDetail?:externalEventsDetail",
      "ingestedEventsDetail?:ingestedEventsDetail",
      "tags?:tags",
    ],
  },
  {
    id: "UpdateModelVersionStatus",
    summary: "Updates the status of a model version.",
    fields: ["modelId:str", "modelType:str", "modelVersionNumber:str", "status:str"],
  },
  {
    id: "UpdateRuleMetadata",
    summary: "Updates a rule's metadata.",
    fields: ["rule:rule", "description:str"],
  },
  {
    id: "UpdateRuleVersion",
    summary: "Updates a rule version, creating a new rule version.",
    fields: [
      "rule:rule",
      "description?:str",
      "expression:str",
      "language:str",
      "outcomes:strList",
      "tags?:tags",
    ],
  },
  {
    id: "UpdateVariable",
    summary: "Updates a variable.",
    fields: ["name:str", "defaultValue?:str", "description?:str", "variableType?:str"],
  },
];

function pathOf(id: OperationId): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${id}`;
}

function buildSchema(fields: readonly string[]): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    const separator = field.indexOf(":");
    const rawName = field.slice(0, separator);
    const kind = field.slice(separator + 1);
    const optional = rawName.endsWith("?");
    const name = optional ? rawName.slice(0, -1) : rawName;
    const base = KINDS[kind];
    if (base === undefined) {
      throw new Error(`Unknown field kind: ${kind}`);
    }
    shape[name] = optional ? base.optional() : base;
  }
  return z.object(shape);
}

let sharedClient: FraudDetectorClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): FraudDetectorClient {
  if (sharedClient === null) {
    sharedClient = new FraudDetectorClient();
  }
  return sharedClient;
}

function defineTool(spec: OperationSpec): McpTool {
  const inputSchema = buildSchema(spec.fields);
  return {
    name: spec.id,
    description: spec.summary,
    method: "POST",
    path: pathOf(spec.id),
    inputSchema,
    handler: (input: unknown, client?: FraudDetectorClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      return (client ?? getSharedClient()).request(spec.id, parsed, {}, toQueryParams(parsed));
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = OPERATIONS.map(defineTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: FraudDetectorClient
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

/** Response body type re-exported for tool consumers. */
export type FraudDetectorResult = ApiResult;
