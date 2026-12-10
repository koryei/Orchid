/**
 * Semantic MCP server for the AWS Resource Access Manager API (2018-01-04).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  RamClient,
  type JsonObject,
  type ResourceOwner,
  type ResourceShareAssociationStatus,
  type ResourceShareAssociationType,
  type ResourceShareStatus,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name (ARN), e.g. arn:aws:ram:us-east-1:123456789012:resource-share/abc.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Unique, case-sensitive idempotency token; reuse the same token to retry safely.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(500)
  .describe("Maximum number of results per page, between 1 and 500.");

const arnListSchema = z
  .array(arnSchema)
  .describe("List of Amazon Resource Names (ARNs).");

const stringListSchema = z
  .array(z.string().min(1).max(2048))
  .describe("List of identifiers or ARNs.");

const tagSchema = z
  .object({
    key: z.string().min(1).max(128).describe("Tag key; case sensitive."),
    value: z.string().max(256).describe("Tag value; may be empty."),
  })
  .describe("A tag key and value pair.");

const tagListSchema = z.array(tagSchema).describe("List of tag key and value pairs.");

const tagFilterSchema = z
  .object({
    tagKey: z.string().min(1).max(128).describe("Tag key to filter on."),
    tagValues: z.array(z.string().max(256)).optional().describe("Accepted values for the key."),
  })
  .describe("A tag key and optional list of values used to filter results.");

const resourceOwnerSchema = z
  .enum(["SELF", "OTHER-ACCOUNTS"])
  .describe("Whether to look at shares your account owns or ones shared with you.");

const resourceShareStatusSchema = z
  .enum(["PENDING", "ACTIVE", "FAILED", "DELETING", "DELETED"])
  .describe("Lifecycle status of a resource share.");

const associationStatusSchema = z
  .enum(["ASSOCIATING", "ASSOCIATED", "FAILED", "DISASSOCIATING", "DISASSOCIATED"])
  .describe("Lifecycle status of a principal or resource association.");

const associationTypeSchema = z
  .enum(["PRINCIPAL", "RESOURCE"])
  .describe("Whether the association involves a principal or a resource.");

const permissionFeatureSetSchema = z
  .enum(["CREATED_FROM_POLICY", "PROMOTING_TO_STANDARD", "STANDARD"])
  .describe("Feature set of a managed permission.");

const permissionTypeFilterSchema = z
  .enum(["ALL", "AWS_MANAGED", "CUSTOMER_MANAGED"])
  .describe("Restrict to AWS managed, customer managed or all permissions.");

const regionScopeSchema = z
  .enum(["ALL", "REGIONAL", "GLOBAL"])
  .describe("Restrict results to regional, global or all resources.");

const replaceWorkStatusSchema = z
  .enum(["IN_PROGRESS", "COMPLETED", "FAILED"])
  .describe("Status of an asynchronous permission replacement task.");

const policyTemplateSchema = z
  .string()
  .min(1)
  .describe("JSON policy template containing Effect and Action (and optional Condition).");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: RamClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RamClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: RamClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: RamClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RamClient {
  if (sharedClient === null) {
    sharedClient = new RamClient();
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
    handler: (input: unknown, client?: RamClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const paginationShape = {
  nextToken: nextTokenSchema.optional(),
  maxResults: maxResultsSchema.optional(),
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AcceptResourceShareInvitation",
    description: "Accepts an invitation to a resource share from another Amazon Web Services account.",
    method: "POST",
    path: "/acceptresourceshareinvitation",
    inputSchema: z.object({
      resourceShareInvitationArn: arnSchema.describe("ARN of the invitation to accept."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.acceptResourceShareInvitation(input),
  }),
  defineTool({
    name: "AssociateResourceShare",
    description: "Adds the specified list of principals and list of resources to a resource share.",
    method: "POST",
    path: "/associateresourceshare",
    inputSchema: z.object({
      resourceShareArn: arnSchema.describe("ARN of the resource share to add principals or resources to."),
      resourceArns: arnListSchema.optional(),
      principals: stringListSchema.optional(),
      clientToken: clientTokenSchema.optional(),
      sources: stringListSchema.optional(),
    }),
    handler: (input, client) => client.associateResourceShare(input),
  }),
  defineTool({
    name: "AssociateResourceSharePermission",
    description:
      "Adds or replaces the RAM permission for a resource type included in a resource share.",
    method: "POST",
    path: "/associateresourcesharepermission",
    inputSchema: z.object({
      resourceShareArn: arnSchema.describe("ARN of the resource share to add or replace permissions on."),
      permissionArn: arnSchema.describe("ARN of the RAM permission to associate."),
      replace: z.boolean().optional().describe("Replace the existing permission when true."),
      clientToken: clientTokenSchema.optional(),
      permissionVersion: z.number().int().min(1).optional().describe("Permission version to associate."),
    }),
    handler: (input, client) => client.associateResourceSharePermission(input),
  }),
  defineTool({
    name: "CreatePermission",
    description: "Creates a customer managed permission for a specified resource type.",
    method: "POST",
    path: "/createpermission",
    inputSchema: z.object({
      name: z.string().min(1).max(36).describe("Unique name of the customer managed permission."),
      resourceType: z.string().min(1).describe("Resource type, e.g. ec2:subnet."),
      policyTemplate: policyTemplateSchema,
      clientToken: clientTokenSchema.optional(),
      tags: tagListSchema.optional(),
    }),
    handler: (input, client) => client.createPermission(input),
  }),
  defineTool({
    name: "CreatePermissionVersion",
    description: "Creates a new version of the specified customer managed permission.",
    method: "POST",
    path: "/createpermissionversion",
    inputSchema: z.object({
      permissionArn: arnSchema.describe("ARN of the customer managed permission."),
      policyTemplate: policyTemplateSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.createPermissionVersion(input),
  }),
  defineTool({
    name: "CreateResourceShare",
    description: "Creates a resource share from resources, principals and permissions.",
    method: "POST",
    path: "/createresourceshare",
    inputSchema: z.object({
      name: z.string().min(1).max(150).describe("Name of the resource share."),
      resourceArns: arnListSchema.optional(),
      principals: stringListSchema.optional(),
      tags: tagListSchema.optional(),
      allowExternalPrincipals: z
        .boolean()
        .optional()
        .describe("Allow association with principals outside your organization."),
      clientToken: clientTokenSchema.optional(),
      permissionArns: arnListSchema.optional(),
      sources: stringListSchema.optional(),
    }),
    handler: (input, client) => client.createResourceShare(input),
  }),
  defineTool({
    name: "DeletePermission",
    description: "Deletes the specified customer managed permission and all of its versions.",
    method: "DELETE",
    path: "/deletepermission#permissionArn",
    inputSchema: z.object({
      permissionArn: arnSchema.describe("ARN of the customer managed permission to delete."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.deletePermission(input),
  }),
  defineTool({
    name: "DeletePermissionVersion",
    description: "Deletes one version of a customer managed permission.",
    method: "DELETE",
    path: "/deletepermissionversion#permissionArn&permissionVersion",
    inputSchema: z.object({
      permissionArn: arnSchema.describe("ARN of the customer managed permission."),
      permissionVersion: z.number().int().min(1).describe("Version number to delete."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.deletePermissionVersion(input),
  }),
  defineTool({
    name: "DeleteResourceShare",
    description: "Deletes the specified resource share; shared resources themselves are kept.",
    method: "DELETE",
    path: "/deleteresourceshare#resourceShareArn",
    inputSchema: z.object({
      resourceShareArn: arnSchema.describe("ARN of the resource share to delete."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.deleteResourceShare(input),
  }),
  defineTool({
    name: "DisassociateResourceShare",
    description: "Removes the specified principals or resources from a resource share.",
    method: "POST",
    path: "/disassociateresourceshare",
    inputSchema: z.object({
      resourceShareArn: arnSchema.describe("ARN of the resource share to remove entities from."),
      resourceArns: arnListSchema.optional(),
      principals: stringListSchema.optional(),
      clientToken: clientTokenSchema.optional(),
      sources: stringListSchema.optional(),
    }),
    handler: (input, client) => client.disassociateResourceShare(input),
  }),
  defineTool({
    name: "DisassociateResourceSharePermission",
    description: "Removes a managed permission from a resource share.",
    method: "POST",
    path: "/disassociateresourcesharepermission",
    inputSchema: z.object({
      resourceShareArn: arnSchema.describe("ARN of the resource share."),
      permissionArn: arnSchema.describe("ARN of the managed permission to remove."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.disassociateResourceSharePermission(input),
  }),
  defineTool({
    name: "EnableSharingWithAwsOrganization",
    description: "Enables resource sharing within your organization in Organizations.",
    method: "POST",
    path: "/enablesharingwithawsorganization",
    inputSchema: z.object({}),
    handler: (_input, client) => client.enableSharingWithAwsOrganization({}),
  }),
  defineTool({
    name: "GetPermission",
    description: "Retrieves the contents of a managed permission in JSON format.",
    method: "POST",
    path: "/getpermission",
    inputSchema: z.object({
      permissionArn: arnSchema.describe("ARN of the permission to retrieve."),
      permissionVersion: z.number().int().min(1).optional().describe("Version to retrieve; default version when omitted."),
    }),
    handler: (input, client) => client.getPermission(input),
  }),
  defineTool({
    name: "GetResourcePolicies",
    description: "Retrieves the resource policies for the specified resources that you own and share.",
    method: "POST",
    path: "/getresourcepolicies",
    inputSchema: z.object({
      resourceArns: arnListSchema,
      principal: z.string().min(1).max(2048).optional().describe("Principal to filter policies by."),
      ...paginationShape,
    }),
    handler: (input, client) => client.getResourcePolicies(input),
  }),
  defineTool({
    name: "GetResourceShareAssociations",
    description: "Retrieves the lists of resources and principals associated with resource shares.",
    method: "POST",
    path: "/getresourceshareassociations",
    inputSchema: z.object({
      associationType: associationTypeSchema,
      resourceShareArns: arnListSchema.optional(),
      resourceArn: arnSchema.optional().describe("Resource ARN; not valid with PRINCIPAL associations."),
      principal: z.string().min(1).max(2048).optional().describe("Principal ID; not valid with RESOURCE associations."),
      associationStatus: associationStatusSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.getResourceShareAssociations(input),
  }),
  defineTool({
    name: "GetResourceShareInvitations",
    description: "Retrieves details about invitations you have received for resource shares.",
    method: "POST",
    path: "/getresourceshareinvitations",
    inputSchema: z.object({
      resourceShareInvitationArns: arnListSchema.optional(),
      resourceShareArns: arnListSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.getResourceShareInvitations(input),
  }),
  defineTool({
    name: "GetResourceShares",
    description: "Retrieves details about the resource shares that you own or that are shared with you.",
    method: "POST",
    path: "/getresourceshares",
    inputSchema: z.object({
      resourceOwner: resourceOwnerSchema,
      resourceShareArns: arnListSchema.optional(),
      resourceShareStatus: resourceShareStatusSchema.optional(),
      name: z.string().min(1).max(150).optional().describe("Name of a specific resource share."),
      tagFilters: z.array(tagFilterSchema).optional(),
      ...paginationShape,
      permissionArn: arnSchema.optional().describe("Only shares using this managed permission."),
      permissionVersion: z.number().int().min(1).optional().describe("Only shares using this permission version."),
    }),
    handler: (input, client) => client.getResourceShares(input),
  }),
  defineTool({
    name: "ListPendingInvitationResources",
    description: "Lists the resources in a resource share whose invitation is still pending.",
    method: "POST",
    path: "/listpendinginvitationresources",
    inputSchema: z.object({
      resourceShareInvitationArn: arnSchema.describe("ARN of the pending invitation."),
      ...paginationShape,
      resourceRegionScope: regionScopeSchema.optional(),
    }),
    handler: (input, client) => client.listPendingInvitationResources(input),
  }),
  defineTool({
    name: "ListPermissionAssociations",
    description: "Lists the associations between a managed permission and resource shares that use it.",
    method: "POST",
    path: "/listpermissionassociations",
    inputSchema: z.object({
      permissionArn: arnSchema.optional().describe("ARN of the managed permission."),
      permissionVersion: z.number().int().min(1).optional(),
      associationStatus: associationStatusSchema.optional(),
      resourceType: z.string().min(1).optional().describe("Only shares containing this resource type."),
      featureSet: permissionFeatureSetSchema.optional(),
      defaultVersion: z.boolean().optional().describe("Only associations using the default version."),
      ...paginationShape,
    }),
    handler: (input, client) => client.listPermissionAssociations(input),
  }),
  defineTool({
    name: "ListPermissionVersions",
    description: "Lists the available versions of the specified RAM permission.",
    method: "POST",
    path: "/listpermissionversions",
    inputSchema: z.object({
      permissionArn: arnSchema.describe("ARN of the RAM permission."),
      ...paginationShape,
    }),
    handler: (input, client) => client.listPermissionVersions(input),
  }),
  defineTool({
    name: "ListPermissions",
    description: "Retrieves a list of available RAM permissions for the supported resource types.",
    method: "POST",
    path: "/listpermissions",
    inputSchema: z.object({
      resourceType: z.string().min(1).optional().describe("Only permissions applying to this resource type."),
      ...paginationShape,
      permissionType: permissionTypeFilterSchema.optional(),
    }),
    handler: (input, client) => client.listPermissions(input),
  }),
  defineTool({
    name: "ListPrincipals",
    description: "Lists the principals that you are sharing resources with or that share with you.",
    method: "POST",
    path: "/listprincipals",
    inputSchema: z.object({
      resourceOwner: resourceOwnerSchema,
      resourceArn: arnSchema.optional(),
      principals: stringListSchema.optional(),
      resourceType: z.string().min(1).optional(),
      resourceShareArns: arnListSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listPrincipals(input),
  }),
  defineTool({
    name: "ListReplacePermissionAssociationsWork",
    description: "Retrieves the status of asynchronous permission replacement tasks.",
    method: "POST",
    path: "/listreplacepermissionassociationswork",
    inputSchema: z.object({
      workIds: z.array(z.string().min(1)).optional().describe("Work IDs returned by ReplacePermissionAssociations."),
      status: replaceWorkStatusSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.listReplacePermissionAssociationsWork(input),
  }),
  defineTool({
    name: "ListResourceSharePermissions",
    description: "Lists the RAM permissions associated with a resource share.",
    method: "POST",
    path: "/listresourcesharepermissions",
    inputSchema: z.object({
      resourceShareArn: arnSchema.describe("ARN of the resource share."),
      ...paginationShape,
    }),
    handler: (input, client) => client.listResourceSharePermissions(input),
  }),
  defineTool({
    name: "ListResourceTypes",
    description: "Lists the resource types that can be shared by RAM.",
    method: "POST",
    path: "/listresourcetypes",
    inputSchema: z.object({
      ...paginationShape,
      resourceRegionScope: regionScopeSchema.optional(),
    }),
    handler: (input, client) => client.listResourceTypes(input),
  }),
  defineTool({
    name: "ListResources",
    description: "Lists the resources added to a resource share or shared with you.",
    method: "POST",
    path: "/listresources",
    inputSchema: z.object({
      resourceOwner: resourceOwnerSchema,
      principal: z.string().min(1).max(2048).optional().describe("Only shares associated with this principal."),
      resourceType: z.string().min(1).optional().describe("Only shares containing this resource type."),
      resourceArns: arnListSchema.optional(),
      resourceShareArns: arnListSchema.optional(),
      ...paginationShape,
      resourceRegionScope: regionScopeSchema.optional(),
    }),
    handler: (input, client) => client.listResources(input),
  }),
  defineTool({
    name: "PromotePermissionCreatedFromPolicy",
    description:
      "Creates a fully manageable customer managed permission from one created from a resource-based policy.",
    method: "POST",
    path: "/promotepermissioncreatedfrompolicy",
    inputSchema: z.object({
      permissionArn: arnSchema.describe("ARN of the CREATED_FROM_POLICY permission to promote."),
      name: z.string().min(1).max(150).describe("Name for the promoted permission."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.promotePermissionCreatedFromPolicy(input),
  }),
  defineTool({
    name: "PromoteResourceShareCreatedFromPolicy",
    description: "Promotes a resource share created from a resource-based policy to a standard share.",
    method: "POST",
    path: "/promoteresourcesharecreatedfrompolicy#resourceShareArn",
    inputSchema: z.object({
      resourceShareArn: arnSchema.describe("ARN of the resource share to promote."),
    }),
    handler: (input, client) => client.promoteResourceShareCreatedFromPolicy(input),
  }),
  defineTool({
    name: "RejectResourceShareInvitation",
    description: "Rejects an invitation to a resource share from another Amazon Web Services account.",
    method: "POST",
    path: "/rejectresourceshareinvitation",
    inputSchema: z.object({
      resourceShareInvitationArn: arnSchema.describe("ARN of the invitation to reject."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.rejectResourceShareInvitation(input),
  }),
  defineTool({
    name: "ReplacePermissionAssociations",
    description: "Updates all resource shares that use a managed permission to a different managed permission.",
    method: "POST",
    path: "/replacepermissionassociations",
    inputSchema: z.object({
      fromPermissionArn: arnSchema.describe("ARN of the managed permission to replace."),
      toPermissionArn: arnSchema.describe("ARN of the managed permission to use instead."),
      fromPermissionVersion: z.number().int().min(1).optional().describe("Only replace this version."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.replacePermissionAssociations(input),
  }),
  defineTool({
    name: "SetDefaultPermissionVersion",
    description: "Designates a version as the default for the specified customer managed permission.",
    method: "POST",
    path: "/setdefaultpermissionversion",
    inputSchema: z.object({
      permissionArn: arnSchema.describe("ARN of the customer managed permission."),
      permissionVersion: z.number().int().min(1).describe("Version to make the default."),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.setDefaultPermissionVersion(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds the specified tag keys and values to a resource share or managed permission.",
    method: "POST",
    path: "/tagresource",
    inputSchema: z.object({
      tags: tagListSchema,
      resourceShareArn: arnSchema.optional().describe("ARN of the resource share to tag."),
      resourceArn: arnSchema.optional().describe("ARN of the managed permission to tag."),
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes the specified tag key and value pairs from a resource share or managed permission.",
    method: "POST",
    path: "/untagresource",
    inputSchema: z.object({
      tagKeys: z.array(z.string().min(1).max(128)).describe("Tag keys to remove."),
      resourceShareArn: arnSchema.optional().describe("ARN of the resource share to untag."),
      resourceArn: arnSchema.optional().describe("ARN of the managed permission to untag."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateResourceShare",
    description: "Modifies some of the properties of the specified resource share.",
    method: "POST",
    path: "/updateresourceshare",
    inputSchema: z.object({
      resourceShareArn: arnSchema.describe("ARN of the resource share to modify."),
      name: z.string().min(1).max(150).optional().describe("New name for the resource share."),
      allowExternalPrincipals: z.boolean().optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateResourceShare(input),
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
  client?: RamClient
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

/** Re-exported enums used by the tool schemas. */
export type { ResourceOwner, ResourceShareAssociationStatus, ResourceShareAssociationType, ResourceShareStatus };
