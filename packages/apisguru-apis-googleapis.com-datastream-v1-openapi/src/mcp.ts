/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Datastream API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link DatastreamClient}.
 */
import { z } from "zod";
import { DatastreamClient } from "./client";

/** A single MCP tool exposing one Datastream operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: DatastreamClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: DatastreamClient) => Promise<unknown>;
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
    handler: (args: unknown, client: DatastreamClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas --------------------------------------------

/**
 * A Google resource name such as
 * `projects/p/locations/us-central1/streams/s`. Slashes separate path
 * segments; empty, `.` and `..` segments are rejected by the SDK transport.
 */
const resourceName = z
  .string()
  .min(1)
  .max(512)
  .describe("Google resource name, e.g. projects/{project}/locations/{location}/streams/{stream}");

const parentName = z
  .string()
  .min(1)
  .max(512)
  .describe("Parent resource name, e.g. projects/{project}/locations/{location}");

const googleApiQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return indented JSON"),
  quotaUser: z.string().optional().describe("Quota user, at most 40 characters"),
  upload_protocol: z.string().optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().optional().describe("Legacy upload protocol (media, multipart)"),
};

const labelsSchema = z.record(z.string(), z.string()).describe("Resource labels");
const jsonObject = z.record(z.string(), z.unknown()).describe("Nested protobuf message as JSON");

const streamState = z
  .enum([
    "STATE_UNSPECIFIED",
    "NOT_STARTED",
    "RUNNING",
    "PAUSED",
    "MAINTENANCE",
    "FAILED",
    "FAILED_PERMANENTLY",
    "STARTING",
    "DRAINING",
  ])
  .describe("Stream lifecycle state");

const errorSchema = z
  .object({
    errorUuid: z.string().optional(),
    message: z.string().optional(),
    reason: z.string().optional(),
    errorTime: z.string().optional(),
    details: z.record(z.string(), z.string()).optional(),
  })
  .strict();

const backfillJobSchema = z
  .object({
    state: z
      .enum([
        "STATE_UNSPECIFIED",
        "NOT_STARTED",
        "PENDING",
        "ACTIVE",
        "STOPPED",
        "FAILED",
        "COMPLETED",
        "UNSUPPORTED",
      ])
      .optional(),
    trigger: z.enum(["TRIGGER_UNSPECIFIED", "AUTOMATIC", "MANUAL"]).optional(),
    lastStartTime: z.string().optional(),
    lastEndTime: z.string().optional(),
    errors: z.array(errorSchema).optional(),
  })
  .strict();

const sourceObjectIdentifierSchema = z
  .object({
    mysqlIdentifier: jsonObject.optional(),
    oracleIdentifier: jsonObject.optional(),
    postgresqlIdentifier: jsonObject.optional(),
    sqlServerIdentifier: jsonObject.optional(),
  })
  .strict();

const streamObjectSchema = z
  .object({
    name: z.string().optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
    displayName: z.string().optional(),
    backfillJob: backfillJobSchema.optional(),
    sourceObject: sourceObjectIdentifierSchema.optional(),
    errors: z.array(errorSchema).optional(),
  })
  .strict();

const sourceConfigSchema = z
  .object({
    sourceConnectionProfile: z.string().optional(),
    mysqlSourceConfig: jsonObject.optional(),
    oracleSourceConfig: jsonObject.optional(),
    postgresqlSourceConfig: jsonObject.optional(),
    sqlServerSourceConfig: jsonObject.optional(),
  })
  .strict();

const destinationConfigSchema = z
  .object({
    destinationConnectionProfile: z.string().optional(),
    gcsDestinationConfig: jsonObject.optional(),
    bigqueryDestinationConfig: jsonObject.optional(),
  })
  .strict();

const streamSchema = z
  .object({
    name: z.string().optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
    displayName: z.string().optional(),
    labels: labelsSchema.optional(),
    sourceConfig: sourceConfigSchema.optional(),
    destinationConfig: destinationConfigSchema.optional(),
    state: streamState.optional(),
    backfillAll: jsonObject.optional(),
    backfillNone: jsonObject.optional(),
    errors: z.array(errorSchema).optional(),
    customerManagedEncryptionKey: z.string().optional(),
    lastRecoveryTime: z.string().optional(),
  })
  .strict();

const connectionProfileSchema = z
  .object({
    name: z.string().optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
    displayName: z.string().optional(),
    labels: labelsSchema.optional(),
    gcsProfile: jsonObject.optional(),
    bigqueryProfile: jsonObject.optional(),
    mysqlProfile: jsonObject.optional(),
    oracleProfile: jsonObject.optional(),
    postgresqlProfile: jsonObject.optional(),
    sqlServerProfile: jsonObject.optional(),
    forwardSshConnectivity: jsonObject.optional(),
    privateConnectivity: jsonObject.optional(),
    staticServiceIpConnectivity: jsonObject.optional(),
  })
  .strict();

