/**
 * Semantic MCP server for the Amazon CloudFront API (2017-03-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  CloudFrontClient,
  type JsonObject,
  type QueryParams,
  type RequestBody,
  type RequestOptions,
} from "./client";

const idSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Resource identifier, for example a distribution ID like EDFDVBD632BHDS5.");

const distributionIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("The distribution's ID, for example EDFDVBD632BHDS5.");

const roleNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Name of the IAM service-linked role created for CloudFront.");

const webACLIdSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("ID of the AWS WAF web ACL, or the literal string null for unassociated distributions.");

const resourceArnSchema = z
  .string()
  .regex(/^arn:aws:cloudfront::[0-9]+:.*/)
  .describe("ARN of a CloudFront resource, for example arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5.");

const ifMatchSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Value of the ETag header returned by a previous GET or PUT request.");

const markerSchema = z
  .string()
  .optional()
  .describe("Pagination cursor: return items that occur after this marker.");

const maxItemsSchema = z
  .string()
  .optional()
  .describe("Maximum number of items to return in the response body.");

const bodySchema = z
  .union([z.string().min(1), z.record(z.unknown())])
  .describe("Request document: an XML string or a JSON object serialized as the request body.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CloudFrontClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CloudFrontClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CloudFrontClient) => Promise<unknown>;
}

