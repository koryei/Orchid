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

/** Semantic MCP server exposing every operation of the IoTVAS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-firmalyzer.com-iotvas-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const firmwareHash = z
  .string()
  .min(16)
  .max(128)
  .regex(/^[A-Fa-f0-9]+$/, "SHA2 hex digest expected")
  .describe("SHA2 hash of device firmware");

const firmwareSchema = z.object({ firmware_hash: firmwareHash }).strict();

const featureField = z.string().describe("Optional device feature banner or identifier");

const deviceFeaturesSchema = z
  .object({
    ftp_banner: featureField.optional(),
    hostname: featureField.optional(),
    http_response: featureField.optional(),
    https_response: featureField.optional(),
    nic_mac: featureField.optional(),
    snmp_sysdescr: featureField.optional(),
    snmp_sysoid: featureField.optional(),
    telnet_banner: featureField.optional(),
    upnp_response: featureField.optional(),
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

interface FirmwareToolSpec {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly call: (client: OrchidClient, hash: string) => Promise<unknown>;
}

const FIRMWARE_TOOLS: readonly FirmwareToolSpec[] = [
  {
    name: "get_accounts",
    description:
      "Get default OS accounts and password hashes discovered in a device firmware image.",
    path: "/firmware/{firmware_hash}/accounts",
    operationId: "get_accounts",
    call: (client, hash) => client.getAccounts(hash),
  },
  {
    name: "get_config_issues",
    description: "Get default OS configuration issues of a device firmware.",
    path: "/firmware/{firmware_hash}/config-issues",
    operationId: "get_config_issues",
    call: (client, hash) => client.getConfigIssues(hash),
  },
  {
    name: "get_expired_certs",
    description: "Get expired digital certificates embedded in a device firmware.",
    path: "/firmware/{firmware_hash}/expired-certs",
    operationId: "get_expired_certs",
    call: (client, hash) => client.getExpiredCerts(hash),
  },
  {
    name: "get_private_keys",
    description: "Get private crypto keys embedded in a device firmware.",
    path: "/firmware/{firmware_hash}/private-keys",
    operationId: "get_private_keys",
    call: (client, hash) => client.getPrivateKeys(hash),
  },
  {
    name: "get_risk",
    description: "Get IoT device firmware risk analysis, including vulnerable components.",
    path: "/firmware/{firmware_hash}/risk",
    operationId: "get_risk",
    call: (client, hash) => client.getRisk(hash),
  },
  {
    name: "get_weak_certs",
    description:
      "Get certificates with weak fingerprinting algorithms embedded in a device firmware.",
    path: "/firmware/{firmware_hash}/weak-certs",
    operationId: "get_weak_certs",
    call: (client, hash) => client.getWeakCerts(hash),
  },
  {
    name: "get_weak_keys",
    description: "Get weak crypto keys with short key length from a device firmware.",
    path: "/firmware/{firmware_hash}/weak-keys",
    operationId: "get_weak_keys",
    call: (client, hash) => client.getWeakKeys(hash),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const detect: McpTool = {
    name: "detect_device",
    description:
      "Detect IoT device maker, model and firmware from service banners and MAC address.",
    method: "POST",
    path: "/device/detect",
    operationId: "detect_device",
    inputSchema: deviceFeaturesSchema,
    handler: (input) =>
      run(deviceFeaturesSchema, input, (parsed) => client.detectDevice(parsed)),
  };
  const firmwareTools: McpTool[] = FIRMWARE_TOOLS.map((spec) => ({
    name: spec.name,
    description: spec.description,
    method: "GET",
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: firmwareSchema,
    handler: (input: unknown) =>
      run(firmwareSchema, input, (parsed) => spec.call(client, parsed.firmware_hash)),
  }));
  return [detect, ...firmwareTools];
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
