import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Datastream API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-datastream-v1alpha1-openapi";
const SERVER_VERSION = "0.0.1";

const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key for the request."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().optional().describe("Arbitrary string used for quota purposes."),
  upload_protocol: z.string().optional().describe("Upload protocol for media."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
};

const jsonBody = z.record(z.string(), z.unknown()).optional().describe("JSON request body.");

const deleteStreamSchema = z
  .object({
    ...commonQuery,
    name: z.string().min(1).describe("Required. The name of the stream resource to delete."),
    requestId: z.string().optional().describe("Optional. A unique request ID so retries are idempotent."),
  })
  .strict();

const getStreamObjectSchema = z
  .object({
    ...commonQuery,
    name: z.string().min(1).describe("Required. The name of the stream object resource to get."),
  })
  .strict();

const updateStreamSchema = z
  .object({
    ...commonQuery,
    name: z.string().min(1).describe("Required. The stream resource name."),
    force: z.boolean().optional().describe("Optional. Execute the update without validating it."),
    requestId: z.string().optional().describe("Optional. A unique request ID so retries are idempotent."),
    updateMask: z.string().optional().describe("Optional. Field mask of the fields to overwrite."),
    validateOnly: z.boolean().optional().describe("Optional. Only validate the stream, do not update it."),
    body: jsonBody,
  })
  .strict();

const listLocationsSchema = z
  .object({
    ...commonQuery,
    name: z.string().min(1).describe("Required. The resource that owns the locations collection."),
    filter: z.string().optional().describe("A filter to narrow results to a preferred subset."),
    pageSize: z.number().int().optional().describe("Maximum number of results to return."),
    pageToken: z.string().optional().describe("Page token from a previous response."),
  })
  .strict();

const listOperationsSchema = z
  .object({
    ...commonQuery,
    name: z.string().min(1).describe("Required. The name of the operation's parent resource."),
    filter: z.string().optional().describe("The standard list filter."),
    pageSize: z.number().int().optional().describe("The standard list page size."),
    pageToken: z.string().optional().describe("The standard list page token."),
  })
  .strict();

const cancelOperationSchema = z
  .object({
    ...commonQuery,
    name: z.string().min(1).describe("Required. The name of the operation resource to cancel."),
    body: jsonBody,
  })
  .strict();

const fetchStaticIpsSchema = z
  .object({
    ...commonQuery,
    name: z
      .string()
      .min(1)
      .describe("Required. The resource name of the Response type, formatted projects/*/locations/*."),
    pageSize: z.number().int().optional().describe("Maximum number of IPs to return."),
    pageToken: z.string().optional().describe("Page token from a previous ListStaticIps call."),
  })
  .strict();

const startBackfillJobSchema = z
  .object({
    ...commonQuery,
    object: z.string().min(1).describe("Required. The name of the stream object resource to backfill."),
  })
  .strict();

const stopBackfillJobSchema = z
  .object({
    ...commonQuery,
    object: z.string().min(1).describe("Required. The name of the stream object resource to stop backfilling."),
  })
  .strict();

const listConnectionProfilesSchema = z
  .object({
    ...commonQuery,
    parent: z.string().min(1).describe("Required. The parent that owns the connection profiles."),
    filter: z.string().optional().describe("Filter request."),
    orderBy: z.string().optional().describe("Order by fields for the result."),
    pageSize: z.number().int().optional().describe("Maximum number of connection profiles to return."),
    pageToken: z.string().optional().describe("Page token from a previous ListConnectionProfiles call."),
  })
  .strict();

const createConnectionProfileSchema = z
  .object({
    ...commonQuery,
    parent: z.string().min(1).describe("Required. The parent that owns the connection profiles."),
    connectionProfileId: z.string().optional().describe("Required. The connection profile identifier."),
    requestId: z.string().optional().describe("Optional. A unique request ID so retries are idempotent."),
    body: jsonBody,
  })
  .strict();

