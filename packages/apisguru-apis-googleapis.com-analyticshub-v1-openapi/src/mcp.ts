/**
 * Semantic MCP (Model Context Protocol) server surface for the Google
 * Analytics Hub API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link AnalyticsHubClient}.
 */
import { z } from "zod";
import { AnalyticsHubClient, type CallOptions, type CommonQueryParams, type QueryParams } from "./client";

/** A single MCP tool exposing one Analytics Hub operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AnalyticsHubClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AnalyticsHubClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: AnalyticsHubClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = (label: string, example: string): z.ZodType<string, z.ZodTypeDef, string> =>
  z
    .string()
    .min(1)
    .max(1024)
    .refine((value) => !value.includes("\\") && !value.includes("\u0000"), {
      message: "Resource name must not contain backslashes or NUL bytes",
    })
    .describe(`${label}. Example: ${example}`);

const subscriptionName = resourceName("Subscription resource name", "projects/123/locations/US/subscriptions/456");
const listingName = resourceName(
  "Listing resource name",
  "projects/myproject/locations/US/dataExchanges/123/listings/456"
);
const parentName = resourceName("Parent resource name", "projects/myproject/locations/US");
const organizationName = resourceName("Organization resource name", "organizations/myorg/locations/US");
const iamResource = resourceName("Target resource name", "projects/123/locations/US/subscriptions/456");

const pageSize = z.number().int().positive().max(1000).optional().describe("Maximum results per page");
const pageToken = z.string().optional().describe("Page token returned by a previous call");

const commonQuery = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector for partial responses"),
  key: z.string().optional().describe("API key"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().optional().describe("Quota bucket for the request"),
  uploadProtocol: z.string().optional().describe("Upload protocol"),
  uploadType: z.string().optional().describe("Legacy upload protocol"),
};

type CommonInput = Partial<Record<keyof typeof commonQuery, unknown>>;

const destinationDataset = z
  .object({
    datasetReference: z
      .object({
        projectId: z.string().min(1).describe("Project containing the dataset"),
        datasetId: z.string().min(1).describe("Dataset identifier"),
      })
      .strict()
      .optional(),
    friendlyName: z.string().optional(),
    description: z.string().optional(),
    location: z.string().optional().describe("Geographic location of the dataset"),
    labels: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const policyBinding = z
  .object({
    role: z.string().min(1),
    members: z.array(z.string().min(1)),
    condition: z
      .object({
        expression: z.string(),
        title: z.string().optional(),
        description: z.string().optional(),
        location: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional(),
    etag: z.string().optional(),
    bindings: z.array(policyBinding).optional(),
  })
  .strict();

const listingBody = z
  .object({
    displayName: z.string().min(1).max(63).describe("Human-readable listing name"),
    description: z.string().max(2000).optional(),
    documentation: z.string().optional(),
    primaryContact: z.string().optional(),
    requestAccess: z.string().optional(),
    icon: z.string().optional().describe("Base64 encoded image"),
    categories: z.array(z.string()).max(2).optional(),
    bigqueryDataset: z.object({ dataset: z.string().min(1) }).strict().optional(),
    dataProvider: z.object({ name: z.string().optional(), primaryContact: z.string().optional() }).strict().optional(),
    publisher: z.object({ name: z.string().optional(), primaryContact: z.string().optional() }).strict().optional(),
    restrictedExportConfig: z
      .object({ enabled: z.boolean().optional(), restrictQueryResult: z.boolean().optional() })
      .strict()
      .optional(),
  })
  .strict();

const dataExchangeBody = z
  .object({
    displayName: z.string().min(1).max(63).describe("Human-readable data exchange name"),
    description: z.string().max(2000).optional(),
    documentation: z.string().optional(),
    primaryContact: z.string().optional(),
    icon: z.string().optional().describe("Base64 encoded image"),
  })
  .strict();

const emptyBody = z.object({}).strict().optional();

/**
 * Splits validated tool input into Google common system parameters and plain
 * query parameters, dropping path parameters and the request body.
 */
