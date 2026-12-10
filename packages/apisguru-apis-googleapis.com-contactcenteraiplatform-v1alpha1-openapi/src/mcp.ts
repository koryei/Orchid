import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ContactCenter } from "./client";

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

/** Semantic MCP server exposing every operation of the Contact Center AI Platform API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-contactcenteraiplatform-v1alpha1-openapi";
const SERVER_VERSION = "0.0.1";

const contactCenterSchema: z.ZodType<ContactCenter> = z
  .object({
    adminUser: z
      .object({ familyName: z.string().optional(), givenName: z.string().optional() })
      .strict()
      .optional(),
    ccaipManagedUsers: z.boolean().optional(),
    createTime: z.string().optional(),
    customerDomainPrefix: z.string().optional(),
    displayName: z.string().optional(),
    instanceConfig: z
      .object({ instanceSize: z.string().optional() })
      .strict()
      .optional(),
    kmsKey: z.string().optional(),
    labels: z.record(z.string()).optional(),
    name: z.string().optional(),
    privateComponents: z.array(z.string()).optional(),
    samlParams: z
      .object({
        certificate: z.string().optional(),
        emailMapping: z.string().optional(),
        entityId: z.string().optional(),
        ssoUri: z.string().optional(),
        userEmail: z.string().optional(),
      })
      .strict()
      .optional(),
    state: z.string().optional(),
    updateTime: z.string().optional(),
    uris: z
      .object({
        chatBotUri: z.string().optional(),
        mediaUri: z.string().optional(),
        rootUri: z.string().optional(),
        virtualAgentStreamingServiceUri: z.string().optional(),
      })
      .strict()
      .optional(),
    userEmail: z.string().optional(),
  })
  .strict();

const requestIdSchema = z.string().min(1).describe("Optional request ID (UUID) for idempotency");

const nameOnlySchema = z
  .object({ name: z.string().min(1).describe("Resource name, e.g. projects/p/locations/l/operations/op") })
  .strict();

const deleteOperationSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation resource to be deleted"),
    requestId: requestIdSchema.optional(),
  })
  .strict();

const patchContactCenterSchema = z
  .object({
    name: z.string().min(1).describe("name of resource"),
    requestId: requestIdSchema.optional(),
    updateMask: z
      .string()
      .optional()
      .describe("Field mask specifying the fields of the ContactCenter to overwrite"),
    contactCenter: contactCenterSchema.describe("ContactCenter resource with the updated parameters"),
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: z.string().min(1).describe("The resource that owns the locations collection"),
    filter: z.string().optional().describe("A filter to narrow down results, e.g. displayName=tokyo"),
    pageSize: z.number().int().positive().optional().describe("Maximum number of results to return"),
    pageToken: z.string().optional().describe("Page token from a previous response"),
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: z.string().min(1).describe("The name of the operation's parent resource"),
    filter: z.string().optional().describe("The standard list filter"),
    pageSize: z.number().int().positive().optional().describe("The standard list page size"),
    pageToken: z.string().optional().describe("The standard list page token"),
  })
  .strict();

const cancelOperationSchema = z
  .object({ name: z.string().min(1).describe("The name of the operation resource to be cancelled") })
  .strict();

const listContactCentersSchema = z
  .object({
    parent: z.string().min(1).describe("Required. Parent value for ListContactCentersRequest"),
    filter: z.string().optional().describe("Filtering results"),
    orderBy: z.string().optional().describe("Hint for how to order the results"),
    pageSize: z.number().int().positive().optional().describe("Requested page size"),
    pageToken: z.string().optional().describe("A token identifying a page of results"),
  })
  .strict();

const createContactCenterSchema = z
  .object({
    parent: z.string().min(1).describe("Required. Value for parent"),
    contactCenterId: z.string().min(1).optional().describe("Required. Id of the requesting object"),
    requestId: requestIdSchema.optional(),
    contactCenter: contactCenterSchema.describe("The ContactCenter resource to create"),
  })
  .strict();

const queryContactCenterQuotaSchema = z
  .object({ parent: z.string().min(1).describe("Required. Parent project resource id") })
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_operation",
      description:
        "Deletes a long-running operation, indicating the client is no longer interested in its result, from DELETE /v1alpha1/{name}.",
      method: "DELETE",
      path: "/v1alpha1/{name}",
      operationId: "contactcenteraiplatform.projects.locations.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed) =>
          client.deleteOperation(parsed.name, { requestId: parsed.requestId })
        ),
    },
    {
      name: "get_operation",
      description:
        "Gets the latest state of a long-running operation to poll its result, from GET /v1alpha1/{name}.",
      method: "GET",
      path: "/v1alpha1/{name}",
      operationId: "contactcenteraiplatform.projects.locations.operations.get",
      inputSchema: nameOnlySchema,
      handler: (input) => run(nameOnlySchema, input, async (parsed) => client.getOperation(parsed.name)),
    },
    {
      name: "patch_contact_center",
      description: "Updates the parameters of a single ContactCenter, from PATCH /v1alpha1/{name}.",
      method: "PATCH",
      path: "/v1alpha1/{name}",
      operationId: "contactcenteraiplatform.projects.locations.contactCenters.patch",
      inputSchema: patchContactCenterSchema,
      handler: (input) =>
        run(patchContactCenterSchema, input, async (parsed) =>
          client.patchContactCenter(
            parsed.name,
            parsed.contactCenter,
            { requestId: parsed.requestId, updateMask: parsed.updateMask }
          )
        ),
    },
    {
      name: "list_locations",
      description:
        "Lists information about the supported locations for this service, from GET /v1alpha1/{name}/locations.",
      method: "GET",
      path: "/v1alpha1/{name}/locations",
      operationId: "contactcenteraiplatform.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) =>
          client.listLocations(parsed.name, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "list_operations",
      description:
        "Lists operations that match the specified filter in the request, from GET /v1alpha1/{name}/operations.",
      method: "GET",
      path: "/v1alpha1/{name}/operations",
      operationId: "contactcenteraiplatform.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations(parsed.name, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "cancel_operation",
      description:
        "Starts asynchronous cancellation on a long-running operation, from POST /v1alpha1/{name}:cancel.",
      method: "POST",
      path: "/v1alpha1/{name}:cancel",
      operationId: "contactcenteraiplatform.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) => client.cancelOperation(parsed.name, {})),
    },
    {
      name: "list_contact_centers",
      description:
        "Lists ContactCenters in a given project and location, from GET /v1alpha1/{parent}/contactCenters.",
      method: "GET",
      path: "/v1alpha1/{parent}/contactCenters",
      operationId: "contactcenteraiplatform.projects.locations.contactCenters.list",
      inputSchema: listContactCentersSchema,
      handler: (input) =>
        run(listContactCentersSchema, input, async (parsed) =>
          client.listContactCenters(parsed.parent, {
            filter: parsed.filter,
            orderBy: parsed.orderBy,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "create_contact_center",
      description:
        "Creates a new ContactCenter in a given project and location, from POST /v1alpha1/{parent}/contactCenters.",
      method: "POST",
      path: "/v1alpha1/{parent}/contactCenters",
      operationId: "contactcenteraiplatform.projects.locations.contactCenters.create",
      inputSchema: createContactCenterSchema,
      handler: (input) =>
        run(createContactCenterSchema, input, async (parsed) =>
          client.createContactCenter(
            parsed.parent,
            parsed.contactCenter,
            { contactCenterId: parsed.contactCenterId, requestId: parsed.requestId }
          )
        ),
    },
    {
      name: "query_contact_center_quota",
      description:
        "Queries the contact center quota aggregated over the billing account of the project, from GET /v1alpha1/{parent}:queryContactCenterQuota.",
      method: "GET",
      path: "/v1alpha1/{parent}:queryContactCenterQuota",
      operationId: "contactcenteraiplatform.projects.locations.queryContactCenterQuota",
      inputSchema: queryContactCenterQuotaSchema,
      handler: (input) =>
        run(queryContactCenterQuotaSchema, input, async (parsed) =>
          client.queryContactCenterQuota(parsed.parent)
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

export type { ClientOptions };
