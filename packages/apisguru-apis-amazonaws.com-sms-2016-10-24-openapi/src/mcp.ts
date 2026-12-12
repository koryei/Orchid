/**
 * Semantic MCP server for the AWS Server Migration Service API (2016-10-24).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { SmsClient, TARGET_PREFIX, type JsonObject } from "./client";

const appIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique AWS Server Migration Service application identifier.");

const validatedAppIdSchema = z
  .string()
  .regex(/^app-[0-9a-f]{17}$/)
  .describe("Application identifier used by validation actions, shaped like `app-0123456789abcdef0`.");

const replicationJobIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique replication job identifier.");

const connectorIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique connector identifier, as returned by GetConnectors.");

const serverIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Unique server identifier from the server catalog.");

const timestampSchema = z
  .string()
  .datetime({ offset: true })
  .describe("ISO-8601 date-time string, for example `2024-05-01T12:00:00Z`.");

const roleNameSchema = z
  .string()
  .min(1)
  .max(256)
  .optional()
  .describe("Name of the IAM service role used by Server Migration Service.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of results to return in a single call.");

const nextTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Pagination token returned by a previous call.");

const tagSchema = z
  .object({
    key: z.string().max(256).optional().describe("The tag key."),
    value: z.string().max(256).optional().describe("The tag value."),
  })
  .describe("Key/value pair assigned to an application.");

const serverSchema = z
  .object({
    serverId: serverIdSchema.optional(),
    serverType: z.enum(["VIRTUAL_MACHINE"]).optional().describe("The type of server."),
    replicationJobId: replicationJobIdSchema.optional(),
    replicationJobTerminated: z.boolean().optional(),
  })
  .describe("A server in the SMS catalog.");

const serverGroupSchema = z
  .object({
    serverGroupId: z.string().max(256).optional().describe("The ID of the server group."),
    name: z.string().max(256).optional().describe("The name of the server group."),
    serverList: z.array(serverSchema).optional().describe("Servers that belong to the group."),
  })
  .describe("Logical grouping of servers.");

const s3LocationSchema = z
  .object({
    bucket: z.string().min(3).max(63).optional().describe("The Amazon S3 bucket name."),
    key: z.string().max(1024).optional().describe("The Amazon S3 object key."),
  })
  .describe("Location of an Amazon S3 object.");

const outputFormatSchema = z
  .enum(["JSON", "YAML"])
  .optional()
  .describe("Format of the generated artifact.");

const licenseTypeSchema = z
  .enum(["AWS", "BYOL"])
  .optional()
  .describe("License type for the AMI produced by a replication run.");

const validationStatusSchema = z
  .enum(["READY_FOR_VALIDATION", "PENDING", "IN_PROGRESS", "SUCCEEDED", "FAILED"])
  .describe("Status of a validation.");

const appValidationConfigurationSchema = z
  .object({
    validationId: z.string().max(256).optional().describe("The ID of the validation."),
    name: z.string().min(1).max(255).optional().describe("The name of the configuration."),
    appValidationStrategy: z.enum(["SSM"]).optional().describe("The validation strategy."),
    ssmValidationParameters: z
      .object({
        source: z
          .object({ s3Location: s3LocationSchema.optional() })
          .optional()
          .describe("The location of the validation script."),
        instanceId: z.string().max(256).optional().describe("The ID of the validating instance."),
        scriptType: z.enum(["SHELL_SCRIPT", "POWERSHELL_SCRIPT"]).optional(),
        command: z.string().min(1).max(64000).optional().describe("The command to run."),
        executionTimeoutSeconds: z.number().int().min(60).max(28800).optional(),
        outputS3BucketName: z.string().max(256).optional().describe("S3 bucket for output."),
      })
      .optional()
      .describe("The SSM validation parameters."),
  })
  .describe("Configuration for validating an application.");

const serverValidationConfigurationSchema = z
  .object({
    server: serverSchema.optional(),
    validationId: z.string().max(256).optional(),
    name: z.string().min(1).max(255).optional(),
    serverValidationStrategy: z.enum(["USERDATA"]).optional(),
    userDataValidationParameters: z
      .object({
        source: z.object({ s3Location: s3LocationSchema.optional() }).optional(),
        scriptType: z.enum(["SHELL_SCRIPT", "POWERSHELL_SCRIPT"]).optional(),
      })
      .optional(),
  })
  .describe("Configuration for validating an instance.");

const serverGroupValidationConfigurationSchema = z
  .object({
    serverGroupId: z.string().max(256).optional(),
    serverValidationConfigurations: z
      .array(serverValidationConfigurationSchema)
      .optional()
      .describe("The validation configuration for the server group."),
  })
  .describe("Configuration for validating a server group.");

const serverLaunchConfigurationSchema = z
  .object({
    server: serverSchema.optional(),
    logicalId: z.string().max(256).optional().describe("Logical ID in the CloudFormation template."),
    vpc: z.string().max(256).optional().describe("VPC to launch the server into."),
    subnet: z.string().max(256).optional().describe("Subnet to launch the server into."),
    securityGroup: z.string().max(256).optional().describe("Security group for the server."),
    ec2KeyName: z.string().max(256).optional().describe("EC2 SSH key name."),
    userData: z
      .object({ s3Location: s3LocationSchema.optional() })
      .optional()
      .describe("User-data script location."),
    instanceType: z.string().max(256).optional().describe("Instance type for the server."),
    associatePublicIpAddress: z.boolean().optional(),
    iamInstanceProfileName: z.string().max(256).optional(),
    configureScript: s3LocationSchema.optional(),
    configureScriptType: z.enum(["SHELL_SCRIPT", "POWERSHELL_SCRIPT"]).optional(),
  })
  .describe("Launch configuration for a server.");

const serverGroupLaunchConfigurationSchema = z
  .object({
    serverGroupId: z.string().max(256).optional(),
    launchOrder: z.number().int().optional().describe("Launch order of servers in the group."),
    serverLaunchConfigurations: z.array(serverLaunchConfigurationSchema).optional(),
  })
  .describe("Launch configuration for a server group.");

const serverReplicationParametersSchema = z
  .object({
    seedTime: timestampSchema.optional(),
    frequency: z.number().int().optional().describe("Hours between replication runs."),
    runOnce: z.boolean().optional().describe("Run the replication job one time."),
    licenseType: licenseTypeSchema,
    numberOfRecentAmisToKeep: z.number().int().optional(),
    encrypted: z.boolean().optional().describe("Whether the replication job produces encrypted AMIs."),
    kmsKeyId: z.string().max(256).optional().describe("KMS key ID, alias or ARN."),
  })
  .describe("The replication parameters for replicating a server.");

const serverGroupReplicationConfigurationSchema = z
  .object({
    serverGroupId: z.string().max(256).optional(),
    serverReplicationConfigurations: z
      .array(
        z.object({
          server: serverSchema.optional(),
          serverReplicationParameters: serverReplicationParametersSchema.optional(),
        })
      )
      .optional(),
  })
  .describe("Replication configuration for a server group.");

const vmServerAddressSchema = z
  .object({
    vmManagerId: z.string().max(256).optional().describe("The ID of the VM manager."),
    vmId: z.string().max(256).optional().describe("The ID of the VM."),
  })
  .describe("Represents a VM server location.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SmsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SmsClient) => Promise<unknown>;
}

let sharedClient: SmsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SmsClient {
  if (sharedClient === null) {
    sharedClient = new SmsClient();
  }
  return sharedClient;
}

const targetPath = (operationId: string): string => `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SmsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateApp",
    description:
      "Creates a Server Migration Service application, consisting of one or more server groups, with optional tags and service role.",
    method: "POST",
    path: targetPath("CreateApp"),
    inputSchema: z.object({
      name: z.string().max(256).optional().describe("The name of the new application."),
      description: z.string().max(256).optional().describe("The description of the application."),
      roleName: roleNameSchema,
      clientToken: z
        .string()
        .max(256)
        .optional()
        .describe("Idempotency token for application creation."),
      serverGroups: z.array(serverGroupSchema).optional().describe("Server groups to include."),
      tags: z.array(tagSchema).optional().describe("Tags to associate with the application."),
    }),
    handler: (input, client) => client.createApp(input),
  }),
  defineTool({
    name: "CreateReplicationJob",
    description:
      "Creates a replication job that periodically replicates a server to AWS, producing AMIs on each run.",
    method: "POST",
    path: targetPath("CreateReplicationJob"),
    inputSchema: z.object({
      serverId: serverIdSchema,
      seedReplicationTime: timestampSchema,
      frequency: z.number().int().optional().describe("Hours between consecutive replication runs."),
      runOnce: z.boolean().optional().describe("Run the replication job one time."),
      licenseType: licenseTypeSchema,
      roleName: roleNameSchema,
      description: z.string().max(256).optional().describe("The description of the replication job."),
      numberOfRecentAmisToKeep: z
        .number()
        .int()
        .optional()
        .describe("Maximum number of SMS-created AMIs to retain."),
      encrypted: z.boolean().optional().describe("Whether the replication job produces encrypted AMIs."),
      kmsKeyId: z.string().max(256).optional().describe("KMS key ID, alias or ARN."),
    }),
    handler: (input, client) => client.createReplicationJob(input),
  }),
  defineTool({
    name: "DeleteApp",
    description:
      "Deletes an application, optionally stopping its replication jobs and terminating its CloudFormation stack.",
    method: "POST",
    path: targetPath("DeleteApp"),
    inputSchema: z.object({
      appId: appIdSchema.optional(),
      forceStopAppReplication: z
        .boolean()
        .optional()
        .describe("Stop all replication jobs of the application's servers."),
      forceTerminateApp: z
        .boolean()
        .optional()
        .describe("Terminate the stack corresponding to the application."),
    }),
    handler: (input, client) => client.deleteApp(input),
  }),
  defineTool({
    name: "DeleteAppLaunchConfiguration",
    description: "Deletes the launch configuration for the specified application.",
    method: "POST",
    path: targetPath("DeleteAppLaunchConfiguration"),
    inputSchema: z.object({ appId: appIdSchema.optional() }),
    handler: (input, client) => client.deleteAppLaunchConfiguration(input),
  }),
  defineTool({
    name: "DeleteAppReplicationConfiguration",
    description: "Deletes the replication configuration for the specified application.",
    method: "POST",
    path: targetPath("DeleteAppReplicationConfiguration"),
    inputSchema: z.object({ appId: appIdSchema.optional() }),
    handler: (input, client) => client.deleteAppReplicationConfiguration(input),
  }),
  defineTool({
    name: "DeleteAppValidationConfiguration",
    description: "Deletes the validation configuration for the specified application.",
    method: "POST",
    path: targetPath("DeleteAppValidationConfiguration"),
    inputSchema: z.object({ appId: validatedAppIdSchema }),
    handler: (input, client) => client.deleteAppValidationConfiguration(input),
  }),
  defineTool({
    name: "DeleteReplicationJob",
    description:
      "Deletes a replication job. No further replication runs occur and the artifacts S3 bucket contents are removed; AMIs are kept.",
    method: "POST",
    path: targetPath("DeleteReplicationJob"),
    inputSchema: z.object({ replicationJobId: replicationJobIdSchema }),
    handler: (input, client) => client.deleteReplicationJob(input),
  }),
  defineTool({
    name: "DeleteServerCatalog",
    description: "Deletes all servers from the server catalog.",
    method: "POST",
    path: targetPath("DeleteServerCatalog"),
    inputSchema: z.object({}),
    handler: (input, client) => client.deleteServerCatalog(input),
  }),
  defineTool({
    name: "DisassociateConnector",
    description:
      "Disassociates a connector from Server Migration Service so it can no longer support replication jobs.",
    method: "POST",
    path: targetPath("DisassociateConnector"),
    inputSchema: z.object({ connectorId: connectorIdSchema }),
    handler: (input, client) => client.disassociateConnector(input),
  }),
  defineTool({
    name: "GenerateChangeSet",
    description:
      "Generates a target change set for the currently launched stack and writes it to an S3 object.",
    method: "POST",
    path: targetPath("GenerateChangeSet"),
    inputSchema: z.object({
      appId: appIdSchema.optional(),
      changesetFormat: outputFormatSchema,
    }),
    handler: (input, client) => client.generateChangeSet(input),
  }),
  defineTool({
    name: "GenerateTemplate",
    description:
      "Generates a CloudFormation template from the current launch configuration and writes it to an S3 object.",
    method: "POST",
    path: targetPath("GenerateTemplate"),
    inputSchema: z.object({
      appId: appIdSchema.optional(),
      templateFormat: outputFormatSchema,
    }),
    handler: (input, client) => client.generateTemplate(input),
  }),
  defineTool({
    name: "GetApp",
    description: "Retrieves information about the specified application.",
    method: "POST",
    path: targetPath("GetApp"),
    inputSchema: z.object({ appId: appIdSchema.optional() }),
    handler: (input, client) => client.getApp(input),
  }),
  defineTool({
    name: "GetAppLaunchConfiguration",
    description: "Retrieves the launch configuration associated with the specified application.",
    method: "POST",
    path: targetPath("GetAppLaunchConfiguration"),
    inputSchema: z.object({ appId: appIdSchema.optional() }),
    handler: (input, client) => client.getAppLaunchConfiguration(input),
  }),
  defineTool({
    name: "GetAppReplicationConfiguration",
    description: "Retrieves the replication configuration associated with the specified application.",
    method: "POST",
    path: targetPath("GetAppReplicationConfiguration"),
    inputSchema: z.object({ appId: appIdSchema.optional() }),
    handler: (input, client) => client.getAppReplicationConfiguration(input),
  }),
  defineTool({
    name: "GetAppValidationConfiguration",
    description: "Retrieves information about a configuration for validating an application.",
    method: "POST",
    path: targetPath("GetAppValidationConfiguration"),
    inputSchema: z.object({ appId: validatedAppIdSchema }),
    handler: (input, client) => client.getAppValidationConfiguration(input),
  }),
  defineTool({
    name: "GetAppValidationOutput",
    description: "Retrieves output from validating an application.",
    method: "POST",
    path: targetPath("GetAppValidationOutput"),
    inputSchema: z.object({ appId: validatedAppIdSchema }),
    handler: (input, client) => client.getAppValidationOutput(input),
  }),
  defineTool({
    name: "GetConnectors",
    description: "Describes the connectors registered with Server Migration Service.",
    method: "POST",
    path: targetPath("GetConnectors"),
    inputSchema: z.object({ maxResults: maxResultsSchema, nextToken: nextTokenSchema }),
    handler: (input, client) => client.getConnectors(input),
  }),
  defineTool({
    name: "GetReplicationJobs",
    description:
      "Describes the specified replication job, or all replication jobs when no ID is given.",
    method: "POST",
    path: targetPath("GetReplicationJobs"),
    inputSchema: z.object({
      replicationJobId: replicationJobIdSchema.optional(),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) => client.getReplicationJobs(input),
  }),
  defineTool({
    name: "GetReplicationRuns",
    description: "Describes the replication runs for the specified replication job.",
    method: "POST",
    path: targetPath("GetReplicationRuns"),
    inputSchema: z.object({
      replicationJobId: replicationJobIdSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) => client.getReplicationRuns(input),
  }),
  defineTool({
    name: "GetServers",
    description:
      "Describes the servers in your server catalog. Import them first with ImportServerCatalog.",
    method: "POST",
    path: targetPath("GetServers"),
    inputSchema: z.object({
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      vmServerAddressList: z
        .array(vmServerAddressSchema)
        .optional()
        .describe("The server addresses to describe."),
    }),
    handler: (input, client) => client.getServers(input),
  }),
  defineTool({
    name: "ImportAppCatalog",
    description: "Allows application import from Migration Hub.",
    method: "POST",
    path: targetPath("ImportAppCatalog"),
    inputSchema: z.object({ roleName: roleNameSchema }),
    handler: (input, client) => client.importAppCatalog(input),
  }),
  defineTool({
    name: "ImportServerCatalog",
    description:
      "Gathers a complete list of on-premises servers. Connectors must be installed and monitoring all servers.",
    method: "POST",
    path: targetPath("ImportServerCatalog"),
    inputSchema: z.object({}),
    handler: (input, client) => client.importServerCatalog(input),
  }),
  defineTool({
    name: "LaunchApp",
    description: "Launches the specified application as a stack in CloudFormation.",
    method: "POST",
    path: targetPath("LaunchApp"),
    inputSchema: z.object({ appId: appIdSchema.optional() }),
    handler: (input, client) => client.launchApp(input),
  }),
  defineTool({
    name: "ListApps",
    description: "Retrieves summaries for all applications, optionally filtered by IDs.",
    method: "POST",
    path: targetPath("ListApps"),
    inputSchema: z.object({
      appIds: z.array(appIdSchema).optional().describe("The unique application IDs."),
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) => client.listApps(input),
  }),
  defineTool({
    name: "NotifyAppValidationOutput",
    description: "Provides information to SMS about whether application validation was successful.",
    method: "POST",
    path: targetPath("NotifyAppValidationOutput"),
    inputSchema: z.object({
      appId: validatedAppIdSchema,
      notificationContext: z
        .object({
          validationId: z.string().max(256).optional().describe("The ID of the validation."),
          status: validationStatusSchema.optional(),
          statusMessage: z.string().max(2500).optional().describe("The status message."),
        })
        .optional()
        .describe("The notification information."),
    }),
    handler: (input, client) => client.notifyAppValidationOutput(input),
  }),
  defineTool({
    name: "PutAppLaunchConfiguration",
    description: "Creates or updates the launch configuration for the specified application.",
    method: "POST",
    path: targetPath("PutAppLaunchConfiguration"),
    inputSchema: z.object({
      appId: appIdSchema.optional(),
      roleName: roleNameSchema,
      autoLaunch: z
        .boolean()
        .optional()
        .describe("Launch automatically after replication completes."),
      serverGroupLaunchConfigurations: z
        .array(serverGroupLaunchConfigurationSchema)
        .optional()
        .describe("Launch configurations for server groups."),
    }),
    handler: (input, client) => client.putAppLaunchConfiguration(input),
  }),
  defineTool({
    name: "PutAppReplicationConfiguration",
    description: "Creates or updates the replication configuration for the specified application.",
    method: "POST",
    path: targetPath("PutAppReplicationConfiguration"),
    inputSchema: z.object({
      appId: appIdSchema.optional(),
      serverGroupReplicationConfigurations: z
        .array(serverGroupReplicationConfigurationSchema)
        .optional()
        .describe("Replication configurations for server groups."),
    }),
    handler: (input, client) => client.putAppReplicationConfiguration(input),
  }),
  defineTool({
    name: "PutAppValidationConfiguration",
    description: "Creates or updates a validation configuration for the specified application.",
    method: "POST",
    path: targetPath("PutAppValidationConfiguration"),
    inputSchema: z.object({
      appId: validatedAppIdSchema,
      appValidationConfigurations: z
        .array(appValidationConfigurationSchema)
        .optional()
        .describe("Configuration for application validation."),
      serverGroupValidationConfigurations: z
        .array(serverGroupValidationConfigurationSchema)
        .optional()
        .describe("Configuration for instance validation."),
    }),
    handler: (input, client) => client.putAppValidationConfiguration(input),
  }),
  defineTool({
    name: "StartAppReplication",
    description:
      "Starts replicating the specified application by creating replication jobs for each server in it.",
    method: "POST",
    path: targetPath("StartAppReplication"),
    inputSchema: z.object({ appId: appIdSchema.optional() }),
    handler: (input, client) => client.startAppReplication(input),
  }),
  defineTool({
    name: "StartOnDemandAppReplication",
    description: "Starts an on-demand replication run for the specified application.",
    method: "POST",
    path: targetPath("StartOnDemandAppReplication"),
    inputSchema: z.object({
      appId: appIdSchema,
      description: z.string().max(256).optional().describe("The description of the replication run."),
    }),
    handler: (input, client) => client.startOnDemandAppReplication(input),
  }),
  defineTool({
    name: "StartOnDemandReplicationRun",
    description:
      "Starts an on-demand replication run for the specified replication job, immediately and in addition to scheduled runs.",
    method: "POST",
    path: targetPath("StartOnDemandReplicationRun"),
    inputSchema: z.object({
      replicationJobId: replicationJobIdSchema,
      description: z.string().max(256).optional().describe("The description of the replication run."),
    }),
    handler: (input, client) => client.startOnDemandReplicationRun(input),
  }),
  defineTool({
    name: "StopAppReplication",
    description:
      "Stops replicating the specified application by deleting the replication job for each server in it.",
    method: "POST",
    path: targetPath("StopAppReplication"),
    inputSchema: z.object({ appId: appIdSchema.optional() }),
    handler: (input, client) => client.stopAppReplication(input),
  }),
  defineTool({
    name: "TerminateApp",
    description: "Terminates the CloudFormation stack for the specified application.",
    method: "POST",
    path: targetPath("TerminateApp"),
    inputSchema: z.object({ appId: appIdSchema.optional() }),
    handler: (input, client) => client.terminateApp(input),
  }),
  defineTool({
    name: "UpdateApp",
    description: "Updates the name, description, role, server groups or tags of an application.",
    method: "POST",
    path: targetPath("UpdateApp"),
    inputSchema: z.object({
      appId: appIdSchema.optional(),
      name: z.string().max(256).optional().describe("The new name of the application."),
      description: z.string().max(256).optional().describe("The new description."),
      roleName: roleNameSchema,
      serverGroups: z.array(serverGroupSchema).optional().describe("Server groups to update."),
      tags: z.array(tagSchema).optional().describe("Tags to associate with the application."),
    }),
    handler: (input, client) => client.updateApp(input),
  }),
  defineTool({
    name: "UpdateReplicationJob",
    description: "Updates the specified settings for the specified replication job.",
    method: "POST",
    path: targetPath("UpdateReplicationJob"),
    inputSchema: z.object({
      replicationJobId: replicationJobIdSchema,
      frequency: z.number().int().optional().describe("Hours between consecutive replication runs."),
      nextReplicationRunStartTime: timestampSchema.optional(),
      licenseType: licenseTypeSchema,
      roleName: roleNameSchema,
      description: z.string().max(256).optional().describe("The description of the replication job."),
      numberOfRecentAmisToKeep: z.number().int().optional(),
      encrypted: z.boolean().optional().describe("Whether the replication job produces encrypted AMIs."),
      kmsKeyId: z.string().max(256).optional().describe("KMS key ID, alias or ARN."),
    }),
    handler: (input, client) => client.updateReplicationJob(input),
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
  client?: SmsClient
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

import { redactError, sanitizeJson } from "./security";

/** Sentinel returned when an MCP payload violates the JSON budget caps. */
const INVALID_PAYLOAD = Symbol.for("orchid.invalidPayload");