function toOptions(input: CommonInput & { body?: unknown }, extra: QueryParams = {}, pathParams: string[] = []): CallOptions {
  const common: CommonQueryParams = {};
  const query: QueryParams = { ...extra };
  const reserved = new Set(["body", ...pathParams]);
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || reserved.has(key)) continue;
    if (key in commonQuery) {
      (common as Record<string, unknown>)[key] = value;
    } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return { common, query };
}

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_subscription",
    description: "Deletes a subscription and revokes access to the shared data.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: subscriptionName, ...commonQuery }).strict(),
    handler: (input, client) => client.deleteSubscription(input.name, toOptions(input, {}, ["name"])),
  }),
  defineTool({
    name: "get_subscription",
    description: "Gets the details of a subscription.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: subscriptionName, ...commonQuery }).strict(),
    handler: (input, client) => client.getSubscription(input.name, toOptions(input, {}, ["name"])),
  }),
  defineTool({
    name: "patch_listing",
    description: "Updates an existing listing, honouring the supplied field mask.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: listingName,
        updateMask: z.string().optional().describe("Comma separated list of fields to update"),
        body: listingBody,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.patchListing(input.name, input.body, { updateMask: input.updateMask }, toOptions(input, {}, ["name"])),
  }),
  defineTool({
    name: "refresh_subscription",
    description: "Refreshes a subscription so it picks up publisher changes (long-running).",
    method: "POST",
    path: "/v1/{name}:refresh",
    inputSchema: z.object({ name: subscriptionName, body: emptyBody, ...commonQuery }).strict(),
    handler: (input, client) => client.refreshSubscription(input.name, input.body ?? {}, toOptions(input, {}, ["name"])),
  }),
  defineTool({
    name: "revoke_subscription",
    description: "Revokes a given subscription.",
    method: "POST",
    path: "/v1/{name}:revoke",
    inputSchema: z.object({ name: subscriptionName, body: emptyBody, ...commonQuery }).strict(),
    handler: (input, client) => client.revokeSubscription(input.name, input.body ?? {}, toOptions(input, {}, ["name"])),
  }),
  defineTool({
    name: "subscribe_listing",
    description: "Subscribes to a listing, creating a linked dataset in the subscriber project.",
    method: "POST",
    path: "/v1/{name}:subscribe",
    inputSchema: z
      .object({
        name: listingName,
        body: z.object({ destinationDataset: destinationDataset.optional() }).strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.subscribeListing(input.name, input.body, toOptions(input, {}, ["name"])),
  }),
  defineTool({
    name: "list_org_data_exchanges",
    description: "Lists all data exchanges from projects in a given organization and location.",
    method: "GET",
    path: "/v1/{organization}/dataExchanges",
    inputSchema: z.object({ organization: organizationName, pageSize, pageToken, ...commonQuery }).strict(),
    handler: (input, client) =>
      client.listOrgDataExchanges(
        input.organization,
        { pageSize: input.pageSize, pageToken: input.pageToken },
        toOptions(input, {}, ["organization"])
      ),
  }),
  defineTool({
    name: "list_data_exchanges",
    description: "Lists all data exchanges in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/dataExchanges",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken, ...commonQuery }).strict(),
    handler: (input, client) =>
      client.listDataExchanges(
        input.parent,
        { pageSize: input.pageSize, pageToken: input.pageToken },
        toOptions(input, {}, ["parent"])
      ),
  }),
  defineTool({
    name: "create_data_exchange",
    description: "Creates a new data exchange in a project and location.",
    method: "POST",
    path: "/v1/{parent}/dataExchanges",
    inputSchema: z
      .object({
        parent: parentName,
        dataExchangeId: z.string().min(1).max(100).optional().describe("Identifier of the new data exchange"),
        body: dataExchangeBody,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.createDataExchange(
        input.parent,
        input.body,
        { dataExchangeId: input.dataExchangeId },
        toOptions(input, {}, ["parent"])
      ),
  }),
  defineTool({
    name: "list_listings",
    description: "Lists all listings in a given data exchange.",
    method: "GET",
    path: "/v1/{parent}/listings",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken, ...commonQuery }).strict(),
    handler: (input, client) =>
      client.listListings(
        input.parent,
        { pageSize: input.pageSize, pageToken: input.pageToken },
        toOptions(input, {}, ["parent"])
      ),
  }),
  defineTool({
    name: "create_listing",
    description: "Creates a new listing inside a data exchange.",
    method: "POST",
    path: "/v1/{parent}/listings",
    inputSchema: z
      .object({
        parent: parentName,
        listingId: z.string().min(1).max(100).optional().describe("Identifier of the new listing"),
        body: listingBody,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.createListing(input.parent, input.body, { listingId: input.listingId }, toOptions(input, {}, ["parent"])),
  }),
  defineTool({
    name: "list_subscriptions",
    description: "Lists all subscriptions in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/subscriptions",
    inputSchema: z
      .object({
        parent: parentName,
        filter: z.string().optional().describe("Filter by data exchange or listing"),
        pageSize,
        pageToken,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.listSubscriptions(
        input.parent,
        { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken },
        toOptions(input, {}, ["parent"])
      ),
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the IAM policy that applies to a subscription.",
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: iamResource,
        body: z
          .object({ options: z.object({ requestedPolicyVersion: z.number().int().optional() }).strict().optional() })
          .strict()
          .optional(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.getIamPolicy(input.resource, input.body ?? {}, toOptions(input, {}, ["resource"])),
  }),
  defineTool({
    name: "list_resource_subscriptions",
    description: "Lists all subscriptions on a given data exchange or listing.",
    method: "GET",
    path: "/v1/{resource}:listSubscriptions",
    inputSchema: z
      .object({
        resource: iamResource,
        includeDeletedSubscriptions: z
          .boolean()
          .optional()
          .describe("Include subscriptions deleted within the last 63 days"),
        pageSize,
        pageToken,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.listSubscriptionsOnResource(
        input.resource,
        {
          includeDeletedSubscriptions: input.includeDeletedSubscriptions,
          pageSize: input.pageSize,
          pageToken: input.pageToken,
        },
        toOptions(input, {}, ["resource"])
      ),
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the IAM policy that applies to a subscription.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z
      .object({
        resource: iamResource,
        body: z
          .object({
            policy: policySchema.optional(),
            updateMask: z.string().optional().describe("Fields of the policy to modify"),
          })
          .strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body, toOptions(input, {}, ["resource"])),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the permissions that the caller has on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z
      .object({
        resource: iamResource,
        body: z.object({ permissions: z.array(z.string().min(1)).min(1) }).strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.testIamPermissions(input.resource, input.body, toOptions(input, {}, ["resource"])),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AnalyticsHubClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
