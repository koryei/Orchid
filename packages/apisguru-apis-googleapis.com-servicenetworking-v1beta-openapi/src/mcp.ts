import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AddSubnetworkRequest,
  type Connection,
  type GlobalParams,
  type ListConnectionsResponse,
  type Operation,
  type SearchRangeRequest,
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

/** Semantic MCP server exposing every operation of the Service Networking API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-servicenetworking-v1beta-openapi";
const SERVER_VERSION = "1.0.0";

const xgafvSchema = z
  .enum(["1", "2"])
  .optional()
  .describe("V1 error format selector (1 = standard, 2 = detailed)");

const accessTokenSchema = z.string().min(1).optional().describe("OAuth access token");

const altSchema = z
  .enum(["json", "media", "proto"])
  .optional()
  .describe("Data format for the response");

const callbackSchema = z
  .string()
  .min(1)
  .optional()
  .describe("JSON-P callback function name wrapping the response");

const fieldsSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Selector specifying which fields to include in a partial response");

const keySchema = z.string().min(1).optional().describe("API key identifying the calling project");

const oauthTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("OAuth 2.0 token for the current user");

const prettyPrintSchema = z
  .boolean()
  .optional()
  .describe("Return the response with indentations and line breaks");

const quotaUserSchema = z
  .string()
  .max(40)
  .optional()
  .describe("Arbitrary quota identifier for the caller (max 40 characters)");

const uploadProtocolSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Upload protocol for media payloads (raw, multipart)");

const uploadTypeSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Legacy upload protocol for media payloads (media, multipart)");

const globalShape = {
  xgafv: xgafvSchema,
  accessToken: accessTokenSchema,
  alt: altSchema,
  callback: callbackSchema,
  fields: fieldsSchema,
  key: keySchema,
  oauthToken: oauthTokenSchema,
  prettyPrint: prettyPrintSchema,
  quotaUser: quotaUserSchema,
  uploadProtocol: uploadProtocolSchema,
  uploadType: uploadTypeSchema,
};

/** The Google discovery global parameters shared by every operation. */
type GlobalInput = {
  xgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
};

const connectionSchema = z
  .object({
    network: z
      .string()
      .min(1)
      .optional()
      .describe("Consumer VPC network, projects/{project}/global/networks/{network}"),
    peering: z.string().min(1).optional().describe("Output only. VPC Network Peering connection name"),
    reservedPeeringRanges: z
      .array(z.string().min(1))
      .optional()
      .describe("Allocated IP address range names of type PEERING"),
    service: z
      .string()
      .min(1)
      .optional()
      .describe("Output only. Peering service name, services/{service name}"),
  })
  .strict()
  .describe("A private connection resource implemented as VPC Network Peering");

const operationInputSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Operation resource name, e.g. operations/operation-1234567890"),
    ...globalShape,
  })
  .strict();

const updateConnectionsInputSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Peering service managing connectivity, e.g. services/servicenetworking.googleapis.com"),
    connection: connectionSchema,
    force: z
      .boolean()
      .optional()
      .describe("Must be true when a previously defined allocated range is removed"),
    updateMask: z
      .string()
      .min(1)
      .optional()
      .describe("Update mask of the peering ranges; defaults to * when omitted"),
    ...globalShape,
  })
  .strict();

const listConnectionsInputSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe(
        "Peering service of the producer organization, e.g. services/servicenetworking.googleapis.com; use - to list all public peering services"
      ),
    network: z
      .string()
      .min(1)
      .optional()
      .describe("Consumer VPC network, projects/{project}/global/networks/{network}"),
    ...globalShape,
  })
  .strict();

const createConnectionInputSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Peering service of the producer organization, e.g. services/servicenetworking.googleapis.com"),
    connection: connectionSchema,
    ...globalShape,
  })
  .strict();

const addSubnetworkInputSchema = z
  .object({
    parent: z.string().min(1).describe("Tenant project, services/{service}/{collection-id}/{resource-id}"),
    subnetwork: z
      .object({
        consumer: z.string().min(1).optional().describe("Service consumer resource, e.g. projects/123456"),
        consumerNetwork: z
          .string()
          .min(1)
          .optional()
          .describe("Consumer VPC network with an existing private connection"),
        description: z.string().optional().describe("Optional description of the subnet"),
        ipPrefixLength: z
          .number()
          .int()
          .min(0)
          .max(32)
          .optional()
          .describe("Prefix length of the subnet CIDR range, e.g. 30"),
        region: z.string().min(1).optional().describe("Region of the subnet, e.g. europe-west1"),
        requestedAddress: z
          .string()
          .regex(/^\d{1,3}(\.\d{1,3}){3}$/, "must be a dotted IPv4 address")
          .optional()
          .describe("Optional starting address of the range as an IPv4 address"),
        subnetwork: z.string().min(1).optional().describe("Name for the new subnet"),
        subnetworkUsers: z
          .array(z.string().min(1))
          .optional()
          .describe("Members granted the compute.networkUser role on the subnet"),
      })
      .strict()
      .describe("AddSubnetwork request body"),
    ...globalShape,
  })
  .strict();

