/**
 * Semantic MCP server for the AWS Elastic Beanstalk API (2010-12-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool per HTTP verb with a
 * strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import { type JsonObject, type QueryParams, ElasticBeanstalkClient } from "./client";
import { OPERATIONS, actionPath } from "./operations";
import { PARAMETER_ENUMS, PARAMETER_TYPES } from "./parameters";

const applicationNameSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("Elastic Beanstalk application name.");

const environmentNameSchema = z
  .string()
  .min(4)
  .max(40)
  .describe("Elastic Beanstalk environment name.");

const environmentIdSchema = z.string().min(1).describe("Elastic Beanstalk environment ID.");

const templateNameSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("Configuration template name, unique per application.");

const versionLabelSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("Application version label, unique per application.");

const resourceArnSchema = z
  .string()
  .min(1)
  .describe("Amazon Resource Name (ARN) of an Elastic Beanstalk resource.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Key of the tag."),
    Value: z.string().max(256).optional().describe("Value of the tag."),
  })
  .describe("A tag applied to an Elastic Beanstalk resource.");

const optionSettingSchema = z
  .object({
    ResourceName: z.string().min(1).max(256).optional().describe("Unique resource name."),
    Namespace: z.string().min(1).optional().describe("Configuration option namespace."),
    OptionName: z.string().min(1).optional().describe("Configuration option name."),
    Value: z.string().optional().describe("Configuration option value."),
  })
  .describe("A configuration option and its value.");

const optionSpecificationSchema = z
  .object({
    ResourceName: z.string().min(1).max(256).optional().describe("Unique resource name."),
    Namespace: z.string().min(1).optional().describe("Configuration option namespace."),
    OptionName: z.string().min(1).optional().describe("Configuration option name."),
  })
  .describe("A configuration option to remove from a configuration set.");

const s3LocationSchema = z
  .object({
    S3Bucket: z.string().max(255).optional().describe("Amazon S3 bucket."),
    S3Key: z.string().max(1024).optional().describe("Amazon S3 object key."),
  })
  .describe("Bucket and key of an item stored in Amazon S3.");

const searchFilterSchema = z
  .object({
    Attribute: z.string().optional().describe("Result attribute the filter applies to."),
    Operator: z.string().optional().describe("Operator applied to the attribute."),
    Values: z.array(z.string()).optional().describe("Values applied to the attribute."),
  })
  .describe("Criteria restricting a list of results.");

const platformFilterSchema = z
  .object({
    Type: z.string().optional().describe("Platform version attribute to filter on."),
    Operator: z.string().optional().describe("Operator applied to the attribute."),
    Values: z.array(z.string()).optional().describe("Values applied to the attribute."),
  })
  .describe("Criteria restricting the results when listing platform versions.");

const structuredValueSchema = z
  .record(z.string(), z.unknown())
  .describe("Structured request value serialized into the query string.");

const isoDateSchema = z
  .string()
  .datetime({ offset: true })
  .describe("ISO-8601 timestamp, for example 2015-08-20T22:23:17.703Z.");

const resourceLifecycleConfigSchema = z
  .object({
    ServiceRole: z.string().optional().describe("ARN of the IAM service role to assume."),
    VersionLifecycleConfig: z
      .object({
        MaxCountRule: z
          .object({
            Enabled: z.boolean().describe("Whether the rule is active."),
            MaxCount: z.number().int().optional().describe("Maximum versions to retain."),
            DeleteSourceFromS3: z
              .boolean()
              .optional()
              .describe("Whether to delete the source bundle from Amazon S3."),
          })
          .optional()
          .describe("Rule restricting the number of retained versions."),
        MaxAgeRule: z
          .object({
            Enabled: z.boolean().describe("Whether the rule is active."),
            MaxAgeInDays: z.number().int().optional().describe("Days to retain a version."),
            DeleteSourceFromS3: z
              .boolean()
              .optional()
              .describe("Whether to delete the source bundle from Amazon S3."),
          })
          .optional()
          .describe("Rule restricting the age of retained versions."),
      })
      .optional()
      .describe("Lifecycle settings for application versions."),
  })
  .describe("Resource lifecycle configuration for an application.");

const tierSchema = z
  .object({
    Name: z.string().optional().describe("Tier name: WebServer or Worker."),
    Type: z.string().optional().describe("Tier type: Standard or SQS/HTTP."),
    Version: z.string().optional().describe("Tier version."),
  })
  .describe("Properties of an environment tier.");

const sourceBuildInformationSchema = z
  .object({
    SourceType: z.enum(["Git", "Zip"]).describe("Type of repository."),
    SourceRepository: z.enum(["CodeCommit", "S3"]).describe("Where the repository is stored."),
    SourceLocation: z.string().min(3).max(255).describe("Location of the source code."),
  })
  .describe("Location of the source code for an application version.");

const buildConfigurationSchema = z
  .object({
    ArtifactName: z.string().optional().describe("Name of the build artifact."),
    CodeBuildServiceRole: z
      .string()
      .min(1)
      .describe("ARN of the IAM role that enables AWS CodeBuild to act."),
    ComputeType: z
      .enum(["BUILD_GENERAL1_SMALL", "BUILD_GENERAL1_MEDIUM", "BUILD_GENERAL1_LARGE"])
      .optional()
      .describe("Compute resources the build project uses."),
    Image: z.string().min(1).describe("ID of the Docker image used for this build project."),
    TimeoutInMinutes: z
      .number()
      .int()
      .optional()
      .describe("Minutes CodeBuild waits before timing out a build."),
  })
  .describe("Settings for an AWS CodeBuild build.");

const sourceConfigurationSchema = z
  .object({
    ApplicationName: applicationNameSchema.optional(),
    TemplateName: templateNameSchema.optional(),
  })
  .describe("A specification for an environment configuration.");

/** Per-parameter schema overrides that carry real validation rules. */
const PARAMETER_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  Action: z.string().min(1),
  Version: z.string().min(1),
  ActionId: z.string().min(1).describe("Action ID of the scheduled managed action."),
  ApplicationName: applicationNameSchema,
  ApplicationNames: z.array(applicationNameSchema),
  AttributeNames: z.array(z.string()),
  AutoCreateApplication: z.boolean(),
  BuildConfiguration: buildConfigurationSchema,
  CNAMEPrefix: z.string().min(4).max(63).describe("CNAME prefix to reserve."),
  DeleteSourceBundle: z.boolean(),
  Description: z.string().max(200),
  DestinationEnvironmentId: environmentIdSchema,
  DestinationEnvironmentName: environmentNameSchema,
  EndTime: isoDateSchema,
  EnvironmentId: environmentIdSchema,
  EnvironmentIds: z.array(environmentIdSchema),
  EnvironmentName: environmentNameSchema,
  EnvironmentNames: z.array(environmentNameSchema),
  Filters: z.array(z.union([searchFilterSchema, platformFilterSchema])),
  ForceTerminate: z.boolean(),
  GroupName: z.string().min(1).max(19),
  IncludeDeleted: z.boolean(),
  IncludedDeletedBackTo: isoDateSchema,
  MaxItems: z.number().int().min(1).max(100),
  MaxRecords: z.number().int().min(1).max(1000),
  NextToken: z.string().min(1).describe("Opaque pagination token from a previous response."),
  OperationsRole: z.string().min(1).max(256),
  OptionSettings: z.array(optionSettingSchema),
  Options: z.array(optionSpecificationSchema),
  OptionsToRemove: z.array(optionSpecificationSchema),
  PlatformArn: z.string().min(1),
  PlatformDefinitionBundle: s3LocationSchema,
  PlatformName: z.string().min(1),
  PlatformVersion: z.string().min(1),
  Process: z.boolean(),
  RequestId: z.string().min(1),
  ResourceArn: resourceArnSchema,
  ResourceLifecycleConfig: resourceLifecycleConfigSchema,
  SolutionStackName: z.string().min(1),
  SourceBuildInformation: sourceBuildInformationSchema,
  SourceBundle: s3LocationSchema,
  SourceConfiguration: sourceConfigurationSchema,
  SourceEnvironmentId: environmentIdSchema,
  SourceEnvironmentName: environmentNameSchema,
  StartTime: isoDateSchema,
  Tags: z.array(tagSchema),
  TagsToAdd: z.array(tagSchema),
  TagsToRemove: z.array(z.string().min(1).max(128)),
  TemplateName: templateNameSchema,
  TerminateEnvByForce: z.boolean(),
  TerminateResources: z.boolean(),
  Tier: tierSchema,
  VersionLabel: versionLabelSchema,
  VersionLabels: z.array(versionLabelSchema),
};

