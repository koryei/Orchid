/**
 * Semantic MCP server for the Google Cloud Asset API (v1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to {@link CloudAssetClient}.
 */
import { z } from "zod";
import { CloudAssetClient, type ClientConfig, type JsonObject } from "./client.js";
import { omit, remap, toQueryParams } from "./query.js";

const jsonValue: z.ZodType<unknown> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(jsonValue)])
);

const jsonObject: z.ZodType<JsonObject> = z.record(jsonValue) as z.ZodType<JsonObject>;

const resourceName = z.string().min(1).describe("Full resource name, e.g. 'projects/123/savedQueries/my-query'.");

const parentName = z
  .string()
  .min(1)
  .describe("Parent resource, e.g. 'projects/my-project', 'folders/123' or 'organizations/123'.");

const scopeName = z
  .string()
  .min(1)
  .describe("Scope resource, e.g. 'projects/my-project', 'folders/123' or 'organizations/123'.");

const commonQueryShape = {
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier."),
  fields: z.string().optional().describe("Selector for the fields included in the response."),
};

const contentType = z
  .enum(["CONTENT_TYPE_UNSPECIFIED", "RESOURCE", "IAM_POLICY", "ORG_POLICY", "ACCESS_POLICY", "OS_INVENTORY", "RELATIONSHIP"])
  .optional()
  .describe("Asset content type.");

const pagingShape = {
  pageSize: z.number().int().positive().optional().describe("Maximum number of items per page."),
  pageToken: z.string().optional().describe("Continuation token from a previous call."),
};

