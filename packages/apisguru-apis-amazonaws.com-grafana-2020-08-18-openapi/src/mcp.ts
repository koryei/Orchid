/**
 * Semantic MCP server for the Amazon Managed Grafana API (grafana, 2020-08-18).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  GrafanaClient,
  type CreateWorkspaceApiKeyRequest,
  type CreateWorkspaceRequest,
  type JsonObject,
  type ListPermissionsQuery,
  type ListVersionsQuery,
  type ListWorkspacesQuery,
  type TagResourceRequest,
  type UpdatePermissionsRequest,
  type UpdateWorkspaceAuthenticationRequest,
  type UpdateWorkspaceConfigurationRequest,
  type UpdateWorkspaceRequest,
} from "./client";

const workspaceIdSchema = z
  .string()
  .regex(/^g-[0-9a-f]{10}$/)
  .describe("The workspace ID, formatted as g- followed by 10 lowercase hex characters.");

const licenseTypeSchema = z
  .enum(["ENTERPRISE", "ENTERPRISE_FREE_TRIAL"])
  .describe("The Grafana Enterprise license type.");

const keyNameSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("The name of the Grafana API key, 1-100 characters.");

const resourceArnSchema = z
  .string()
  .min(1)
  .describe("The ARN of the resource, e.g. arn:aws:grafana:us-east-1:123456789012:/workspaces/g-0123456789.");

const nextTokenSchema = z
  .string()
  .describe("Pagination token obtained from a previous truncated list response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return, 1-100.");

const tagMapSchema = z
  .record(z.string().min(1).max(128), z.string().max(256))
  .describe("A map of at most 50 tag keys to tag values.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .describe("One or more tag keys to remove from the resource.");

const authenticationProvidersSchema = z
  .array(z.enum(["AWS_SSO", "SAML"]))
  .describe("The user authentication providers used by the workspace.");

const samlConfigurationSchema = z
  .object({
    idpMetadata: z
      .object({
        url: z.string().min(1).max(2048).describe("URL of the IdP metadata document.").optional(),
        xml: z.string().describe("The full IdP metadata in XML format.").optional(),
      })
      .describe("The identity provider metadata."),
    assertionAttributes: z
      .record(z.string(), z.string())
      .describe("SAML assertion attribute to workspace user field mapping.")
      .optional(),
    allowedOrganizations: z
      .array(z.string().min(1).max(256))
      .describe("Organizations in the SAML assertion allowed to use the workspace.")
      .optional(),
    loginValidityDuration: z
      .number()
      .int()
      .describe("How long, in seconds, a SAML sign-on session stays valid.")
      .optional(),
    roleValues: z
      .object({
        admin: z.array(z.string().min(1).max(256)).describe("Groups granted Admin.").optional(),
        editor: z.array(z.string().min(1).max(256)).describe("Groups granted Editor.").optional(),
      })
      .describe("Maps SAML assertion groups to Grafana roles.")
      .optional(),
  })
  .describe("SAML configuration for the workspace.");

const createWorkspaceSchema = z.object({
  accountAccessType: z
    .enum(["CURRENT_ACCOUNT", "ORGANIZATION"])
    .describe("Whether the workspace accesses resources in this account only or the organization."),
  authenticationProviders: authenticationProvidersSchema,
  permissionType: z
    .enum(["CUSTOMER_MANAGED", "SERVICE_MANAGED"])
    .describe("Who manages the IAM roles and permissions for the workspace."),
  clientToken: z.string().regex(/^[!-~]{1,64}$/).describe("Optional idempotency token.").optional(),
  configuration: z.string().min(2).max(65536).describe("The workspace configuration string.").optional(),
  grafanaVersion: z.string().min(1).max(255).describe("The Grafana version to run.").optional(),
  organizationRoleName: z
    .string()
    .min(1)
    .max(2048)
    .describe("The IAM role used with Organizations.")
    .optional(),
  stackSetName: z
    .string()
    .describe("The CloudFormation stack set used to generate IAM roles.")
    .optional(),
  tags: tagMapSchema.optional(),
  workspaceDescription: z.string().max(2048).describe("A description for the workspace.").optional(),
  workspaceName: z
    .string()
    .regex(/^[a-zA-Z0-9-._~]{1,255}$/)
    .describe("The workspace name.")
    .optional(),
  workspaceRoleArn: z
    .string()
    .min(1)
    .max(2048)
    .describe("The IAM role the workspace uses.")
    .optional(),
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: GrafanaClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: GrafanaClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: GrafanaClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: GrafanaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): GrafanaClient {
  if (sharedClient === null) {
    sharedClient = new GrafanaClient();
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
    handler: (input: unknown, client?: GrafanaClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Drops undefined optional values so only supplied fields reach the wire. */