const searchRangeInputSchema = z
  .object({
    parent: z.string().min(1).describe("Private access management service, in the form services/{service}"),
    range: z
      .object({
        ipPrefixLength: z
          .number()
          .int()
          .min(0)
          .max(32)
          .optional()
          .describe("Prefix length of the requested CIDR range, e.g. 30"),
        network: z
          .string()
          .min(1)
          .optional()
          .describe("Consumer network already peered with a shared VPC network"),
      })
      .strict()
      .describe("SearchRange request body"),
    ...globalShape,
  })
  .strict();

function globalParams(parsed: GlobalInput): GlobalParams {
  return {
    xgafv: parsed.xgafv,
    accessToken: parsed.accessToken,
    alt: parsed.alt,
    callback: parsed.callback,
    fields: parsed.fields,
    key: parsed.key,
    oauthToken: parsed.oauthToken,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    uploadProtocol: parsed.uploadProtocol,
    uploadType: parsed.uploadType,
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_operation",
      description: "Get the latest state of a long-running operation and poll it until done (GET /v1beta/{name}).",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "servicenetworking.operations.get",
      inputSchema: operationInputSchema,
      handler: (input) =>
        run(operationInputSchema, input, async (parsed): Promise<Operation> => {
          const { name } = parsed;
          return client.getOperation(name, globalParams(parsed));
        }),
    },
    {
      name: "update_connections",
      description:
        "Update the allocated ranges assigned to a private connection; the completed operation yields a Connection (PATCH /v1beta/{name}/connections).",
      method: "PATCH",
      path: "/v1beta/{name}/connections",
      operationId: "servicenetworking.services.updateConnections",
      inputSchema: updateConnectionsInputSchema,
      handler: (input) =>
        run(updateConnectionsInputSchema, input, async (parsed): Promise<Operation> => {
          const { name, connection, force, updateMask } = parsed;
          return client.updateConnections(name, connection as Connection, {
            ...globalParams(parsed),
            force,
            updateMask,
          });
        }),
    },
    {
      name: "list_connections",
      description:
        "List the private connections configured in a service consumer's VPC network (GET /v1beta/{parent}/connections).",
      method: "GET",
      path: "/v1beta/{parent}/connections",
      operationId: "servicenetworking.services.connections.list",
      inputSchema: listConnectionsInputSchema,
      handler: (input) =>
        run(listConnectionsInputSchema, input, async (parsed): Promise<ListConnectionsResponse> => {
          const { parent, network } = parsed;
          return client.listConnections(parent, { ...globalParams(parsed), network });
        }),
    },
    {
      name: "create_connection",
      description:
        "Create a private connection peering the consumer VPC network with the producer VPC network (POST /v1beta/{parent}/connections).",
      method: "POST",
      path: "/v1beta/{parent}/connections",
      operationId: "servicenetworking.services.connections.create",
      inputSchema: createConnectionInputSchema,
      handler: (input) =>
        run(createConnectionInputSchema, input, async (parsed): Promise<Operation> => {
          const { parent, connection } = parsed;
          return client.createConnection(parent, connection as Connection, globalParams(parsed));
        }),
    },
    {
      name: "add_subnetwork",
      description:
        "Provision a new subnet in a peered service's shared VPC network for a region and CIDR prefix (POST /v1beta/{parent}:addSubnetwork).",
      method: "POST",
      path: "/v1beta/{parent}:addSubnetwork",
      operationId: "servicenetworking.services.addSubnetwork",
      inputSchema: addSubnetworkInputSchema,
      handler: (input) =>
        run(addSubnetworkInputSchema, input, async (parsed): Promise<Operation> => {
          const { parent, subnetwork } = parsed;
          return client.addSubnetwork(parent, subnetwork as AddSubnetworkRequest, globalParams(parsed));
        }),
    },
    {
      name: "search_range",
      description:
        "Find a currently unused range within the consumer allocated ranges for a requested prefix length (POST /v1beta/{parent}:searchRange).",
      method: "POST",
      path: "/v1beta/{parent}:searchRange",
      operationId: "servicenetworking.services.searchRange",
      inputSchema: searchRangeInputSchema,
      handler: (input) =>
        run(searchRangeInputSchema, input, async (parsed): Promise<Operation> => {
          const { parent, range } = parsed;
          return client.searchRange(parent, range as SearchRangeRequest, globalParams(parsed));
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
