import { z } from "zod";
import {
  ApiError,
  AnalyticsHubClient,
  type CommonQuery,
  type DataExchange,
  type Empty,
  type ListDataExchangesResponse,
  type ListListingsResponse,
  type ListOrgDataExchangesResponse,
  type Listing,
  type Policy,
  type SubscribeListingResponse,
  type TestIamPermissionsResponse,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Analytics Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-analyticshub-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

const resourceName = (label: string): z.ZodString => z.string().min(3).max(2048).describe(label);

const xgafvSchema = z.enum(["1", "2"]).optional().describe("V1 error format");
const altSchema = z.enum(["json", "media", "proto"]).optional().describe("Data format for the response");
const fieldsSchema = z
  .string()
  .optional()
  .describe("Selector specifying which fields to include in a partial response");
const keySchema = z.string().optional().describe("API key identifying the calling project");
const prettyPrintSchema = z
  .boolean()
  .optional()
  .describe("Return the response with indentation and line breaks");
const quotaUserSchema = z
  .string()
  .max(40)
  .optional()
  .describe("Arbitrary string for quota purposes, max 40 characters");

const commonShape = {
  xgafv: xgafvSchema,
  alt: altSchema,
  fields: fieldsSchema,
  key: keySchema,
  prettyPrint: prettyPrintSchema,
  quotaUser: quotaUserSchema,
};

const pageSizeSchema = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of results to return in a single response page");
const pageTokenSchema = z
  .string()
  .optional()
  .describe("Page token returned by a previous call to request the next page of results");

const categorySchema = z.enum([
  "CATEGORY_UNSPECIFIED",
  "CATEGORY_OTHERS",
  "CATEGORY_ADVERTISING_AND_MARKETING",
  "CATEGORY_COMMERCE",
  "CATEGORY_CLIMATE_AND_ENVIRONMENT",
  "CATEGORY_DEMOGRAPHICS",
  "CATEGORY_ECONOMICS",
  "CATEGORY_EDUCATION",
  "CATEGORY_ENERGY",
  "CATEGORY_FINANCIAL",
  "CATEGORY_GAMING",
  "CATEGORY_GEOSPATIAL",
  "CATEGORY_HEALTHCARE_AND_LIFE_SCIENCE",
  "CATEGORY_MEDIA",
  "CATEGORY_PUBLIC_SECTOR",
  "CATEGORY_RETAIL",
  "CATEGORY_SPORTS",
  "CATEGORY_SCIENCE_AND_RESEARCH",
  "CATEGORY_TRANSPORTATION_AND_LOGISTICS",
  "CATEGORY_TRAVEL_AND_TOURISM",
]);

const dataExchangeSchema = z
  .object({
    name: z.string().optional().describe("Output only. Resource name of the data exchange"),
    displayName: z.string().max(63).optional().describe("Required. Human-readable display name"),
    description: z.string().max(2000).optional().describe("Optional. Description of the data exchange"),
    documentation: z.string().optional().describe("Optional. Documentation describing the data exchange"),
    icon: z.string().optional().describe("Optional. Base64 encoded image representing the data exchange"),
    listingCount: z.number().int().optional().describe("Output only. Number of listings contained"),
    primaryContact: z.string().max(1000).optional().describe("Optional. Email or URL of the primary contact"),
  })
  .strict();

const listingSchema = z
  .object({
    name: z.string().optional().describe("Output only. Resource name of the listing"),
    displayName: z.string().max(63).optional().describe("Required. Human-readable display name of the listing"),
    description: z.string().max(2000).optional().describe("Optional. Short description of the listing"),
    documentation: z.string().optional().describe("Optional. Documentation describing the listing"),
    icon: z.string().optional().describe("Optional. Base64 encoded image representing the listing"),
    primaryContact: z.string().max(1000).optional().describe("Optional. Email or URL of the primary contact"),
    requestAccess: z.string().max(1000).optional().describe("Optional. Email or URL to request access"),
    categories: z
      .array(categorySchema)
      .max(2)
      .optional()
      .describe("Optional. Categories of the listing, up to two allowed"),
    bigqueryDataset: z
      .object({ dataset: z.string().optional().describe("Resource name of the dataset source") })
      .strict()
      .optional()
      .describe("Required. Shared BigQuery dataset source"),
    publisher: z
      .object({ name: z.string().optional(), primaryContact: z.string().optional() })
      .strict()
      .optional()
      .describe("Optional. Details of the publisher"),
    dataProvider: z
      .object({ name: z.string().optional(), primaryContact: z.string().optional() })
      .strict()
      .optional()
      .describe("Optional. Details of the data provider"),
    restrictedExportConfig: z
      .object({
        enabled: z.boolean().optional(),
        restrictDirectTableAccess: z.boolean().optional(),
        restrictQueryResult: z.boolean().optional(),
      })
      .strict()
      .optional()
      .describe("Optional. Restricted export configuration for the linked dataset"),
  })
  .strict();

const conditionSchema = z
  .object({
    expression: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    location: z.string().optional(),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional().describe("Format version of the policy (0, 1 or 3)"),
    etag: z.string().optional().describe("Opaque optimistic-concurrency token"),
    bindings: z
      .array(
        z
          .object({
            role: z.string().optional(),
            members: z.array(z.string()).optional(),
            condition: conditionSchema.optional(),
          })
          .strict()
      )
      .optional(),
    auditConfigs: z
      .array(
        z
          .object({
            service: z.string().optional(),
            auditLogConfigs: z
              .array(
                z
                  .object({
                    logType: z
                      .enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"])
                      .optional(),
                    exemptedMembers: z.array(z.string()).optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const destinationDatasetSchema = z
  .object({
    datasetReference: z
      .object({
        datasetId: z.string().describe("Required. Unique dataset ID without the project name"),
        projectId: z.string().describe("Required. ID of the project containing this dataset"),
      })
      .strict()
      .optional(),
    description: z.string().optional(),
    friendlyName: z.string().optional(),
    labels: z.record(z.string(), z.string()).optional(),
    location: z.string().optional(),
  })
  .strict();

const nameOnlySchema = z.object({ name: resourceName("Resource name"), ...commonShape }).strict();
const parentOnlySchema = z
  .object({
    parent: resourceName("Parent resource name"),
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();
const organizationSchema = z
  .object({
    organization: resourceName("Organization resource path, e.g. organizations/myorg/locations/US"),
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();
const patchListingSchema = z
  .object({
    name: resourceName("Resource name of the listing to update"),
    updateMask: z.string().optional().describe("Field mask of the listing fields to update"),
    listing: listingSchema.describe("Required. Listing payload with the new field values"),
    ...commonShape,
  })
  .strict();
const subscribeSchema = z
  .object({
    name: resourceName("Resource name of the listing to subscribe to"),
    destinationDataset: destinationDatasetSchema
      .optional()
      .describe("BigQuery destination dataset created for the subscriber"),
    ...commonShape,
  })
  .strict();
const createDataExchangeSchema = z
  .object({
    parent: resourceName("Parent resource path, e.g. projects/myproject/locations/US"),
    dataExchangeId: z.string().max(100).optional().describe("Required. ID of the data exchange to create"),
    dataExchange: dataExchangeSchema.describe("Required. Data exchange payload to create"),
    ...commonShape,
  })
  .strict();
const createListingSchema = z
  .object({
    parent: resourceName("Parent resource path, e.g. projects/myproject/locations/US/dataExchanges/123"),
    listingId: z.string().max(100).optional().describe("Required. ID of the listing to create"),
    listing: listingSchema.describe("Required. Listing payload to create"),
    ...commonShape,
  })
  .strict();
const getIamPolicySchema = z
  .object({
    resource: resourceName("Resource whose IAM policy is requested"),
    requestedPolicyVersion: z
      .number()
      .int()
      .optional()
      .describe("Maximum policy version used to format the policy (0, 1 or 3)"),
    ...commonShape,
  })
  .strict();
const setIamPolicySchema = z
  .object({
    resource: resourceName("Resource whose IAM policy is being replaced"),
    policy: policySchema.describe("Required. Complete policy to apply to the resource"),
    updateMask: z.string().optional().describe("Field mask limiting which policy fields are modified"),
    ...commonShape,
  })
  .strict();
const testIamPermissionsSchema = z
  .object({
    resource: resourceName("Resource whose permissions are checked"),
    permissions: z.array(z.string()).describe("Required. Set of permissions to check"),
    ...commonShape,
  })
  .strict();

/** Extract only the shared Google system query parameters from a parsed input. */
function commonOf(input: {
  xgafv?: "1" | "2";
  alt?: "json" | "media" | "proto";
  fields?: string;
  key?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
}): CommonQuery {
  return {
    xgafv: input.xgafv,
    alt: input.alt,
    fields: input.fields,
    key: input.key,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
  };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AnalyticsHubClient): readonly McpTool[] {
  return [
    {
      name: "delete_listing",
      description:
        "Delete a listing from a data exchange permanently (DELETE /v1beta1/{name}). The name must be the full resource path of the listing.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "analyticshub.projects.locations.dataExchanges.listings.delete",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<Empty> =>
          client.deleteListing(parsed.name, commonOf(parsed))
        ),
    },
    {
      name: "get_listing",
      description:
        "Fetch the details of a single listing, including its dataset source, publisher and state (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "analyticshub.projects.locations.dataExchanges.listings.get",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, async (parsed): Promise<Listing> =>
          client.getListing(parsed.name, commonOf(parsed))
        ),
    },
    {
      name: "patch_listing",
      description:
        "Update the mutable fields of an existing listing, optionally limited by a field mask (PATCH /v1beta1/{name}).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "analyticshub.projects.locations.dataExchanges.listings.patch",
      inputSchema: patchListingSchema,
      handler: (input) =>
        run(patchListingSchema, input, async (parsed): Promise<Listing> =>
          client.patchListing(parsed.name, parsed.listing as Listing, {
            updateMask: parsed.updateMask,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "subscribe_listing",
      description:
        "Subscribe to a listing; Analytics Hub creates a linked BigQuery dataset in the subscriber project (POST /v1beta1/{name}:subscribe).",
      method: "POST",
      path: "/v1beta1/{name}:subscribe",
      operationId: "analyticshub.projects.locations.dataExchanges.listings.subscribe",
      inputSchema: subscribeSchema,
      handler: (input) =>
        run(subscribeSchema, input, async (parsed): Promise<SubscribeListingResponse> =>
          client.subscribeListing(
            parsed.name,
            parsed.destinationDataset ? { destinationDataset: parsed.destinationDataset } : {},
            commonOf(parsed)
          )
        ),
    },
    {
      name: "list_organization_data_exchanges",
      description:
        "List every data exchange shared by projects of an organization in a given location (GET /v1beta1/{organization}/dataExchanges).",
      method: "GET",
      path: "/v1beta1/{organization}/dataExchanges",
      operationId: "analyticshub.organizations.locations.dataExchanges.list",
      inputSchema: organizationSchema,
      handler: (input) =>
        run(organizationSchema, input, async (parsed): Promise<ListOrgDataExchangesResponse> =>
          client.listOrganizationDataExchanges(parsed.organization, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "list_data_exchanges",
      description:
        "List the data exchanges of a project and location, with paging (GET /v1beta1/{parent}/dataExchanges).",
      method: "GET",
      path: "/v1beta1/{parent}/dataExchanges",
      operationId: "analyticshub.projects.locations.dataExchanges.list",
      inputSchema: parentOnlySchema,
      handler: (input) =>
        run(parentOnlySchema, input, async (parsed): Promise<ListDataExchangesResponse> =>
          client.listDataExchanges(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "create_data_exchange",
      description:
        "Create a new data exchange container inside a project location (POST /v1beta1/{parent}/dataExchanges).",
      method: "POST",
      path: "/v1beta1/{parent}/dataExchanges",
      operationId: "analyticshub.projects.locations.dataExchanges.create",
      inputSchema: createDataExchangeSchema,
      handler: (input) =>
        run(createDataExchangeSchema, input, async (parsed): Promise<DataExchange> =>
          client.createDataExchange(parsed.parent, parsed.dataExchange as DataExchange, {
            dataExchangeId: parsed.dataExchangeId,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "list_listings",
      description:
        "List the listings published in a data exchange, with paging (GET /v1beta1/{parent}/listings).",
      method: "GET",
      path: "/v1beta1/{parent}/listings",
      operationId: "analyticshub.projects.locations.dataExchanges.listings.list",
      inputSchema: parentOnlySchema,
      handler: (input) =>
        run(parentOnlySchema, input, async (parsed): Promise<ListListingsResponse> =>
          client.listListings(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "create_listing",
      description: "Publish a new listing into a data exchange (POST /v1beta1/{parent}/listings).",
      method: "POST",
      path: "/v1beta1/{parent}/listings",
      operationId: "analyticshub.projects.locations.dataExchanges.listings.create",
      inputSchema: createListingSchema,
      handler: (input) =>
        run(createListingSchema, input, async (parsed): Promise<Listing> =>
          client.createListing(parsed.parent, parsed.listing as Listing, {
            listingId: parsed.listingId,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "get_iam_policy",
      description:
        "Read the IAM policy attached to a listing resource (POST /v1beta1/{resource}:getIamPolicy).",
      method: "POST",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "analyticshub.projects.locations.dataExchanges.listings.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.getIamPolicy(
            parsed.resource,
            parsed.requestedPolicyVersion === undefined
              ? {}
              : { options: { requestedPolicyVersion: parsed.requestedPolicyVersion } },
            commonOf(parsed)
          )
        ),
    },
    {
      name: "set_iam_policy",
      description: "Replace the IAM policy of a listing resource (POST /v1beta1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "analyticshub.projects.locations.dataExchanges.listings.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed): Promise<Policy> =>
          client.setIamPolicy(
            parsed.resource,
            { policy: parsed.policy as Policy, updateMask: parsed.updateMask },
            commonOf(parsed)
          )
        ),
    },
    {
      name: "test_iam_permissions",
      description:
        "Return the subset of permissions the caller holds on a listing resource (POST /v1beta1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "analyticshub.projects.locations.dataExchanges.listings.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed): Promise<TestIamPermissionsResponse> =>
          client.testIamPermissions(parsed.resource, { permissions: parsed.permissions }, commonOf(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AnalyticsHubClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AnalyticsHubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AnalyticsHubClient());
