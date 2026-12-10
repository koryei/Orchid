/**
 * Semantic MCP server for AWS Data Exchange (2017-07-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  DataExchangeClient,
  type CreateDataSetRequest,
  type CreateEventActionRequest,
  type CreateJobRequest,
  type CreateRevisionRequest,
  type JsonObject,
  type RevokeRevisionRequest,
  type SendApiAssetRequest,
  type TagResourceRequest,
  type UpdateAssetRequest,
  type UpdateDataSetRequest,
  type UpdateEventActionRequest,
  type UpdateRevisionRequest,
} from "./client";

const dataSetIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The unique identifier for a data set.");

const revisionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The unique identifier for a revision.");

const assetIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The unique identifier for an asset.");

const jobIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The unique identifier for a job.");

const eventActionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The unique identifier for the event action.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^arn:/)
  .describe("An Amazon Resource Name (ARN) that uniquely identifies an AWS resource.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(200)
  .describe("The maximum number of results returned by a single call.");

const nextTokenSchema = z
  .string()
  .max(2048)
  .describe("The token value retrieved from a previous call to page through results.");

const maxResultsParamSchema = z
  .string()
  .describe("Pagination limit, as accepted by the AWS query protocol.");

const nextTokenParamSchema = z
  .string()
  .describe("Pagination token, as accepted by the AWS query protocol.");

const tagMapSchema = z
  .record(z.string())
  .describe("A label that consists of a customer-defined key and an optional value.");

const assetTypeSchema = z
  .enum(["S3_SNAPSHOT", "REDSHIFT_DATA_SHARE", "API_GATEWAY_API", "S3_DATA_ACCESS", "LAKE_FORMATION_DATA_PERMISSION"])
  .describe("The type of asset that is added to a data set.");

const jobTypeSchema = z
  .enum([
    "IMPORT_ASSETS_FROM_S3",
    "IMPORT_ASSET_FROM_SIGNED_URL",
    "EXPORT_ASSETS_TO_S3",
    "EXPORT_ASSET_TO_SIGNED_URL",
    "EXPORT_REVISIONS_TO_S3",
    "IMPORT_ASSETS_FROM_REDSHIFT_DATA_SHARES",
    "IMPORT_ASSET_FROM_API_GATEWAY_API",
    "CREATE_S3_DATA_ACCESS_FROM_S3_BUCKET",
    "IMPORT_ASSETS_FROM_LAKE_FORMATION_TAG_POLICY",
  ])
  .describe("The type of job to be created.");

const jsonObjectSchema = z
  .record(z.unknown())
  .describe("Structured JSON payload for the operation.");

const pageSchema = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
  MaxResults: maxResultsParamSchema.optional(),
  NextToken: nextTokenParamSchema.optional(),
};

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DataExchangeClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DataExchangeClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: DataExchangeClient) => Promise<unknown>;
}

let sharedClient: DataExchangeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DataExchangeClient {
  if (sharedClient === null) {
    sharedClient = new DataExchangeClient();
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
    handler: (input: unknown, client?: DataExchangeClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelJob",
    description: "Cancels a job. Jobs can be cancelled only when they are in the WAITING state.",
    method: "DELETE",
    path: "/v1/jobs/{JobId}",
    inputSchema: z.object({ JobId: jobIdSchema }),
    handler: (input, client) => client.cancelJob(input.JobId),
  }),
  defineTool({
    name: "GetJob",
    description: "Returns information about a job.",
    method: "GET",
    path: "/v1/jobs/{JobId}",
    inputSchema: z.object({ JobId: jobIdSchema }),
    handler: (input, client) => client.getJob(input.JobId),
  }),
  defineTool({
    name: "StartJob",
    description: "Starts a job.",
    method: "PATCH",
    path: "/v1/jobs/{JobId}",
    inputSchema: z.object({ JobId: jobIdSchema }),
    handler: (input, client) => client.startJob(input.JobId),
  }),
  defineTool({
    name: "CreateDataSet",
    description: "Creates a data set.",
    method: "POST",
    path: "/v1/data-sets",
    inputSchema: z.object({
      AssetType: assetTypeSchema,
      Description: z.string().max(16348).describe("A description for the data set."),
      Name: z.string().min(1).describe("The name of the data set."),
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createDataSet(input as CreateDataSetRequest),
  }),
  defineTool({
    name: "ListDataSets",
    description: "Lists your data sets, optionally filtered by origin.",
    method: "GET",
    path: "/v1/data-sets",
    inputSchema: z.object({
      ...pageSchema,
      origin: z
        .string()
        .describe("Defines the data set as OWNED by the account or ENTITLED to the account.")
        .optional(),
    }),
    handler: (input, client) =>
      client.listDataSets({
        origin: input.origin,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "CreateEventAction",
    description: "Creates an event action.",
    method: "POST",
    path: "/v1/event-actions",
    inputSchema: z.object({
      Action: jsonObjectSchema.describe("What occurs after a certain event."),
      Event: jsonObjectSchema.describe("What occurs to start an action."),
    }),
    handler: (input, client) => client.createEventAction(input as CreateEventActionRequest),
  }),
  defineTool({
    name: "ListEventActions",
    description: "Lists your event actions.",
    method: "GET",
    path: "/v1/event-actions",
    inputSchema: z.object({
      ...pageSchema,
      eventSourceId: z.string().describe("The unique identifier for the event source.").optional(),
    }),
    handler: (input, client) =>
      client.listEventActions({
        eventSourceId: input.eventSourceId,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "CreateJob",
    description: "Creates a job to import or export assets.",
    method: "POST",
    path: "/v1/jobs",
    inputSchema: z.object({
      Details: jsonObjectSchema.describe("The details for the request."),
      Type: jobTypeSchema,
    }),
    handler: (input, client) => client.createJob(input as CreateJobRequest),
  }),
  defineTool({
    name: "ListJobs",
    description: "Lists your jobs sorted by creation time in descending order.",
    method: "GET",
    path: "/v1/jobs",
    inputSchema: z.object({
      ...pageSchema,
      dataSetId: dataSetIdSchema.optional(),
      revisionId: revisionIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.listJobs({
        dataSetId: input.dataSetId,
        revisionId: input.revisionId,
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "CreateRevision",
    description: "Creates a revision for a data set.",
    method: "POST",
    path: "/v1/data-sets/{DataSetId}/revisions",
    inputSchema: z.object({
      DataSetId: dataSetIdSchema,
      Comment: z.string().min(0).max(16384).describe("An optional comment about the revision.").optional(),
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => {
      const body: CreateRevisionRequest = { Comment: input.Comment, Tags: input.Tags };
      return client.createRevision(input.DataSetId, body);
    },
  }),
  defineTool({
    name: "ListDataSetRevisions",
    description: "Lists a data set's revisions sorted by creation time in descending order.",
    method: "GET",
    path: "/v1/data-sets/{DataSetId}/revisions",
    inputSchema: z.object({ DataSetId: dataSetIdSchema, ...pageSchema }),
    handler: (input, client) =>
      client.listDataSetRevisions(input.DataSetId, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "DeleteAsset",
    description: "Deletes an asset.",
    method: "DELETE",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}",
    inputSchema: z.object({
      DataSetId: dataSetIdSchema,
      RevisionId: revisionIdSchema,
      AssetId: assetIdSchema,
    }),
    handler: (input, client) => client.deleteAsset(input.DataSetId, input.RevisionId, input.AssetId),
  }),
  defineTool({
    name: "GetAsset",
    description: "Returns information about an asset.",
    method: "GET",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}",
    inputSchema: z.object({
      DataSetId: dataSetIdSchema,
      RevisionId: revisionIdSchema,
      AssetId: assetIdSchema,
    }),
    handler: (input, client) => client.getAsset(input.DataSetId, input.RevisionId, input.AssetId),
  }),
  defineTool({
    name: "UpdateAsset",
    description: "Updates an asset's name.",
    method: "PATCH",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets/{AssetId}",
    inputSchema: z.object({
      DataSetId: dataSetIdSchema,
      RevisionId: revisionIdSchema,
      AssetId: assetIdSchema,
      Name: z.string().min(1).describe("The name of the asset."),
    }),
    handler: (input, client) => {
      const body: UpdateAssetRequest = { Name: input.Name };
      return client.updateAsset(input.DataSetId, input.RevisionId, input.AssetId, body);
    },
  }),
  defineTool({
    name: "DeleteDataSet",
    description: "Deletes a data set.",
    method: "DELETE",
    path: "/v1/data-sets/{DataSetId}",
    inputSchema: z.object({ DataSetId: dataSetIdSchema }),
    handler: (input, client) => client.deleteDataSet(input.DataSetId),
  }),
  defineTool({
    name: "GetDataSet",
    description: "Returns information about a data set.",
    method: "GET",
    path: "/v1/data-sets/{DataSetId}",
    inputSchema: z.object({ DataSetId: dataSetIdSchema }),
    handler: (input, client) => client.getDataSet(input.DataSetId),
  }),
  defineTool({
    name: "UpdateDataSet",
    description: "Updates the name and description of a data set.",
    method: "PATCH",
    path: "/v1/data-sets/{DataSetId}",
    inputSchema: z.object({
      DataSetId: dataSetIdSchema,
      Description: z.string().describe("The description for the data set.").optional(),
      Name: z.string().describe("The name of the data set.").optional(),
    }),
    handler: (input, client) => {
      const body: UpdateDataSetRequest = { Description: input.Description, Name: input.Name };
      return client.updateDataSet(input.DataSetId, body);
    },
  }),
  defineTool({
    name: "DeleteEventAction",
    description: "Deletes the event action.",
    method: "DELETE",
    path: "/v1/event-actions/{EventActionId}",
    inputSchema: z.object({ EventActionId: eventActionIdSchema }),
    handler: (input, client) => client.deleteEventAction(input.EventActionId),
  }),
  defineTool({
    name: "GetEventAction",
    description: "Retrieves information about an event action.",
    method: "GET",
    path: "/v1/event-actions/{EventActionId}",
    inputSchema: z.object({ EventActionId: eventActionIdSchema }),
    handler: (input, client) => client.getEventAction(input.EventActionId),
  }),
  defineTool({
    name: "UpdateEventAction",
    description: "Updates the event action.",
    method: "PATCH",
    path: "/v1/event-actions/{EventActionId}",
    inputSchema: z.object({
      EventActionId: eventActionIdSchema,
      Action: jsonObjectSchema.describe("What occurs after a certain event.").optional(),
    }),
    handler: (input, client) => {
      const body: UpdateEventActionRequest = { Action: input.Action };
      return client.updateEventAction(input.EventActionId, body);
    },
  }),
  defineTool({
    name: "DeleteRevision",
    description: "Deletes a revision.",
    method: "DELETE",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}",
    inputSchema: z.object({ DataSetId: dataSetIdSchema, RevisionId: revisionIdSchema }),
    handler: (input, client) => client.deleteRevision(input.DataSetId, input.RevisionId),
  }),
  defineTool({
    name: "GetRevision",
    description: "Returns information about a revision.",
    method: "GET",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}",
    inputSchema: z.object({ DataSetId: dataSetIdSchema, RevisionId: revisionIdSchema }),
    handler: (input, client) => client.getRevision(input.DataSetId, input.RevisionId),
  }),
  defineTool({
    name: "UpdateRevision",
    description: "Updates a revision, optionally finalizing it.",
    method: "PATCH",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}",
    inputSchema: z.object({
      DataSetId: dataSetIdSchema,
      RevisionId: revisionIdSchema,
      Comment: z.string().min(0).max(16384).describe("An optional comment about the revision.").optional(),
      Finalized: z
        .boolean()
        .describe("Marks the revision read-only so it can be published to products.")
        .optional(),
    }),
    handler: (input, client) => {
      const body: UpdateRevisionRequest = { Comment: input.Comment, Finalized: input.Finalized };
      return client.updateRevision(input.DataSetId, input.RevisionId, body);
    },
  }),
  defineTool({
    name: "ListRevisionAssets",
    description: "Lists a revision's assets sorted alphabetically in descending order.",
    method: "GET",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/assets",
    inputSchema: z.object({
      DataSetId: dataSetIdSchema,
      RevisionId: revisionIdSchema,
      ...pageSchema,
    }),
    handler: (input, client) =>
      client.listRevisionAssets(input.DataSetId, input.RevisionId, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags on the resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.ResourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Tags a resource.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema, tags: tagMapSchema }),
    handler: (input, client) => {
      const body: TagResourceRequest = { tags: input.tags };
      return client.tagResource(input.ResourceArn, body);
    },
  }),
  defineTool({
    name: "RevokeRevision",
    description: "Revokes subscribers' access to a revision.",
    method: "POST",
    path: "/v1/data-sets/{DataSetId}/revisions/{RevisionId}/revoke",
    inputSchema: z.object({
      DataSetId: dataSetIdSchema,
      RevisionId: revisionIdSchema,
      RevocationComment: z
        .string()
        .min(10)
        .max(512)
        .describe("A required comment explaining why subscribers lost access."),
    }),
    handler: (input, client) => {
      const body: RevokeRevisionRequest = { RevocationComment: input.RevocationComment };
      return client.revokeRevision(input.DataSetId, input.RevisionId, body);
    },
  }),
  defineTool({
    name: "SendApiAsset",
    description: "Invokes an API Gateway API asset, proxying the request to the provider's API.",
    method: "POST",
    path: "/v1#x-amzn-dataexchange-asset-id&x-amzn-dataexchange-data-set-id&x-amzn-dataexchange-revision-id",
    inputSchema: z.object({
      "x-amzn-dataexchange-asset-id": assetIdSchema,
      "x-amzn-dataexchange-data-set-id": dataSetIdSchema,
      "x-amzn-dataexchange-revision-id": revisionIdSchema,
      "x-amzn-dataexchange-http-method": z
        .string()
        .describe("HTTP method for the proxied request.")
        .optional(),
      "x-amzn-dataexchange-path": z.string().describe("URI path for the proxied request.").optional(),
      QueryStringParameters: z
        .record(z.string())
        .describe("Query string parameters appended to the proxied URI.")
        .optional(),
      Body: z.string().describe("The request body.").optional(),
      RequestHeaders: tagMapSchema.optional(),
    }),
    handler: (input, client) => {
      const body: SendApiAssetRequest = { Body: input.Body, RequestHeaders: input.RequestHeaders };
      return client.sendApiAsset(
        {
          assetId: input["x-amzn-dataexchange-asset-id"],
          dataSetId: input["x-amzn-dataexchange-data-set-id"],
          revisionId: input["x-amzn-dataexchange-revision-id"],
          httpMethod: input["x-amzn-dataexchange-http-method"],
          path: input["x-amzn-dataexchange-path"],
          queryStringParameters: input.QueryStringParameters,
        },
        body
      );
    },
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from a resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      tagKeys: z.array(z.string().min(1)).min(1).describe("The keys of the tags to remove."),
    }),
    handler: (input, client) => client.untagResource(input.ResourceArn, input.tagKeys),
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
  client?: DataExchangeClient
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
