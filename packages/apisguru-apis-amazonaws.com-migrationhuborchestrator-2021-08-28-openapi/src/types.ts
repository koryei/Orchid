/**
 * Domain types of the AWS Migration Hub Orchestrator API (2021-08-28).
 *
 * They mirror the OpenAPI component schemas so callers can build request
 * bodies and read responses with real types instead of bare maps.
 */
import type { JsonObject } from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";

/** Response of any operation; the service returns a free-form JSON object. */
export interface OperationResponse extends JsonObject {
  nextToken?: string;
  workflowStepsSummary: JsonObject[];
  migrationWorkflowSummary: JsonObject[];
  workflowStepGroupsSummary: JsonObject[];
  templateSummary: JsonObject[];
  templateStepGroupSummary: JsonObject[];
  templateStepSummaryList: JsonObject[];
  plugins: JsonObject[];
  tags?: Record<string, string>;
}

/** Result of an operation whose response carries no body. */
export type EmptyResponse = undefined;

/** The id of a migration workflow, step group or step. */
export type EntityId = string;
/** The Amazon Resource Name of a resource. */
export type ResourceArn = string;
/** A pagination token. */
export type NextToken = string;
/** The maximum number of results returned by a list operation. */
export type MaxResults = number;
/** A tag key. */
export type TagKey = string;
/** A tag value. */
export type TagValue = string;
/** An RFC 3339 timestamp. */
export type Timestamp = string;
/** A free-form string value. */
export type StringValue = string;
/** A list of string members. */
export type StringList = StringValue[];
/** A map of string keys to string values. */
export type StringMap = Record<string, StringValue>;

/** The status of a migration workflow. */
export type MigrationWorkflowStatusEnum =
  | "CREATING"
  | "NOT_STARTED"
  | "CREATION_FAILED"
  | "STARTING"
  | "IN_PROGRESS"
  | "WORKFLOW_FAILED"
  | "PAUSED"
  | "PAUSING"
  | "PAUSING_FAILED"
  | "USER_ATTENTION_REQUIRED"
  | "DELETING"
  | "DELETION_FAILED"
  | "DELETED"
  | "COMPLETED";

/** The status of a step group. */
export type StepGroupStatus =
  | "AWAITING_DEPENDENCIES"
  | "READY"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED"
  | "PAUSED"
  | "PAUSING"
  | "USER_ATTENTION_REQUIRED";

/** The status of a workflow step. */
export type StepStatus =
  | "AWAITING_DEPENDENCIES"
  | "READY"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "FAILED"
  | "PAUSED"
  | "USER_ATTENTION_REQUIRED";

/** The action type of a step. */
export type StepActionType = "MANUAL" | "AUTOMATED";
/** The data type of a step or template input. */
export type DataType = "STRING" | "INTEGER" | "STRINGLIST" | "STRINGMAP";
/** The owner of a step or step group. */
export type Owner = "AWS_MANAGED" | "CUSTOM";
/** The source or target environment of a script. */
export type RunEnvironment = "AWS" | "ONPREMISE";
/** The servers on which to run a script. */
export type TargetType = "SINGLE" | "ALL" | "NONE";
/** The health of a plugin. */
export type PluginHealth = "HEALTHY" | "UNHEALTHY";
/** The status of a template. */
export type TemplateStatus = "CREATED";

/** An input value supplied to a workflow step. */
export interface StepInput {
  integerValue?: number;
  stringValue?: StringValue;
  listOfStringsValue?: StringList;
  mapOfStringValue?: StringMap;
}

/** A map of input parameter names to their values. */
export type StepInputParameters = Record<string, StepInput>;

/** The script location for a particular operating system. */
export interface PlatformScriptKey {
  linux?: string;
  windows?: string;
}

/** A command to run on a particular operating system. */
export interface PlatformCommand {
  linux?: string;
  windows?: string;
}

/** The custom script configuration of a workflow step. */
export interface WorkflowStepAutomationConfiguration {
  scriptLocationS3Bucket?: string;
  scriptLocationS3Key?: PlatformScriptKey;
  command?: PlatformCommand;
  runEnvironment?: RunEnvironment;
  targetType?: TargetType;
}

/** The output of a workflow step. */
export interface WorkflowStepOutput {
  name?: string;
  dataType?: DataType;
  required?: boolean;
  value?: { integerValue?: number; stringValue?: StringValue; listOfStringValue?: StringList };
}

/** An AWS service used by a migration workflow. */
export interface Tool {
  name?: string;
  url?: string;
}

/** Body of CreateWorkflow. */
export interface CreateWorkflowRequest extends JsonObject {
  name: string;
  templateId: string;
  applicationConfigurationId: string;
  inputParameters: StepInputParameters;
  description?: string;
  stepTargets?: StringList;
  tags?: StringMap;
}

/** Body of UpdateWorkflow. */
export interface UpdateWorkflowRequest extends JsonObject {
  name?: string;
  description?: string;
  inputParameters?: StepInputParameters;
  stepTargets?: StringList;
}

/** Body of CreateWorkflowStep. */
export interface CreateWorkflowStepRequest extends JsonObject {
  name: string;
  stepGroupId: string;
  workflowId: string;
  stepActionType: StepActionType;
  description?: string;
  workflowStepAutomationConfiguration?: WorkflowStepAutomationConfiguration;
  stepTarget?: StringList;
  outputs?: WorkflowStepOutput[];
  previous?: StringList;
  next?: StringList;
}

/** Body of UpdateWorkflowStep. */
export interface UpdateWorkflowStepRequest extends JsonObject {
  stepGroupId: string;
  workflowId: string;
  name?: string;
  description?: string;
  stepActionType?: StepActionType;
  workflowStepAutomationConfiguration?: WorkflowStepAutomationConfiguration;
  stepTarget?: StringList;
  outputs?: WorkflowStepOutput[];
  previous?: StringList;
  next?: StringList;
  status?: StepStatus;
}

/** Body of CreateWorkflowStepGroup. */
export interface CreateWorkflowStepGroupRequest extends JsonObject {
  workflowId: string;
  name: string;
  description?: string;
  next?: StringList;
  previous?: StringList;
}

/** Body of UpdateWorkflowStepGroup. */
export interface UpdateWorkflowStepGroupRequest extends JsonObject {
  name?: string;
  description?: string;
  next?: StringList;
  previous?: StringList;
}

/** Body of TagResource. */
export interface TagResourceRequest extends JsonObject {
  tags: Record<string, TagValue>;
}

/** Query parameters of ListWorkflows. */
export interface ListWorkflowsQuery {
  maxResults?: MaxResults;
  nextToken?: NextToken;
  templateId?: string;
  adsApplicationConfigurationName?: string;
  status?: MigrationWorkflowStatusEnum;
  name?: string;
}

/** Query parameters of the paginated list operations. */
export interface PaginatedQuery {
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

/** Query parameters of ListTemplates. */
export interface ListTemplatesQuery extends PaginatedQuery {
  name?: string;
}

/** Query parameters of UntagResource. */
export interface UntagResourceQuery {
  tagKeys: readonly TagKey[];
}