/**
 * Wraps a tool schema so raw MCP input is first deep-copied with prototype
 * keys dropped and with depth/node caps enforced (ReDoS and deep-nesting DoS).
 */
export function hardenSchema(schema: z.ZodTypeAny): z.ZodTypeAny {
  return z.preprocess((value: unknown) => {
    try {
      return sanitizeJson(value) as z.ZodTypeAny;
    } catch {
      return INVALID_PAYLOAD;
    }
  }, schema);
}

interface MutableTool {
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown, client?: SmsClient) => Promise<unknown>;
}

for (const tool of MCP_TOOLS) {
  const mutable = tool as unknown as MutableTool;
  const originalSchema = mutable.inputSchema;
  const originalHandler = mutable.handler;
  const schema = hardenSchema(originalSchema);
  mutable.inputSchema = schema;
  mutable.handler = async (input: unknown, client?: SmsClient): Promise<unknown> => {
    const parsed = schema.parse(input);
    try {
      return await originalHandler(parsed, client);
    } catch (error) {
      throw redactError(error);
    }
  };
}

import { SmsApiError } from "./client";
import { redact } from "./security";

/**
 * Status-preserving error boundary for tool handlers.
 *
 * The hardening pass above collapses every failure into a plain `Error`, which
 * throws away the HTTP status and the parsed error body. An MCP caller needs
 * the status to tell a retryable throttle apart from a permanent rejection, so
 * SDK failures are re-wrapped with their status intact and their message
 * redacted.
 */
