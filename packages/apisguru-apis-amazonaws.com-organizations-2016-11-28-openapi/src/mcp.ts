/**
 * Semantic MCP server for the AWS Organizations API (2016-11-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  OrganizationsClient,
  type AcceptHandshakeRequest,
  type AttachPolicyRequest,
  type CancelHandshakeRequest,
  type CloseAccountRequest,
  type CreateAccountRequest,
  type CreateGovCloudAccountRequest,
  type CreateOrganizationRequest,
  type CreateOrganizationalUnitRequest,
  type CreatePolicyRequest,
  type DeclineHandshakeRequest,
  type DeleteOrganizationalUnitRequest,
  type DeletePolicyRequest,
  type DeregisterDelegatedAdministratorRequest,
  type DescribeAccountRequest,
  type DescribeCreateAccountStatusRequest,
  type DescribeEffectivePolicyRequest,
  type DescribeHandshakeRequest,
  type DescribeOrganizationalUnitRequest,
  type DescribePolicyRequest,
  type DetachPolicyRequest,
  type DisableAWSServiceAccessRequest,
  type DisablePolicyTypeRequest,
  type EnableAWSServiceAccessRequest,
  type EnablePolicyTypeRequest,
  type InviteAccountToOrganizationRequest,
  type JsonObject,
  type ListAccountsForParentRequest,
  type ListChildrenRequest,
  type ListCreateAccountStatusRequest,
  type ListDelegatedAdministratorsRequest,
  type ListDelegatedServicesForAccountRequest,
  type ListHandshakesForAccountRequest,
  type ListHandshakesForOrganizationRequest,
  type ListOrganizationalUnitsForParentRequest,
  type ListParentsRequest,
  type ListPoliciesForTargetRequest,
  type ListPoliciesRequest,
  type ListTagsForResourceRequest,
  type ListTargetsForPolicyRequest,
  type MoveAccountRequest,
  type PageRequest,
  type PolicyType,
  type PutResourcePolicyRequest,
  type RegisterDelegatedAdministratorRequest,
  type RemoveAccountFromOrganizationRequest,
  type TagResourceRequest,
  type UntagResourceRequest,
  type UpdateOrganizationalUnitRequest,
  type UpdatePolicyRequest,
} from "./client";

const TARGET = "AWSOrganizationsV20161128";

const accountIdSchema = z
  .string()
  .regex(/^\d{12}$/)
  .describe("12 digit AWS account ID.");

const parentIdSchema = z
  .string()
  .regex(/^(r-[0-9a-z]{4,32}|ou-[0-9a-z]{4,32}-[a-z0-9]{8,32})$/)
  .describe("Root ID (r-...) or organizational unit ID (ou-...-...).");

const policyIdSchema = z
  .string()
  .regex(/^p-[0-9a-zA-Z_]{8,128}$/)
  .describe("Policy ID such as p-examplepolicyid111.");

const handshakeIdSchema = z
  .string()
  .regex(/^h-[0-9a-z]{8,32}$/)
  .describe("Handshake ID such as h-examplehandshakeid111.");

const organizationalUnitIdSchema = z
  .string()
  .regex(/^ou-[0-9a-z]{4,32}-[a-z0-9]{8,32}$/)
  .describe("Organizational unit ID such as ou-examplerootid111-exampleouid111.");

const rootIdSchema = z
  .string()
  .regex(/^r-[0-9a-z]{4,32}$/)
  .describe("Root ID such as r-examplerootid111.");

const targetIdSchema = z
  .string()
  .regex(/^(r-[0-9a-z]{4,32}|\d{12}|ou-[0-9a-z]{4,32}-[a-z0-9]{8,32})$/)
  .describe("Root ID, 12 digit account ID, or organizational unit ID.");

const policyTargetIdSchema = targetIdSchema.describe(
  "Root ID, account ID, or OU ID that the policy applies to."
);

const taggableResourceIdSchema = z
  .string()
  .min(1)
  .max(130)
  .describe("Resource ID: account ID, root ID, OU ID or policy ID.");

const servicePrincipalSchema = z
  .string()
  .min(1)
  .max(200)
  .describe("Service principal such as service-abbreviation.amazonaws.com.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(2000)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(20)
  .describe("Maximum number of items to return, between 1 and 20.");

const policyTypeSchema = z
  .enum(["SERVICE_CONTROL_POLICY", "AISERVICES_OPT_OUT_POLICY", "BACKUP_POLICY", "TAG_POLICY"])
  .describe("Organization policy type.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().max(256).describe("Tag value, may be empty."),
  })
  .describe("A key/value tag.");

const tagsSchema = z.array(tagSchema).max(50).describe("Tags to attach to the resource.");

const handshakePartySchema = z
  .object({
    Id: z.string().min(1).max(320).describe("Account ID, email address or organization ID."),
    Type: z
      .enum(["ACCOUNT", "EMAIL", "ORGANIZATION"])
      .describe("Kind of identifier supplied in Id."),
  })
  .describe("The account or email the invitation targets.");

const handshakeFilterSchema = z
  .object({
    ActionType: z.string().min(1).max(64).optional(),
    ParentHandshakeId: handshakeIdSchema.optional(),
  })
  .describe("Filters handshakes by action type or parent handshake.");

const timestampSchema = z.string().min(1).describe("Timestamp value returned by the service.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: OrganizationsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: OrganizationsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: OrganizationsClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: OrganizationsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): OrganizationsClient {
  if (sharedClient === null) {
    sharedClient = new OrganizationsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(op: string, spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: `/#X-Amz-Target=${TARGET}.${op}`,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: OrganizationsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const pageFields = {
  NextToken: nextTokenSchema.optional(),
  MaxResults: maxResultsSchema.optional(),
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool("AcceptHandshake", {
    name: "AcceptHandshake",
    description: "Accepts a handshake request from another account, joining an organization or approving features.",
    inputSchema: z.object({ HandshakeId: handshakeIdSchema }),
    handler: (input, client) => client.acceptHandshake(input as AcceptHandshakeRequest),
  }),
  defineTool("AttachPolicy", {
    name: "AttachPolicy",
    description: "Attaches a service control, backup, tag or AI opt-out policy to a root, OU or account.",
    inputSchema: z.object({ PolicyId: policyIdSchema, TargetId: targetIdSchema }),
    handler: (input, client) => client.attachPolicy(input as AttachPolicyRequest),
  }),
  defineTool("CancelHandshake", {
    name: "CancelHandshake",
    description: "Cancels a handshake that this account originated, setting its state to CANCELED.",
    inputSchema: z.object({ HandshakeId: handshakeIdSchema }),
    handler: (input, client) => client.cancelHandshake(input as CancelHandshakeRequest),
  }),
  defineTool("CloseAccount", {
    name: "CloseAccount",
    description: "Closes a member account in the organization after all features are enabled.",
    inputSchema: z.object({ AccountId: accountIdSchema }),
    handler: (input, client) => client.closeAccount(input as CloseAccountRequest),
  }),
  defineTool("CreateAccount", {
    name: "CreateAccount",
    description: "Creates an AWS account that automatically becomes a member of the organization.",
    inputSchema: z.object({
      Email: z.string().min(6).max(64).describe("Email address of the new account owner."),
      AccountName: z.string().min(1).max(50).describe("Friendly name of the member account."),
      RoleName: z.string().min(1).max(64).optional().describe("IAM role preconfigured in the new account."),
      IamUserAccessToBilling: z.enum(["ALLOW", "DENY"]).optional().describe("Whether IAM users can read billing information."),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createAccount(input as CreateAccountRequest),
  }),
  defineTool("CreateGovCloudAccount", {
    name: "CreateGovCloudAccount",
    description: "Creates a GovCloud (US) account paired with a commercial account in the organization.",
    inputSchema: z.object({
      Email: z.string().min(6).max(64).describe("Email address of the new account owner."),
      AccountName: z.string().min(1).max(50).describe("Friendly name of the member account."),
      RoleName: z.string().min(1).max(64).optional().describe("IAM role preconfigured in the new accounts."),
      IamUserAccessToBilling: z.enum(["ALLOW", "DENY"]).optional().describe("Whether IAM users can read billing information."),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createGovCloudAccount(input as CreateGovCloudAccountRequest),
  }),
  defineTool("CreateOrganization", {
    name: "CreateOrganization",
    description: "Creates an organization with the calling account as its management account.",
    inputSchema: z.object({
      FeatureSet: z
        .enum(["ALL", "CONSOLIDATED_BILLING"])
        .optional()
        .describe("Feature set to enable: ALL or CONSOLIDATED_BILLING."),
    }),
    handler: (input, client) => client.createOrganization(input as CreateOrganizationRequest),
  }),
  defineTool("CreateOrganizationalUnit", {
    name: "CreateOrganizationalUnit",
    description: "Creates an organizational unit inside a root or parent OU.",
    inputSchema: z.object({
      ParentId: parentIdSchema,
      Name: z.string().min(1).max(128).describe("Friendly name for the new OU."),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createOrganizationalUnit(input as CreateOrganizationalUnitRequest),
  }),
  defineTool("CreatePolicy", {
    name: "CreatePolicy",
    description: "Creates an organization policy of the given type from a JSON policy document.",
    inputSchema: z.object({
      Content: z.string().min(1).describe("Policy document text."),
      Description: z.string().max(512).describe("Description assigned to the policy."),
      Name: z.string().min(1).max(128).describe("Friendly name for the policy."),
      Type: policyTypeSchema,
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createPolicy(input as CreatePolicyRequest),
  }),
  defineTool("DeclineHandshake", {
    name: "DeclineHandshake",
    description: "Declines a handshake that was sent to this account, setting its state to DECLINED.",
    inputSchema: z.object({ HandshakeId: handshakeIdSchema }),
    handler: (input, client) => client.declineHandshake(input as DeclineHandshakeRequest),
  }),
  defineTool("DeleteOrganization", {
    name: "DeleteOrganization",
    description: "Deletes the organization once it no longer contains member accounts.",
    inputSchema: z.object({}),
    handler: (_input, client) => client.deleteOrganization(),
  }),
  defineTool("DeleteOrganizationalUnit", {
    name: "DeleteOrganizationalUnit",
    description: "Deletes an empty organizational unit.",
    inputSchema: z.object({ OrganizationalUnitId: organizationalUnitIdSchema }),
    handler: (input, client) => client.deleteOrganizationalUnit(input as DeleteOrganizationalUnitRequest),
  }),
  defineTool("DeletePolicy", {
    name: "DeletePolicy",
    description: "Deletes a policy that is no longer attached to any target.",
    inputSchema: z.object({ PolicyId: policyIdSchema }),
    handler: (input, client) => client.deletePolicy(input as DeletePolicyRequest),
  }),
  defineTool("DeleteResourcePolicy", {
    name: "DeleteResourcePolicy",
    description: "Deletes the resource policy attached to the organization.",
    inputSchema: z.object({}),
    handler: (_input, client) => client.deleteResourcePolicy(),
  }),
  defineTool("DeregisterDelegatedAdministrator", {
    name: "DeregisterDelegatedAdministrator",
    description: "Revokes delegated administrator privileges from a member account for a service.",
    inputSchema: z.object({
      AccountId: accountIdSchema,
      ServicePrincipal: servicePrincipalSchema,
    }),
    handler: (input, client) =>
      client.deregisterDelegatedAdministrator(input as DeregisterDelegatedAdministratorRequest),
  }),
  defineTool("DescribeAccount", {
    name: "DescribeAccount",
    description: "Retrieves Organizations information about the specified account.",
    inputSchema: z.object({ AccountId: accountIdSchema }),
    handler: (input, client) => client.describeAccount(input as DescribeAccountRequest),
  }),
  defineTool("DescribeCreateAccountStatus", {
    name: "DescribeCreateAccountStatus",
    description: "Retrieves the status of an asynchronous account creation request.",
    inputSchema: z.object({
      CreateAccountRequestId: z
        .string()
        .regex(/^car-[a-z0-9]{8,32}$/)
        .describe("Create account request ID such as car-exampleaccountcreationrequestid."),
    }),
    handler: (input, client) =>
      client.describeCreateAccountStatus(input as DescribeCreateAccountStatusRequest),
  }),
  defineTool("DescribeEffectivePolicy", {
    name: "DescribeEffectivePolicy",
    description: "Returns the effective policy of a policy type for an account, including inherited policies.",
    inputSchema: z.object({
      PolicyType: policyTypeSchema,
      TargetId: policyTargetIdSchema.optional(),
    }),
    handler: (input, client) => client.describeEffectivePolicy(input as DescribeEffectivePolicyRequest),
  }),
  defineTool("DescribeHandshake", {
    name: "DescribeHandshake",
    description: "Retrieves information about a previously requested handshake.",
    inputSchema: z.object({ HandshakeId: handshakeIdSchema }),
    handler: (input, client) => client.describeHandshake(input as DescribeHandshakeRequest),
  }),
  defineTool("DescribeOrganization", {
    name: "DescribeOrganization",
    description: "Retrieves information about the organization the calling account belongs to.",
    inputSchema: z.object({}),
    handler: (_input, client) => client.describeOrganization(),
  }),
  defineTool("DescribeOrganizationalUnit", {
    name: "DescribeOrganizationalUnit",
    description: "Retrieves information about an organizational unit.",
    inputSchema: z.object({ OrganizationalUnitId: organizationalUnitIdSchema }),
    handler: (input, client) =>
      client.describeOrganizationalUnit(input as DescribeOrganizationalUnitRequest),
  }),
  defineTool("DescribePolicy", {
    name: "DescribePolicy",
    description: "Retrieves the content and summary of an organization policy.",
    inputSchema: z.object({ PolicyId: policyIdSchema }),
    handler: (input, client) => client.describePolicy(input as DescribePolicyRequest),
  }),
  defineTool("DescribeResourcePolicy", {
    name: "DescribeResourcePolicy",
    description: "Retrieves the organization resource policy.",
    inputSchema: z.object({}),
    handler: (_input, client) => client.describeResourcePolicy(),
  }),
  defineTool("DetachPolicy", {
    name: "DetachPolicy",
    description: "Detaches a policy from a root, OU or account.",
    inputSchema: z.object({ PolicyId: policyIdSchema, TargetId: targetIdSchema }),
    handler: (input, client) => client.detachPolicy(input as DetachPolicyRequest),
  }),
  defineTool("DisableAWSServiceAccess", {
    name: "DisableAWSServiceAccess",
    description: "Disables integration of an AWS service with the organization.",
    inputSchema: z.object({ ServicePrincipal: servicePrincipalSchema }),
    handler: (input, client) => client.disableAWSServiceAccess(input as DisableAWSServiceAccessRequest),
  }),
  defineTool("DisablePolicyType", {
    name: "DisablePolicyType",
    description: "Disables a policy type in a root, returning the updated root.",
    inputSchema: z.object({ RootId: rootIdSchema, PolicyType: policyTypeSchema }),
    handler: (input, client) => client.disablePolicyType(input as DisablePolicyTypeRequest),
  }),
  defineTool("EnableAWSServiceAccess", {
    name: "EnableAWSServiceAccess",
    description: "Enables integration of an AWS service with the organization.",
    inputSchema: z.object({ ServicePrincipal: servicePrincipalSchema }),
    handler: (input, client) => client.enableAWSServiceAccess(input as EnableAWSServiceAccessRequest),
  }),
  defineTool("EnableAllFeatures", {
    name: "EnableAllFeatures",
    description: "Enables all features in an organization that was created for consolidated billing only.",
    inputSchema: z.object({}),
    handler: (_input, client) => client.enableAllFeatures(),
  }),
  defineTool("EnablePolicyType", {
    name: "EnablePolicyType",
    description: "Enables a policy type in a root, returning the updated root.",
    inputSchema: z.object({ RootId: rootIdSchema, PolicyType: policyTypeSchema }),
    handler: (input, client) => client.enablePolicyType(input as EnablePolicyTypeRequest),
  }),
  defineTool("InviteAccountToOrganization", {
    name: "InviteAccountToOrganization",
    description: "Invites another account to join the organization as a member account.",
    inputSchema: z.object({
      Target: handshakePartySchema,
      Notes: z.string().max(1000).optional().describe("Extra text included in the invitation email."),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) =>
      client.inviteAccountToOrganization(input as InviteAccountToOrganizationRequest),
  }),
  defineTool("LeaveOrganization", {
    name: "LeaveOrganization",
    description: "Removes the calling member account from its organization.",
    inputSchema: z.object({}),
    handler: (_input, client) => client.leaveOrganization(),
  }),
  defineTool("ListAWSServiceAccessForOrganization", {
    name: "ListAWSServiceAccessForOrganization",
    description: "Lists the service principals enabled for integration with the organization.",
    inputSchema: z.object(pageFields),
    handler: (input, client) =>
      client.listAWSServiceAccessForOrganization(input as PageRequest),
  }),
  defineTool("ListAccounts", {
    name: "ListAccounts",
    description: "Lists all accounts in the organization.",
    inputSchema: z.object(pageFields),
    handler: (input, client) => client.listAccounts(input as PageRequest),
  }),
  defineTool("ListAccountsForParent", {
    name: "ListAccountsForParent",
    description: "Lists the accounts contained by the specified root or OU.",
    inputSchema: z.object({ ParentId: parentIdSchema, ...pageFields }),
    handler: (input, client) => client.listAccountsForParent(input as ListAccountsForParentRequest),
  }),
  defineTool("ListChildren", {
    name: "ListChildren",
    description: "Lists the OUs or accounts directly contained in a parent root or OU.",
    inputSchema: z.object({
      ParentId: parentIdSchema,
      ChildType: z.enum(["ACCOUNT", "ORGANIZATIONAL_UNIT"]).describe("Kind of child to list."),
      ...pageFields,
    }),
    handler: (input, client) => client.listChildren(input as ListChildrenRequest),
  }),
  defineTool("ListCreateAccountStatus", {
    name: "ListCreateAccountStatus",
    description: "Lists account creation requests that match the given states.",
    inputSchema: z.object({
      States: z
        .array(z.enum(["IN_PROGRESS", "SUCCEEDED", "FAILED"]))
        .optional()
        .describe("Only return requests in these states."),
      ...pageFields,
    }),
    handler: (input, client) => client.listCreateAccountStatus(input as ListCreateAccountStatusRequest),
  }),
  defineTool("ListDelegatedAdministrators", {
    name: "ListDelegatedAdministrators",
    description: "Lists the accounts designated as delegated administrators, optionally per service.",
    inputSchema: z.object({ ServicePrincipal: servicePrincipalSchema.optional(), ...pageFields }),
    handler: (input, client) =>
      client.listDelegatedAdministrators(input as ListDelegatedAdministratorsRequest),
  }),
  defineTool("ListDelegatedServicesForAccount", {
    name: "ListDelegatedServicesForAccount",
    description: "Lists the services for which the specified account is a delegated administrator.",
    inputSchema: z.object({ AccountId: accountIdSchema, ...pageFields }),
    handler: (input, client) =>
      client.listDelegatedServicesForAccount(input as ListDelegatedServicesForAccountRequest),
  }),
  defineTool("ListHandshakesForAccount", {
    name: "ListHandshakesForAccount",
    description: "Lists the handshakes associated with the calling account.",
    inputSchema: z.object({ Filter: handshakeFilterSchema.optional(), ...pageFields }),
    handler: (input, client) =>
      client.listHandshakesForAccount(input as ListHandshakesForAccountRequest),
  }),
  defineTool("ListHandshakesForOrganization", {
    name: "ListHandshakesForOrganization",
    description: "Lists the handshakes associated with the organization.",
    inputSchema: z.object({ Filter: handshakeFilterSchema.optional(), ...pageFields }),
    handler: (input, client) =>
      client.listHandshakesForOrganization(input as ListHandshakesForOrganizationRequest),
  }),
  defineTool("ListOrganizationalUnitsForParent", {
    name: "ListOrganizationalUnitsForParent",
    description: "Lists the organizational units inside a parent root or OU.",
    inputSchema: z.object({ ParentId: parentIdSchema, ...pageFields }),
    handler: (input, client) =>
      client.listOrganizationalUnitsForParent(input as ListOrganizationalUnitsForParentRequest),
  }),
  defineTool("ListParents", {
    name: "ListParents",
    description: "Lists the root or OU that is the immediate parent of a child account or OU.",
    inputSchema: z.object({
      ChildId: z
        .string()
        .regex(/^(\d{12}|ou-[0-9a-z]{4,32}-[a-z0-9]{8,32})$/)
        .describe("Account ID or OU ID whose parent is requested."),
      ...pageFields,
    }),
    handler: (input, client) => client.listParents(input as ListParentsRequest),
  }),
  defineTool("ListPolicies", {
    name: "ListPolicies",
    description: "Lists all policies of a given type in the organization.",
    inputSchema: z.object({ Filter: policyTypeSchema, ...pageFields }),
    handler: (input, client) => client.listPolicies(input as ListPoliciesRequest),
  }),
  defineTool("ListPoliciesForTarget", {
    name: "ListPoliciesForTarget",
    description: "Lists the policies of a given type directly attached to a target.",
    inputSchema: z.object({ TargetId: targetIdSchema, Filter: policyTypeSchema, ...pageFields }),
    handler: (input, client) => client.listPoliciesForTarget(input as ListPoliciesForTargetRequest),
  }),
  defineTool("ListRoots", {
    name: "ListRoots",
    description: "Lists the roots defined in the organization with their policy type status.",
    inputSchema: z.object(pageFields),
    handler: (input, client) => client.listRoots(input as PageRequest),
  }),
  defineTool("ListTagsForResource", {
    name: "ListTagsForResource",
    description: "Lists the tags attached to an account, root, OU or policy.",
    inputSchema: z.object({ ResourceId: taggableResourceIdSchema, NextToken: nextTokenSchema.optional() }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool("ListTargetsForPolicy", {
    name: "ListTargetsForPolicy",
    description: "Lists the roots, OUs and accounts a policy is attached to.",
    inputSchema: z.object({ PolicyId: policyIdSchema, ...pageFields }),
    handler: (input, client) => client.listTargetsForPolicy(input as ListTargetsForPolicyRequest),
  }),
  defineTool("MoveAccount", {
    name: "MoveAccount",
    description: "Moves an account from its current parent root or OU to another parent.",
    inputSchema: z.object({
      AccountId: accountIdSchema,
      SourceParentId: parentIdSchema,
      DestinationParentId: parentIdSchema,
    }),
    handler: (input, client) => client.moveAccount(input as MoveAccountRequest),
  }),
  defineTool("PutResourcePolicy", {
    name: "PutResourcePolicy",
    description: "Creates or updates the organization resource policy.",
    inputSchema: z.object({
      Content: z.string().min(1).describe("Resource policy document text."),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.putResourcePolicy(input as PutResourcePolicyRequest),
  }),
  defineTool("RegisterDelegatedAdministrator", {
    name: "RegisterDelegatedAdministrator",
    description: "Registers a member account as a delegated administrator for a service.",
    inputSchema: z.object({ AccountId: accountIdSchema, ServicePrincipal: servicePrincipalSchema }),
    handler: (input, client) =>
      client.registerDelegatedAdministrator(input as RegisterDelegatedAdministratorRequest),
  }),
  defineTool("RemoveAccountFromOrganization", {
    name: "RemoveAccountFromOrganization",
    description: "Removes the specified member account from the organization.",
    inputSchema: z.object({ AccountId: accountIdSchema }),
    handler: (input, client) =>
      client.removeAccountFromOrganization(input as RemoveAccountFromOrganizationRequest),
  }),
  defineTool("TagResource", {
    name: "TagResource",
    description: "Adds one or more tags to an account, root, OU or policy.",
    inputSchema: z.object({ ResourceId: taggableResourceIdSchema, Tags: tagsSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool("UntagResource", {
    name: "UntagResource",
    description: "Removes tags with the given keys from a resource.",
    inputSchema: z.object({
      ResourceId: taggableResourceIdSchema,
      TagKeys: z.array(z.string().min(1).max(128)).min(1).max(50).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
  }),
  defineTool("UpdateOrganizationalUnit", {
    name: "UpdateOrganizationalUnit",
    description: "Renames an organizational unit.",
    inputSchema: z.object({
      OrganizationalUnitId: organizationalUnitIdSchema,
      Name: z.string().min(1).max(128).optional().describe("New name for the OU."),
    }),
    handler: (input, client) =>
      client.updateOrganizationalUnit(input as UpdateOrganizationalUnitRequest),
  }),
  defineTool("UpdatePolicy", {
    name: "UpdatePolicy",
    description: "Updates an existing policy's name, description or content.",
    inputSchema: z.object({
      PolicyId: policyIdSchema,
      Name: z.string().min(1).max(128).optional().describe("New policy name."),
      Description: z.string().max(512).optional().describe("New policy description."),
      Content: z.string().min(1).optional().describe("New policy document text."),
    }),
    handler: (input, client) => client.updatePolicy(input as UpdatePolicyRequest),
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
  client?: OrganizationsClient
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

/** Policy type values accepted by the policy tools. */
export const POLICY_TYPES: readonly PolicyType[] = [
  "SERVICE_CONTROL_POLICY",
  "AISERVICES_OPT_OUT_POLICY",
  "BACKUP_POLICY",
  "TAG_POLICY",
];

/** Timestamp schema helper shared by response-shaped tool inputs. */
export const timestampField = timestampSchema;
