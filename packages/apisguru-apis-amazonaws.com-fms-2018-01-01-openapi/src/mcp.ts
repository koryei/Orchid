/**
 * Semantic MCP server for the AWS Firewall Manager Service API (2018-01-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  FmsClient,
  type AppsListData,
  type AssociateAdminAccountRequest,
  type AssociateThirdPartyFirewallRequest,
  type BatchAssociateResourceRequest,
  type BatchDisassociateResourceRequest,
  type DeleteAppsListRequest,
  type DeletePolicyRequest,
  type DeleteProtocolsListRequest,
  type DeleteResourceSetRequest,
  type DisassociateThirdPartyFirewallRequest,
  type GetAdminScopeRequest,
  type GetAppsListRequest,
  type GetComplianceDetailRequest,
  type GetPolicyRequest,
  type GetProtectionStatusRequest,
  type GetProtocolsListRequest,
  type GetResourceSetRequest,
  type GetThirdPartyFirewallAssociationStatusRequest,
  type GetViolationDetailsRequest,
  type JsonObject,
  type ListAdminAccountsForOrganizationRequest,
  type ListAdminsManagingAccountRequest,
  type ListAppsListsRequest,
  type ListComplianceStatusRequest,
  type ListDiscoveredResourcesRequest,
  type ListMemberAccountsRequest,
  type ListPoliciesRequest,
  type ListProtocolsListsRequest,
  type ListResourceSetResourcesRequest,
  type ListResourceSetsRequest,
  type ListTagsForResourceRequest,
  type ListThirdPartyFirewallFirewallPoliciesRequest,
  type Policy,
  type ProtocolsListData,
  type PutAdminAccountRequest,
  type PutAppsListRequest,
  type PutNotificationChannelRequest,
  type PutPolicyRequest,
  type PutProtocolsListRequest,
  type PutResourceSetRequest,
  type ResourceSet,
  type TagList,
  type TagResourceRequest,
  type ThirdPartyFirewall,
  type UntagResourceRequest,
} from "./client";

const accountIdSchema = z
  .string()
  .regex(/^[0-9]+$/)
  .min(1)
  .max(1024)
  .describe("Amazon Web Services account ID, a string of digits.");

const arnSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Amazon Resource Name (ARN) of the target resource.");

const resourceIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Identifier of the resource, for example a VPC or security group ID.");

const resourceTypeSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Resource type in CloudFormation form, e.g. AWS::EC2::VPC.");

const policyIdSchema = z
  .string()
  .regex(/^[a-z0-9A-Z-]{36}$/)
  .describe("36 character Firewall Manager policy ID.");

const listIdSchema = z
  .string()
  .regex(/^[a-z0-9A-Z-]{36}$/)
  .describe("36 character applications or protocols list ID.");

const base62IdSchema = z
  .string()
  .regex(/^[a-z0-9A-Z]{22}$/)
  .describe("22 character base62 resource set ID.");

const identifierSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Uniform resource identifier (ARN) of a resource set member.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("Opaque pagination token returned by a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of items to return, between 1 and 100.");

const booleanSchema = z.boolean().describe("Boolean flag.");

const timestampSchema = z
  .string()
  .describe("Point in time, as an ISO-8601 timestamp or Unix seconds string.");

const thirdPartyFirewallSchema = z
  .enum(["PALO_ALTO_NETWORKS_CLOUD_NGFW", "FORTIGATE_CLOUD_NATIVE_FIREWALL"])
  .describe("Name of the third-party firewall vendor.");

const securityServiceTypeSchema = z
  .enum([
    "WAF",
    "WAFV2",
    "SHIELD_ADVANCED",
    "SECURITY_GROUPS_COMMON",
    "SECURITY_GROUPS_CONTENT_AUDIT",
    "SECURITY_GROUPS_USAGE_AUDIT",
    "NETWORK_FIREWALL",
    "DNS_FIREWALL",
    "THIRD_PARTY_FIREWALL",
    "IMPORT_NETWORK_FIREWALL",
  ])
  .describe("Firewall Manager service that protects the resources.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().min(0).max(256).describe("Tag value."),
  })
  .describe("A tag key/value pair.");

const tagListSchema = z.array(tagSchema).max(200).describe("Up to 200 tags.");

const resourceTagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Resource tag key."),
    Value: z.string().max(256).optional().describe("Resource tag value."),
  })
  .describe("Tag used to scope which resources a policy applies to.");

const appSchema = z
  .object({
    AppName: z.string().min(1).max(128).describe("Application name."),
    Protocol: z.string().min(1).max(20).describe("IP protocol name or number."),
    Port: z.number().int().min(0).max(65535).describe("Port number for the application."),
  })
  .describe("An individual Firewall Manager application.");

const appsListDataSchema = z
  .object({
    ListId: listIdSchema.optional(),
    ListName: z.string().min(1).max(128).describe("Name of the applications list."),
    ListUpdateToken: z.string().min(1).max(1024).optional(),
    CreateTime: timestampSchema.optional(),
    LastUpdateTime: timestampSchema.optional(),
    AppsList: z.array(appSchema).describe("Applications in the list."),
    PreviousAppsList: z
      .record(z.array(appSchema))
      .optional()
      .describe("Map of previous version numbers to their application arrays."),
  })
  .describe("A Firewall Manager applications list.");

const protocolsListDataSchema = z
  .object({
    ListId: listIdSchema.optional(),
    ListName: z.string().min(1).max(128).describe("Name of the protocols list."),
    ListUpdateToken: z.string().min(1).max(1024).optional(),
    CreateTime: timestampSchema.optional(),
    LastUpdateTime: timestampSchema.optional(),
    ProtocolsList: z.array(z.string().min(1).max(20)).describe("Protocols in the list."),
    PreviousProtocolsList: z
      .record(z.array(z.string()))
      .optional()
      .describe("Map of previous version numbers to protocol arrays."),
  })
  .describe("A Firewall Manager protocols list.");

const adminScopeSchema = z
  .object({
    AccountScope: z
      .object({
        Accounts: z.array(accountIdSchema).optional(),
        AllAccountsEnabled: booleanSchema.optional(),
        ExcludeSpecifiedAccounts: booleanSchema.optional(),
      })
      .optional()
      .describe("Accounts the administrator can apply policies to."),
    OrganizationalUnitScope: z
      .object({
        OrganizationalUnits: z.array(z.string()).optional(),
        AllOrganizationalUnitsEnabled: booleanSchema.optional(),
        ExcludeSpecifiedOrganizationalUnits: booleanSchema.optional(),
      })
      .optional()
      .describe("Organizational units the administrator can apply policies to."),
    RegionScope: z
      .object({
        Regions: z.array(z.string().min(6).max(32)).optional(),
        AllRegionsEnabled: booleanSchema.optional(),
      })
      .optional()
      .describe("Regions the administrator can manage."),
    PolicyTypeScope: z
      .object({
        PolicyTypes: z.array(securityServiceTypeSchema).optional(),
        AllPolicyTypesEnabled: booleanSchema.optional(),
      })
      .optional()
      .describe("Policy types the administrator can manage."),
  })
  .describe("Resources that a Firewall Manager administrator can manage.");

const policyOptionSchema = z
  .object({
    NetworkFirewallPolicy: z
      .object({ FirewallDeploymentModel: z.enum(["CENTRALIZED", "DISTRIBUTED"]).optional() })
      .optional(),
    ThirdPartyFirewallPolicy: z
      .object({ FirewallDeploymentModel: z.enum(["CENTRALIZED", "DISTRIBUTED"]).optional() })
      .optional(),
  })
  .describe("Deployment model options for a firewall policy.");

const policySchema = z
  .object({
    PolicyId: policyIdSchema.optional(),
    PolicyName: z.string().min(1).max(128).describe("Name of the policy."),
    PolicyUpdateToken: z.string().min(1).max(1024).optional(),
    SecurityServicePolicyData: z
      .object({
        Type: securityServiceTypeSchema,
        ManagedServiceData: z.string().min(1).max(10000).optional(),
        PolicyOption: policyOptionSchema.optional(),
      })
      .describe("Service-specific configuration of the policy."),
    ResourceType: resourceTypeSchema,
    ResourceTypeList: z.array(resourceTypeSchema).optional(),
    ResourceTags: z.array(resourceTagSchema).max(8).optional(),
    ExcludeResourceTags: booleanSchema,
    RemediationEnabled: booleanSchema,
    DeleteUnusedFMManagedResources: booleanSchema.optional(),
    IncludeMap: z.record(z.array(z.string())).optional(),
    ExcludeMap: z.record(z.array(z.string())).optional(),
    ResourceSetIds: z.array(base62IdSchema).optional(),
    PolicyDescription: z.string().max(256).optional(),
    PolicyStatus: z.enum(["ACTIVE", "OUT_OF_ADMIN_SCOPE"]).optional(),
  })
  .describe("An Firewall Manager policy.");

const resourceSetSchema = z
  .object({
    Id: base62IdSchema.optional(),
    Name: z.string().min(1).max(128).describe("Name of the resource set."),
    Description: z.string().max(256).optional(),
    UpdateToken: z.string().min(1).max(1024).optional(),
    ResourceTypeList: z.array(resourceTypeSchema).describe("Resource types in the set."),
    LastUpdateTime: timestampSchema.optional(),
    ResourceSetStatus: z.enum(["ACTIVE", "OUT_OF_ADMIN_SCOPE"]).optional(),
  })
  .describe("A set of resources to include in a policy.");

const paginationShape = {
  MaxResults: maxResultsSchema.optional(),
  NextToken: nextTokenSchema.optional(),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: FmsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: FmsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: FmsClient) => Promise<unknown>;
}

let sharedClient: FmsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): FmsClient {
  if (sharedClient === null) {
    sharedClient = new FmsClient();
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
    handler: (input: unknown, client?: FmsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const TARGET = "AWSFMS_20180101";

function pathFor(operationId: string): string {
  return `/#X-Amz-Target=${TARGET}.${operationId}`;
}

const emptyInput = z.object({}).describe("This operation takes no parameters.");

const paginatedOnlyInput = z
  .object({ MaxResults: paginationShape.MaxResults, NextToken: paginationShape.NextToken })
  .describe("Pagination parameters; the service also reads them from the query string.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateAdminAccount",
    description: "Sets a Firewall Manager default administrator account.",
    method: "POST",
    path: pathFor("AssociateAdminAccount"),
    inputSchema: z.object({ AdminAccount: accountIdSchema }),
    handler: (input, client) =>
      client.associateAdminAccount(input as AssociateAdminAccountRequest),
  }),
  defineTool({
    name: "AssociateThirdPartyFirewall",
    description: "Sets the policy administrator as a tenant administrator of a third-party firewall.",
    method: "POST",
    path: pathFor("AssociateThirdPartyFirewall"),
    inputSchema: z.object({ ThirdPartyFirewall: thirdPartyFirewallSchema }),
    handler: (input, client) =>
      client.associateThirdPartyFirewall(input as AssociateThirdPartyFirewallRequest),
  }),
  defineTool({
    name: "BatchAssociateResource",
    description: "Associates resources to a Firewall Manager resource set.",
    method: "POST",
    path: pathFor("BatchAssociateResource"),
    inputSchema: z.object({
      ResourceSetIdentifier: identifierSchema,
      Items: z.array(identifierSchema).describe("ARNs of the resources to associate."),
    }),
    handler: (input, client) =>
      client.batchAssociateResource(input as BatchAssociateResourceRequest),
  }),
  defineTool({
    name: "BatchDisassociateResource",
    description: "Disassociates resources from a Firewall Manager resource set.",
    method: "POST",
    path: pathFor("BatchDisassociateResource"),
    inputSchema: z.object({
      ResourceSetIdentifier: identifierSchema,
      Items: z.array(identifierSchema).describe("ARNs of the resources to disassociate."),
    }),
    handler: (input, client) =>
      client.batchDisassociateResource(input as BatchDisassociateResourceRequest),
  }),
  defineTool({
    name: "DeleteAppsList",
    description: "Permanently deletes a Firewall Manager applications list.",
    method: "POST",
    path: pathFor("DeleteAppsList"),
    inputSchema: z.object({ ListId: listIdSchema }),
    handler: (input, client) => client.deleteAppsList(input as DeleteAppsListRequest),
  }),
  defineTool({
    name: "DeleteNotificationChannel",
    description: "Deletes the SNS notification channel association.",
    method: "POST",
    path: pathFor("DeleteNotificationChannel"),
    inputSchema: emptyInput,
    handler: (input, client) => client.deleteNotificationChannel(input),
  }),
  defineTool({
    name: "DeletePolicy",
    description: "Permanently deletes a Firewall Manager policy.",
    method: "POST",
    path: pathFor("DeletePolicy"),
    inputSchema: z.object({
      PolicyId: policyIdSchema,
      DeleteAllPolicyResources: booleanSchema
        .optional()
        .describe("When true, cleans up resources created by the policy."),
    }),
    handler: (input, client) => client.deletePolicy(input as DeletePolicyRequest),
  }),
  defineTool({
    name: "DeleteProtocolsList",
    description: "Permanently deletes a Firewall Manager protocols list.",
    method: "POST",
    path: pathFor("DeleteProtocolsList"),
    inputSchema: z.object({ ListId: listIdSchema }),
    handler: (input, client) => client.deleteProtocolsList(input as DeleteProtocolsListRequest),
  }),
  defineTool({
    name: "DeleteResourceSet",
    description: "Deletes the specified resource set.",
    method: "POST",
    path: pathFor("DeleteResourceSet"),
    inputSchema: z.object({ Identifier: base62IdSchema }),
    handler: (input, client) => client.deleteResourceSet(input as DeleteResourceSetRequest),
  }),
  defineTool({
    name: "DisassociateAdminAccount",
    description: "Disassociates a Firewall Manager administrator account.",
    method: "POST",
    path: pathFor("DisassociateAdminAccount"),
    inputSchema: emptyInput,
    handler: (input, client) => client.disassociateAdminAccount(input),
  }),
  defineTool({
    name: "DisassociateThirdPartyFirewall",
    description: "Disassociates the policy administrator from a third-party firewall tenant.",
    method: "POST",
    path: pathFor("DisassociateThirdPartyFirewall"),
    inputSchema: z.object({ ThirdPartyFirewall: thirdPartyFirewallSchema }),
    handler: (input, client) =>
      client.disassociateThirdPartyFirewall(input as DisassociateThirdPartyFirewallRequest),
  }),
  defineTool({
    name: "GetAdminAccount",
    description: "Returns the account associated as the Firewall Manager default administrator.",
    method: "POST",
    path: pathFor("GetAdminAccount"),
    inputSchema: emptyInput,
    handler: (input, client) => client.getAdminAccount(input),
  }),
  defineTool({
    name: "GetAdminScope",
    description: "Returns information about the specified account's administrative scope.",
    method: "POST",
    path: pathFor("GetAdminScope"),
    inputSchema: z.object({ AdminAccount: accountIdSchema }),
    handler: (input, client) => client.getAdminScope(input as GetAdminScopeRequest),
  }),
  defineTool({
    name: "GetAppsList",
    description: "Returns information about the specified applications list.",
    method: "POST",
    path: pathFor("GetAppsList"),
    inputSchema: z.object({
      ListId: listIdSchema,
      DefaultList: booleanSchema
        .optional()
        .describe("When true, retrieves the default list owned by Firewall Manager."),
    }),
    handler: (input, client) => client.getAppsList(input as GetAppsListRequest),
  }),
  defineTool({
    name: "GetComplianceDetail",
    description: "Returns detailed compliance information about the specified member account.",
    method: "POST",
    path: pathFor("GetComplianceDetail"),
    inputSchema: z.object({ PolicyId: policyIdSchema, MemberAccount: accountIdSchema }),
    handler: (input, client) =>
      client.getComplianceDetail(input as GetComplianceDetailRequest),
  }),
  defineTool({
    name: "GetNotificationChannel",
    description: "Returns the SNS topic and role used to record Firewall Manager logs.",
    method: "POST",
    path: pathFor("GetNotificationChannel"),
    inputSchema: emptyInput,
    handler: (input, client) => client.getNotificationChannel(input),
  }),
  defineTool({
    name: "GetPolicy",
    description: "Returns information about the specified Firewall Manager policy.",
    method: "POST",
    path: pathFor("GetPolicy"),
    inputSchema: z.object({ PolicyId: policyIdSchema }),
    handler: (input, client) => client.getPolicy(input as GetPolicyRequest),
  }),
  defineTool({
    name: "GetProtectionStatus",
    description: "Returns Shield Advanced attack summary information for a policy.",
    method: "POST",
    path: pathFor("GetProtectionStatus"),
    inputSchema: z.object({
      PolicyId: policyIdSchema,
      MemberAccountId: accountIdSchema.optional(),
      StartTime: timestampSchema.optional(),
      EndTime: timestampSchema.optional(),
      ...paginationShape,
    }),
    handler: (input, client) => client.getProtectionStatus(input as GetProtectionStatusRequest),
  }),
  defineTool({
    name: "GetProtocolsList",
    description: "Returns information about the specified protocols list.",
    method: "POST",
    path: pathFor("GetProtocolsList"),
    inputSchema: z.object({ ListId: listIdSchema, DefaultList: booleanSchema.optional() }),
    handler: (input, client) => client.getProtocolsList(input as GetProtocolsListRequest),
  }),
  defineTool({
    name: "GetResourceSet",
    description: "Gets information about a specific resource set.",
    method: "POST",
    path: pathFor("GetResourceSet"),
    inputSchema: z.object({ Identifier: base62IdSchema }),
    handler: (input, client) => client.getResourceSet(input as GetResourceSetRequest),
  }),
  defineTool({
    name: "GetThirdPartyFirewallAssociationStatus",
    description: "Returns the onboarding status of the admin account to a third-party firewall tenant.",
    method: "POST",
    path: pathFor("GetThirdPartyFirewallAssociationStatus"),
    inputSchema: z.object({ ThirdPartyFirewall: thirdPartyFirewallSchema }),
    handler: (input, client) =>
      client.getThirdPartyFirewallAssociationStatus(
        input as GetThirdPartyFirewallAssociationStatusRequest
      ),
  }),
  defineTool({
    name: "GetViolationDetails",
    description: "Retrieves violations for a resource based on a policy and account.",
    method: "POST",
    path: pathFor("GetViolationDetails"),
    inputSchema: z.object({
      PolicyId: policyIdSchema,
      MemberAccount: accountIdSchema,
      ResourceId: resourceIdSchema,
      ResourceType: resourceTypeSchema,
    }),
    handler: (input, client) => client.getViolationDetails(input as GetViolationDetailsRequest),
  }),
  defineTool({
    name: "ListAdminAccountsForOrganization",
    description: "Lists the administrators within the organization onboarded to Firewall Manager.",
    method: "POST",
    path: pathFor("ListAdminAccountsForOrganization"),
    inputSchema: paginatedOnlyInput,
    handler: (input, client) =>
      client.listAdminAccountsForOrganization(
        input as ListAdminAccountsForOrganizationRequest
      ),
  }),
  defineTool({
    name: "ListAdminsManagingAccount",
    description: "Lists the accounts that manage the specified Organizations member account.",
    method: "POST",
    path: pathFor("ListAdminsManagingAccount"),
    inputSchema: paginatedOnlyInput,
    handler: (input, client) =>
      client.listAdminsManagingAccount(input as ListAdminsManagingAccountRequest),
  }),
  defineTool({
    name: "ListAppsLists",
    description: "Returns an array of applications list summaries.",
    method: "POST",
    path: pathFor("ListAppsLists"),
    inputSchema: z.object({
      DefaultLists: booleanSchema.optional(),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listAppsLists(input as ListAppsListsRequest),
  }),
  defineTool({
    name: "ListComplianceStatus",
    description: "Returns an array of policy compliance summaries.",
    method: "POST",
    path: pathFor("ListComplianceStatus"),
    inputSchema: z.object({
      PolicyId: policyIdSchema,
      ...paginationShape,
    }),
    handler: (input, client) =>
      client.listComplianceStatus(input as ListComplianceStatusRequest),
  }),
  defineTool({
    name: "ListDiscoveredResources",
    description: "Returns resources available to be associated with a resource set.",
    method: "POST",
    path: pathFor("ListDiscoveredResources"),
    inputSchema: z.object({
      MemberAccountIds: z
        .array(accountIdSchema)
        .describe("Account IDs to discover resources in; one account per request."),
      ResourceType: resourceTypeSchema,
      ...paginationShape,
    }),
    handler: (input, client) =>
      client.listDiscoveredResources(input as ListDiscoveredResourcesRequest),
  }),
  defineTool({
    name: "ListMemberAccounts",
    description: "Returns the member accounts of the administrator's organization.",
    method: "POST",
    path: pathFor("ListMemberAccounts"),
    inputSchema: paginatedOnlyInput,
    handler: (input, client) => client.listMemberAccounts(input as ListMemberAccountsRequest),
  }),
  defineTool({
    name: "ListPolicies",
    description: "Returns an array of policy summaries.",
    method: "POST",
    path: pathFor("ListPolicies"),
    inputSchema: paginatedOnlyInput,
    handler: (input, client) => client.listPolicies(input as ListPoliciesRequest),
  }),
  defineTool({
    name: "ListProtocolsLists",
    description: "Returns an array of protocols list summaries.",
    method: "POST",
    path: pathFor("ListProtocolsLists"),
    inputSchema: z.object({
      DefaultLists: booleanSchema.optional(),
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listProtocolsLists(input as ListProtocolsListsRequest),
  }),
  defineTool({
    name: "ListResourceSetResources",
    description: "Returns resources currently associated to a resource set.",
    method: "POST",
    path: pathFor("ListResourceSetResources"),
    inputSchema: z.object({ Identifier: identifierSchema, ...paginationShape }),
    handler: (input, client) =>
      client.listResourceSetResources(input as ListResourceSetResourcesRequest),
  }),
  defineTool({
    name: "ListResourceSets",
    description: "Returns an array of resource set summaries.",
    method: "POST",
    path: pathFor("ListResourceSets"),
    inputSchema: paginatedOnlyInput,
    handler: (input, client) => client.listResourceSets(input as ListResourceSetsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Retrieves the list of tags for the specified resource.",
    method: "POST",
    path: pathFor("ListTagsForResource"),
    inputSchema: z.object({ ResourceArn: arnSchema }),
    handler: (input, client) =>
      client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "ListThirdPartyFirewallFirewallPolicies",
    description: "Lists third-party firewall policies associated with the tenant administrator.",
    method: "POST",
    path: pathFor("ListThirdPartyFirewallFirewallPolicies"),
    inputSchema: z.object({
      ThirdPartyFirewall: thirdPartyFirewallSchema,
      MaxResults: maxResultsSchema,
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listThirdPartyFirewallFirewallPolicies(
        input as ListThirdPartyFirewallFirewallPoliciesRequest
      ),
  }),
  defineTool({
    name: "PutAdminAccount",
    description: "Creates or updates a Firewall Manager administrator account.",
    method: "POST",
    path: pathFor("PutAdminAccount"),
    inputSchema: z.object({
      AdminAccount: accountIdSchema,
      AdminScope: adminScopeSchema.optional(),
    }),
    handler: (input, client) => client.putAdminAccount(input as PutAdminAccountRequest),
  }),
  defineTool({
    name: "PutAppsList",
    description: "Creates a Firewall Manager applications list.",
    method: "POST",
    path: pathFor("PutAppsList"),
    inputSchema: z.object({ AppsList: appsListDataSchema, TagList: tagListSchema.optional() }),
    handler: (input, client) => client.putAppsList(input as PutAppsListRequest),
  }),
  defineTool({
    name: "PutNotificationChannel",
    description: "Designates the IAM role and SNS topic used to record logs.",
    method: "POST",
    path: pathFor("PutNotificationChannel"),
    inputSchema: z.object({ SnsTopicArn: arnSchema, SnsRoleName: arnSchema }),
    handler: (input, client) =>
      client.putNotificationChannel(input as PutNotificationChannelRequest),
  }),
  defineTool({
    name: "PutPolicy",
    description: "Creates a Firewall Manager policy.",
    method: "POST",
    path: pathFor("PutPolicy"),
    inputSchema: z.object({ Policy: policySchema, TagList: tagListSchema.optional() }),
    handler: (input, client) => client.putPolicy(input as PutPolicyRequest),
  }),
  defineTool({
    name: "PutProtocolsList",
    description: "Creates a Firewall Manager protocols list.",
    method: "POST",
    path: pathFor("PutProtocolsList"),
    inputSchema: z.object({
      ProtocolsList: protocolsListDataSchema,
      TagList: tagListSchema.optional(),
    }),
    handler: (input, client) => client.putProtocolsList(input as PutProtocolsListRequest),
  }),
  defineTool({
    name: "PutResourceSet",
    description: "Creates or updates a resource set.",
    method: "POST",
    path: pathFor("PutResourceSet"),
    inputSchema: z.object({ ResourceSet: resourceSetSchema, TagList: tagListSchema.optional() }),
    handler: (input, client) => client.putResourceSet(input as PutResourceSetRequest),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds one or more tags to an Amazon Web Services resource.",
    method: "POST",
    path: pathFor("TagResource"),
    inputSchema: z.object({ ResourceArn: arnSchema, TagList: tagListSchema }),
    handler: (input, client) => client.tagResource(input as TagResourceRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from an Amazon Web Services resource.",
    method: "POST",
    path: pathFor("UntagResource"),
    inputSchema: z.object({
      ResourceArn: arnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).describe("Keys of the tags to remove."),
    }),
    handler: (input, client) => client.untagResource(input as UntagResourceRequest),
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
  client?: FmsClient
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

/** Contract types re-exported for MCP tool consumers. */
export type {
  AppsListData,
  Policy,
  ProtocolsListData,
  ResourceSet,
  TagList,
  ThirdPartyFirewall,
};
