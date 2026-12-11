/**
 * Semantic MCP server for the Bare Metal Solution API.
 *
 * One MCP tool is generated per endpoint table row: the Zod input schema is
 * derived from the row's path placeholders, query parameters and request body
 * flag, and every handler executes the matching SDK call.
 */

import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINTS, pathParams, toolName, type EndpointRow } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-baremetalsolution-v2-openapi";
const SERVER_VERSION = "0.0.1";

/**
 * Readable tool names per operationId. Operations sharing a method and path
 * (for example `GET /v2/{name}`) would otherwise collide, so every row is
 * mapped explicitly and the collision suffix is only a fallback.
 */
const TOOL_NAMES: Readonly<Record<string, string>> = {
  "baremetalsolution.projects.locations.instances.detachLun": "instances_detach_lun",
  "baremetalsolution.projects.locations.networks.listNetworkUsage": "networks_list_network_usage",
  "baremetalsolution.projects.locations.volumes.snapshots.delete": "volume_snapshots_delete",
  "baremetalsolution.projects.locations.volumes.snapshots.get": "volume_snapshots_get",
  "baremetalsolution.projects.locations.volumes.patch": "volumes_patch",
  "baremetalsolution.projects.locations.list": "locations_list",
  "baremetalsolution.projects.locations.instances.disableInteractiveSerialConsole":
    "instances_disable_interactive_serial_console",
  "baremetalsolution.projects.locations.instances.enableInteractiveSerialConsole":
    "instances_enable_interactive_serial_console",
  "baremetalsolution.projects.locations.volumes.luns.evict": "luns_evict",
  "baremetalsolution.projects.locations.instances.loadAuthInfo": "instances_load_auth_info",
  "baremetalsolution.projects.locations.volumes.rename": "volumes_rename",
  "baremetalsolution.projects.locations.instances.reset": "instances_reset",
  "baremetalsolution.projects.locations.instances.start": "instances_start",
  "baremetalsolution.projects.locations.instances.stop": "instances_stop",
  "baremetalsolution.projects.locations.instances.list": "instances_list",
  "baremetalsolution.projects.locations.volumes.luns.list": "luns_list",
  "baremetalsolution.projects.locations.networks.list": "networks_list",
  "baremetalsolution.projects.locations.nfsShares.list": "nfs_shares_list",
  "baremetalsolution.projects.locations.nfsShares.create": "nfs_shares_create",
  "baremetalsolution.projects.locations.osImages.list": "os_images_list",
  "baremetalsolution.projects.locations.provisioningConfigs.create": "provisioning_configs_create",
  "baremetalsolution.projects.locations.provisioningConfigs.submit": "provisioning_configs_submit",
  "baremetalsolution.projects.locations.provisioningQuotas.list": "provisioning_quotas_list",
  "baremetalsolution.projects.locations.volumes.snapshots.list": "volume_snapshots_list",
  "baremetalsolution.projects.locations.volumes.snapshots.create": "volume_snapshots_create",
  "baremetalsolution.projects.locations.sshKeys.list": "ssh_keys_list",
  "baremetalsolution.projects.locations.sshKeys.create": "ssh_keys_create",
  "baremetalsolution.projects.locations.volumes.list": "volumes_list",
  "baremetalsolution.projects.locations.volumes.snapshots.restoreVolumeSnapshot":
    "volume_snapshots_restore",
  "baremetalsolution.projects.locations.volumes.resize": "volumes_resize",
};

function uniqueName(row: EndpointRow, used: Set<string>): string {
  const base = TOOL_NAMES[row.operationId] ?? toolName(row.operationId);
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let suffix = 2;
  while (used.has(`${base}_${suffix}`)) {
    suffix += 1;
  }
  const name = `${base}_${suffix}`;
  used.add(name);
  return name;
}

function paramDescription(name: string): string {
  switch (name) {
    case "name":
      return "Required. Resource name, e.g. projects/{project}/locations/{location}/volumes/{volume}";
    case "parent":
      return "Required. Parent value, e.g. projects/{project}/locations/{location}";
    case "location":
      return "Required. Project and location, e.g. projects/{project}/locations/{location}";
    case "instance":
      return "Required. Name of the instance.";
    case "volume":
      return "Required. Name of the volume.";
    case "volumeSnapshot":
      return "Required. Name of the snapshot used to restore its parent volume.";
    default:
      return `Required. Value of the ${name} path parameter.`;
  }
}

function queryField(name: string): z.ZodTypeAny {
  switch (name) {
    case "pageSize":
      return z.number().int().positive().optional().describe("Maximum number of results to return.");
    case "pageToken":
      return z.string().optional().describe("Page token from a previous response.");
    case "filter":
      return z.string().optional().describe("Filter expression, e.g. displayName=tokyo");
    case "updateMask":
      return z.string().optional().describe("Comma separated fields to update.");
    case "email":
      return z.string().optional().describe("Optional email for the provisioning config confirmation.");
    case "sshKeyId":
      return z.string().optional().describe("Required. Id of the SSH key, matching [a-zA-Z0-9@.\\-_]{1,64}");
    default:
      return z.string().optional().describe(`Query parameter ${name}.`);
  }
}

/** Build the strict Zod input schema of one endpoint row. */
export function schemaFor(row: EndpointRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(row.path)) {
    shape[name] = z.string().min(1).describe(paramDescription(name));
  }
  for (const name of row.query) {
    shape[name] = queryField(name);
  }
  if (row.body) {
    shape["body"] = z
      .record(z.string(), z.unknown())
      .optional()
      .describe("JSON request body of the operation.");
  }
  shape["signal"] = z.never().optional().describe("Not accepted: abort signals are not transportable.");
  const base = z.object(shape).strict();
  return shape["signal"] === undefined ? base : base.omit({ signal: true });
}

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const used = new Set<string>();
  return ENDPOINTS.map((row): McpTool => {
    const schema = schemaFor(row);
    const name = uniqueName(row, used);
    return {
      name,
      description: `${row.summary} (${row.method} ${row.path})`,
      method: row.method,
      path: row.path,
      operationId: row.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(`Invalid input for ${name}: ${parsed.error.message}`));
        }
        const values = parsed.data as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const key of pathParamsOf(row.path)) {
          const value = values[key];
          pathParams[key] = typeof value === "string" ? value : String(value ?? "");
        }
        const query: Record<string, string | number | boolean> = {};
        for (const key of row.query) {
          const value = values[key];
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            query[key] = value;
          }
        }
        try {
          const data = await client.call(row.method, row.path, {
            pathParams,
            query,
            body: values["body"],
          });
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

function pathParamsOf(path: string): string[] {
  return pathParams(path);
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