function compact<T extends Record<string, unknown>>(source: T): Partial<T> {
  const out: Partial<T> = {};
  for (const key of Object.keys(source)) {
    const value = source[key];
    if (value !== undefined) {
      out[key as keyof T] = value as T[keyof T];
    }
  }
  return out;
}

const licensesPath = "/workspaces/{workspaceId}/licenses/{licenseType}";
const workspacePath = "/workspaces/{workspaceId}";
const apiKeysPath = "/workspaces/{workspaceId}/apikeys";
const apiKeyPath = "/workspaces/{workspaceId}/apikeys/{keyName}";
const authenticationPath = "/workspaces/{workspaceId}/authentication";
const configurationPath = "/workspaces/{workspaceId}/configuration";
const permissionsPath = "/workspaces/{workspaceId}/permissions";
const tagsPath = "/tags/{resourceArn}";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateLicense",
    description: "Assigns a Grafana Enterprise license to an Amazon Managed Grafana workspace.",
    method: "POST",
    path: licensesPath,
    inputSchema: z.object({ workspaceId: workspaceIdSchema, licenseType: licenseTypeSchema }),
    handler: (input, client) => client.associateLicense(input.workspaceId, input.licenseType),
  }),
  defineTool({
    name: "DisassociateLicense",
    description: "Removes the Grafana Enterprise license from an Amazon Managed Grafana workspace.",
    method: "DELETE",
    path: licensesPath,
    inputSchema: z.object({ workspaceId: workspaceIdSchema, licenseType: licenseTypeSchema }),
    handler: (input, client) => client.disassociateLicense(input.workspaceId, input.licenseType),
  }),
  defineTool({
    name: "CreateWorkspace",
    description: "Creates an Amazon Managed Grafana workspace.",
    method: "POST",
    path: "/workspaces",
    inputSchema: createWorkspaceSchema,
    handler: (input, client) => {
      const body: CreateWorkspaceRequest = {
        accountAccessType: input.accountAccessType,
        authenticationProviders: input.authenticationProviders,
        permissionType: input.permissionType,
        ...compact({
          clientToken: input.clientToken,
          configuration: input.configuration,
          grafanaVersion: input.grafanaVersion,
          organizationRoleName: input.organizationRoleName,
          stackSetName: input.stackSetName,
          tags: input.tags,
          workspaceDescription: input.workspaceDescription,
          workspaceName: input.workspaceName,
          workspaceRoleArn: input.workspaceRoleArn,
        } as JsonObject),
      };
      return client.createWorkspace(body);
    },
  }),
  defineTool({
    name: "ListWorkspaces",
    description: "Returns a list of Amazon Managed Grafana workspaces in the account.",
    method: "GET",
    path: "/workspaces",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const query: ListWorkspacesQuery = compact({
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      });
      return client.listWorkspaces(query);
    },
  }),
  defineTool({
    name: "CreateWorkspaceApiKey",
    description: "Creates a Grafana API key for the workspace.",
    method: "POST",
    path: apiKeysPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      keyName: keyNameSchema,
      keyRole: z.string().min(1).describe("The permission level of the key: VIEWER, EDITOR or ADMIN."),
      secondsToLive: z
        .number()
        .int()
        .min(1)
        .max(2592000)
        .describe("Seconds until the key expires, at most 30 days."),
    }),
    handler: (input, client) => {
      const body: CreateWorkspaceApiKeyRequest = {
        keyName: input.keyName,
        keyRole: input.keyRole,
        secondsToLive: input.secondsToLive,
      };
      return client.createWorkspaceApiKey(input.workspaceId, body);
    },
  }),
  defineTool({
    name: "DeleteWorkspace",
    description: "Deletes an Amazon Managed Grafana workspace.",
    method: "DELETE",
    path: workspacePath,
    inputSchema: z.object({ workspaceId: workspaceIdSchema }),
    handler: (input, client) => client.deleteWorkspace(input.workspaceId),
  }),
  defineTool({
    name: "DescribeWorkspace",
    description: "Displays information about one Amazon Managed Grafana workspace.",
    method: "GET",
    path: workspacePath,
    inputSchema: z.object({ workspaceId: workspaceIdSchema }),
    handler: (input, client) => client.describeWorkspace(input.workspaceId),
  }),
  defineTool({
    name: "UpdateWorkspace",
    description: "Modifies an existing Amazon Managed Grafana workspace.",
    method: "PUT",
    path: workspacePath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      accountAccessType: z.enum(["CURRENT_ACCOUNT", "ORGANIZATION"]).optional(),
      permissionType: z.enum(["CUSTOMER_MANAGED", "SERVICE_MANAGED"]).optional(),
      organizationRoleName: z.string().min(1).max(2048).optional(),
      stackSetName: z.string().optional(),
      workspaceDescription: z.string().max(2048).optional(),
      workspaceName: z.string().regex(/^[a-zA-Z0-9-._~]{1,255}$/).optional(),
      workspaceRoleArn: z.string().min(1).max(2048).optional(),
      removeVpcConfiguration: z.boolean().optional(),
      removeNetworkAccessConfiguration: z.boolean().optional(),
    }),
    handler: (input, client) => {
      const body: UpdateWorkspaceRequest = compact({
        accountAccessType: input.accountAccessType,
        permissionType: input.permissionType,
        organizationRoleName: input.organizationRoleName,
        stackSetName: input.stackSetName,
        workspaceDescription: input.workspaceDescription,
        workspaceName: input.workspaceName,
        workspaceRoleArn: input.workspaceRoleArn,
        removeVpcConfiguration: input.removeVpcConfiguration,
        removeNetworkAccessConfiguration: input.removeNetworkAccessConfiguration,
      });
      return client.updateWorkspace(input.workspaceId, body);
    },
  }),
  defineTool({
    name: "DeleteWorkspaceApiKey",
    description: "Deletes a Grafana API key for the workspace.",
    method: "DELETE",
    path: apiKeyPath,
    inputSchema: z.object({ workspaceId: workspaceIdSchema, keyName: keyNameSchema }),
    handler: (input, client) => client.deleteWorkspaceApiKey(input.workspaceId, input.keyName),
  }),
  defineTool({
    name: "DescribeWorkspaceAuthentication",
    description: "Displays information about the authentication methods used in one workspace.",
    method: "GET",
    path: authenticationPath,
    inputSchema: z.object({ workspaceId: workspaceIdSchema }),
    handler: (input, client) => client.describeWorkspaceAuthentication(input.workspaceId),
  }),
  defineTool({
    name: "UpdateWorkspaceAuthentication",
    description: "Defines the identity provider that this workspace authenticates users from.",
    method: "POST",
    path: authenticationPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      authenticationProviders: authenticationProvidersSchema,
      samlConfiguration: samlConfigurationSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateWorkspaceAuthenticationRequest = {
        authenticationProviders: input.authenticationProviders,
        ...compact({ samlConfiguration: input.samlConfiguration } as JsonObject),
      };
      return client.updateWorkspaceAuthentication(input.workspaceId, body);
    },
  }),
  defineTool({
    name: "DescribeWorkspaceConfiguration",
    description: "Gets the current configuration string for the given workspace.",
    method: "GET",
    path: configurationPath,
    inputSchema: z.object({ workspaceId: workspaceIdSchema }),
    handler: (input, client) => client.describeWorkspaceConfiguration(input.workspaceId),
  }),
  defineTool({
    name: "UpdateWorkspaceConfiguration",
    description: "Updates the configuration string for the given workspace.",
    method: "PUT",
    path: configurationPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      configuration: z.string().min(2).max(65536).describe("The new configuration string."),
      grafanaVersion: z
        .string()
        .min(1)
        .max(255)
        .describe("The Grafana version to upgrade to.")
        .optional(),
    }),
    handler: (input, client) => {
      const body: UpdateWorkspaceConfigurationRequest = {
        configuration: input.configuration,
        ...compact({ grafanaVersion: input.grafanaVersion } as JsonObject),
      };
      return client.updateWorkspaceConfiguration(input.workspaceId, body);
    },
  }),
  defineTool({
    name: "ListPermissions",
    description: "Lists the users and groups who have the Admin and Editor roles in this workspace.",
    method: "GET",
    path: permissionsPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      groupId: z.string().min(1).max(47).describe("Only return the group matching this ID.").optional(),
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      userId: z.string().min(1).max(47).describe("Only return the user matching this ID.").optional(),
      userType: z.enum(["SSO_USER", "SSO_GROUP"]).describe("Filter on user or group type.").optional(),
    }),
    handler: (input, client) => {
      const query: ListPermissionsQuery = compact({
        groupId: input.groupId,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        userId: input.userId,
        userType: input.userType,
      });
      return client.listPermissions(input.workspaceId, query);
    },
  }),
  defineTool({
    name: "UpdatePermissions",
    description: "Updates which users in a workspace have the Admin or Editor roles.",
    method: "PATCH",
    path: permissionsPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      updateInstructionBatch: z
        .array(
          z.object({
            action: z.enum(["ADD", "REVOKE"]).describe("Whether to add or revoke the role."),
            role: z.enum(["ADMIN", "EDITOR", "VIEWER"]).describe("The role to change."),
            users: z
              .array(
                z.object({
                  id: z.string().min(1).max(47).describe("The user or group ID."),
                  type: z
                    .enum(["SSO_USER", "SSO_GROUP"])
                    .describe("Whether this is a user or group."),
                })
              )
              .describe("The users or groups affected."),
          })
        )
        .min(0)
        .max(20)
        .describe("The permission updates to make."),
    }),
    handler: (input, client) => {
      const body: UpdatePermissionsRequest = {
        updateInstructionBatch: input.updateInstructionBatch,
      };
      return client.updatePermissions(input.workspaceId, body);
    },
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns the tags associated with an Amazon Managed Grafana resource.",
    method: "GET",
    path: tagsPath,
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Associates tags with an Amazon Managed Grafana resource.",
    method: "POST",
    path: tagsPath,
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input, client) => {
      const body: TagResourceRequest = { tags: input.tags };
      return client.tagResource(input.resourceArn, body);
    },
  }),
  defineTool({
    name: "ListVersions",
    description: "Lists available versions of Grafana.",
    method: "GET",
    path: "/versions",
    inputSchema: z.object({
      maxResults: maxResultsSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      workspaceId: workspaceIdSchema.describe("List upgrade versions for this workspace.").optional(),
    }),
    handler: (input, client) => {
      const query: ListVersionsQuery = compact({
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        workspaceId: input.workspaceId,
      });
      return client.listVersions(query);
    },
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the association of the tag with the Amazon Managed Grafana resource.",
    method: "DELETE",
    path: `${tagsPath}#tagKeys`,
    inputSchema: z.object({ resourceArn: resourceArnSchema, tagKeys: tagKeysSchema }),
    handler: (input, client) => client.untagResource(input.resourceArn, { tagKeys: input.tagKeys }),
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
  client?: GrafanaClient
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
