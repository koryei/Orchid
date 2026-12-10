/**
 * Semantic MCP server for the Google Security Command Center API (v1beta1).
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link SecurityCenterClient}.
 */
import { z } from "zod";
import {
  SecurityCenterClient,
  type AssetsListQuery,
  type ClientConfig,
  type CreateFindingQuery,
  type FindingsListQuery,
  type Json,
  type ListQuery,
  type SourcesGetQuery,
  type UpdateSecurityMarksQuery,
} from "./client.js";

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonSchema), z.record(jsonSchema)])
);

const name = z
  .string()
  .min(1)
  .describe("Relative resource name, e.g. 'organizations/123/sources/456' or 'organizations/123/operations/op-1'.");
const parent = z
  .string()
  .min(1)
  .describe("Parent resource name, e.g. 'organizations/123' or 'organizations/123/sources/456'.");
const resource = z
  .string()
  .min(1)
  .describe("Resource whose IAM policy is targeted, e.g. 'organizations/123/sources/456'.");

const body = z
  .record(jsonSchema)
  .describe("JSON request body matching the documented Google API message shape.");

const pageSize = z.number().int().min(1).max(1000).optional().describe("Maximum results per page (1-1000).");
const pageToken = z.string().optional().describe("Continuation token from a previous response.");

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SecurityCenterClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