const privateConnectionSchema = z
  .object({
    name: z.string().optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
    displayName: z.string().optional(),
    labels: labelsSchema.optional(),
    state: z
      .enum(["STATE_UNSPECIFIED", "CREATING", "CREATED", "FAILED", "DELETING", "FAILED_TO_DELETE"])
      .optional(),
    error: errorSchema.optional(),
    vpcPeeringConfig: jsonObject.optional(),
  })
  .strict();

const routeSchema = z
  .object({
    name: z.string().optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
    displayName: z.string().optional(),
    labels: labelsSchema.optional(),
    destinationAddress: z.string().optional(),
    destinationPort: z.number().int().optional(),
  })
  .strict();

const pagination = {
  pageSize: z.number().int().optional().describe("Maximum number of results to return"),
  pageToken: z.string().optional().describe("Page token from a previous call"),
};

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_stream",
    description: "Deletes a Datastream stream resource.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, requestId: z.string().optional(), ...googleApiQuery }).strict(),
    handler: (input, client) => {
      const { name, ...query } = input;
      return client.deleteStream(name, query);
    },
  }),
  defineTool({
    name: "get_stream_object",
    description: "Gets details about a stream object.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...googleApiQuery }).strict(),
    handler: (input, client) => {
      const { name, ...query } = input;
      return client.getStreamObject(name, query);
    },
  }),
  defineTool({
    name: "update_stream",
    description: "Updates the configuration of a stream.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        force: z.boolean().optional(),
        requestId: z.string().optional(),
        updateMask: z.string().optional(),
        validateOnly: z.boolean().optional(),
        body: streamSchema,
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { name, body, ...query } = input;
      return client.updateStream(name, body, query);
    },
  }),
  defineTool({
    name: "list_locations",
    description: "Lists information about the supported Datastream locations.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z
      .object({ name: resourceName, filter: z.string().optional(), ...pagination, ...googleApiQuery })
      .strict(),
    handler: (input, client) => {
      const { name, ...query } = input;
      return client.listLocations(name, query);
    },
  }),
  defineTool({
    name: "list_operations",
    description: "Lists long-running operations matching a standard list filter.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z
      .object({ name: resourceName, filter: z.string().optional(), ...pagination, ...googleApiQuery })
      .strict(),
    handler: (input, client) => {
      const { name, ...query } = input;
      return client.listOperations(name, query);
    },
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z
      .object({
        name: resourceName,
        body: z.object({}).strict().optional().describe("CancelOperationRequest (empty message)"),
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { name, body, ...query } = input;
      return client.cancelOperation(name, body ?? {}, query);
    },
  }),
  defineTool({
    name: "fetch_static_ips",
    description: "Fetches the static IP addresses used by Datastream for a location.",
    method: "GET",
    path: "/v1/{name}:fetchStaticIps",
    inputSchema: z.object({ name: resourceName, ...pagination, ...googleApiQuery }).strict(),
    handler: (input, client) => {
      const { name, ...query } = input;
      return client.fetchStaticIps(name, query);
    },
  }),
  defineTool({
    name: "run_stream",
    description: "Starts, resumes or recovers a stream with a non-default CDC strategy.",
    method: "POST",
    path: "/v1/{name}:run",
    inputSchema: z
      .object({
        name: resourceName,
        body: z
          .object({ cdcStrategy: jsonObject.optional() })
          .strict()
          .optional()
          .describe("RunStreamRequest"),
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { name, body, ...query } = input;
      return client.runStream(name, body ?? {}, query);
    },
  }),
  defineTool({
    name: "start_backfill_job",
    description: "Starts a backfill job for the specified stream object.",
    method: "POST",
    path: "/v1/{object}:startBackfillJob",
    inputSchema: z
      .object({
        object: resourceName,
        body: z.object({}).strict().optional().describe("StartBackfillJobRequest (empty message)"),
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { object, body, ...query } = input;
      return client.startBackfillJob(object, body ?? {}, query);
    },
  }),
  defineTool({
    name: "stop_backfill_job",
    description: "Stops a running backfill job for the specified stream object.",
    method: "POST",
    path: "/v1/{object}:stopBackfillJob",
    inputSchema: z
      .object({
        object: resourceName,
        body: z.object({}).strict().optional().describe("StopBackfillJobRequest (empty message)"),
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { object, body, ...query } = input;
      return client.stopBackfillJob(object, body ?? {}, query);
    },
  }),
  defineTool({
    name: "list_connection_profiles",
    description: "Lists connection profiles created in a project and location.",
    method: "GET",
    path: "/v1/{parent}/connectionProfiles",
    inputSchema: z
      .object({
        parent: parentName,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        ...pagination,
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, ...query } = input;
      return client.listConnectionProfiles(parent, query);
    },
  }),
  defineTool({
    name: "create_connection_profile",
    description: "Creates a connection profile in a project and location.",
    method: "POST",
    path: "/v1/{parent}/connectionProfiles",
    inputSchema: z
      .object({
        parent: parentName,
        connectionProfileId: z.string().optional(),
        force: z.boolean().optional(),
        requestId: z.string().optional(),
        validateOnly: z.boolean().optional(),
        body: connectionProfileSchema,
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...query } = input;
      return client.createConnectionProfile(parent, body, query);
    },
  }),
  defineTool({
    name: "discover_connection_profile",
    description: "Discovers the data objects and metadata belonging to a connection profile.",
    method: "POST",
    path: "/v1/{parent}/connectionProfiles:discover",
    inputSchema: z
      .object({
        parent: parentName,
        body: z
          .object({
            connectionProfile: connectionProfileSchema.optional(),
            connectionProfileName: z.string().optional(),
            fullHierarchy: z.boolean().optional(),
            hierarchyDepth: z.number().int().optional(),
            mysqlRdbms: jsonObject.optional(),
            oracleRdbms: jsonObject.optional(),
            postgresqlRdbms: jsonObject.optional(),
          })
          .strict()
          .optional()
          .describe("DiscoverConnectionProfileRequest"),
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...query } = input;
      return client.discoverConnectionProfile(parent, body ?? {}, query);
    },
  }),
  defineTool({
    name: "list_stream_objects",
    description: "Lists the objects of a specific stream.",
    method: "GET",
    path: "/v1/{parent}/objects",
    inputSchema: z.object({ parent: parentName, ...pagination, ...googleApiQuery }).strict(),
    handler: (input, client) => {
      const { parent, ...query } = input;
      return client.listStreamObjects(parent, query);
    },
  }),
  defineTool({
    name: "lookup_stream_object",
    description: "Looks up a stream object by its source object identifier.",
    method: "POST",
    path: "/v1/{parent}/objects:lookup",
    inputSchema: z
      .object({
        parent: parentName,
        body: z
          .object({ sourceObjectIdentifier: sourceObjectIdentifierSchema.optional() })
          .strict()
          .optional()
          .describe("LookupStreamObjectRequest"),
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...query } = input;
      return client.lookupStreamObject(parent, body ?? {}, query);
    },
  }),
  defineTool({
    name: "list_private_connections",
    description: "Lists private connectivity configurations in a project and location.",
    method: "GET",
    path: "/v1/{parent}/privateConnections",
    inputSchema: z
      .object({
        parent: parentName,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        ...pagination,
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, ...query } = input;
      return client.listPrivateConnections(parent, query);
    },
  }),
  defineTool({
    name: "create_private_connection",
    description: "Creates a private connectivity configuration.",
    method: "POST",
    path: "/v1/{parent}/privateConnections",
    inputSchema: z
      .object({
        parent: parentName,
        force: z.boolean().optional(),
        privateConnectionId: z.string().optional(),
        requestId: z.string().optional(),
        body: privateConnectionSchema,
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...query } = input;
      return client.createPrivateConnection(parent, body, query);
    },
  }),
  defineTool({
    name: "list_routes",
    description: "Lists routes created for a private connectivity configuration.",
    method: "GET",
    path: "/v1/{parent}/routes",
    inputSchema: z
      .object({
        parent: parentName,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        ...pagination,
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, ...query } = input;
      return client.listRoutes(parent, query);
    },
  }),
  defineTool({
    name: "create_route",
    description: "Creates a route for a private connectivity configuration.",
    method: "POST",
    path: "/v1/{parent}/routes",
    inputSchema: z
      .object({
        parent: parentName,
        requestId: z.string().optional(),
        routeId: z.string().optional(),
        body: routeSchema,
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...query } = input;
      return client.createRoute(parent, body, query);
    },
  }),
  defineTool({
    name: "list_streams",
    description: "Lists streams in a project and location.",
    method: "GET",
    path: "/v1/{parent}/streams",
    inputSchema: z
      .object({
        parent: parentName,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        ...pagination,
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, ...query } = input;
      return client.listStreams(parent, query);
    },
  }),
  defineTool({
    name: "create_stream",
    description: "Creates a Datastream stream.",
    method: "POST",
    path: "/v1/{parent}/streams",
    inputSchema: z
      .object({
        parent: parentName,
        force: z.boolean().optional(),
        requestId: z.string().optional(),
        streamId: z.string().optional(),
        validateOnly: z.boolean().optional(),
        body: streamSchema,
        ...googleApiQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...query } = input;
      return client.createStream(parent, body, query);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: DatastreamClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