for (const tool of MCP_TOOLS) {
  const mutable = tool as unknown as {
    handler: (input: unknown, client?: SmsClient) => Promise<unknown>;
  };
  const previous = mutable.handler;
  mutable.handler = async (input: unknown, client?: SmsClient): Promise<unknown> => {
    try {
      return await previous(input, client);
    } catch (error) {
      if (error instanceof SmsApiError) {
        throw new SmsApiError(redact(error.message), error.status, error.body);
      }
      throw error;
    }
  };
}

/**
 * Status restoration stage.
 *
 * The redaction stage keeps `status` and `body` on a plain `Error`. Rebuilding
 * the typed {@link SmsApiError} here means a tool caller can branch on
 * `error.status` or `instanceof SmsApiError` exactly as with the raw SDK.
 */
for (const tool of MCP_TOOLS) {
  const mutable = tool as unknown as {
    handler: (input: unknown, client?: SmsClient) => Promise<unknown>;
  };
  const previous = mutable.handler;
  mutable.handler = async (input: unknown, client?: SmsClient): Promise<unknown> => {
    try {
      return await previous(input, client);
    } catch (error) {
      const diagnostic = error as { status?: unknown; body?: unknown; message?: unknown };
      if (typeof diagnostic.status === "number") {
        const message = typeof diagnostic.message === "string" ? diagnostic.message : "Request failed";
        throw new SmsApiError(redact(message), diagnostic.status, diagnostic.body);
      }
      throw error;
    }
  };
}
