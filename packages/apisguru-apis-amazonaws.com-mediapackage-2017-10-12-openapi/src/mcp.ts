import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonBody } from "./client";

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

/** Semantic MCP server exposing every operation of AWS Elemental MediaPackage. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-mediapackage-2017-10-12-openapi";
const SERVER_VERSION = "0.0.1";

const idSchema = z.string().min(1).describe("Resource ID");

const bodySchema = z
  .record(z.unknown())
  .describe("JSON request body forwarded verbatim to the AWS operation");

const emptySchema = z.object({}).strict();

const paginationShape = {
  maxResults: z.number().int().min(1).max(1000).optional().describe("Upper bound on number of records to return"),
  nextToken: z.string().optional().describe("Token used to resume pagination"),
  MaxResults: z.string().optional().describe("Pagination limit"),
  NextToken: z.string().optional().describe("Pagination token"),
};

const listChannelsSchema = z.object(paginationShape).strict();

const listHarvestJobsSchema = z
  .object({
    includeChannelId: z.string().optional().describe("Only return HarvestJobs for this Channel ID"),
    includeStatus: z.string().optional().describe("Only return HarvestJobs in this status"),
    ...paginationShape,
  })
  .strict();

const listOriginEndpointsSchema = z
  .object({
    channelId: z.string().optional().describe("Only return OriginEndpoints for this Channel ID"),
    ...paginationShape,
  })
  .strict();

const configureLogsSchema = z
  .object({
    id: idSchema.describe("The ID of the channel to configure log subscription for"),
    body: bodySchema,
  })
  .strict();

const createChannelSchema = z.object({ body: bodySchema }).strict();

const createHarvestJobSchema = z.object({ body: bodySchema }).strict();

const createOriginEndpointSchema = z.object({ body: bodySchema }).strict();

const deleteChannelSchema = z.object({ id: idSchema }).strict();

const describeChannelSchema = z.object({ id: idSchema }).strict();

const updateChannelSchema = z.object({ id: idSchema, body: bodySchema }).strict();

const deleteOriginEndpointSchema = z.object({ id: idSchema }).strict();

const describeOriginEndpointSchema = z.object({ id: idSchema }).strict();

const updateOriginEndpointSchema = z.object({ id: idSchema, body: bodySchema }).strict();

const describeHarvestJobSchema = z.object({ id: idSchema }).strict();

const resourceArnSchema = z.object({ resourceArn: z.string().min(1).describe("ARN of the resource") }).strict();

const tagResourceSchema = z
  .object({
    resourceArn: z.string().min(1).describe("ARN of the resource"),
    body: bodySchema,
  })
  .strict();

const rotateChannelCredentialsSchema = z.object({ id: idSchema }).strict();

const rotateIngestEndpointCredentialsSchema = z
  .object({
    id: idSchema.describe("The ID of the channel the IngestEndpoint is on"),
    ingestEndpointId: idSchema.describe("The id of the IngestEndpoint whose credentials should be rotated"),
  })
  .strict();

const untagResourceSchema = z
  .object({
    resourceArn: z.string().min(1).describe("ARN of the resource"),
    tagKeys: z.array(z.string().min(1)).min(1).describe("The key(s) of tags to be deleted"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "configure_logs",
      description: "Changes the Channel's properties to configure log subscription (PUT /channels/{id}/configure_logs).",
      method: "PUT",
      path: "/channels/{id}/configure_logs",
      operationId: "ConfigureLogs",
      inputSchema: configureLogsSchema,
      handler: (input) =>
        run(configureLogsSchema, input, (parsed) => client.configureLogs(parsed.id, parsed.body as JsonBody)),
    },
    {
      name: "create_channel",
      description: "Creates a new Channel (POST /channels).",
      method: "POST",
      path: "/channels",
      operationId: "CreateChannel",
      inputSchema: createChannelSchema,
      handler: (input) =>
        run(createChannelSchema, input, (parsed) => client.createChannel(parsed.body as JsonBody)),
    },
    {
      name: "list_channels",
      description: "Returns a collection of Channels (GET /channels).",
      method: "GET",
      path: "/channels",
      operationId: "ListChannels",
      inputSchema: listChannelsSchema,
      handler: (input) => run(listChannelsSchema, input, (parsed) => client.listChannels(parsed)),
    },
    {
      name: "create_harvest_job",
      description: "Creates a new HarvestJob record (POST /harvest_jobs).",
      method: "POST",
      path: "/harvest_jobs",
      operationId: "CreateHarvestJob",
      inputSchema: createHarvestJobSchema,
      handler: (input) =>
        run(createHarvestJobSchema, input, (parsed) => client.createHarvestJob(parsed.body as JsonBody)),
    },
    {
      name: "list_harvest_jobs",
      description: "Returns a collection of HarvestJob records (GET /harvest_jobs).",
      method: "GET",
      path: "/harvest_jobs",
      operationId: "ListHarvestJobs",
      inputSchema: listHarvestJobsSchema,
      handler: (input) => run(listHarvestJobsSchema, input, (parsed) => client.listHarvestJobs(parsed)),
    },
    {
      name: "create_origin_endpoint",
      description: "Creates a new OriginEndpoint record (POST /origin_endpoints).",
      method: "POST",
      path: "/origin_endpoints",
      operationId: "CreateOriginEndpoint",
      inputSchema: createOriginEndpointSchema,
      handler: (input) =>
        run(createOriginEndpointSchema, input, (parsed) => client.createOriginEndpoint(parsed.body as JsonBody)),
    },
    {
      name: "list_origin_endpoints",
      description: "Returns a collection of OriginEndpoint records (GET /origin_endpoints).",
      method: "GET",
      path: "/origin_endpoints",
      operationId: "ListOriginEndpoints",
      inputSchema: listOriginEndpointsSchema,
      handler: (input) => run(listOriginEndpointsSchema, input, (parsed) => client.listOriginEndpoints(parsed)),
    },
    {
      name: "delete_channel",
      description: "Deletes an existing Channel (DELETE /channels/{id}).",
      method: "DELETE",
      path: "/channels/{id}",
      operationId: "DeleteChannel",
      inputSchema: deleteChannelSchema,
      handler: (input) => run(deleteChannelSchema, input, (parsed) => client.deleteChannel(parsed.id)),
    },
    {
      name: "describe_channel",
      description: "Gets details about a Channel (GET /channels/{id}).",
      method: "GET",
      path: "/channels/{id}",
      operationId: "DescribeChannel",
      inputSchema: describeChannelSchema,
      handler: (input) => run(describeChannelSchema, input, (parsed) => client.describeChannel(parsed.id)),
    },
    {
      name: "update_channel",
      description: "Updates an existing Channel (PUT /channels/{id}).",
      method: "PUT",
      path: "/channels/{id}",
      operationId: "UpdateChannel",
      inputSchema: updateChannelSchema,
      handler: (input) =>
        run(updateChannelSchema, input, (parsed) => client.updateChannel(parsed.id, parsed.body as JsonBody)),
    },
    {
      name: "delete_origin_endpoint",
      description: "Deletes an existing OriginEndpoint (DELETE /origin_endpoints/{id}).",
      method: "DELETE",
      path: "/origin_endpoints/{id}",
      operationId: "DeleteOriginEndpoint",
      inputSchema: deleteOriginEndpointSchema,
      handler: (input) =>
        run(deleteOriginEndpointSchema, input, (parsed) => client.deleteOriginEndpoint(parsed.id)),
    },
    {
      name: "describe_origin_endpoint",
      description: "Gets details about an existing OriginEndpoint (GET /origin_endpoints/{id}).",
      method: "GET",
      path: "/origin_endpoints/{id}",
      operationId: "DescribeOriginEndpoint",
      inputSchema: describeOriginEndpointSchema,
      handler: (input) =>
        run(describeOriginEndpointSchema, input, (parsed) => client.describeOriginEndpoint(parsed.id)),
    },
    {
      name: "update_origin_endpoint",
      description: "Updates an existing OriginEndpoint (PUT /origin_endpoints/{id}).",
      method: "PUT",
      path: "/origin_endpoints/{id}",
      operationId: "UpdateOriginEndpoint",
      inputSchema: updateOriginEndpointSchema,
      handler: (input) =>
        run(updateOriginEndpointSchema, input, (parsed) =>
          client.updateOriginEndpoint(parsed.id, parsed.body as JsonBody)
        ),
    },
    {
      name: "describe_harvest_job",
      description: "Gets details about an existing HarvestJob (GET /harvest_jobs/{id}).",
      method: "GET",
      path: "/harvest_jobs/{id}",
      operationId: "DescribeHarvestJob",
      inputSchema: describeHarvestJobSchema,
      handler: (input) => run(describeHarvestJobSchema, input, (parsed) => client.describeHarvestJob(parsed.id)),
    },
    {
      name: "list_tags_for_resource",
      description: "Lists the tags for a resource (GET /tags/{resource-arn}).",
      method: "GET",
      path: "/tags/{resource-arn}",
      operationId: "ListTagsForResource",
      inputSchema: resourceArnSchema,
      handler: (input) =>
        run(resourceArnSchema, input, (parsed) => client.listTagsForResource(parsed.resourceArn)),
    },
    {
      name: "tag_resource",
      description: "Adds tags to a resource (POST /tags/{resource-arn}).",
      method: "POST",
      path: "/tags/{resource-arn}",
      operationId: "TagResource",
      inputSchema: tagResourceSchema,
      handler: (input) =>
        run(tagResourceSchema, input, (parsed) => client.tagResource(parsed.resourceArn, parsed.body as JsonBody)),
    },
    {
      name: "rotate_channel_credentials",
      description:
        "Changes the Channel's first IngestEndpoint's username and password; deprecated upstream in favour of rotate_ingest_endpoint_credentials (PUT /channels/{id}/credentials).",
      method: "PUT",
      path: "/channels/{id}/credentials",
      operationId: "RotateChannelCredentials",
      inputSchema: rotateChannelCredentialsSchema,
      handler: (input) =>
        run(rotateChannelCredentialsSchema, input, (parsed) => client.rotateChannelCredentials(parsed.id)),
    },
    {
      name: "rotate_ingest_endpoint_credentials",
      description:
        "Rotates the IngestEndpoint's username and password, as specified by the IngestEndpoint's id (PUT /channels/{id}/ingest_endpoints/{ingest_endpoint_id}/credentials).",
      method: "PUT",
      path: "/channels/{id}/ingest_endpoints/{ingest_endpoint_id}/credentials",
      operationId: "RotateIngestEndpointCredentials",
      inputSchema: rotateIngestEndpointCredentialsSchema,
      handler: (input) =>
        run(rotateIngestEndpointCredentialsSchema, input, (parsed) =>
          client.rotateIngestEndpointCredentials(parsed.id, parsed.ingestEndpointId)
        ),
    },
    {
      name: "untag_resource",
      description: "Removes the given tag keys from a resource (DELETE /tags/{resource-arn}#tagKeys).",
      method: "DELETE",
      path: "/tags/{resource-arn}#tagKeys",
      operationId: "UntagResource",
      inputSchema: untagResourceSchema,
      handler: (input) =>
        run(untagResourceSchema, input, (parsed) => client.untagResource(parsed.resourceArn, parsed.tagKeys)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
