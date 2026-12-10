/**
 * Semantic MCP server for the AWS Support App API (2021-08-20).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  SupportAppClient,
  type CreateSlackChannelConfigurationRequest,
  type DeleteSlackChannelConfigurationRequest,
  type DeleteSlackWorkspaceConfigurationRequest,
  type JsonObject,
  type ListSlackChannelConfigurationsRequest,
  type ListSlackWorkspaceConfigurationsRequest,
  type PutAccountAliasRequest,
  type RegisterSlackWorkspaceForOrganizationRequest,
  type UpdateSlackChannelConfigurationRequest,
} from "./client";

const channelIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^\S+$/)
  .describe("The channel ID in Slack; identifies a channel within a Slack workspace.");

const teamIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^\S+$/)
  .describe("The team ID in Slack, such as T012ABCDEFG; identifies a Slack workspace.");

const channelNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^.+$/)
  .describe("The name of the Slack channel configured for the AWS Support App.");

const roleArnSchema = z
  .string()
  .min(31)
  .max(2048)
  .regex(/^arn:aws:iam::[0-9]{12}:role\/(.+)$/)
  .describe("ARN of an IAM role used to perform operations on Amazon Web Services.");

const accountAliasSchema = z
  .string()
  .min(1)
  .max(30)
  .regex(/^[\w\- ]+$/)
  .describe("An alias or short name for an Amazon Web Services account.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^\S+$/)
  .describe("Opaque pagination token from a previous truncated response.");

const severitySchema = z
  .enum(["none", "all", "high"])
  .describe("The case severity for a support case that you want to receive notifications.");

const notifyAddCorrespondenceSchema = z
  .boolean()
  .describe("Whether to get notified when a support case has a new correspondence.");

const notifyCreateOrReopenSchema = z
  .boolean()
  .describe("Whether to get notified when a support case is created or reopened.");

const notifyResolveSchema = z
  .boolean()
  .describe("Whether to get notified when a support case is resolved.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SupportAppClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SupportAppClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: SupportAppClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: SupportAppClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SupportAppClient {
  if (sharedClient === null) {
    sharedClient = new SupportAppClient();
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
    handler: (input: unknown, client?: SupportAppClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateSlackChannelConfiguration",
    description: "Creates a Slack channel configuration for an Amazon Web Services account.",
    method: "POST",
    path: "/control/create-slack-channel-configuration",
    inputSchema: z.object({
      channelId: channelIdSchema,
      channelRoleArn: roleArnSchema,
      notifyOnCaseSeverity: severitySchema,
      teamId: teamIdSchema,
      channelName: channelNameSchema.optional(),
      notifyOnAddCorrespondenceToCase: notifyAddCorrespondenceSchema.optional(),
      notifyOnCreateOrReopenCase: notifyCreateOrReopenSchema.optional(),
      notifyOnResolveCase: notifyResolveSchema.optional(),
    }),
    handler: (input, client) =>
      client.createSlackChannelConfiguration(input as CreateSlackChannelConfigurationRequest),
  }),
  defineTool({
    name: "DeleteAccountAlias",
    description:
      "Deletes an alias for an Amazon Web Services account ID; the alias appears in the AWS Support App and in Slack messages.",
    method: "POST",
    path: "/control/delete-account-alias",
    inputSchema: z.object({}),
    handler: (_input, client) => client.deleteAccountAlias(),
  }),
  defineTool({
    name: "DeleteSlackChannelConfiguration",
    description:
      "Deletes a Slack channel configuration from an Amazon Web Services account without deleting the Slack channel.",
    method: "POST",
    path: "/control/delete-slack-channel-configuration",
    inputSchema: z.object({
      channelId: channelIdSchema,
      teamId: teamIdSchema,
    }),
    handler: (input, client) =>
      client.deleteSlackChannelConfiguration(input as DeleteSlackChannelConfigurationRequest),
  }),
  defineTool({
    name: "DeleteSlackWorkspaceConfiguration",
    description:
      "Deletes a Slack workspace configuration from an Amazon Web Services account without deleting the Slack workspace.",
    method: "POST",
    path: "/control/delete-slack-workspace-configuration",
    inputSchema: z.object({ teamId: teamIdSchema }),
    handler: (input, client) =>
      client.deleteSlackWorkspaceConfiguration(input as DeleteSlackWorkspaceConfigurationRequest),
  }),
  defineTool({
    name: "GetAccountAlias",
    description: "Retrieves the alias for an Amazon Web Services account ID.",
    method: "POST",
    path: "/control/get-account-alias",
    inputSchema: z.object({}),
    handler: (_input, client) => client.getAccountAlias(),
  }),
  defineTool({
    name: "ListSlackChannelConfigurations",
    description: "Lists the Slack channel configurations for an Amazon Web Services account.",
    method: "POST",
    path: "/control/list-slack-channel-configurations",
    inputSchema: z.object({ nextToken: nextTokenSchema.optional() }),
    handler: (input, client) =>
      client.listSlackChannelConfigurations(input as ListSlackChannelConfigurationsRequest),
  }),
  defineTool({
    name: "ListSlackWorkspaceConfigurations",
    description: "Lists the Slack workspace configurations for an Amazon Web Services account.",
    method: "POST",
    path: "/control/list-slack-workspace-configurations",
    inputSchema: z.object({ nextToken: nextTokenSchema.optional() }),
    handler: (input, client) =>
      client.listSlackWorkspaceConfigurations(input as ListSlackWorkspaceConfigurationsRequest),
  }),
  defineTool({
    name: "PutAccountAlias",
    description:
      "Creates or updates an individual alias for each Amazon Web Services account ID.",
    method: "POST",
    path: "/control/put-account-alias",
    inputSchema: z.object({ accountAlias: accountAliasSchema }),
    handler: (input, client) => client.putAccountAlias(input as PutAccountAliasRequest),
  }),
  defineTool({
    name: "RegisterSlackWorkspaceForOrganization",
    description:
      "Registers a Slack workspace for an Amazon Web Services account that is part of an organization.",
    method: "POST",
    path: "/control/register-slack-workspace-for-organization",
    inputSchema: z.object({ teamId: teamIdSchema }),
    handler: (input, client) =>
      client.registerSlackWorkspaceForOrganization(
        input as RegisterSlackWorkspaceForOrganizationRequest
      ),
  }),
  defineTool({
    name: "UpdateSlackChannelConfiguration",
    description: "Updates the configuration for a Slack channel, such as case update notifications.",
    method: "POST",
    path: "/control/update-slack-channel-configuration",
    inputSchema: z.object({
      channelId: channelIdSchema,
      teamId: teamIdSchema,
      channelName: channelNameSchema.optional(),
      channelRoleArn: roleArnSchema.optional(),
      notifyOnAddCorrespondenceToCase: notifyAddCorrespondenceSchema.optional(),
      notifyOnCaseSeverity: severitySchema.optional(),
      notifyOnCreateOrReopenCase: notifyCreateOrReopenSchema.optional(),
      notifyOnResolveCase: notifyResolveSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateSlackChannelConfiguration(input as UpdateSlackChannelConfigurationRequest),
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
  client?: SupportAppClient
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