/**
 * Builds the strict schema for one OpenAPI query parameter from the metadata
 * extracted from the specification.
 */
export function schemaForParameter(name: string): z.ZodTypeAny {
  const override = PARAMETER_SCHEMAS[name];
  if (override) {
    return override;
  }
  const enumValues = PARAMETER_ENUMS[name];
  if (enumValues && enumValues.length > 0) {
    return z.enum(enumValues as [string, ...string[]]);
  }
  switch (PARAMETER_TYPES[name]) {
    case "integer":
      return z.number().int();
    case "boolean":
      return z.boolean();
    case "array":
      return z.array(z.union([z.string(), z.number(), z.boolean()]));
    case "object":
      return structuredValueSchema;
    default:
      return z.string();
  }
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly action: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ElasticBeanstalkClient) => Promise<unknown>;
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly action: string;
  readonly inputSchema: z.ZodTypeAny;
}

function defineTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    action: spec.action,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ElasticBeanstalkClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as QueryParams;
      const active = client ?? getSharedClient();
      const params: QueryParams = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (value !== undefined) {
          params[key] = value;
        }
      }
      if (spec.method === "POST") {
        return active.post(spec.action, params);
      }
      return active.get(spec.action, params);
    },
  };
}

let sharedClient: ElasticBeanstalkClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ElasticBeanstalkClient {
  if (sharedClient === null) {
    sharedClient = new ElasticBeanstalkClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.flatMap((operation) =>
  operation.methods.map((method) => {
    const shape: Record<string, z.ZodTypeAny> = {};
    for (const name of operation.parameters) {
      const schema = schemaForParameter(name);
      shape[name] = operation.required.includes(name) ? schema : schema.optional();
    }
    const readOnly = method === "GET";
    return defineTool({
      name: `${method}_${operation.action}`,
      description:
        `AWS Elastic Beanstalk ${operation.action} over HTTP ${method}. ` +
        (readOnly
          ? "Read-only variant: parameters are sent in the query string only."
          : "Mutation-capable variant: parameters are also accepted in the request body.") +
        (operation.parameters.length > 0
          ? ` Parameters: ${operation.parameters.join(", ")}.`
          : " This operation takes no parameters."),
      method,
      path: actionPath(operation.action),
      action: operation.action,
      inputSchema: z.object(shape).strict().describe(`${operation.action} (${method})`),
    });
  })
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ElasticBeanstalkClient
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
