import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Connector,
  type ListConnectorsResponse,
  type ListLocationsResponse,
  type ListOperationsResponse,
  type Operation,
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

/** Semantic MCP server exposing every operation of the Serverless VPC Access API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-vpcaccess-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonSchema = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
    access_token: z.string().min(1).optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().min(1).optional().describe("JSONP callback."),
    fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
    key: z.string().min(1).optional().describe("API key identifying your project."),
    oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
    quotaUser: z.string().max(40).optional().describe("Arbitrary string for quota purposes."),
    upload_protocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)."),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
  })
  .strict();

const resourceName = z
  .string()
  .min(1)
  .describe("Resource name, e.g. projects/my-project/locations/us-central1/connectors/my-connector.");

const subnetSchema = z
  .object({
    name: z.string().optional().describe("Subnet name (relative, not fully qualified)."),
    projectId: z.string().optional().describe("Project in which the subnet exists."),
  })
  .strict();

const connectorSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the connector."),
    network: z.string().optional().describe("Name of a VPC network."),
    ipCidrRange: z.string().optional().describe("Internal address range, e.g. 10.132.0.0/28."),
    state: z
      .enum(["STATE_UNSPECIFIED", "READY", "CREATING", "DELETING", "ERROR", "UPDATING"])
      .optional()
      .describe("Output only connector state."),
    minThroughput: z.number().int().optional().describe("Minimum throughput in Mbps."),
    maxThroughput: z.number().int().optional().describe("Maximum throughput in Mbps."),
    connectedProjects: z.array(z.string()).optional().describe("Output only projects using the connector."),
    subnet: subnetSchema.optional().describe("Subnet in which to house the connector."),
    machineType: z.string().optional().describe("Machine type of the VM instance underlying the connector."),
    minInstances: z.number().int().optional().describe("Minimum instances in the autoscaling group."),
    maxInstances: z.number().int().optional().describe("Maximum instances in the autoscaling group."),
    createTime: z.string().optional().describe("Output only creation time."),
    lastRestartTime: z.string().optional().describe("Output only last restart time."),
  })
  .strict();

const getNameSchema = commonSchema.extend({ name: resourceName });
const listLocationsSchema = commonSchema.extend({
  name: resourceName.describe("The resource that owns the locations collection."),
  filter: z.string().optional().describe("Filter to narrow results, e.g. displayName=tokyo."),
  pageSize: z.number().int().positive().optional().describe("Maximum number of results to return."),
  pageToken: z.string().optional().describe("Page token from the previous response."),
});
const listOperationsSchema = commonSchema.extend({
  name: resourceName.describe("The name of the operation's parent resource."),
  filter: z.string().optional().describe("The standard list filter."),
  pageSize: z.number().int().positive().optional().describe("The standard list page size."),
  pageToken: z.string().optional().describe("The standard list page token."),
});
const listConnectorsSchema = commonSchema.extend({
  parent: resourceName.describe("Project and location, e.g. projects/p/locations/us-central1."),
  pageSize: z.number().int().positive().optional().describe("Maximum number of connectors per call."),
  pageToken: z.string().optional().describe("Continuation token."),
});
const createConnectorSchema = commonSchema.extend({
  parent: resourceName.describe("Project and location in which to create the connector."),
  connectorId: z.string().min(1).optional().describe("Required. The ID to use for this connector."),
  body: connectorSchema.describe("Connector definition to create."),
});
const patchConnectorSchema = commonSchema.extend({
  name: resourceName.describe("Connector resource name to update."),
  updateMask: z.string().optional().describe("Fields to update; all modifiable fields when absent."),
  body: connectorSchema.describe("Connector fields to update."),
});
const deleteConnectorSchema = commonSchema.extend({
  name: resourceName.describe("Name of the connector to delete."),
});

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
      name: "delete_connector",
      description:
        "Delete a Serverless VPC Access connector by resource name (DELETE /v1beta1/{name}). Returns a long-running operation.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "vpcaccess.projects.locations.connectors.delete",
      inputSchema: deleteConnectorSchema,
      handler: (input) =>
        run(deleteConnectorSchema, input, async (parsed): Promise<Operation> => {
          const { name, ...params } = parsed;
          return client.deleteConnector(name, params);
        }),
    },
    {
      name: "get_operation",
      description: "Get the latest state of a long-running operation to poll its result (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "vpcaccess.projects.locations.operations.get",
      inputSchema: getNameSchema,
      handler: (input) =>
        run(getNameSchema, input, async (parsed): Promise<Operation> => {
          const { name, ...params } = parsed;
          return client.getOperation(name, params);
        }),
    },
    {
      name: "patch_connector",
      description:
        "Update a Serverless VPC Access connector (PATCH /v1beta1/{name}). Returns a long-running operation.",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "vpcaccess.projects.locations.connectors.patch",
      inputSchema: patchConnectorSchema,
      handler: (input) =>
        run(patchConnectorSchema, input, async (parsed): Promise<Operation> => {
          const { name, body, ...params } = parsed;
          return client.patchConnector(name, body, params);
        }),
    },
    {
      name: "list_locations",
      description: "List the locations supported by Serverless VPC Access (GET /v1beta1/{name}/locations).",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "vpcaccess.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed): Promise<ListLocationsResponse> => {
          const { name, ...params } = parsed;
          return client.listLocations(name, params);
        }),
    },
    {
      name: "list_operations",
      description: "List long-running operations matching a filter (GET /v1beta1/{name}/operations).",
      method: "GET",
      path: "/v1beta1/{name}/operations",
      operationId: "vpcaccess.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<ListOperationsResponse> => {
          const { name, ...params } = parsed;
          return client.listOperations(name, params);
        }),
    },
    {
      name: "list_connectors",
      description:
        "List the Serverless VPC Access connectors of a project and location (GET /v1beta1/{parent}/connectors).",
      method: "GET",
      path: "/v1beta1/{parent}/connectors",
      operationId: "vpcaccess.projects.locations.connectors.list",
      inputSchema: listConnectorsSchema,
      handler: (input) =>
        run(listConnectorsSchema, input, async (parsed): Promise<ListConnectorsResponse> => {
          const { parent, ...params } = parsed;
          return client.listConnectors(parent, params);
        }),
    },
    {
      name: "create_connector",
      description:
        "Create a Serverless VPC Access connector in a project and location (POST /v1beta1/{parent}/connectors). Returns a long-running operation.",
      method: "POST",
      path: "/v1beta1/{parent}/connectors",
      operationId: "vpcaccess.projects.locations.connectors.create",
      inputSchema: createConnectorSchema,
      handler: (input) =>
        run(createConnectorSchema, input, async (parsed): Promise<Operation> => {
          const { parent, body, ...params } = parsed;
          const connector: Connector = body;
          return client.createConnector(parent, connector, params);
        }),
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