const discoverConnectionProfileSchema = z
  .object({
    ...commonQuery,
    parent: z.string().min(1).describe("Required. The parent resource, formatted projects/*/locations/*."),
    body: jsonBody,
  })
  .strict();

const listStreamObjectsSchema = z
  .object({
    ...commonQuery,
    parent: z.string().min(1).describe("Required. The parent stream that owns the objects."),
    pageSize: z.number().int().optional().describe("Maximum number of objects to return."),
    pageToken: z.string().optional().describe("Page token from a previous ListStreamObjects call."),
  })
  .strict();

const listPrivateConnectionsSchema = z
  .object({
    ...commonQuery,
    parent: z.string().min(1).describe("Required. The parent that owns the private connections."),
    filter: z.string().optional().describe("Filter request."),
    orderBy: z.string().optional().describe("Order by fields for the result."),
    pageSize: z.number().int().optional().describe("Maximum number of private connections to return."),
    pageToken: z.string().optional().describe("Page token from a previous ListPrivateConnections call."),
  })
  .strict();

const createPrivateConnectionSchema = z
  .object({
    ...commonQuery,
    parent: z.string().min(1).describe("Required. The parent that owns the private connections."),
    privateConnectionId: z.string().optional().describe("Required. The private connectivity identifier."),
    requestId: z.string().optional().describe("Optional. A unique request ID so retries are idempotent."),
    body: jsonBody,
  })
  .strict();

const listRoutesSchema = z
  .object({
    ...commonQuery,
    parent: z.string().min(1).describe("Required. The parent that owns the routes."),
    filter: z.string().optional().describe("Filter request."),
    orderBy: z.string().optional().describe("Order by fields for the result."),
    pageSize: z.number().int().optional().describe("Maximum number of routes to return."),
    pageToken: z.string().optional().describe("Page token from a previous ListRoutes call."),
  })
  .strict();

const createRouteSchema = z
  .object({
    ...commonQuery,
    parent: z.string().min(1).describe("Required. The parent that owns the routes."),
    requestId: z.string().optional().describe("Optional. A unique request ID so retries are idempotent."),
    routeId: z.string().optional().describe("Required. The route identifier."),
    body: jsonBody,
  })
  .strict();

const listStreamsSchema = z
  .object({
    ...commonQuery,
    parent: z.string().min(1).describe("Required. The parent that owns the streams."),
    filter: z.string().optional().describe("Filter request."),
    orderBy: z.string().optional().describe("Order by fields for the result."),
    pageSize: z.number().int().optional().describe("Maximum number of streams to return."),
    pageToken: z.string().optional().describe("Page token from a previous ListStreams call."),
  })
  .strict();

const createStreamSchema = z
  .object({
    ...commonQuery,
    parent: z.string().min(1).describe("Required. The parent that owns the streams."),
    force: z.boolean().optional().describe("Optional. Create the stream without validating it."),
    requestId: z.string().optional().describe("Optional. A unique request ID so retries are idempotent."),
    streamId: z.string().optional().describe("Required. The stream identifier."),
    validateOnly: z.boolean().optional().describe("Optional. Only validate the stream, create nothing."),
    body: jsonBody,
  })
  .strict();