const body = (label: string) => jsonObject.describe(`JSON request body for ${label}.`);

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CloudAssetClient;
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

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "cloudasset_savedQueries_delete",
    description: "Deletes a saved query.",
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "cloudasset.savedQueries.delete",
    inputSchema: z.object({ name: resourceName, ...commonQueryShape }).strict(),
    handler: (input, { client }) => client.deleteSavedQuery(input.name, { query: toQueryParams(omit(input, ["name"])) }),
  }),
  defineTool({
    name: "cloudasset_savedQueries_get",
    description: "Gets details about a saved query.",
    method: "GET",
    path: "/v1/{name}",
    operationId: "cloudasset.savedQueries.get",
    inputSchema: z.object({ name: resourceName, ...commonQueryShape }).strict(),
    handler: (input, { client }) => client.getSavedQuery(input.name, { query: toQueryParams(omit(input, ["name"])) }),
  }),
  defineTool({
    name: "cloudasset_savedQueries_patch",
    description: "Updates a saved query.",
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "cloudasset.savedQueries.patch",
    inputSchema: z
      .object({
        name: resourceName,
        updateMask: z.string().optional().describe("Required. Comma separated list of fields to update."),
        savedQuery: body("the saved query"),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.patchSavedQuery(input.name, input.savedQuery, {
        query: toQueryParams(omit(input, ["name", "savedQuery"])),
      }),
  }),
  defineTool({
    name: "cloudasset_assets_list",
    description: "Lists assets with time and resource types and returns paged results.",
    method: "GET",
    path: "/v1/{parent}/assets",
    operationId: "cloudasset.assets.list",
    inputSchema: z
      .object({
        parent: parentName,
        assetTypes: z.array(z.string()).optional().describe("Asset types or RE2 patterns to snapshot."),
        contentType,
        readTime: z.string().optional().describe("RFC 3339 snapshot timestamp within the last 35 days."),
        relationshipTypes: z.array(z.string()).optional().describe("Relationship types to output."),
        ...pagingShape,
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) => client.listAssets(input.parent, { query: toQueryParams(omit(input, ["parent"])) }),
  }),
  defineTool({
    name: "cloudasset_feeds_list",
    description: "Lists all asset feeds in a parent project, folder or organization.",
    method: "GET",
    path: "/v1/{parent}/feeds",
    operationId: "cloudasset.feeds.list",
    inputSchema: z.object({ parent: parentName, ...commonQueryShape }).strict(),
    handler: (input, { client }) => client.listFeeds(input.parent, { query: toQueryParams(omit(input, ["parent"])) }),
  }),
  defineTool({
    name: "cloudasset_feeds_create",
    description: "Creates a feed in a parent project, folder or organization.",
    method: "POST",
    path: "/v1/{parent}/feeds",
    operationId: "cloudasset.feeds.create",
    inputSchema: z.object({ parent: parentName, feed: body("the feed to create"), ...commonQueryShape }).strict(),
    handler: (input, { client }) =>
      client.createFeed(input.parent, input.feed, { query: toQueryParams(omit(input, ["parent", "feed"])) }),
  }),
  defineTool({
    name: "cloudasset_savedQueries_list",
    description: "Lists all saved queries in a parent project, folder or organization.",
    method: "GET",
    path: "/v1/{parent}/savedQueries",
    operationId: "cloudasset.savedQueries.list",
    inputSchema: z
      .object({
        parent: parentName,
        filter: z.string().optional().describe("Expression filtering resources."),
        ...pagingShape,
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.listSavedQueries(input.parent, { query: toQueryParams(omit(input, ["parent"])) }),
  }),
  defineTool({
    name: "cloudasset_savedQueries_create",
    description: "Creates a saved query in a parent project, folder or organization.",
    method: "POST",
    path: "/v1/{parent}/savedQueries",
    operationId: "cloudasset.savedQueries.create",
    inputSchema: z
      .object({
        parent: parentName,
        savedQueryId: z.string().optional().describe("Required. Unique identifier of the saved query."),
        savedQuery: body("the saved query"),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.createSavedQuery(input.parent, input.savedQuery, {
        query: toQueryParams(omit(input, ["parent", "savedQuery"])),
      }),
  }),
  defineTool({
    name: "cloudasset_batchGetAssetsHistory",
    description: "Batch gets the update history of assets that overlap a time window.",
    method: "GET",
    path: "/v1/{parent}:batchGetAssetsHistory",
    operationId: "cloudasset.batchGetAssetsHistory",
    inputSchema: z
      .object({
        parent: parentName,
        assetNames: z.array(z.string()).optional().describe("Full names of the assets (max 100)."),
        contentType,
        readTimeWindowStartTime: z.string().optional().describe("Exclusive start of the time window."),
        readTimeWindowEndTime: z.string().optional().describe("Inclusive end of the time window."),
        relationshipTypes: z.array(z.string()).optional().describe("Relationship types to output."),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.batchGetAssetsHistory(input.parent, {
        query: toQueryParams(
          remap(
            omit(input, ["parent"]),
            {
              readTimeWindowStartTime: "readTimeWindow.startTime",
              readTimeWindowEndTime: "readTimeWindow.endTime",
            },
            ["readTimeWindowStartTime", "readTimeWindowEndTime"]
          )
        ),
      }),
  }),
  defineTool({
    name: "cloudasset_exportAssets",
    description: "Exports assets to a Cloud Storage location or BigQuery table.",
    method: "POST",
    path: "/v1/{parent}:exportAssets",
    operationId: "cloudasset.exportAssets",
    inputSchema: z
      .object({ parent: parentName, exportAssetsRequest: body("the export request"), ...commonQueryShape })
      .strict(),
    handler: (input, { client }) =>
      client.exportAssets(input.parent, input.exportAssetsRequest, {
        query: toQueryParams(omit(input, ["parent", "exportAssetsRequest"])),
      }),
  }),
  defineTool({
    name: "cloudasset_queryAssets",
    description: "Issues a job that queries assets using a BigQuery-compatible SQL statement.",
    method: "POST",
    path: "/v1/{parent}:queryAssets",
    operationId: "cloudasset.queryAssets",
    inputSchema: z
      .object({ parent: parentName, queryAssetsRequest: body("the query request"), ...commonQueryShape })
      .strict(),
    handler: (input, { client }) =>
      client.queryAssets(input.parent, input.queryAssetsRequest, {
        query: toQueryParams(omit(input, ["parent", "queryAssetsRequest"])),
      }),
  }),
  defineTool({
    name: "cloudasset_analyzeMove",
    description: "Analyzes moving a resource to a destination without performing the move.",
    method: "GET",
    path: "/v1/{resource}:analyzeMove",
    operationId: "cloudasset.analyzeMove",
    inputSchema: z
      .object({
        resource: z.string().min(1).describe("Resource to analyze, e.g. 'projects/my-project'."),
        destinationParent: z.string().optional().describe("Folder or organization the resource would move under."),
        view: z.enum(["ANALYSIS_VIEW_UNSPECIFIED", "FULL", "BASIC"]).optional().describe("Analysis view."),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.analyzeMove(input.resource, { query: toQueryParams(omit(input, ["resource"])) }),
  }),
  defineTool({
    name: "cloudasset_effectiveIamPolicies_batchGet",
    description: "Gets effective IAM policies for a batch of resources.",
    method: "GET",
    path: "/v1/{scope}/effectiveIamPolicies:batchGet",
    operationId: "cloudasset.effectiveIamPolicies.batchGet",
    inputSchema: z
      .object({
        scope: scopeName,
        names: z.array(z.string().min(1)).min(1).max(20).describe("Full resource names (max 20)."),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.batchGetEffectiveIamPolicies(input.scope, {
        names: input.names,
        prettyPrint: input.prettyPrint,
        quotaUser: input.quotaUser,
        fields: input.fields,
      }),
  }),
  defineTool({
    name: "cloudasset_analyzeIamPolicy",
    description: "Analyzes IAM policies to answer which identities have what accesses on which resources.",
    method: "GET",
    path: "/v1/{scope}:analyzeIamPolicy",
    operationId: "cloudasset.analyzeIamPolicy",
    inputSchema: z
      .object({
        scope: scopeName,
        accessSelectorPermissions: z.array(z.string()).optional().describe("Permissions to appear in result."),
        accessSelectorRoles: z.array(z.string()).optional().describe("Roles to appear in result."),
        conditionContextAccessTime: z
          .string()
          .optional()
          .describe("Hypothetical access timestamp for IAM conditions."),
        identitySelectorIdentity: z.string().optional().describe("Principal, e.g. 'user:mike@example.com'."),
        optionsAnalyzeServiceAccountImpersonation: z.boolean().optional(),
        optionsExpandGroups: z.boolean().optional(),
        optionsExpandResources: z.boolean().optional(),
        optionsExpandRoles: z.boolean().optional(),
        optionsOutputGroupEdges: z.boolean().optional(),
        optionsOutputResourceEdges: z.boolean().optional(),
        resourceSelectorFullResourceName: z.string().optional(),
        executionTimeout: z.string().optional().describe("Execution timeout as a duration string."),
        savedAnalysisQuery: z.string().optional().describe("Saved query merged as the base of the request."),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.analyzeIamPolicy(input.scope, {
        query: toQueryParams(
          remap(
            omit(input, ["scope"]),
            {
              accessSelectorPermissions: "analysisQuery.accessSelector.permissions",
              accessSelectorRoles: "analysisQuery.accessSelector.roles",
              conditionContextAccessTime: "analysisQuery.conditionContext.accessTime",
              identitySelectorIdentity: "analysisQuery.identitySelector.identity",
              optionsAnalyzeServiceAccountImpersonation:
                "analysisQuery.options.analyzeServiceAccountImpersonation",
              optionsExpandGroups: "analysisQuery.options.expandGroups",
              optionsExpandResources: "analysisQuery.options.expandResources",
              optionsExpandRoles: "analysisQuery.options.expandRoles",
              optionsOutputGroupEdges: "analysisQuery.options.outputGroupEdges",
              optionsOutputResourceEdges: "analysisQuery.options.outputResourceEdges",
              resourceSelectorFullResourceName: "analysisQuery.resourceSelector.fullResourceName",
            },
            [
              "accessSelectorPermissions",
              "accessSelectorRoles",
              "conditionContextAccessTime",
              "identitySelectorIdentity",
              "optionsAnalyzeServiceAccountImpersonation",
              "optionsExpandGroups",
              "optionsExpandResources",
              "optionsExpandRoles",
              "optionsOutputGroupEdges",
              "optionsOutputResourceEdges",
              "resourceSelectorFullResourceName",
            ]
          )
        ),
      }),
  }),
  defineTool({
    name: "cloudasset_analyzeIamPolicyLongrunning",
    description: "Analyzes IAM policies asynchronously and writes results to a destination.",
    method: "POST",
    path: "/v1/{scope}:analyzeIamPolicyLongrunning",
    operationId: "cloudasset.analyzeIamPolicyLongrunning",
    inputSchema: z
      .object({
        scope: scopeName,
        analyzeIamPolicyLongrunningRequest: body("the long-running analysis request"),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.analyzeIamPolicyLongrunning(input.scope, input.analyzeIamPolicyLongrunningRequest, {
        query: toQueryParams(omit(input, ["scope", "analyzeIamPolicyLongrunningRequest"])),
      }),
  }),
  defineTool({
    name: "cloudasset_analyzeOrgPolicies",
    description: "Analyzes organization policies under a scope.",
    method: "GET",
    path: "/v1/{scope}:analyzeOrgPolicies",
    operationId: "cloudasset.analyzeOrgPolicies",
    inputSchema: z
      .object({
        scope: scopeName,
        constraint: z.string().min(1).describe("Required. Constraint name to analyze."),
        filter: z.string().optional().describe("Expression filtering org policy results."),
        pageSize: z.number().int().min(1).max(200).optional().describe("Maximum results per page."),
        pageToken: z.string().optional().describe("Pagination token."),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.analyzeOrgPolicies(input.scope, {
        constraint: input.constraint,
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "cloudasset_analyzeOrgPolicyGovernedAssets",
    description: "Analyzes organization policies governed assets under a scope.",
    method: "GET",
    path: "/v1/{scope}:analyzeOrgPolicyGovernedAssets",
    operationId: "cloudasset.analyzeOrgPolicyGovernedAssets",
    inputSchema: z
      .object({
        scope: scopeName,
        constraint: z.string().min(1).describe("Required. Constraint name to analyze."),
        filter: z.string().optional().describe("Expression filtering governed assets."),
        pageSize: z.number().int().min(1).max(200).optional().describe("Maximum results per page."),
        pageToken: z.string().optional().describe("Pagination token."),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.analyzeOrgPolicyGovernedAssets(input.scope, {
        constraint: input.constraint,
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "cloudasset_analyzeOrgPolicyGovernedContainers",
    description: "Analyzes organization policies governed containers under a scope.",
    method: "GET",
    path: "/v1/{scope}:analyzeOrgPolicyGovernedContainers",
    operationId: "cloudasset.analyzeOrgPolicyGovernedContainers",
    inputSchema: z
      .object({
        scope: scopeName,
        constraint: z.string().min(1).describe("Required. Constraint name to analyze."),
        filter: z.string().optional().describe("Expression filtering governed containers."),
        pageSize: z.number().int().min(1).max(200).optional().describe("Maximum results per page."),
        pageToken: z.string().optional().describe("Pagination token."),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.analyzeOrgPolicyGovernedContainers(input.scope, {
        constraint: input.constraint,
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "cloudasset_searchAllIamPolicies",
    description: "Searches all IAM policies within the specified scope.",
    method: "GET",
    path: "/v1/{scope}:searchAllIamPolicies",
    operationId: "cloudasset.searchAllIamPolicies",
    inputSchema: z
      .object({
        scope: scopeName,
        assetTypes: z.array(z.string()).optional().describe("Asset types or patterns to search."),
        orderBy: z.string().optional().describe("Sorting order of the results."),
        pageSize: z.number().int().optional().describe("Page size, capped at 500."),
        pageToken: z.string().optional().describe("Continuation token from a previous call."),
        query: z.string().optional().describe("Query statement."),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.searchAllIamPolicies(input.scope, { query: toQueryParams(omit(input, ["scope"])) }),
  }),
  defineTool({
    name: "cloudasset_searchAllResources",
    description: "Searches all Google Cloud resources within the specified scope.",
    method: "GET",
    path: "/v1/{scope}:searchAllResources",
    operationId: "cloudasset.searchAllResources",
    inputSchema: z
      .object({
        scope: scopeName,
        assetTypes: z.array(z.string()).optional().describe("Asset types or patterns to search."),
        orderBy: z.string().optional().describe("Sorting order of the results."),
        pageSize: z.number().int().optional().describe("Page size, capped at 500."),
        pageToken: z.string().optional().describe("Continuation token from a previous call."),
        query: z.string().optional().describe("Query statement."),
        readMask: z.string().optional().describe("Comma separated fields to return."),
        ...commonQueryShape,
      })
      .strict(),
    handler: (input, { client }) =>
      client.searchAllResources(input.scope, { query: toQueryParams(omit(input, ["scope"])) }),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new CloudAssetClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }));
}