interface NamedInput {
  readonly name: string;
}
interface NamedBodyInput extends NamedInput {
  readonly body: { readonly [key: string]: Json };
}
interface ParentInput {
  readonly parent: string;
}
interface ParentBodyInput extends ParentInput {
  readonly body: { readonly [key: string]: Json };
}
interface ResourceBodyInput {
  readonly resource: string;
  readonly body: { readonly [key: string]: Json };
}

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "securitycenter_organizationsSourcesGet",
    description: "Gets a source from an organization.",
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "securitycenter.organizations.sources.get",
    inputSchema: z
      .object({
        name,
        filter: z.string().optional().describe("The standard list filter."),
        pageSize: z.number().int().optional().describe("The standard list page size."),
        pageToken: z.string().optional().describe("The standard list page token."),
      })
      .strict(),
    handler: (input: NamedInput & SourcesGetQuery, { client }) =>
      client.organizationsSourcesGet(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "securitycenter_organizationsOperationsDelete",
    description: "Deletes a long-running operation.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "securitycenter.organizations.operations.delete",
    inputSchema: z.object({ name }).strict(),
    handler: (input: NamedInput, { client }) => client.organizationsOperationsDelete(input.name),
  }),
  defineTool({
    name: "securitycenter_organizationsSourcesFindingsUpdateSecurityMarks",
    description: "Updates security marks on a finding or asset security marks resource.",
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "securitycenter.organizations.sources.findings.updateSecurityMarks",
    inputSchema: z
      .object({
        name,
        body,
        startTime: z
          .string()
          .optional()
          .describe("The time at which the updated security marks take effect (RFC 3339)."),
        updateMask: z.string().optional().describe("The FieldMask to use when updating the resource."),
      })
      .strict(),
    handler: (input: NamedBodyInput & UpdateSecurityMarksQuery, { client }) =>
      client.organizationsSourcesFindingsUpdateSecurityMarks(input.name, input.body, {
        startTime: input.startTime,
        updateMask: input.updateMask,
      }),
  }),
  defineTool({
    name: "securitycenter_organizationsOperationsCancel",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1beta1/{name}:cancel",
    operationId: "securitycenter.organizations.operations.cancel",
    inputSchema: z.object({ name, body }).strict(),
    handler: (input: NamedBodyInput, { client }) => client.organizationsOperationsCancel(input.name, input.body),
  }),
  defineTool({
    name: "securitycenter_organizationsSourcesFindingsSetState",
    description: "Updates the state of a finding.",
    method: "POST",
    path: "/v1beta1/{name}:setState",
    operationId: "securitycenter.organizations.sources.findings.setState",
    inputSchema: z.object({ name, body }).strict(),
    handler: (input: NamedBodyInput, { client }) =>
      client.organizationsSourcesFindingsSetState(input.name, input.body),
  }),
  defineTool({
    name: "securitycenter_organizationsAssetsList",
    description: "Lists an organization's assets.",
    method: "GET",
    path: "/v1beta1/{parent}/assets",
    operationId: "securitycenter.organizations.assets.list",
    inputSchema: z
      .object({
        parent,
        compareDuration: z.string().optional().describe("Comparison window for the asset 'state' field."),
        fieldMask: z.string().optional().describe("Field mask selecting ListAssetsResult fields."),
        filter: z.string().optional().describe("Filter expression over asset fields."),
        orderBy: z.string().optional().describe("SQL-like sort expression."),
        pageSize,
        pageToken,
        readTime: z.string().optional().describe("Reference time used when filtering assets (RFC 3339)."),
      })
      .strict(),
    handler: (input: ParentInput & AssetsListQuery, { client }) =>
      client.organizationsAssetsList(input.parent, {
        compareDuration: input.compareDuration,
        fieldMask: input.fieldMask,
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        readTime: input.readTime,
      }),
  }),
  defineTool({
    name: "securitycenter_organizationsAssetsGroup",
    description: "Filters an organization's assets and groups them by their specified properties.",
    method: "POST",
    path: "/v1beta1/{parent}/assets:group",
    operationId: "securitycenter.organizations.assets.group",
    inputSchema: z.object({ parent, body }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.organizationsAssetsGroup(input.parent, input.body),
  }),
  defineTool({
    name: "securitycenter_organizationsAssetsRunDiscovery",
    description: "Runs asset discovery for an organization, tracked with a long-running operation.",
    method: "POST",
    path: "/v1beta1/{parent}/assets:runDiscovery",
    operationId: "securitycenter.organizations.assets.runDiscovery",
    inputSchema: z.object({ parent, body }).strict(),
    handler: (input: ParentBodyInput, { client }) =>
      client.organizationsAssetsRunDiscovery(input.parent, input.body),
  }),
  defineTool({
    name: "securitycenter_organizationsSourcesFindingsList",
    description: "Lists an organization or source's findings.",
    method: "GET",
    path: "/v1beta1/{parent}/findings",
    operationId: "securitycenter.organizations.sources.findings.list",
    inputSchema: z
      .object({
        parent,
        fieldMask: z.string().optional().describe("Field mask selecting Finding fields."),
        filter: z.string().optional().describe("Filter expression over finding fields."),
        orderBy: z.string().optional().describe("SQL-like sort expression."),
        pageSize,
        pageToken,
        readTime: z.string().optional().describe("Reference time used when filtering findings (RFC 3339)."),
      })
      .strict(),
    handler: (input: ParentInput & FindingsListQuery, { client }) =>
      client.organizationsSourcesFindingsList(input.parent, {
        fieldMask: input.fieldMask,
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        readTime: input.readTime,
      }),
  }),
  defineTool({
    name: "securitycenter_organizationsSourcesFindingsCreate",
    description: "Creates a finding; the corresponding source must already exist.",
    method: "POST",
    path: "/v1beta1/{parent}/findings",
    operationId: "securitycenter.organizations.sources.findings.create",
    inputSchema: z
      .object({
        parent,
        body,
        findingId: z
          .string()
          .optional()
          .describe("Client-supplied unique identifier within the parent scope (alphanumeric, <= 32 chars)."),
      })
      .strict(),
    handler: (input: ParentBodyInput & CreateFindingQuery, { client }) =>
      client.organizationsSourcesFindingsCreate(input.parent, input.body, { findingId: input.findingId }),
  }),
  defineTool({
    name: "securitycenter_organizationsSourcesFindingsGroup",
    description: "Filters findings and groups them by their specified properties.",
    method: "POST",
    path: "/v1beta1/{parent}/findings:group",
    operationId: "securitycenter.organizations.sources.findings.group",
    inputSchema: z.object({ parent, body }).strict(),
    handler: (input: ParentBodyInput, { client }) =>
      client.organizationsSourcesFindingsGroup(input.parent, input.body),
  }),
  defineTool({
    name: "securitycenter_organizationsSourcesList",
    description: "Lists all sources belonging to an organization.",
    method: "GET",
    path: "/v1beta1/{parent}/sources",
    operationId: "securitycenter.organizations.sources.list",
    inputSchema: z.object({ parent, pageSize, pageToken }).strict(),
    handler: (input: ParentInput & ListQuery, { client }) =>
      client.organizationsSourcesList(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "securitycenter_organizationsSourcesCreate",
    description: "Creates a source.",
    method: "POST",
    path: "/v1beta1/{parent}/sources",
    operationId: "securitycenter.organizations.sources.create",
    inputSchema: z.object({ parent, body }).strict(),
    handler: (input: ParentBodyInput, { client }) => client.organizationsSourcesCreate(input.parent, input.body),
  }),
  defineTool({
    name: "securitycenter_organizationsSourcesGetIamPolicy",
    description: "Gets the access control policy on the specified source.",
    method: "POST",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "securitycenter.organizations.sources.getIamPolicy",
    inputSchema: z.object({ resource, body }).strict(),
    handler: (input: ResourceBodyInput, { client }) =>
      client.organizationsSourcesGetIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "securitycenter_organizationsSourcesSetIamPolicy",
    description: "Sets the access control policy on the specified source.",
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "securitycenter.organizations.sources.setIamPolicy",
    inputSchema: z.object({ resource, body }).strict(),
    handler: (input: ResourceBodyInput, { client }) =>
      client.organizationsSourcesSetIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "securitycenter_organizationsSourcesTestIamPermissions",
    description: "Returns the permissions that a caller has on the specified source.",
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "securitycenter.organizations.sources.testIamPermissions",
    inputSchema: z.object({ resource, body }).strict(),
    handler: (input: ResourceBodyInput, { client }) =>
      client.organizationsSourcesTestIamPermissions(input.resource, input.body),
  }),
];

/** Creates a tool execution context backed by a fresh client. */
export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new SecurityCenterClient(config) };
}

/** Executes a registered MCP tool by name. */
export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

/** Lists the tool metadata an MCP host advertises. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