let sharedClient: CloudFrontClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CloudFrontClient {
  if (sharedClient === null) {
    sharedClient = new CloudFrontClient();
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
    handler: (input: unknown, client?: CloudFrontClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function pageParams(input: { Marker?: string; MaxItems?: string }): QueryParams {
  return { Marker: input.Marker, MaxItems: input.MaxItems };
}

function pageSchema(): { Marker: z.ZodOptional<z.ZodString>; MaxItems: z.ZodOptional<z.ZodString> } {
  return { Marker: markerSchema, MaxItems: maxItemsSchema };
}

function requestOptions(ifMatch: string | undefined): RequestOptions | undefined {
  return ifMatch === undefined ? undefined : { headers: { "If-Match": ifMatch } };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateCloudFrontOriginAccessIdentity2017_03_25",
    description: "Creates a new CloudFront origin access identity for private S3 content.",
    method: "POST",
    path: "/2017-03-25/origin-access-identity/cloudfront",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) =>
      client.createCloudFrontOriginAccessIdentity(input.body as RequestBody),
  }),
  defineTool({
    name: "ListCloudFrontOriginAccessIdentities2017_03_25",
    description: "Lists the origin access identities owned by the account.",
    method: "GET",
    path: "/2017-03-25/origin-access-identity/cloudfront",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listCloudFrontOriginAccessIdentities(pageParams(input)),
  }),
  defineTool({
    name: "CreateDistribution2017_03_25",
    description: "Creates a new web distribution.",
    method: "POST",
    path: "/2017-03-25/distribution",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createDistribution(input.body as RequestBody),
  }),
  defineTool({
    name: "ListDistributions2017_03_25",
    description: "Lists the web distributions owned by the account.",
    method: "GET",
    path: "/2017-03-25/distribution",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listDistributions(pageParams(input)),
  }),
  defineTool({
    name: "CreateDistributionWithTags2017_03_25",
    description: "Creates a new web distribution together with a set of tags.",
    method: "POST",
    path: "/2017-03-25/distribution#WithTags",
    inputSchema: z.object({
      body: bodySchema,
      WithTags: z
        .literal(true)
        .optional()
        .describe("Required by the API; always sent as true when omitted."),
    }),
    handler: (input, client) => client.createDistributionWithTags(input.body as RequestBody),
  }),
  defineTool({
    name: "CreateInvalidation2017_03_25",
    description: "Creates a new invalidation batch for a distribution.",
    method: "POST",
    path: "/2017-03-25/distribution/{DistributionId}/invalidation",
    inputSchema: z.object({ DistributionId: distributionIdSchema, body: bodySchema }),
    handler: (input, client) =>
      client.createInvalidation(input.DistributionId, input.body as RequestBody),
  }),
  defineTool({
    name: "ListInvalidations2017_03_25",
    description: "Lists the invalidation batches of a distribution.",
    method: "GET",
    path: "/2017-03-25/distribution/{DistributionId}/invalidation",
    inputSchema: z.object({ DistributionId: distributionIdSchema, ...pageSchema() }),
    handler: (input, client) => client.listInvalidations(input.DistributionId, pageParams(input)),
  }),
  defineTool({
    name: "CreateStreamingDistribution2017_03_25",
    description: "Creates a new RTMP streaming distribution.",
    method: "POST",
    path: "/2017-03-25/streaming-distribution",
    inputSchema: z.object({ body: bodySchema }),
    handler: (input, client) => client.createStreamingDistribution(input.body as RequestBody),
  }),
  defineTool({
    name: "ListStreamingDistributions2017_03_25",
    description: "Lists the RTMP streaming distributions owned by the account.",
    method: "GET",
    path: "/2017-03-25/streaming-distribution",
    inputSchema: z.object(pageSchema()),
    handler: (input, client) => client.listStreamingDistributions(pageParams(input)),
  }),
  defineTool({
    name: "CreateStreamingDistributionWithTags2017_03_25",
    description: "Creates a new streaming distribution together with a set of tags.",
    method: "POST",
    path: "/2017-03-25/streaming-distribution#WithTags",
    inputSchema: z.object({
      body: bodySchema,
      WithTags: z
        .literal(true)
        .optional()
        .describe("Required by the API; always sent as true when omitted."),
    }),
    handler: (input, client) =>
      client.createStreamingDistributionWithTags(input.body as RequestBody),
  }),
  defineTool({
    name: "DeleteCloudFrontOriginAccessIdentity2017_03_25",
    description: "Deletes an origin access identity.",
    method: "DELETE",
    path: "/2017-03-25/origin-access-identity/cloudfront/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteCloudFrontOriginAccessIdentity(
        input.Id,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetCloudFrontOriginAccessIdentity2017_03_25",
    description: "Gets information about an origin access identity.",
    method: "GET",
    path: "/2017-03-25/origin-access-identity/cloudfront/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getCloudFrontOriginAccessIdentity(input.Id),
  }),
  defineTool({
    name: "DeleteDistribution2017_03_25",
    description: "Deletes a disabled web distribution.",
    method: "DELETE",
    path: "/2017-03-25/distribution/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteDistribution(input.Id, input["If-Match"], requestOptions(input["If-Match"])),
  }),
  defineTool({
    name: "GetDistribution2017_03_25",
    description: "Gets information about a web distribution.",
    method: "GET",
    path: "/2017-03-25/distribution/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getDistribution(input.Id),
  }),
  defineTool({
    name: "DeleteServiceLinkedRole2017_03_25",
    description: "Deletes the IAM service-linked role created for CloudFront.",
    method: "DELETE",
    path: "/2017-03-25/service-linked-role/{RoleName}",
    inputSchema: z.object({ RoleName: roleNameSchema }),
    handler: (input, client) => client.deleteServiceLinkedRole(input.RoleName),
  }),
  defineTool({
    name: "DeleteStreamingDistribution2017_03_25",
    description: "Deletes a disabled RTMP streaming distribution.",
    method: "DELETE",
    path: "/2017-03-25/streaming-distribution/{Id}",
    inputSchema: z.object({ Id: idSchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.deleteStreamingDistribution(
        input.Id,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetStreamingDistribution2017_03_25",
    description: "Gets information about an RTMP streaming distribution.",
    method: "GET",
    path: "/2017-03-25/streaming-distribution/{Id}",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getStreamingDistribution(input.Id),
  }),
  defineTool({
    name: "GetCloudFrontOriginAccessIdentityConfig2017_03_25",
    description: "Gets the configuration of an origin access identity.",
    method: "GET",
    path: "/2017-03-25/origin-access-identity/cloudfront/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getCloudFrontOriginAccessIdentityConfig(input.Id),
  }),
  defineTool({
    name: "UpdateCloudFrontOriginAccessIdentity2017_03_25",
    description: "Updates the configuration of an origin access identity.",
    method: "PUT",
    path: "/2017-03-25/origin-access-identity/cloudfront/{Id}/config",
    inputSchema: z.object({ Id: idSchema, body: bodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateCloudFrontOriginAccessIdentity(
        input.Id,
        input.body as RequestBody,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetDistributionConfig2017_03_25",
    description: "Gets the configuration of a web distribution.",
    method: "GET",
    path: "/2017-03-25/distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getDistributionConfig(input.Id),
  }),
  defineTool({
    name: "UpdateDistribution2017_03_25",
    description: "Updates the configuration of a web distribution.",
    method: "PUT",
    path: "/2017-03-25/distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema, body: bodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateDistribution(
        input.Id,
        input.body as RequestBody,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "GetInvalidation2017_03_25",
    description: "Gets information about an invalidation batch.",
    method: "GET",
    path: "/2017-03-25/distribution/{DistributionId}/invalidation/{Id}",
    inputSchema: z.object({ DistributionId: distributionIdSchema, Id: idSchema }),
    handler: (input, client) => client.getInvalidation(input.DistributionId, input.Id),
  }),
  defineTool({
    name: "GetStreamingDistributionConfig2017_03_25",
    description: "Gets the configuration of an RTMP streaming distribution.",
    method: "GET",
    path: "/2017-03-25/streaming-distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema }),
    handler: (input, client) => client.getStreamingDistributionConfig(input.Id),
  }),
  defineTool({
    name: "UpdateStreamingDistribution2017_03_25",
    description: "Updates an RTMP streaming distribution.",
    method: "PUT",
    path: "/2017-03-25/streaming-distribution/{Id}/config",
    inputSchema: z.object({ Id: idSchema, body: bodySchema, "If-Match": ifMatchSchema }),
    handler: (input, client) =>
      client.updateStreamingDistribution(
        input.Id,
        input.body as RequestBody,
        input["If-Match"],
        requestOptions(input["If-Match"])
      ),
  }),
  defineTool({
    name: "ListDistributionsByWebACLId2017_03_25",
    description: "Lists the distributions associated with a specified AWS WAF web ACL.",
    method: "GET",
    path: "/2017-03-25/distributionsByWebACLId/{WebACLId}",
    inputSchema: z.object({ WebACLId: webACLIdSchema, ...pageSchema() }),
    handler: (input, client) => client.listDistributionsByWebACLId(input.WebACLId, pageParams(input)),
  }),
  defineTool({
    name: "ListTagsForResource2017_03_25",
    description: "Lists the tags of a CloudFront resource.",
    method: "GET",
    path: "/2017-03-25/tagging#Resource",
    inputSchema: z.object({ Resource: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.Resource),
  }),
  defineTool({
    name: "TagResource2017_03_25",
    description: "Adds tags to a CloudFront resource.",
    method: "POST",
    path: "/2017-03-25/tagging#Operation=Tag&Resource",
    inputSchema: z.object({
      Resource: resourceArnSchema,
      Operation: z.literal("Tag").describe("Required by the API; always sent as Tag."),
      body: bodySchema,
    }),
    handler: (input, client) => client.tagResource(input.Resource, input.body as RequestBody),
  }),
  defineTool({
    name: "UntagResource2017_03_25",
    description: "Removes tags from a CloudFront resource.",
    method: "POST",
    path: "/2017-03-25/tagging#Operation=Untag&Resource",
    inputSchema: z.object({
      Resource: resourceArnSchema,
      Operation: z.literal("Untag").describe("Required by the API; always sent as Untag."),
      body: bodySchema,
    }),
    handler: (input, client) => client.untagResource(input.Resource, input.body as RequestBody),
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
  client?: CloudFrontClient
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
