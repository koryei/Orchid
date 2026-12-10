/**
 * Semantic MCP server for the Amazon Detective API (2018-10-26).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DetectiveClient,
  type Account,
  type DatasourcePackage,
  type JsonObject,
} from "./client";

const graphArnSchema = z
  .string()
  .regex(/^arn:aws[-\w]{0,10}?:detective:[-\w]{2,20}?:\d{12}?:graph:[abcdef\d]{32}$/)
  .describe(
    "ARN of a Detective behavior graph, e.g. arn:aws:detective:us-east-1:123456789012:graph:3512c2bf42d5e9b2ea1c3a8e5d0f7b61."
  );

const accountIdSchema = z
  .string()
  .regex(/^[0-9]+$/)
  .min(12)
  .max(12)
  .describe("12-digit Amazon Web Services account identifier.");

const accountIdsSchema = z
  .array(accountIdSchema)
  .min(1)
  .max(200)
  .describe("Amazon Web Services account identifiers to operate on.");

const memberAccountIdsSchema = z
  .array(accountIdSchema)
  .min(1)
  .max(50)
  .describe("Amazon Web Services account identifiers of member accounts (max 50).");

const accountSchema = z
  .object({
    AccountId: accountIdSchema,
    EmailAddress: z
      .string()
      .min(1)
      .max(64)
      .describe("Amazon Web Services account root user email address."),
  })
  .describe("An account to invite or enable as a member of the behavior graph.");

const tagsSchema = z
  .record(z.string().max(256))
  .describe("Tag map of up to 50 entries; keys are tag names and values tag values.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .optional()
  .describe("Pagination token returned with the previous page of results.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(200)
  .optional()
  .describe("Maximum number of results to return (1-200).");

const datasourcePackageSchema = z
  .enum(["DETECTIVE_CORE", "EKS_AUDIT", "ASFF_SECURITYHUB_FINDING"])
  .describe("Data source package to ingest for the behavior graph.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("Tag keys to remove from the behavior graph (max 50).");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DetectiveClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: DetectiveClient) => Promise<unknown>;
}

let sharedClient: DetectiveClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DetectiveClient {
  if (sharedClient === null) {
    sharedClient = new DetectiveClient();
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
    handler: (input: unknown, client?: DetectiveClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AcceptInvitation",
    description: "Accepts an invitation for the member account to contribute data to a behavior graph.",
    method: "PUT",
    path: "/invitation",
    inputSchema: z.object({ GraphArn: graphArnSchema }),
    handler: (input, client) => client.acceptInvitation({ GraphArn: input.GraphArn }),
  }),
  defineTool({
    name: "BatchGetGraphMemberDatasources",
    description: "Gets data source package information for the behavior graph.",
    method: "POST",
    path: "/graph/datasources/get",
    inputSchema: z.object({ GraphArn: graphArnSchema, AccountIds: accountIdsSchema }),
    handler: (input, client) =>
      client.batchGetGraphMemberDatasources({
        GraphArn: input.GraphArn,
        AccountIds: input.AccountIds,
      }),
  }),
  defineTool({
    name: "BatchGetMembershipDatasources",
    description: "Gets information on the data source package history for an account.",
    method: "POST",
    path: "/membership/datasources/get",
    inputSchema: z.object({
      GraphArns: z.array(graphArnSchema).min(1).max(50).describe("Behavior graph ARNs (max 50)."),
    }),
    handler: (input, client) => client.batchGetMembershipDatasources({ GraphArns: input.GraphArns }),
  }),
  defineTool({
    name: "CreateGraph",
    description: "Creates a new behavior graph for the calling account and enables Detective.",
    method: "POST",
    path: "/graph",
    inputSchema: z.object({ Tags: tagsSchema.optional() }),
    handler: (input, client) => client.createGraph({ Tags: input.Tags }),
  }),
  defineTool({
    name: "CreateMembers",
    description: "Sends invitations to accounts or enables organization accounts as members.",
    method: "POST",
    path: "/graph/members",
    inputSchema: z.object({
      GraphArn: graphArnSchema,
      Message: z
        .string()
        .min(1)
        .max(1000)
        .optional()
        .describe("Customized message text for the invitation email."),
      DisableEmailNotification: z
        .boolean()
        .optional()
        .describe("When true, invited accounts receive no email notification."),
      Accounts: z.array(accountSchema).min(1).max(50).describe("Accounts to invite or enable."),
    }),
    handler: (input, client) =>
      client.createMembers({
        GraphArn: input.GraphArn,
        Message: input.Message,
        DisableEmailNotification: input.DisableEmailNotification,
        Accounts: input.Accounts as Account[],
      }),
  }),
  defineTool({
    name: "DeleteGraph",
    description: "Disables the specified behavior graph and queues it to be deleted.",
    method: "POST",
    path: "/graph/removal",
    inputSchema: z.object({ GraphArn: graphArnSchema }),
    handler: (input, client) => client.deleteGraph({ GraphArn: input.GraphArn }),
  }),
  defineTool({
    name: "DeleteMembers",
    description: "Removes the specified member accounts from the behavior graph.",
    method: "POST",
    path: "/graph/members/removal",
    inputSchema: z.object({ GraphArn: graphArnSchema, AccountIds: memberAccountIdsSchema }),
    handler: (input, client) =>
      client.deleteMembers({ GraphArn: input.GraphArn, AccountIds: input.AccountIds }),
  }),
  defineTool({
    name: "DescribeOrganizationConfiguration",
    description: "Returns the configuration for the organization behavior graph.",
    method: "POST",
    path: "/orgs/describeOrganizationConfiguration",
    inputSchema: z.object({ GraphArn: graphArnSchema }),
    handler: (input, client) => client.describeOrganizationConfiguration({ GraphArn: input.GraphArn }),
  }),
  defineTool({
    name: "DisableOrganizationAdminAccount",
    description: "Removes the Detective administrator account in the current Region.",
    method: "POST",
    path: "/orgs/disableAdminAccount",
    inputSchema: z.object({}),
    handler: (_input, client) => client.disableOrganizationAdminAccount(),
  }),
  defineTool({
    name: "DisassociateMembership",
    description: "Removes the member account from the specified behavior graph.",
    method: "POST",
    path: "/membership/removal",
    inputSchema: z.object({ GraphArn: graphArnSchema }),
    handler: (input, client) => client.disassociateMembership({ GraphArn: input.GraphArn }),
  }),
  defineTool({
    name: "EnableOrganizationAdminAccount",
    description: "Designates the Detective administrator account for the organization.",
    method: "POST",
    path: "/orgs/enableAdminAccount",
    inputSchema: z.object({ AccountId: accountIdSchema }),
    handler: (input, client) => client.enableOrganizationAdminAccount({ AccountId: input.AccountId }),
  }),
  defineTool({
    name: "GetMembers",
    description: "Returns the membership details for specified member accounts.",
    method: "POST",
    path: "/graph/members/get",
    inputSchema: z.object({ GraphArn: graphArnSchema, AccountIds: memberAccountIdsSchema }),
    handler: (input, client) =>
      client.getMembers({ GraphArn: input.GraphArn, AccountIds: input.AccountIds }),
  }),
  defineTool({
    name: "ListDatasourcePackages",
    description: "Lists data source packages in the behavior graph.",
    method: "POST",
    path: "/graph/datasources/list",
    inputSchema: z.object({
      GraphArn: graphArnSchema,
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
    handler: (input, client) =>
      client.listDatasourcePackages({
        GraphArn: input.GraphArn,
        NextToken: input.NextToken,
        MaxResults: input.MaxResults,
      }),
  }),
  defineTool({
    name: "ListGraphs",
    description: "Returns the list of behavior graphs that the calling account administers.",
    method: "POST",
    path: "/graphs/list",
    inputSchema: z.object({ NextToken: nextTokenSchema, MaxResults: maxResultsSchema }),
    handler: (input, client) =>
      client.listGraphs({ NextToken: input.NextToken, MaxResults: input.MaxResults }),
  }),
  defineTool({
    name: "ListInvitations",
    description: "Retrieves the list of open and accepted behavior graph invitations.",
    method: "POST",
    path: "/invitations/list",
    inputSchema: z.object({ NextToken: nextTokenSchema, MaxResults: maxResultsSchema }),
    handler: (input, client) =>
      client.listInvitations({ NextToken: input.NextToken, MaxResults: input.MaxResults }),
  }),
  defineTool({
    name: "ListMembers",
    description: "Retrieves the list of member accounts for a behavior graph.",
    method: "POST",
    path: "/graph/members/list",
    inputSchema: z.object({
      GraphArn: graphArnSchema,
      NextToken: nextTokenSchema,
      MaxResults: maxResultsSchema,
    }),
    handler: (input, client) =>
      client.listMembers({
        GraphArn: input.GraphArn,
        NextToken: input.NextToken,
        MaxResults: input.MaxResults,
      }),
  }),
  defineTool({
    name: "ListOrganizationAdminAccounts",
    description: "Returns information about the Detective administrator account for an organization.",
    method: "POST",
    path: "/orgs/adminAccountslist",
    inputSchema: z.object({ NextToken: nextTokenSchema, MaxResults: maxResultsSchema }),
    handler: (input, client) =>
      client.listOrganizationAdminAccounts({
        NextToken: input.NextToken,
        MaxResults: input.MaxResults,
      }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Returns the tag values that are assigned to a behavior graph.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: graphArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.ResourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Applies tag values to a behavior graph.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: graphArnSchema, Tags: tagsSchema }),
    handler: (input, client) =>
      client.tagResource(input.ResourceArn, { Tags: input.Tags as Record<string, string> }),
  }),
  defineTool({
    name: "RejectInvitation",
    description: "Rejects an invitation to contribute the account data to a behavior graph.",
    method: "POST",
    path: "/invitation/removal",
    inputSchema: z.object({ GraphArn: graphArnSchema }),
    handler: (input, client) => client.rejectInvitation({ GraphArn: input.GraphArn }),
  }),
  defineTool({
    name: "StartMonitoringMember",
    description: "Enables data ingest for a member account that is accepted but disabled.",
    method: "POST",
    path: "/graph/member/monitoringstate",
    inputSchema: z.object({ GraphArn: graphArnSchema, AccountId: accountIdSchema }),
    handler: (input, client) =>
      client.startMonitoringMember({ GraphArn: input.GraphArn, AccountId: input.AccountId }),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a behavior graph.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({ ResourceArn: graphArnSchema, tagKeys: tagKeysSchema }),
    handler: (input, client) => client.untagResource(input.ResourceArn, input.tagKeys),
  }),
  defineTool({
    name: "UpdateDatasourcePackages",
    description: "Starts data source packages for the behavior graph.",
    method: "POST",
    path: "/graph/datasources/update",
    inputSchema: z.object({
      GraphArn: graphArnSchema,
      DatasourcePackages: z.array(datasourcePackageSchema).min(1).max(25),
    }),
    handler: (input, client) =>
      client.updateDatasourcePackages({
        GraphArn: input.GraphArn,
        DatasourcePackages: input.DatasourcePackages as DatasourcePackage[],
      }),
  }),
  defineTool({
    name: "UpdateOrganizationConfiguration",
    description: "Updates the configuration for the Organizations integration in the current Region.",
    method: "POST",
    path: "/orgs/updateOrganizationConfiguration",
    inputSchema: z.object({
      GraphArn: graphArnSchema,
      AutoEnable: z
        .boolean()
        .optional()
        .describe("Whether to automatically enable new organization accounts as members."),
    }),
    handler: (input, client) =>
      client.updateOrganizationConfiguration({
        GraphArn: input.GraphArn,
        AutoEnable: input.AutoEnable,
      }),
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
  client?: DetectiveClient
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
