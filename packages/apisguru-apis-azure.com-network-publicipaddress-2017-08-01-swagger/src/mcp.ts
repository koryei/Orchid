import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PublicIPAddress,
  type PublicIPAddressListResult,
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

/** Semantic MCP server exposing every operation of the Public IP Addresses API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2017-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const RG_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const IP_BASE = `${RG_BASE}/{publicIpAddressName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group holding the public IP address.");

const publicIpAddressNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the public IP address.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-08-01).");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced resources.");

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ipSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ipGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const dnsSettingsSchema = z
  .object({
    domainNameLabel: z.string().optional(),
    fqdn: z.string().optional(),
    reverseFqdn: z.string().optional(),
  })
  .strict();

const propertiesSchema = z
  .object({
    dnsSettings: dnsSettingsSchema.optional(),
    idleTimeoutInMinutes: z.number().int().optional(),
    ipAddress: z.string().optional(),
    ipConfiguration: z.object({ id: z.string().optional() }).strict().optional(),
    provisioningState: z.string().optional(),
    publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
    publicIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
    resourceGuid: z.string().optional(),
  })
  .strict();

const publicIPAddressSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: propertiesSchema.optional(),
    sku: z.object({ name: z.enum(["Basic", "Standard"]).optional() }).strict().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    zones: z.array(z.string()).optional(),
  })
  .strict();

const ipWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    body: publicIPAddressSchema,
    apiVersion: apiVersionSchema,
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

function ipPath(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  publicIpAddressName: string;
}): { subscriptionId: string; resourceGroupName: string; publicIpAddressName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    publicIpAddressName: parsed.publicIpAddressName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "public_ip_addresses_list_all",
      description: "Gets all the public IP addresses in a subscription.",
      method: "GET",
      path: SUB_BASE,
      operationId: "PublicIPAddresses_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.publicIPAddressesListAll(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "public_ip_addresses_list",
      description: "Gets all public IP addresses in a resource group.",
      method: "GET",
      path: RG_BASE,
      operationId: "PublicIPAddresses_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.publicIPAddressesList(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "public_ip_addresses_delete",
      description: "Deletes the specified public IP address (long running operation).",
      method: "DELETE",
      path: IP_BASE,
      operationId: "PublicIPAddresses_Delete",
      inputSchema: ipSchema,
      handler: (input) =>
        run(ipSchema, input, async (parsed): Promise<void> =>
          client.publicIPAddressesDelete(ipPath(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "public_ip_addresses_get",
      description: "Gets the specified public IP address in a specified resource group.",
      method: "GET",
      path: IP_BASE,
      operationId: "PublicIPAddresses_Get",
      inputSchema: ipGetSchema,
      handler: (input) =>
        run(ipGetSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIPAddressesGet(ipPath(parsed), {
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "public_ip_addresses_create_or_update",
      description: "Creates or updates a static or dynamic public IP address (long running operation).",
      method: "PUT",
      path: IP_BASE,
      operationId: "PublicIPAddresses_CreateOrUpdate",
      inputSchema: ipWithBodySchema,
      handler: (input) =>
        run(ipWithBodySchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIPAddressesCreateOrUpdate(
            ipPath(parsed),
            parsed.body as PublicIPAddress,
            { apiVersion: parsed.apiVersion }
          )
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

export type { ClientOptions };
