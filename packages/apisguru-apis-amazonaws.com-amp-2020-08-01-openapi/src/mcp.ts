/**
 * Semantic MCP server for the Amazon Prometheus Service API (amp, 2020-08-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AmpClient,
  type AlertManagerDefinitionRequest,
  type CreateRuleGroupsNamespaceRequest,
  type CreateWorkspaceRequest,
  type JsonObject,
  type ListRuleGroupsNamespacesQuery,
  type ListWorkspacesQuery,
  type LoggingConfigurationRequest,
  type PutRuleGroupsNamespaceRequest,
  type TagResourceRequest,
  type UpdateWorkspaceAliasRequest,
} from "./client";

const workspaceIdSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The ID of the workspace, 1-64 characters.");

const namespaceNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("The rule groups namespace name, 1-64 characters.");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[!-~]+$/)
  .describe("Optional idempotency token to make a write request safe to retry.");

const resourceArnSchema = z
  .string()
  .min(1)
  .describe("The ARN of the resource, e.g. arn:aws:aps:us-east-1:123456789012:workspace/ws-1234.");

const nextTokenSchema = z
  .string()
  .describe("Pagination token obtained from a previous truncated list response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum results to return in the response (default 100, maximum 1000).");

const tagMapSchema = z
  .record(z.string().min(1).max(128), z.string().max(256))
  .describe("A map of at most 50 tag keys to tag values.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .describe("One or more tag keys to remove from the resource.");

const alertManagerDataSchema = z
  .string()
  .min(1)
  .describe("The alert manager definition data (YAML document).");

const ruleGroupsDataSchema = z
  .string()
  .min(1)
  .describe("The rule groups namespace data (YAML document).");

const logGroupArnSchema = z
  .string()
  .min(1)
  .describe("The ARN of the CloudWatch log group that receives the vended log data.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AmpClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AmpClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: AmpClient, ctx: McpToolContext) => Promise<unknown>;
}

let sharedClient: AmpClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AmpClient {
  if (sharedClient === null) {
    sharedClient = new AmpClient();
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
    handler: (input: unknown, client?: AmpClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

const alertManagerPath = "/workspaces/{workspaceId}/alertmanager/definition";
const loggingPath = "/workspaces/{workspaceId}/logging";
const namespacesPath = "/workspaces/{workspaceId}/rulegroupsnamespaces";
const namespacePath = "/workspaces/{workspaceId}/rulegroupsnamespaces/{name}";
const workspacePath = "/workspaces/{workspaceId}";
const tagsPath = "/tags/{resourceArn}";

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateAlertManagerDefinition",
    description: "Create an alert manager definition in the given AMP workspace.",
    method: "POST",
    path: alertManagerPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      data: alertManagerDataSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: AlertManagerDefinitionRequest = { data: input.data };
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      return client.createAlertManagerDefinition(input.workspaceId, body);
    },
  }),
  defineTool({
    name: "DeleteAlertManagerDefinition",
    description: "Deletes the alert manager definition of an AMP workspace.",
    method: "DELETE",
    path: alertManagerPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteAlertManagerDefinition(input.workspaceId, { clientToken: input.clientToken }),
  }),
  defineTool({
    name: "DescribeAlertManagerDefinition",
    description: "Describes the alert manager definition of an AMP workspace.",
    method: "GET",
    path: alertManagerPath,
    inputSchema: z.object({ workspaceId: workspaceIdSchema }),
    handler: (input, client) => client.describeAlertManagerDefinition(input.workspaceId),
  }),
  defineTool({
    name: "PutAlertManagerDefinition",
    description: "Update the alert manager definition of an AMP workspace.",
    method: "PUT",
    path: alertManagerPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      data: alertManagerDataSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: AlertManagerDefinitionRequest = { data: input.data };
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      return client.putAlertManagerDefinition(input.workspaceId, body);
    },
  }),
  defineTool({
    name: "CreateLoggingConfiguration",
    description: "Create the logging configuration that vends workspace logs to CloudWatch.",
    method: "POST",
    path: loggingPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      logGroupArn: logGroupArnSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: LoggingConfigurationRequest = { logGroupArn: input.logGroupArn };
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      return client.createLoggingConfiguration(input.workspaceId, body);
    },
  }),
  defineTool({
    name: "DeleteLoggingConfiguration",
    description: "Delete the logging configuration of an AMP workspace.",
    method: "DELETE",
    path: loggingPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteLoggingConfiguration(input.workspaceId, { clientToken: input.clientToken }),
  }),
  defineTool({
    name: "DescribeLoggingConfiguration",
    description: "Describes the logging configuration of an AMP workspace.",
    method: "GET",
    path: loggingPath,
    inputSchema: z.object({ workspaceId: workspaceIdSchema }),
    handler: (input, client) => client.describeLoggingConfiguration(input.workspaceId),
  }),
  defineTool({
    name: "UpdateLoggingConfiguration",
    description: "Update the logging configuration of an AMP workspace.",
    method: "PUT",
    path: loggingPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      logGroupArn: logGroupArnSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: LoggingConfigurationRequest = { logGroupArn: input.logGroupArn };
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      return client.updateLoggingConfiguration(input.workspaceId, body);
    },
  }),
  defineTool({
    name: "CreateRuleGroupsNamespace",
    description: "Create a rule group namespace inside an AMP workspace.",
    method: "POST",
    path: namespacesPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      name: namespaceNameSchema,
      data: ruleGroupsDataSchema,
      clientToken: clientTokenSchema.optional(),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateRuleGroupsNamespaceRequest = { name: input.name, data: input.data };
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      if (input.tags !== undefined) {
        body.tags = input.tags;
      }
      return client.createRuleGroupsNamespace(input.workspaceId, body);
    },
  }),
  defineTool({
    name: "ListRuleGroupsNamespaces",
    description: "Lists the rule groups namespaces of an AMP workspace.",
    method: "GET",
    path: namespacesPath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      name: namespaceNameSchema.optional(),
      nextToken: nextTokenSchema.optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => {
      const query: ListRuleGroupsNamespacesQuery = {};
      if (input.name !== undefined) {
        query.name = input.name;
      }
      if (input.nextToken !== undefined) {
        query.nextToken = input.nextToken;
      }
      if (input.maxResults !== undefined) {
        query.maxResults = input.maxResults;
      }
      return client.listRuleGroupsNamespaces(input.workspaceId, query);
    },
  }),
  defineTool({
    name: "CreateWorkspace",
    description: "Creates a new Amazon Managed Service for Prometheus workspace.",
    method: "POST",
    path: "/workspaces",
    inputSchema: z.object({
      alias: z.string().min(1).max(100).describe("A user-assigned workspace alias.").optional(),
      clientToken: clientTokenSchema.optional(),
      tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateWorkspaceRequest = {};
      if (input.alias !== undefined) {
        body.alias = input.alias;
      }
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      if (input.tags !== undefined) {
        body.tags = input.tags;
      }
      return client.createWorkspace(body);
    },
  }),
  defineTool({
    name: "ListWorkspaces",
    description: "Lists all AMP workspaces, including workspaces being created or deleted.",
    method: "GET",
    path: "/workspaces",
    inputSchema: z.object({
      nextToken: nextTokenSchema.optional(),
      alias: z
        .string()
        .min(1)
        .max(100)
        .describe("Only workspaces whose alias begins with this value are returned.")
        .optional(),
      maxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => {
      const query: ListWorkspacesQuery = {};
      if (input.nextToken !== undefined) {
        query.nextToken = input.nextToken;
      }
      if (input.alias !== undefined) {
        query.alias = input.alias;
      }
      if (input.maxResults !== undefined) {
        query.maxResults = input.maxResults;
      }
      return client.listWorkspaces(query);
    },
  }),
  defineTool({
    name: "DeleteRuleGroupsNamespace",
    description: "Delete a rule groups namespace from an AMP workspace.",
    method: "DELETE",
    path: namespacePath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      name: namespaceNameSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteRuleGroupsNamespace(input.workspaceId, input.name, {
        clientToken: input.clientToken,
      }),
  }),
  defineTool({
    name: "DescribeRuleGroupsNamespace",
    description: "Describe a rule groups namespace of an AMP workspace.",
    method: "GET",
    path: namespacePath,
    inputSchema: z.object({ workspaceId: workspaceIdSchema, name: namespaceNameSchema }),
    handler: (input, client) => client.describeRuleGroupsNamespace(input.workspaceId, input.name),
  }),
  defineTool({
    name: "PutRuleGroupsNamespace",
    description: "Update a rule groups namespace of an AMP workspace.",
    method: "PUT",
    path: namespacePath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      name: namespaceNameSchema,
      data: ruleGroupsDataSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: PutRuleGroupsNamespaceRequest = { data: input.data };
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      return client.putRuleGroupsNamespace(input.workspaceId, input.name, body);
    },
  }),
  defineTool({
    name: "DeleteWorkspace",
    description: "Deletes an AMP workspace.",
    method: "DELETE",
    path: workspacePath,
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.deleteWorkspace(input.workspaceId, { clientToken: input.clientToken }),
  }),
  defineTool({
    name: "DescribeWorkspace",
    description: "Describes an existing AMP workspace.",
    method: "GET",
    path: workspacePath,
    inputSchema: z.object({ workspaceId: workspaceIdSchema }),
    handler: (input, client) => client.describeWorkspace(input.workspaceId),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags assigned to an AMP resource.",
    method: "GET",
    path: tagsPath,
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Creates tags for the specified AMP resource.",
    method: "POST",
    path: tagsPath,
    inputSchema: z.object({ resourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input, client) => {
      const body: TagResourceRequest = { tags: input.tags };
      return client.tagResource(input.resourceArn, body);
    },
  }),
  defineTool({
    name: "UntagResource",
    description: "Deletes tags from the specified AMP resource.",
    method: "DELETE",
    path: `${tagsPath}#tagKeys`,
    inputSchema: z.object({ resourceArn: resourceArnSchema, tagKeys: tagKeysSchema }),
    handler: (input, client) => client.untagResource(input.resourceArn, { tagKeys: input.tagKeys }),
  }),
  defineTool({
    name: "UpdateWorkspaceAlias",
    description: "Updates an AMP workspace alias.",
    method: "POST",
    path: "/workspaces/{workspaceId}/alias",
    inputSchema: z.object({
      workspaceId: workspaceIdSchema,
      alias: z.string().min(1).max(100).describe("The new alias of the workspace.").optional(),
      clientToken: clientTokenSchema.optional(),
    }),
    handler: (input, client) => {
      const body: UpdateWorkspaceAliasRequest = {};
      if (input.alias !== undefined) {
        body.alias = input.alias;
      }
      if (input.clientToken !== undefined) {
        body.clientToken = input.clientToken;
      }
      return client.updateWorkspaceAlias(input.workspaceId, body);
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
  client?: AmpClient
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
