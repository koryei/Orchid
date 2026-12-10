import { z } from "zod";
import { ApiError, OrchidClient, type CommonParams } from "./client";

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

/** Semantic MCP server exposing every operation of the Rapid Migration Assessment API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-rapidmigrationassessment-v1-openapi";
const SERVER_VERSION = "0.0.1";

const resourceName = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/demo/locations/us-east1/operations/42");

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key for the calling project"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent the JSON response"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for the request"),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol for media requests"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media requests"),
} as const;

const requestIdField = z
  .string()
  .min(1)
  .optional()
  .describe("Idempotency key honoured by the server for at least 60 minutes");

const labelsSchema = z
  .record(z.string(), z.string())
  .optional()
  .describe("Labels as key value pairs");

const collectorSchema = z
  .object({
    name: z.string().min(1).optional().describe("Resource name of the collector"),
    displayName: z.string().min(1).optional().describe("User specified name of the Collector"),
    description: z.string().optional().describe("User specified description"),
    collectionDays: z.number().int().optional().describe("How many days to collect data"),
    expectedAssetCount: z.string().min(1).optional().describe("Expected asset count (int64 string)"),
    eulaUri: z.string().min(1).optional().describe("EULA uri supplied by the customer"),
    serviceAccount: z.string().min(1).optional().describe("Service account used to ingest data"),
    labels: labelsSchema,
  })
  .strict()
  .describe("Collector resource payload");

const annotationSchema = z
  .object({
    name: z.string().min(1).optional().describe("Resource name of the annotation"),
    type: z
      .enum(["TYPE_UNSPECIFIED", "TYPE_LEGACY_EXPORT_CONSENT", "TYPE_QWIKLAB"])
      .optional()
      .describe("Type of the annotation"),
    labels: labelsSchema,
  })
  .strict()
  .describe("Annotation resource payload");

const emptyBodySchema = z.object({}).strict().describe("Empty request body");

const deleteOperationSchema = z
  .object({ name: resourceName, requestId: requestIdField, ...commonFields })
  .strict();
const getOperationSchema = z.object({ name: resourceName, ...commonFields }).strict();
const patchCollectorSchema = z
  .object({
    name: resourceName,
    collector: collectorSchema,
    requestId: requestIdField,
    updateMask: z.string().min(1).optional().describe("Comma separated field mask of updated fields"),
    ...commonFields,
  })
  .strict();
const listLocationsSchema = z
  .object({
    name: resourceName,
    filter: z.string().min(1).optional().describe("Filter expression, e.g. displayName=tokyo"),
    pageSize: z.number().int().positive().optional().describe("Maximum number of results"),
    pageToken: z.string().min(1).optional().describe("Token from a previous response"),
    ...commonFields,
  })
  .strict();
const listOperationsSchema = z
  .object({
    name: resourceName,
    filter: z.string().min(1).optional().describe("Filter expression for operations"),
    pageSize: z.number().int().positive().optional().describe("Maximum number of results"),
    pageToken: z.string().min(1).optional().describe("Token from a previous response"),
    ...commonFields,
  })
  .strict();
const cancelOperationSchema = z
  .object({ name: resourceName, body: emptyBodySchema.optional(), ...commonFields })
  .strict();
const pauseCollectorSchema = z
  .object({ name: resourceName, requestId: requestIdField, ...commonFields })
  .strict();
const registerCollectorSchema = z
  .object({ name: resourceName, requestId: requestIdField, ...commonFields })
  .strict();
const resumeCollectorSchema = z
  .object({ name: resourceName, requestId: requestIdField, ...commonFields })
  .strict();
const createAnnotationSchema = z
  .object({
    parent: resourceName,
    annotation: annotationSchema,
    requestId: requestIdField,
    ...commonFields,
  })
  .strict();
const listCollectorsSchema = z
  .object({
    parent: resourceName,
    filter: z.string().min(1).optional().describe("Filtering results"),
    orderBy: z.string().min(1).optional().describe("Hint for how to order the results"),
    pageSize: z.number().int().positive().optional().describe("Requested page size"),
    pageToken: z.string().min(1).optional().describe("Token identifying a page of results"),
    ...commonFields,
  })
  .strict();
const createCollectorSchema = z
  .object({
    parent: resourceName,
    collector: collectorSchema,
    collectorId: z.string().min(1).optional().describe("Id of the requesting object"),
    requestId: requestIdField,
    ...commonFields,
  })
  .strict();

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

/** Map the shared Google discovery query fields onto {@link CommonParams}. */
function commonOf(parsed: CommonParams): CommonParams {
  return {
    xgafv: parsed.xgafv,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauth_token: parsed.oauth_token,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    upload_protocol: parsed.upload_protocol,
    uploadType: parsed.uploadType,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_delete",
      description:
        "Delete a long-running operation. The operation is not cancelled, the client only stops tracking it. Maps to DELETE /v1/{name}.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "rapidmigrationassessment.projects.locations.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed) =>
          client.deleteOperation(parsed.name, { ...commonOf(parsed), requestId: parsed.requestId })
        ),
    },
    {
      name: "operations_get",
      description:
        "Get the latest state of a long-running operation, used to poll operation results. Maps to GET /v1/{name}.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "rapidmigrationassessment.projects.locations.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed) =>
          client.getOperation(parsed.name, commonOf(parsed))
        ),
    },
    {
      name: "collectors_patch",
      description:
        "Update the mutable fields of a single Collector using an update mask. Maps to PATCH /v1/{name}.",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "rapidmigrationassessment.projects.locations.collectors.patch",
      inputSchema: patchCollectorSchema,
      handler: (input) =>
        run(patchCollectorSchema, input, async (parsed) =>
          client.patchCollector(parsed.name, parsed.collector, {
            ...commonOf(parsed),
            requestId: parsed.requestId,
            updateMask: parsed.updateMask,
          })
        ),
    },
    {
      name: "locations_list",
      description:
        "List the supported Google Cloud locations for this service, optionally filtered. Maps to GET /v1/{name}/locations.",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "rapidmigrationassessment.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) =>
          client.listLocations(parsed.name, {
            ...commonOf(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "operations_list",
      description:
        "List operations that match a filter under a parent resource. Maps to GET /v1/{name}/operations.",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "rapidmigrationassessment.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations(parsed.name, {
            ...commonOf(parsed),
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "operations_cancel",
      description:
        "Start asynchronous cancellation of a long-running operation. Maps to POST /v1/{name}:cancel.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "rapidmigrationassessment.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation(parsed.name, parsed.body ?? {})
        ),
    },
    {
      name: "collectors_pause",
      description: "Pause an active Collector. Maps to POST /v1/{name}:pause.",
      method: "POST",
      path: "/v1/{name}:pause",
      operationId: "rapidmigrationassessment.projects.locations.collectors.pause",
      inputSchema: pauseCollectorSchema,
      handler: (input) =>
        run(pauseCollectorSchema, input, async (parsed) =>
          client.pauseCollector(parsed.name, { requestId: parsed.requestId })
        ),
    },
    {
      name: "collectors_register",
      description: "Register a Collector with the service. Maps to POST /v1/{name}:register.",
      method: "POST",
      path: "/v1/{name}:register",
      operationId: "rapidmigrationassessment.projects.locations.collectors.register",
      inputSchema: registerCollectorSchema,
      handler: (input) =>
        run(registerCollectorSchema, input, async (parsed) =>
          client.registerCollector(parsed.name, { requestId: parsed.requestId })
        ),
    },
    {
      name: "collectors_resume",
      description: "Resume a paused Collector. Maps to POST /v1/{name}:resume.",
      method: "POST",
      path: "/v1/{name}:resume",
      operationId: "rapidmigrationassessment.projects.locations.collectors.resume",
      inputSchema: resumeCollectorSchema,
      handler: (input) =>
        run(resumeCollectorSchema, input, async (parsed) =>
          client.resumeCollector(parsed.name, { requestId: parsed.requestId })
        ),
    },
    {
      name: "annotations_create",
      description:
        "Create an Annotation under a project and location. Maps to POST /v1/{parent}/annotations.",
      method: "POST",
      path: "/v1/{parent}/annotations",
      operationId: "rapidmigrationassessment.projects.locations.annotations.create",
      inputSchema: createAnnotationSchema,
      handler: (input) =>
        run(createAnnotationSchema, input, async (parsed) =>
          client.createAnnotation(parsed.parent, parsed.annotation, {
            ...commonOf(parsed),
            requestId: parsed.requestId,
          })
        ),
    },
    {
      name: "collectors_list",
      description:
        "List Collectors in a project and location with filtering, ordering and pagination. Maps to GET /v1/{parent}/collectors.",
      method: "GET",
      path: "/v1/{parent}/collectors",
      operationId: "rapidmigrationassessment.projects.locations.collectors.list",
      inputSchema: listCollectorsSchema,
      handler: (input) =>
        run(listCollectorsSchema, input, async (parsed) =>
          client.listCollectors(parsed.parent, {
            ...commonOf(parsed),
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "collectors_create",
      description:
        "Create a Collector that manages the on-prem appliance collecting customer asset information. Maps to POST /v1/{parent}/collectors.",
      method: "POST",
      path: "/v1/{parent}/collectors",
      operationId: "rapidmigrationassessment.projects.locations.collectors.create",
      inputSchema: createCollectorSchema,
      handler: (input) =>
        run(createCollectorSchema, input, async (parsed) =>
          client.createCollector(parsed.parent, parsed.collector, {
            ...commonOf(parsed),
            collectorId: parsed.collectorId,
            requestId: parsed.requestId,
          })
        ),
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
