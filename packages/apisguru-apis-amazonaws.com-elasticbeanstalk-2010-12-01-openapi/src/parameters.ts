/**
 * Parameter metadata extracted from the AWS Elastic Beanstalk OpenAPI
 * specification (2010-12-01).
 *
 * `PARAMETER_TYPES` records the JSON schema type declared for each query
 * parameter, and `PARAMETER_ENUMS` records the closed value sets. The MCP server
 * uses both to derive strict Zod schemas without duplicating the specification.
 */

/** Primitive shape of a query parameter as declared by the specification. */
export type ParameterType = "string" | "integer" | "boolean" | "array" | "object";

export const PARAMETER_TYPES: Readonly<Record<string, ParameterType>> = {
  ActionId: "string",
  ApplicationName: "string",
  ApplicationNames: "array",
  AttributeNames: "array",
  AutoCreateApplication: "boolean",
  BuildConfiguration: "object",
  CNAMEPrefix: "string",
  DeleteSourceBundle: "boolean",
  Description: "string",
  DestinationEnvironmentId: "string",
  DestinationEnvironmentName: "string",
  EndTime: "string",
  EnvironmentId: "string",
  EnvironmentIds: "array",
  EnvironmentName: "string",
  EnvironmentNames: "array",
  Filters: "array",
  ForceTerminate: "boolean",
  GroupName: "string",
  IncludeDeleted: "boolean",
  IncludedDeletedBackTo: "string",
  InfoType: "string",
  MaxItems: "integer",
  MaxRecords: "integer",
  NextToken: "string",
  OperationsRole: "string",
  OptionSettings: "array",
  Options: "array",
  OptionsToRemove: "array",
  PlatformArn: "string",
  PlatformDefinitionBundle: "object",
  PlatformName: "string",
  PlatformVersion: "string",
  Process: "boolean",
  RequestId: "string",
  ResourceArn: "string",
  ResourceLifecycleConfig: "object",
  Severity: "string",
  SolutionStackName: "string",
  SourceBuildInformation: "object",
  SourceBundle: "object",
  SourceConfiguration: "object",
  SourceEnvironmentId: "string",
  SourceEnvironmentName: "string",
  StartTime: "string",
  Status: "string",
  Tags: "array",
  TagsToAdd: "array",
  TagsToRemove: "array",
  TemplateName: "string",
  TerminateEnvByForce: "boolean",
  TerminateResources: "boolean",
  Tier: "object",
  VersionLabel: "string",
  VersionLabels: "array",
};

export const PARAMETER_ENUMS: Readonly<Record<string, readonly string[]>> = {
  InfoType: ["tail", "bundle"],
  Severity: ["TRACE", "DEBUG", "INFO", "WARN", "ERROR", "FATAL"],
  Status: ["Scheduled", "Pending", "Running", "Unknown"],
};
