/**
 * Semantic MCP server for the Amazon Nimble Studio API (2020-08-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  NimbleStudioClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type JsonObject,
  type QueryValue,
} from "./client";

const studioIdSchema = z.string().min(1).max(100).describe("The studio ID.");
const launchProfileIdSchema = z
  .string()
  .min(1)
  .max(22)
  .describe("The ID of the launch profile used to control access from the streaming session.");
const principalIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The principal ID. This currently supports an IAM Identity Center user ID.");
const sessionIdSchema = z.string().min(1).max(100).describe("The streaming session ID.");
const streamIdSchema = z.string().min(1).max(100).describe("The streaming session stream ID.");
const backupIdSchema = z.string().min(1).max(100).describe("The ID of the streaming session backup.");
const resourceIdSchema = z
  .string()
  .min(0)
  .max(22)
  .regex(/^[a-zA-Z0-9-_]*$/)
  .describe("An AWS-generated resource ID (alphanumeric, dash and underscore, up to 22 chars).");
const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The Amazon Resource Name (ARN) of the resource.");
const nextTokenSchema = z
  .string()
  .optional()
  .describe("The token for the next set of results, or null if there are no more results.");
const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("The maximum number of results to return in the response.");
const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Idempotency token for the request; the AWS SDK generates one when omitted.");
const stringListSchema = z.array(z.string()).describe("A list of strings.");
const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("A collection of labels, in the form of key-value pairs, that apply to the resource.");

const streamConfigurationSchema = z
  .object({
    clipboardMode: z.enum(["ENABLED", "DISABLED"]).describe("Clipboard mode for the session."),
    ec2InstanceTypes: z.array(z.string()).describe("EC2 instance types users can select."),
    streamingImageIds: z.array(z.string()).describe("Streaming images users can select."),
    automaticTerminationMode: z.enum(["DEACTIVATED", "ACTIVATED"]).optional(),
    maxSessionLengthInMinutes: z.number().int().min(1).max(43200).optional(),
    maxStoppedSessionLengthInMinutes: z.number().int().min(0).max(5760).optional(),
    sessionPersistenceMode: z.enum(["DEACTIVATED", "ACTIVATED"]).optional(),
    sessionBackup: z.record(z.unknown()).optional(),
    sessionStorage: z.record(z.unknown()).optional(),
    volumeConfiguration: z.record(z.unknown()).optional(),
  })
  .describe("Configuration for streaming workstations created using this launch profile.");

const memberSchema = z
  .object({
    persona: z.enum(["USER", "ADMINISTRATOR"]).describe("The persona for the member."),
    principalId: z.string().min(1).describe("The principal ID of the member."),
  })
  .describe("A member that is added to a launch profile or studio.");

const membersSchema = z
  .array(memberSchema)
  .min(1)
  .max(20)
  .describe("A list of members to add or update.");

const studioEncryptionConfigurationSchema = z
  .object({
    keyArn: z.string().min(4).max(2048).optional().describe("The ARN for the KMS key."),
    keyType: z
      .enum(["AWS_OWNED_KEY", "CUSTOMER_MANAGED_KEY"])
      .describe("The type of KMS key used to encrypt studio data."),
  })
  .describe("Configuration of the encryption method used for the studio.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: NimbleStudioClient) => Promise<unknown>;
}

interface ToolConfig {
  readonly operationId: string;
  readonly description: string;
  readonly fields: Record<string, z.ZodTypeAny>;
  readonly pathKeys: readonly string[];
  readonly queryKeys?: readonly string[];
  readonly bodyKeys?: readonly string[];
}

let sharedClient: NimbleStudioClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): NimbleStudioClient {
  if (sharedClient === null) {
    sharedClient = new NimbleStudioClient();
  }
  return sharedClient;
}

function endpointFor(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (found === undefined) {
    throw new Error(`No SDK endpoint registered for operation ${operationId}`);
  }
  return found;
}

function defineTool(config: ToolConfig): McpTool {
  const spec = endpointFor(config.operationId);
  const inputSchema = z.object(config.fields).strict();
  return {
    name: config.operationId,
    description: config.description,
    method: spec.method,
    path: spec.path,
    inputSchema,
    handler: (input: unknown, client?: NimbleStudioClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const pathParams: Record<string, string | number> = {};
      for (const key of config.pathKeys) {
        const value = parsed[key];
        if (typeof value === "string" || typeof value === "number") {
          pathParams[key] = value;
        }
      }
      const query: Record<string, QueryValue> = {};
      for (const key of config.queryKeys ?? []) {
        const value = parsed[key];
        if (value !== undefined) {
          query[key] = value as QueryValue;
        }
      }
      const body: JsonObject = {};
      for (const key of config.bodyKeys ?? []) {
        const value = parsed[key];
        if (value !== undefined) {
          body[key] = value;
        }
      }
      const clientToken = parsed.clientToken;
      return (client ?? getSharedClient()).call(config.operationId, pathParams, {
        query,
        body: (config.bodyKeys?.length ?? 0) > 0 ? body : undefined,
        clientToken: typeof clientToken === "string" ? clientToken : undefined,
      });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    operationId: "AcceptEulas",
    description: "Accept the EULAs required to use Amazon-provided streaming images in a studio.",
    pathKeys: ["studioId"],
    bodyKeys: ["eulaIds"],
    fields: {
      studioId: studioIdSchema,
      clientToken: clientTokenSchema,
      eulaIds: z.array(z.string()).optional().describe("The EULA IDs to accept."),
    },
  }),
  defineTool({
    operationId: "ListEulaAcceptances",
    description: "List the EULA acceptances that have been recorded for a studio.",
    pathKeys: ["studioId"],
    queryKeys: ["eulaIds", "nextToken"],
    fields: {
      studioId: studioIdSchema,
      eulaIds: z.array(z.string()).optional().describe("The list of EULA IDs previously accepted."),
      nextToken: nextTokenSchema,
    },
  }),
  defineTool({
    operationId: "CreateLaunchProfile",
    description:
      "Create a launch profile that controls artist access to studio components, instance types and images.",
    pathKeys: ["studioId"],
    bodyKeys: [
      "description",
      "ec2SubnetIds",
      "launchProfileProtocolVersions",
      "name",
      "streamConfiguration",
      "studioComponentIds",
      "tags",
    ],
    fields: {
      studioId: studioIdSchema,
      clientToken: clientTokenSchema,
      description: z.string().max(256).optional().describe("A human-readable description."),
      ec2SubnetIds: z.array(z.string()).min(0).max(6).describe("IDs of the EC2 subnets to use."),
      launchProfileProtocolVersions: z
        .array(z.string())
        .describe("Protocol versions; the only valid version is 2021-03-31."),
      name: z.string().min(1).max(64).describe("The name for the launch profile."),
      streamConfiguration: streamConfigurationSchema,
      studioComponentIds: z
        .array(z.string())
        .min(1)
        .max(100)
        .describe("Studio components usable with this launch profile."),
      tags: tagsSchema,
    },
  }),
  defineTool({
    operationId: "ListLaunchProfiles",
    description: "List all the launch profiles in a studio, optionally filtered by state or principal.",
    pathKeys: ["studioId"],
    queryKeys: ["maxResults", "nextToken", "principalId", "states"],
    fields: {
      studioId: studioIdSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      principalId: z.string().optional().describe("The principal ID of a studio user."),
      states: z.array(z.string()).optional().describe("Filter to launch profiles in these states."),
    },
  }),
  defineTool({
    operationId: "CreateStreamingImage",
    description: "Create a streaming image resource in a studio from an EC2 machine image.",
    pathKeys: ["studioId"],
    bodyKeys: ["description", "ec2ImageId", "name", "tags"],
    fields: {
      studioId: studioIdSchema,
      clientToken: clientTokenSchema,
      description: z.string().max(256).optional().describe("A human-readable description."),
      ec2ImageId: z
        .string()
        .regex(/^ami-[0-9A-z]+$/)
        .describe("The ID of an EC2 machine image."),
      name: z.string().max(64).describe("A friendly name for the streaming image."),
      tags: tagsSchema,
    },
  }),
  defineTool({
    operationId: "ListStreamingImages",
    description: "List the streaming image resources available to a studio.",
    pathKeys: ["studioId"],
    queryKeys: ["nextToken", "owner"],
    fields: {
      studioId: studioIdSchema,
      nextToken: nextTokenSchema,
      owner: z.string().optional().describe("Filter to streaming images with the given owner."),
    },
  }),
  defineTool({
    operationId: "CreateStreamingSession",
    description:
      "Create a streaming session (virtual workstation) in a studio from a launch profile.",
    pathKeys: ["studioId"],
    bodyKeys: ["ec2InstanceType", "launchProfileId", "ownedBy", "streamingImageId", "tags"],
    fields: {
      studioId: studioIdSchema,
      clientToken: clientTokenSchema,
      ec2InstanceType: z.string().optional().describe("The EC2 instance type for the session."),
      launchProfileId: z.string().min(1).describe("The launch profile controlling access."),
      ownedBy: z.string().optional().describe("The user ID that will own the session."),
      streamingImageId: resourceIdSchema.optional(),
      tags: tagsSchema,
    },
  }),
  defineTool({
    operationId: "ListStreamingSessions",
    description: "List the streaming sessions in a studio, filtered by creator, owner or IDs.",
    pathKeys: ["studioId"],
    queryKeys: ["createdBy", "nextToken", "ownedBy", "sessionIds"],
    fields: {
      studioId: studioIdSchema,
      createdBy: z.string().optional().describe("Filter to sessions created by this user."),
      nextToken: nextTokenSchema,
      ownedBy: z.string().optional().describe("Filter to sessions owned by this user."),
      sessionIds: z.string().optional().describe("Filter to only these session IDs."),
    },
  }),
  defineTool({
    operationId: "CreateStreamingSessionStream",
    description: "Create a stream (active connection) for an existing streaming session.",
    pathKeys: ["studioId", "sessionId"],
    bodyKeys: ["expirationInSeconds"],
    fields: {
      studioId: studioIdSchema,
      sessionId: sessionIdSchema,
      clientToken: clientTokenSchema,
      expirationInSeconds: z
        .number()
        .int()
        .min(60)
        .max(3600)
        .optional()
        .describe("The expiration time in seconds."),
    },
  }),
  defineTool({
    operationId: "CreateStudio",
    description: "Create a new Nimble Studio with admin and user IAM roles for the portal.",
    pathKeys: [],
    bodyKeys: [
      "adminRoleArn",
      "displayName",
      "studioEncryptionConfiguration",
      "studioName",
      "tags",
      "userRoleArn",
    ],
    fields: {
      clientToken: clientTokenSchema,
      adminRoleArn: z.string().max(2048).describe("The IAM role assumed by studio admins."),
      displayName: z.string().max(64).describe("A friendly name for the studio."),
      studioEncryptionConfiguration: studioEncryptionConfigurationSchema.optional(),
      studioName: z
        .string()
        .min(3)
        .max(64)
        .regex(/^[a-z0-9]*$/)
        .describe("The studio name used in the portal URL."),
      tags: tagsSchema,
      userRoleArn: z.string().max(2048).describe("The IAM role assumed by studio users."),
    },
  }),
  defineTool({
    operationId: "ListStudios",
    description: "List the studios in your AWS account in the requested region.",
    pathKeys: [],
    queryKeys: ["nextToken"],
    fields: { nextToken: nextTokenSchema },
  }),
  defineTool({
    operationId: "CreateStudioComponent",
    description:
      "Create a studio component such as an Active Directory, file system, render farm or license server.",
    pathKeys: ["studioId"],
    bodyKeys: [
      "configuration",
      "description",
      "ec2SecurityGroupIds",
      "initializationScripts",
      "name",
      "runtimeRoleArn",
      "scriptParameters",
      "secureInitializationRoleArn",
      "subtype",
      "tags",
      "type",
    ],
    fields: {
      studioId: studioIdSchema,
      clientToken: clientTokenSchema,
      configuration: z.record(z.unknown()).optional().describe("Configuration by component type."),
      description: z.string().max(256).optional().describe("A human-readable description."),
      ec2SecurityGroupIds: z
        .array(z.string())
        .min(0)
        .max(30)
        .optional()
        .describe("EC2 security groups controlling access."),
      initializationScripts: z
        .array(z.record(z.unknown()))
        .optional()
        .describe("Initialization scripts for the component."),
      name: z.string().max(64).describe("The name for the studio component."),
      runtimeRoleArn: z.string().max(2048).optional().describe("IAM role used while running."),
      scriptParameters: z
        .array(z.record(z.unknown()))
        .min(0)
        .max(30)
        .optional()
        .describe("Parameters for the component scripts."),
      secureInitializationRoleArn: z
        .string()
        .max(2048)
        .optional()
        .describe("IAM role used while the system script runs."),
      subtype: z
        .enum(["AWS_MANAGED_MICROSOFT_AD", "AMAZON_FSX_FOR_WINDOWS", "AMAZON_FSX_FOR_LUSTRE", "CUSTOM"])
        .optional()
        .describe("The specific subtype of the studio component."),
      tags: tagsSchema,
      type: z
        .enum(["ACTIVE_DIRECTORY", "SHARED_FILE_SYSTEM", "COMPUTE_FARM", "LICENSE_SERVICE", "CUSTOM"])
        .describe("The type of the studio component."),
    },
  }),
  defineTool({
    operationId: "ListStudioComponents",
    description: "List the studio components in a studio, filtered by state or type.",
    pathKeys: ["studioId"],
    queryKeys: ["maxResults", "nextToken", "states", "types"],
    fields: {
      studioId: studioIdSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
      states: z.array(z.string()).optional().describe("Filter to components in these states."),
      types: z.array(z.string()).optional().describe("Filter to components of these types."),
    },
  }),
  defineTool({
    operationId: "DeleteLaunchProfile",
    description: "Permanently delete a launch profile from a studio.",
    pathKeys: ["studioId", "launchProfileId"],
    fields: {
      studioId: studioIdSchema,
      launchProfileId: launchProfileIdSchema,
      clientToken: clientTokenSchema,
    },
  }),
  defineTool({
    operationId: "GetLaunchProfile",
    description: "Get a single launch profile by ID.",
    pathKeys: ["studioId", "launchProfileId"],
    fields: { studioId: studioIdSchema, launchProfileId: launchProfileIdSchema },
  }),
  defineTool({
    operationId: "UpdateLaunchProfile",
    description: "Update the name, description, protocol versions or configuration of a launch profile.",
    pathKeys: ["studioId", "launchProfileId"],
    bodyKeys: [
      "description",
      "launchProfileProtocolVersions",
      "name",
      "streamConfiguration",
      "studioComponentIds",
    ],
    fields: {
      studioId: studioIdSchema,
      launchProfileId: launchProfileIdSchema,
      clientToken: clientTokenSchema,
      description: z.string().max(256).optional().describe("A human-readable description."),
      launchProfileProtocolVersions: z.array(z.string()).optional(),
      name: z.string().min(1).max(64).optional().describe("The name for the launch profile."),
      streamConfiguration: streamConfigurationSchema.optional(),
      studioComponentIds: z.array(z.string()).min(1).max(100).optional(),
    },
  }),
  defineTool({
    operationId: "DeleteLaunchProfileMember",
    description: "Delete a user from launch profile membership.",
    pathKeys: ["studioId", "launchProfileId", "principalId"],
    fields: {
      studioId: studioIdSchema,
      launchProfileId: launchProfileIdSchema,
      principalId: principalIdSchema,
      clientToken: clientTokenSchema,
    },
  }),
  defineTool({
    operationId: "GetLaunchProfileMember",
    description: "Get a user's persona in launch profile membership.",
    pathKeys: ["studioId", "launchProfileId", "principalId"],
    fields: {
      studioId: studioIdSchema,
      launchProfileId: launchProfileIdSchema,
      principalId: principalIdSchema,
    },
  }),
  defineTool({
    operationId: "UpdateLaunchProfileMember",
    description: "Update a user's persona in launch profile membership.",
    pathKeys: ["studioId", "launchProfileId", "principalId"],
    bodyKeys: ["persona"],
    fields: {
      studioId: studioIdSchema,
      launchProfileId: launchProfileIdSchema,
      principalId: principalIdSchema,
      clientToken: clientTokenSchema,
      persona: z.enum(["USER"]).describe("The persona for the member."),
    },
  }),
  defineTool({
    operationId: "DeleteStreamingImage",
    description: "Delete a streaming image from a studio.",
    pathKeys: ["studioId", "streamingImageId"],
    fields: {
      studioId: studioIdSchema,
      streamingImageId: resourceIdSchema,
      clientToken: clientTokenSchema,
    },
  }),
  defineTool({
    operationId: "GetStreamingImage",
    description: "Get a streaming image by ID.",
    pathKeys: ["studioId", "streamingImageId"],
    fields: { studioId: studioIdSchema, streamingImageId: resourceIdSchema },
  }),
  defineTool({
    operationId: "UpdateStreamingImage",
    description: "Update the name or description of a streaming image.",
    pathKeys: ["studioId", "streamingImageId"],
    bodyKeys: ["description", "name"],
    fields: {
      studioId: studioIdSchema,
      streamingImageId: resourceIdSchema,
      clientToken: clientTokenSchema,
      description: z.string().max(256).optional().describe("The description."),
      name: z.string().max(64).optional().describe("A friendly name for the streaming image."),
    },
  }),
  defineTool({
    operationId: "DeleteStreamingSession",
    description: "Delete a streaming session; poll GetStreamingSession until it is DELETED.",
    pathKeys: ["studioId", "sessionId"],
    fields: {
      studioId: studioIdSchema,
      sessionId: sessionIdSchema,
      clientToken: clientTokenSchema,
    },
  }),
  defineTool({
    operationId: "GetStreamingSession",
    description: "Get a streaming session resource by ID.",
    pathKeys: ["studioId", "sessionId"],
    fields: { studioId: studioIdSchema, sessionId: sessionIdSchema },
  }),
  defineTool({
    operationId: "DeleteStudio",
    description: "Delete a studio resource.",
    pathKeys: ["studioId"],
    fields: { studioId: studioIdSchema, clientToken: clientTokenSchema },
  }),
  defineTool({
    operationId: "GetStudio",
    description: "Get a studio resource by ID.",
    pathKeys: ["studioId"],
    fields: { studioId: studioIdSchema },
  }),
  defineTool({
    operationId: "UpdateStudio",
    description: "Update the display name or IAM roles of a studio.",
    pathKeys: ["studioId"],
    bodyKeys: ["adminRoleArn", "displayName", "userRoleArn"],
    fields: {
      studioId: studioIdSchema,
      clientToken: clientTokenSchema,
      adminRoleArn: z.string().max(2048).optional().describe("The IAM role for studio admins."),
      displayName: z.string().max(64).optional().describe("A friendly name for the studio."),
      userRoleArn: z.string().max(2048).optional().describe("The IAM role for studio users."),
    },
  }),
  defineTool({
    operationId: "DeleteStudioComponent",
    description: "Delete a studio component resource.",
    pathKeys: ["studioId", "studioComponentId"],
    fields: {
      studioId: studioIdSchema,
      studioComponentId: resourceIdSchema,
      clientToken: clientTokenSchema,
    },
  }),
  defineTool({
    operationId: "GetStudioComponent",
    description: "Get a studio component resource by ID.",
    pathKeys: ["studioId", "studioComponentId"],
    fields: { studioId: studioIdSchema, studioComponentId: resourceIdSchema },
  }),
  defineTool({
    operationId: "UpdateStudioComponent",
    description: "Update the configuration, scripts or metadata of a studio component.",
    pathKeys: ["studioId", "studioComponentId"],
    bodyKeys: [
      "configuration",
      "description",
      "ec2SecurityGroupIds",
      "initializationScripts",
      "name",
      "runtimeRoleArn",
      "scriptParameters",
      "secureInitializationRoleArn",
      "subtype",
      "type",
    ],
    fields: {
      studioId: studioIdSchema,
      studioComponentId: resourceIdSchema,
      clientToken: clientTokenSchema,
      configuration: z.record(z.unknown()).optional().describe("Configuration by component type."),
      description: z.string().max(256).optional().describe("The description."),
      ec2SecurityGroupIds: z.array(z.string()).min(0).max(30).optional(),
      initializationScripts: z.array(z.record(z.unknown())).optional(),
      name: z.string().max(64).optional().describe("The name for the studio component."),
      runtimeRoleArn: z.string().max(2048).optional(),
      scriptParameters: z.array(z.record(z.unknown())).min(0).max(30).optional(),
      secureInitializationRoleArn: z.string().max(2048).optional(),
      subtype: z
        .enum(["AWS_MANAGED_MICROSOFT_AD", "AMAZON_FSX_FOR_WINDOWS", "AMAZON_FSX_FOR_LUSTRE", "CUSTOM"])
        .optional(),
      type: z
        .enum(["ACTIVE_DIRECTORY", "SHARED_FILE_SYSTEM", "COMPUTE_FARM", "LICENSE_SERVICE", "CUSTOM"])
        .optional(),
    },
  }),
  defineTool({
    operationId: "DeleteStudioMember",
    description: "Delete a user from studio membership.",
    pathKeys: ["studioId", "principalId"],
    fields: {
      studioId: studioIdSchema,
      principalId: principalIdSchema,
      clientToken: clientTokenSchema,
    },
  }),
  defineTool({
    operationId: "GetStudioMember",
    description: "Get a user's membership in a studio.",
    pathKeys: ["studioId", "principalId"],
    fields: { studioId: studioIdSchema, principalId: principalIdSchema },
  }),
  defineTool({
    operationId: "GetEula",
    description: "Get a EULA resource by ID.",
    pathKeys: ["eulaId"],
    fields: { eulaId: resourceIdSchema },
  }),
  defineTool({
    operationId: "GetLaunchProfileDetails",
    description:
      "Get a launch profile together with the streaming images and studio component summaries it can use.",
    pathKeys: ["studioId", "launchProfileId"],
    fields: { studioId: studioIdSchema, launchProfileId: launchProfileIdSchema },
  }),
  defineTool({
    operationId: "GetLaunchProfileInitialization",
    description:
      "Get the initialization data (scripts, security groups, directory info) needed to connect to a launch profile.",
    pathKeys: ["studioId", "launchProfileId"],
    queryKeys: ["launchProfileProtocolVersions", "launchPurpose", "platform"],
    fields: {
      studioId: studioIdSchema,
      launchProfileId: launchProfileIdSchema,
      launchProfileProtocolVersions: stringListSchema.describe(
        "The launch profile protocol versions supported by the client."
      ),
      launchPurpose: z.string().describe("The launch purpose."),
      platform: z.string().describe("The platform, either Windows or Linux."),
    },
  }),
  defineTool({
    operationId: "GetStreamingSessionBackup",
    description: "Get a streaming session backup resource by ID.",
    pathKeys: ["studioId", "backupId"],
    fields: { studioId: studioIdSchema, backupId: backupIdSchema },
  }),
  defineTool({
    operationId: "GetStreamingSessionStream",
    description: "Get a streaming session stream; the url property connects the DCV client.",
    pathKeys: ["studioId", "sessionId", "streamId"],
    fields: {
      studioId: studioIdSchema,
      sessionId: sessionIdSchema,
      streamId: streamIdSchema,
    },
  }),
  defineTool({
    operationId: "ListEulas",
    description: "List the EULA resources available in the account.",
    pathKeys: [],
    queryKeys: ["eulaIds", "nextToken"],
    fields: {
      eulaIds: z.array(z.string()).optional().describe("The list of EULA IDs to return."),
      nextToken: nextTokenSchema,
    },
  }),
  defineTool({
    operationId: "ListLaunchProfileMembers",
    description: "Get all users in a given launch profile membership.",
    pathKeys: ["studioId", "launchProfileId"],
    queryKeys: ["maxResults", "nextToken"],
    fields: {
      studioId: studioIdSchema,
      launchProfileId: launchProfileIdSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    },
  }),
  defineTool({
    operationId: "PutLaunchProfileMembers",
    description: "Add or update users with a given persona in launch profile membership.",
    pathKeys: ["studioId", "launchProfileId"],
    bodyKeys: ["identityStoreId", "members"],
    fields: {
      studioId: studioIdSchema,
      launchProfileId: launchProfileIdSchema,
      clientToken: clientTokenSchema,
      identityStoreId: z.string().min(1).describe("The ID of the identity store."),
      members: membersSchema,
    },
  }),
  defineTool({
    operationId: "ListStreamingSessionBackups",
    description: "List the backups of streaming sessions in a studio.",
    pathKeys: ["studioId"],
    queryKeys: ["nextToken", "ownedBy"],
    fields: {
      studioId: studioIdSchema,
      nextToken: nextTokenSchema,
      ownedBy: z.string().optional().describe("Filter to backups owned by this user."),
    },
  }),
  defineTool({
    operationId: "ListStudioMembers",
    description: "Get all admin users in a given studio membership.",
    pathKeys: ["studioId"],
    queryKeys: ["maxResults", "nextToken"],
    fields: {
      studioId: studioIdSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    },
  }),
  defineTool({
    operationId: "PutStudioMembers",
    description: "Add or update users with a given persona in studio membership.",
    pathKeys: ["studioId"],
    bodyKeys: ["identityStoreId", "members"],
    fields: {
      studioId: studioIdSchema,
      clientToken: clientTokenSchema,
      identityStoreId: z.string().min(1).describe("The ID of the identity store."),
      members: membersSchema,
    },
  }),
  defineTool({
    operationId: "ListTagsForResource",
    description: "Get the tags for a resource, given its Amazon Resource Name (ARN).",
    pathKeys: ["resourceArn"],
    fields: { resourceArn: resourceArnSchema },
  }),
  defineTool({
    operationId: "TagResource",
    description: "Create tags for a resource, given its ARN.",
    pathKeys: ["resourceArn"],
    bodyKeys: ["tags"],
    fields: {
      resourceArn: resourceArnSchema,
      tags: z.record(z.string()).optional().describe("The tags to apply to the resource."),
    },
  }),
  defineTool({
    operationId: "StartStreamingSession",
    description: "Transition a streaming session from STOPPED into READY, optionally from a backup.",
    pathKeys: ["studioId", "sessionId"],
    bodyKeys: ["backupId"],
    fields: {
      studioId: studioIdSchema,
      sessionId: sessionIdSchema,
      clientToken: clientTokenSchema,
      backupId: z.string().optional().describe("The ID of the backup to restore."),
    },
  }),
  defineTool({
    operationId: "StartStudioSSOConfigurationRepair",
    description: "Repair the IAM Identity Center configuration for a studio.",
    pathKeys: ["studioId"],
    fields: { studioId: studioIdSchema, clientToken: clientTokenSchema },
  }),
  defineTool({
    operationId: "StopStreamingSession",
    description: "Transition a streaming session from READY into STOPPED.",
    pathKeys: ["studioId", "sessionId"],
    bodyKeys: ["volumeRetentionMode"],
    fields: {
      studioId: studioIdSchema,
      sessionId: sessionIdSchema,
      clientToken: clientTokenSchema,
      volumeRetentionMode: z
        .enum(["RETAIN", "DELETE"])
        .optional()
        .describe("Whether to retain or delete the EBS volumes."),
    },
  }),
  defineTool({
    operationId: "UntagResource",
    description: "Delete the given tag keys from a resource.",
    pathKeys: ["resourceArn"],
    queryKeys: ["tagKeys"],
    fields: {
      resourceArn: resourceArnSchema,
      tagKeys: z.array(z.string()).describe("One or more tag keys to remove."),
    },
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
  client?: NimbleStudioClient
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