const fetchErrorsSchema = z
  .object({
    ...commonQuery,
    stream: z.string().min(1).describe("Required. The stream resource for which to fetch errors."),
    body: jsonBody,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "projects_locations_streams_delete",
      description: "Delete a stream resource (DELETE /v1alpha1/{name}).",
      method: "DELETE",
      path: "/v1alpha1/{name}",
      operationId: "datastream.projects.locations.streams.delete",
      inputSchema: deleteStreamSchema,
      handler: (input) => run(deleteStreamSchema, input, (p) => client.deleteStream(p)),
    },
    {
      name: "projects_locations_streams_objects_get",
      description: "Get details about a stream object (GET /v1alpha1/{name}).",
      method: "GET",
      path: "/v1alpha1/{name}",
      operationId: "datastream.projects.locations.streams.objects.get",
      inputSchema: getStreamObjectSchema,
      handler: (input) => run(getStreamObjectSchema, input, (p) => client.getStreamObject(p)),
    },
    {
      name: "projects_locations_streams_patch",
      description: "Update the configuration of a stream (PATCH /v1alpha1/{name}).",
      method: "PATCH",
      path: "/v1alpha1/{name}",
      operationId: "datastream.projects.locations.streams.patch",
      inputSchema: updateStreamSchema,
      handler: (input) => run(updateStreamSchema, input, (p) => client.updateStream(p)),
    },
    {
      name: "projects_locations_list",
      description: "List information about the supported locations (GET /v1alpha1/{name}/locations).",
      method: "GET",
      path: "/v1alpha1/{name}/locations",
      operationId: "datastream.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) => run(listLocationsSchema, input, (p) => client.listLocations(p)),
    },
    {
      name: "projects_locations_operations_list",
      description: "List operations matching a filter (GET /v1alpha1/{name}/operations).",
      method: "GET",
      path: "/v1alpha1/{name}/operations",
      operationId: "datastream.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) => run(listOperationsSchema, input, (p) => client.listOperations(p)),
    },
    {
      name: "projects_locations_operations_cancel",
      description: "Start asynchronous cancellation of an operation (POST /v1alpha1/{name}:cancel).",
      method: "POST",
      path: "/v1alpha1/{name}:cancel",
      operationId: "datastream.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) => run(cancelOperationSchema, input, (p) => client.cancelOperation(p)),
    },
    {
      name: "projects_locations_fetch_static_ips",
      description: "Fetch the static IP addresses used by Datastream (GET /v1alpha1/{name}:fetchStaticIps).",
      method: "GET",
      path: "/v1alpha1/{name}:fetchStaticIps",
      operationId: "datastream.projects.locations.fetchStaticIps",
      inputSchema: fetchStaticIpsSchema,
      handler: (input) => run(fetchStaticIpsSchema, input, (p) => client.fetchStaticIps(p)),
    },
    {
      name: "projects_locations_streams_objects_start_backfill_job",
      description: "Start a backfill job for a stream object (POST /v1alpha1/{object}:startBackfillJob).",
      method: "POST",
      path: "/v1alpha1/{object}:startBackfillJob",
      operationId: "datastream.projects.locations.streams.objects.startBackfillJob",
      inputSchema: startBackfillJobSchema,
      handler: (input) => run(startBackfillJobSchema, input, (p) => client.startBackfillJob(p)),
    },
    {
      name: "projects_locations_streams_objects_stop_backfill_job",
      description: "Stop the backfill job for a stream object (POST /v1alpha1/{object}:stopBackfillJob).",
      method: "POST",
      path: "/v1alpha1/{object}:stopBackfillJob",
      operationId: "datastream.projects.locations.streams.objects.stopBackfillJob",
      inputSchema: stopBackfillJobSchema,
      handler: (input) => run(stopBackfillJobSchema, input, (p) => client.stopBackfillJob(p)),
    },
    {
      name: "projects_locations_connection_profiles_list",
      description: "List connection profiles in a project and location (GET /v1alpha1/{parent}/connectionProfiles).",
      method: "GET",
      path: "/v1alpha1/{parent}/connectionProfiles",
      operationId: "datastream.projects.locations.connectionProfiles.list",
      inputSchema: listConnectionProfilesSchema,
      handler: (input) => run(listConnectionProfilesSchema, input, (p) => client.listConnectionProfiles(p)),
    },
    {
      name: "projects_locations_connection_profiles_create",
      description: "Create a connection profile (POST /v1alpha1/{parent}/connectionProfiles).",
      method: "POST",
      path: "/v1alpha1/{parent}/connectionProfiles",
      operationId: "datastream.projects.locations.connectionProfiles.create",
      inputSchema: createConnectionProfileSchema,
      handler: (input) => run(createConnectionProfileSchema, input, (p) => client.createConnectionProfile(p)),
    },
    {
      name: "projects_locations_connection_profiles_discover",
      description: "Discover a connection profile's data objects (POST /v1alpha1/{parent}/connectionProfiles:discover).",
      method: "POST",
      path: "/v1alpha1/{parent}/connectionProfiles:discover",
      operationId: "datastream.projects.locations.connectionProfiles.discover",
      inputSchema: discoverConnectionProfileSchema,
      handler: (input) => run(discoverConnectionProfileSchema, input, (p) => client.discoverConnectionProfile(p)),
    },
    {
      name: "projects_locations_streams_objects_list",
      description: "List the objects of a specific stream (GET /v1alpha1/{parent}/objects).",
      method: "GET",
      path: "/v1alpha1/{parent}/objects",
      operationId: "datastream.projects.locations.streams.objects.list",
      inputSchema: listStreamObjectsSchema,
      handler: (input) => run(listStreamObjectsSchema, input, (p) => client.listStreamObjects(p)),
    },
    {
      name: "projects_locations_private_connections_list",
      description: "List private connectivity configurations (GET /v1alpha1/{parent}/privateConnections).",
      method: "GET",
      path: "/v1alpha1/{parent}/privateConnections",
      operationId: "datastream.projects.locations.privateConnections.list",
      inputSchema: listPrivateConnectionsSchema,
      handler: (input) => run(listPrivateConnectionsSchema, input, (p) => client.listPrivateConnections(p)),
    },
    {
      name: "projects_locations_private_connections_create",
      description: "Create a private connectivity configuration (POST /v1alpha1/{parent}/privateConnections).",
      method: "POST",
      path: "/v1alpha1/{parent}/privateConnections",
      operationId: "datastream.projects.locations.privateConnections.create",
      inputSchema: createPrivateConnectionSchema,
      handler: (input) => run(createPrivateConnectionSchema, input, (p) => client.createPrivateConnection(p)),
    },
    {
      name: "projects_locations_private_connections_routes_list",
      description: "List routes of a private connection (GET /v1alpha1/{parent}/routes).",
      method: "GET",
      path: "/v1alpha1/{parent}/routes",
      operationId: "datastream.projects.locations.privateConnections.routes.list",
      inputSchema: listRoutesSchema,
      handler: (input) => run(listRoutesSchema, input, (p) => client.listRoutes(p)),
    },
    {
      name: "projects_locations_private_connections_routes_create",
      description: "Create a route for a private connection (POST /v1alpha1/{parent}/routes).",
      method: "POST",
      path: "/v1alpha1/{parent}/routes",
      operationId: "datastream.projects.locations.privateConnections.routes.create",
      inputSchema: createRouteSchema,
      handler: (input) => run(createRouteSchema, input, (p) => client.createRoute(p)),
    },
    {
      name: "projects_locations_streams_list",
      description: "List streams in a project and location (GET /v1alpha1/{parent}/streams).",
      method: "GET",
      path: "/v1alpha1/{parent}/streams",
      operationId: "datastream.projects.locations.streams.list",
      inputSchema: listStreamsSchema,
      handler: (input) => run(listStreamsSchema, input, (p) => client.listStreams(p)),
    },
    {
      name: "projects_locations_streams_create",
      description: "Create a stream (POST /v1alpha1/{parent}/streams).",
      method: "POST",
      path: "/v1alpha1/{parent}/streams",
      operationId: "datastream.projects.locations.streams.create",
      inputSchema: createStreamSchema,
      handler: (input) => run(createStreamSchema, input, (p) => client.createStream(p)),
    },
    {
      name: "projects_locations_streams_fetch_errors",
      description: "Fetch errors associated with a stream (POST /v1alpha1/{stream}:fetchErrors).",
      method: "POST",
      path: "/v1alpha1/{stream}:fetchErrors",
      operationId: "datastream.projects.locations.streams.fetchErrors",
      inputSchema: fetchErrorsSchema,
      handler: (input) => run(fetchErrorsSchema, input, (p) => client.fetchErrors(p)),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
