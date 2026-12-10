import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ListProvisioningQuotasResponse,
  type ProvisioningConfig,
  type SystemParams,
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

/** Semantic MCP server exposing every operation of the Bare Metal Solution API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-baremetalsolution-v1alpha1-openapi";
const SERVER_VERSION = "0.0.1";

const systemShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector for a partial response."),
  key: z.string().min(1).optional().describe("API key."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Pretty-print the JSON response."),
  quotaUser: z.string().max(40).optional().describe("Opaque quota bucket identifier."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw or multipart)."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
};

const listProvisioningQuotasSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Required. The parent project containing the provisioning quotas, e.g. projects/my-project."),
    pageSize: z.number().int().positive().optional().describe("The maximum number of items to return."),
    pageToken: z
      .string()
      .min(1)
      .optional()
      .describe("The next_page_token value returned from a previous List request, if any."),
    ...systemShape,
  })
  .strict();

const networkAddressSchema = z
  .object({
    address: z.string().optional().describe("IP address to be assigned to the server."),
    existingNetworkId: z.string().optional().describe("Name of an already existing network to use."),
    networkId: z.string().optional().describe("Name of a network provisioned in the same request."),
  })
  .strict();

const instanceConfigSchema = z
  .object({
    clientNetwork: networkAddressSchema.optional().describe("Client network address."),
    hyperthreading: z.boolean().optional().describe("Provision the instance with hyperthreading enabled."),
    id: z.string().optional().describe("Transient unique identifier within the request."),
    instanceType: z.string().optional().describe("Instance type."),
    location: z.string().optional().describe("Location where to deploy the instance."),
    osImage: z.string().optional().describe("OS image used to initialize the instance."),
    privateNetwork: networkAddressSchema.optional().describe("Private network address, if configured."),
    userNote: z.string().optional().describe("Free-form note for the Bare Metal Solution operations team."),
  })
  .strict();

const vlanAttachmentSchema = z
  .object({
    id: z.string().optional().describe("Identifier of the VLAN attachment."),
    pairingKey: z.string().optional().describe("Attachment pairing key."),
  })
  .strict();

const networkConfigSchema = z
  .object({
    bandwidth: z
      .enum(["BANDWIDTH_UNSPECIFIED", "BW_1_GBPS", "BW_2_GBPS", "BW_5_GBPS", "BW_10_GBPS"])
      .optional()
      .describe("Interconnect bandwidth, only set when the type is CLIENT."),
    cidr: z.string().optional().describe("CIDR range of the network."),
    id: z.string().optional().describe("Transient unique identifier within the request."),
    location: z.string().optional().describe("Location where to deploy the network."),
    serviceCidr: z
      .enum(["SERVICE_CIDR_UNSPECIFIED", "DISABLED", "HIGH_26", "HIGH_27", "HIGH_28"])
      .optional()
      .describe("Service CIDR block size."),
    type: z.enum(["TYPE_UNSPECIFIED", "CLIENT", "PRIVATE"]).optional().describe("The type of this network."),
    userNote: z.string().optional().describe("Free-form note for the Bare Metal Solution operations team."),
    vlanAttachments: z.array(vlanAttachmentSchema).optional().describe("VLAN attachments for this network."),
  })
  .strict();

const lunRangeSchema = z
  .object({
    quantity: z.number().int().optional().describe("Number of LUNs to create."),
    sizeGb: z.number().int().optional().describe("Requested size of each LUN, in GB."),
  })
  .strict();

const nfsExportSchema = z
  .object({
    allowDev: z.boolean().optional().describe("Allow dev."),
    allowSuid: z.boolean().optional().describe("Allow the setuid flag."),
    cidr: z.string().optional().describe("A CIDR range."),
    machineId: z.string().optional().describe("A machine ID or comma-separated list of machine IDs."),
    networkId: z.string().optional().describe("Network used to publish the export."),
    noRootSquash: z.boolean().optional().describe("Disable root squashing."),
    permissions: z
      .enum(["PERMISSIONS_UNSPECIFIED", "READ_ONLY", "READ_WRITE"])
      .optional()
      .describe("Export permissions."),
  })
  .strict();

const volumeConfigSchema = z
  .object({
    id: z.string().optional().describe("Transient unique identifier within the request."),
    location: z.string().optional().describe("Location where to deploy the volume."),
    lunRanges: z.array(lunRangeSchema).optional().describe("LUN ranges, only for PROTOCOL_FC."),
    machineIds: z.array(z.string()).optional().describe("Machine ids connected to this volume."),
    nfsExports: z.array(nfsExportSchema).optional().describe("NFS exports, only for PROTOCOL_NFS."),
    protocol: z
      .enum(["PROTOCOL_UNSPECIFIED", "PROTOCOL_FC", "PROTOCOL_NFS"])
      .optional()
      .describe("Volume protocol."),
    sizeGb: z.number().int().optional().describe("Requested size of this volume, in GB."),
    snapshotsEnabled: z.boolean().optional().describe("Whether snapshots should be enabled."),
    type: z.enum(["TYPE_UNSPECIFIED", "FLASH", "DISK"]).optional().describe("The type of this volume."),
    userNote: z.string().optional().describe("Free-form note for the Bare Metal Solution operations team."),
  })
  .strict();

const provisioningConfigSchema = z
  .object({
    instances: z.array(instanceConfigSchema).optional().describe("Instances to be created."),
    networks: z.array(networkConfigSchema).optional().describe("Networks to be created."),
    ticketId: z.string().optional().describe("A reference to track the request."),
    volumes: z.array(volumeConfigSchema).optional().describe("Volumes to be created."),
  })
  .strict();

const submitProvisioningConfigSchema = z
  .object({
    project: z.string().min(1).describe("Required. The target project of the provisioning request."),
    location: z.string().min(1).describe("Required. The target location of the provisioning request."),
    email: z
      .string()
      .email()
      .optional()
      .describe("Optional. Email that receives a confirmation with the provisioning config."),
    provisioningConfig: provisioningConfigSchema
      .optional()
      .describe("Required. The provisioning configuration to submit."),
    ...systemShape,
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

function systemParams(parsed: SystemParams): SystemParams {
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_provisioning_quotas",
      description:
        "List the budget details to provision resources on a given project from GET /v1alpha1/{parent}/provisioningQuotas.",
      method: "GET",
      path: "/v1alpha1/{parent}/provisioningQuotas",
      operationId: "baremetalsolution.projects.provisioningQuotas.list",
      inputSchema: listProvisioningQuotasSchema,
      handler: (input) =>
        run(
          listProvisioningQuotasSchema,
          input,
          async (parsed): Promise<ListProvisioningQuotasResponse> =>
            client.withSystem(systemParams(parsed)).listProvisioningQuotas({
              parent: parsed.parent,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            })
        ),
    },
    {
      name: "submit_provisioning_config",
      description:
        "Submit a provisioning configuration for a given project from POST /v1alpha1/{project}/{location}:submitProvisioningConfig.",
      method: "POST",
      path: "/v1alpha1/{project}/{location}:submitProvisioningConfig",
      operationId: "baremetalsolution.projects.locations.submitProvisioningConfig",
      inputSchema: submitProvisioningConfigSchema,
      handler: (input) =>
        run(
          submitProvisioningConfigSchema,
          input,
          async (parsed): Promise<ProvisioningConfig> =>
            client.withSystem(systemParams(parsed)).submitProvisioningConfig({
              project: parsed.project,
              location: parsed.location,
              body: { email: parsed.email, provisioningConfig: parsed.provisioningConfig },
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
