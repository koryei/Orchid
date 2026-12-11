/**
 * Operation table for the AWS Elastic Beanstalk API (2010-12-01).
 *
 * Every Elastic Beanstalk path is `/#Action=<Action>` and each path item in
 * `specs/valid/apisguru-apis-amazonaws.com-elasticbeanstalk-2010-12-01-openapi.json`
 * declares both a GET and a POST variant, so `methods` lists every verb the
 * specification defines for the action. `parameters` and `required` mirror the
 * query parameters declared on the GET variant of each path item.
 */
export interface EbOperation {
  readonly action: string;
  readonly methods: readonly string[];
  readonly parameters: readonly string[];
  readonly required: readonly string[];
}

/** Canonical Elastic Beanstalk path for an action name. */
export function actionPath(action: string): string {
  return `/#Action=${action}`;
}

export const OPERATIONS: readonly EbOperation[] = [
  {
    action: "AbortEnvironmentUpdate",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentId", "EnvironmentName"],
    required: [],
  },
  {
    action: "ApplyEnvironmentManagedAction",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentName", "EnvironmentId", "ActionId"],
    required: ["ActionId"],
  },
  {
    action: "AssociateEnvironmentOperationsRole",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentName", "OperationsRole"],
    required: ["EnvironmentName", "OperationsRole"],
  },
  {
    action: "CheckDNSAvailability",
    methods: ["GET", "POST"],
    parameters: ["CNAMEPrefix"],
    required: ["CNAMEPrefix"],
  },
  {
    action: "ComposeEnvironments",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "GroupName", "VersionLabels"],
    required: [],
  },
  {
    action: "CreateApplication",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "Description", "ResourceLifecycleConfig", "Tags"],
    required: ["ApplicationName"],
  },
  {
    action: "CreateApplicationVersion",
    methods: ["GET", "POST"],
    parameters: [
      "ApplicationName",
      "VersionLabel",
      "Description",
      "SourceBuildInformation",
      "SourceBundle",
      "BuildConfiguration",
      "AutoCreateApplication",
      "Process",
      "Tags",
    ],
    required: ["ApplicationName", "VersionLabel"],
  },
  {
    action: "CreateConfigurationTemplate",
    methods: ["GET", "POST"],
    parameters: [
      "ApplicationName",
      "TemplateName",
      "SolutionStackName",
      "PlatformArn",
      "SourceConfiguration",
      "EnvironmentId",
      "Description",
      "OptionSettings",
      "Tags",
    ],
    required: ["ApplicationName", "TemplateName"],
  },
  {
    action: "CreateEnvironment",
    methods: ["GET", "POST"],
    parameters: [
      "ApplicationName",
      "EnvironmentName",
      "GroupName",
      "Description",
      "CNAMEPrefix",
      "Tier",
      "Tags",
      "VersionLabel",
      "TemplateName",
      "SolutionStackName",
      "PlatformArn",
      "OptionSettings",
      "OptionsToRemove",
      "OperationsRole",
    ],
    required: ["ApplicationName"],
  },
  {
    action: "CreatePlatformVersion",
    methods: ["GET", "POST"],
    parameters: [
      "PlatformName",
      "PlatformVersion",
      "PlatformDefinitionBundle",
      "EnvironmentName",
      "OptionSettings",
      "Tags",
    ],
    required: ["PlatformName", "PlatformVersion", "PlatformDefinitionBundle"],
  },
  {
    action: "CreateStorageLocation",
    methods: ["GET", "POST"],
    parameters: [],
    required: [],
  },
  {
    action: "DeleteApplication",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "TerminateEnvByForce"],
    required: ["ApplicationName"],
  },
  {
    action: "DeleteApplicationVersion",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "VersionLabel", "DeleteSourceBundle"],
    required: ["ApplicationName", "VersionLabel"],
  },
  {
    action: "DeleteConfigurationTemplate",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "TemplateName"],
    required: ["ApplicationName", "TemplateName"],
  },
  {
    action: "DeleteEnvironmentConfiguration",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "EnvironmentName"],
    required: ["ApplicationName", "EnvironmentName"],
  },
  {
    action: "DeletePlatformVersion",
    methods: ["GET", "POST"],
    parameters: ["PlatformArn"],
    required: [],
  },
  {
    action: "DescribeAccountAttributes",
    methods: ["GET", "POST"],
    parameters: [],
    required: [],
  },
  {
    action: "DescribeApplicationVersions",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "VersionLabels", "MaxRecords", "NextToken"],
    required: [],
  },
  {
    action: "DescribeApplications",
    methods: ["GET", "POST"],
    parameters: ["ApplicationNames"],
    required: [],
  },
  {
    action: "DescribeConfigurationOptions",
    methods: ["GET", "POST"],
    parameters: [
      "ApplicationName",
      "TemplateName",
      "EnvironmentName",
      "SolutionStackName",
      "PlatformArn",
      "Options",
    ],
    required: [],
  },
  {
    action: "DescribeConfigurationSettings",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "TemplateName", "EnvironmentName"],
    required: ["ApplicationName"],
  },
  {
    action: "DescribeEnvironmentHealth",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentName", "EnvironmentId", "AttributeNames"],
    required: [],
  },
  {
    action: "DescribeEnvironmentManagedActionHistory",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentId", "EnvironmentName", "NextToken", "MaxItems"],
    required: [],
  },
  {
    action: "DescribeEnvironmentManagedActions",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentName", "EnvironmentId", "Status"],
    required: [],
  },
  {
    action: "DescribeEnvironmentResources",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentId", "EnvironmentName"],
    required: [],
  },
  {
    action: "DescribeEnvironments",
    methods: ["GET", "POST"],
    parameters: [
      "ApplicationName",
      "VersionLabel",
      "EnvironmentIds",
      "EnvironmentNames",
      "IncludeDeleted",
      "IncludedDeletedBackTo",
      "MaxRecords",
      "NextToken",
    ],
    required: [],
  },
  {
    action: "DescribeEvents",
    methods: ["GET", "POST"],
    parameters: [
      "ApplicationName",
      "VersionLabel",
      "TemplateName",
      "EnvironmentId",
      "EnvironmentName",
      "PlatformArn",
      "RequestId",
      "Severity",
      "StartTime",
      "EndTime",
      "MaxRecords",
      "NextToken",
    ],
    required: [],
  },
  {
    action: "DescribeInstancesHealth",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentName", "EnvironmentId", "AttributeNames", "NextToken"],
    required: [],
  },
  {
    action: "DescribePlatformVersion",
    methods: ["GET", "POST"],
    parameters: ["PlatformArn"],
    required: [],
  },
  {
    action: "DisassociateEnvironmentOperationsRole",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentName"],
    required: ["EnvironmentName"],
  },
  {
    action: "ListAvailableSolutionStacks",
    methods: ["GET", "POST"],
    parameters: [],
    required: [],
  },
  {
    action: "ListPlatformBranches",
    methods: ["GET", "POST"],
    parameters: ["Filters", "MaxRecords", "NextToken"],
    required: [],
  },
  {
    action: "ListPlatformVersions",
    methods: ["GET", "POST"],
    parameters: ["Filters", "MaxRecords", "NextToken"],
    required: [],
  },
  {
    action: "ListTagsForResource",
    methods: ["GET", "POST"],
    parameters: ["ResourceArn"],
    required: ["ResourceArn"],
  },
  {
    action: "RebuildEnvironment",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentId", "EnvironmentName"],
    required: [],
  },
  {
    action: "RequestEnvironmentInfo",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentId", "EnvironmentName", "InfoType"],
    required: ["InfoType"],
  },
  {
    action: "RestartAppServer",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentId", "EnvironmentName"],
    required: [],
  },
  {
    action: "RetrieveEnvironmentInfo",
    methods: ["GET", "POST"],
    parameters: ["EnvironmentId", "EnvironmentName", "InfoType"],
    required: ["InfoType"],
  },
  {
    action: "SwapEnvironmentCNAMEs",
    methods: ["GET", "POST"],
    parameters: [
      "SourceEnvironmentId",
      "SourceEnvironmentName",
      "DestinationEnvironmentId",
      "DestinationEnvironmentName",
    ],
    required: [],
  },
  {
    action: "TerminateEnvironment",
    methods: ["GET", "POST"],
    parameters: [
      "EnvironmentId",
      "EnvironmentName",
      "TerminateResources",
      "ForceTerminate",
    ],
    required: [],
  },
  {
    action: "UpdateApplication",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "Description"],
    required: ["ApplicationName"],
  },
  {
    action: "UpdateApplicationResourceLifecycle",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "ResourceLifecycleConfig"],
    required: ["ApplicationName", "ResourceLifecycleConfig"],
  },
  {
    action: "UpdateApplicationVersion",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "VersionLabel", "Description"],
    required: ["ApplicationName", "VersionLabel"],
  },
  {
    action: "UpdateConfigurationTemplate",
    methods: ["GET", "POST"],
    parameters: [
      "ApplicationName",
      "TemplateName",
      "Description",
      "OptionSettings",
      "OptionsToRemove",
    ],
    required: ["ApplicationName", "TemplateName"],
  },
  {
    action: "UpdateEnvironment",
    methods: ["GET", "POST"],
    parameters: [
      "ApplicationName",
      "EnvironmentId",
      "EnvironmentName",
      "GroupName",
      "Description",
      "Tier",
      "VersionLabel",
      "TemplateName",
      "SolutionStackName",
      "PlatformArn",
      "OptionSettings",
      "OptionsToRemove",
    ],
    required: [],
  },
  {
    action: "UpdateTagsForResource",
    methods: ["GET", "POST"],
    parameters: ["ResourceArn", "TagsToAdd", "TagsToRemove"],
    required: ["ResourceArn"],
  },
  {
    action: "ValidateConfigurationSettings",
    methods: ["GET", "POST"],
    parameters: ["ApplicationName", "TemplateName", "EnvironmentName", "OptionSettings"],
    required: ["ApplicationName", "OptionSettings"],
  },
];

/** Union of every action name declared by the specification. */
export type EbAction = (typeof OPERATIONS)[number]["action"];

const BY_ACTION: ReadonlyMap<string, EbOperation> = new Map(
  OPERATIONS.map((operation) => [operation.action, operation])
);

/** Looks up the operation metadata for an action name. */
export function findOperation(action: string): EbOperation | undefined {
  return BY_ACTION.get(action);
}
