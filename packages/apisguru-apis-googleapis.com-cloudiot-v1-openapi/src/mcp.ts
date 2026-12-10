import { z } from "zod";
import {
  ApiError,
  CloudIotClient,
  type ClientOptions,
  type JsonObject,
  type StandardParams,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Cloud IoT API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudiot-v1-openapi";
const SERVER_VERSION = "0.0.1";

type Parsed = Record<string, unknown>;

const standardShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback handler"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return an indented response"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for the caller"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const deviceName = z
  .string()
  .min(1)
  .describe("Device resource name, e.g. projects/p0/locations/us-central1/registries/registry0/devices/device0");

const registryParent = z
  .string()
  .min(1)
  .describe("Registry path, e.g. projects/example-project/locations/us-central1/registries/my-registry");

const projectParent = z
  .string()
  .min(1)
  .describe("Project and region path, e.g. projects/example-project/locations/us-central1");

const resourceName = z
  .string()
  .min(1)
  .describe("IAM resource name whose policy is accessed");

const jsonBody = z.record(z.string(), z.unknown()).optional().describe("Request body sent as JSON");

function asRecord(value: unknown): Parsed {
  return typeof value === "object" && value !== null ? (value as Parsed) : {};
}

function str(record: Parsed, key: string): string | undefined {
  const value = record[key];
  return typeof value === "string" ? value : undefined;
}

function num(record: Parsed, key: string): number | undefined {
  const value = record[key];
  return typeof value === "number" ? value : undefined;
}

function bool(record: Parsed, key: string): boolean | undefined {
  const value = record[key];
  return typeof value === "boolean" ? value : undefined;
}

function strList(record: Parsed, key: string): readonly string[] | undefined {
  const value = record[key];
  if (!Array.isArray(value)) return undefined;
  return value.filter((item): item is string => typeof item === "string");
}

function obj(record: Parsed, key: string): JsonObject | undefined {
  const value = record[key];
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as JsonObject) : undefined;
}

function required(record: Parsed, key: string): string {
  const value = str(record, key);
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing required parameter: ${key}`);
  }
  return value;
}

function standardParams(record: Parsed): StandardParams {
  const xgafv = str(record, "dollarXgafv");
  const alt = str(record, "alt");
  return {
    dollarXgafv: xgafv === "1" || xgafv === "2" ? xgafv : undefined,
    accessToken: str(record, "accessToken"),
    alt: alt === "json" || alt === "media" || alt === "proto" ? alt : undefined,
    callback: str(record, "callback"),
    fields: str(record, "fields"),
    key: str(record, "key"),
    oauthToken: str(record, "oauthToken"),
    prettyPrint: bool(record, "prettyPrint"),
    quotaUser: str(record, "quotaUser"),
    uploadProtocol: str(record, "uploadProtocol"),
    uploadType: str(record, "uploadType"),
  };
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

interface ToolBlueprint {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly execute: (client: CloudIotClient, input: Parsed) => Promise<unknown>;
}

const BLUEPRINTS: readonly ToolBlueprint[] = [
  {
    name: "devices_delete",
    description: "Deletes a device from GET /v1/{name} (DELETE).",
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "cloudiot.projects.locations.registries.devices.delete",
    inputSchema: z.object({ ...standardShape, name: deviceName }).strict(),
    execute: (client, input) => client.devicesDelete({ ...standardParams(input), name: required(input, "name") }),
  },
  {
    name: "devices_get",
    description: "Gets details about a device from GET /v1/{name}.",
    method: "GET",
    path: "/v1/{name}",
    operationId: "cloudiot.projects.locations.registries.devices.get",
    inputSchema: z
      .object({ ...standardShape, name: deviceName, fieldMask: z.string().min(1).optional().describe("Fields to return, snake_case") })
      .strict(),
    execute: (client, input) =>
      client.devicesGet({
        ...standardParams(input),
        name: required(input, "name"),
        fieldMask: str(input, "fieldMask"),
      }),
  },
  {
    name: "devices_patch",
    description: "Updates the mutable fields of a device via PATCH /v1/{name}.",
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "cloudiot.projects.locations.registries.devices.patch",
    inputSchema: z
      .object({
        ...standardShape,
        name: deviceName,
        updateMask: z.string().min(1).optional().describe("Comma separated fields to update"),
        body: jsonBody,
      })
      .strict(),
    execute: (client, input) =>
      client.devicesPatch({
        ...standardParams(input),
        name: required(input, "name"),
        updateMask: str(input, "updateMask"),
        body: obj(input, "body"),
      }),
  },
  {
    name: "config_versions_list",
    description: "Lists the last few device configuration versions (newest first).",
    method: "GET",
    path: "/v1/{name}/configVersions",
    operationId: "cloudiot.projects.locations.registries.devices.configVersions.list",
    inputSchema: z
      .object({
        ...standardShape,
        name: deviceName,
        numVersions: z.number().int().min(0).optional().describe("Number of versions to list (max 10)"),
      })
      .strict(),
    execute: (client, input) =>
      client.configVersionsList({
        ...standardParams(input),
        name: required(input, "name"),
        numVersions: num(input, "numVersions"),
      }),
  },
  {
    name: "states_list",
    description: "Lists the last few device states (newest first).",
    method: "GET",
    path: "/v1/{name}/states",
    operationId: "cloudiot.projects.locations.registries.devices.states.list",
    inputSchema: z
      .object({
        ...standardShape,
        name: deviceName,
        numStates: z.number().int().min(0).optional().describe("Number of states to list (max 10)"),
      })
      .strict(),
    execute: (client, input) =>
      client.statesList({
        ...standardParams(input),
        name: required(input, "name"),
        numStates: num(input, "numStates"),
      }),
  },
  {
    name: "modify_cloud_to_device_config",
    description: "Updates the device configuration that Cloud IoT Core sends to the device.",
    method: "POST",
    path: "/v1/{name}:modifyCloudToDeviceConfig",
    operationId: "cloudiot.projects.locations.registries.devices.modifyCloudToDeviceConfig",
    inputSchema: z.object({ ...standardShape, name: deviceName, body: jsonBody }).strict(),
    execute: (client, input) =>
      client.modifyCloudToDeviceConfig({
        ...standardParams(input),
        name: required(input, "name"),
        body: obj(input, "body"),
      }),
  },
  {
    name: "send_command_to_device",
    description: "Sends a command to a device subscribed to its MQTT command topic.",
    method: "POST",
    path: "/v1/{name}:sendCommandToDevice",
    operationId: "cloudiot.projects.locations.registries.devices.sendCommandToDevice",
    inputSchema: z.object({ ...standardShape, name: deviceName, body: jsonBody }).strict(),
    execute: (client, input) =>
      client.sendCommandToDevice({
        ...standardParams(input),
        name: required(input, "name"),
        body: obj(input, "body"),
      }),
  },
  {
    name: "devices_list",
    description: "Lists devices in a registry, optionally filtered by ids, gateway or field mask.",
    method: "GET",
    path: "/v1/{parent}/devices",
    operationId: "cloudiot.projects.locations.registries.groups.devices.list",
    inputSchema: z
      .object({
        ...standardShape,
        parent: registryParent,
        deviceIds: z.array(z.string().min(1)).optional().describe("Device string ids to include"),
        deviceNumIds: z.array(z.string().min(1)).optional().describe("Device numeric ids to include"),
        fieldMask: z.string().min(1).optional().describe("Fields to return, snake_case"),
        associationsDeviceId: z.string().min(1).optional().describe("Only gateways bound to this device"),
        associationsGatewayId: z.string().min(1).optional().describe("Only devices bound to this gateway"),
        gatewayType: z
          .enum(["GATEWAY_TYPE_UNSPECIFIED", "GATEWAY", "NON_GATEWAY"])
          .optional()
          .describe("Restrict to gateways or non-gateways"),
        pageSize: z.number().int().min(0).optional().describe("Maximum devices per page"),
        pageToken: z.string().min(1).optional().describe("Continuation token from a previous call"),
      })
      .strict(),
    execute: (client, input) =>
      client.devicesList({
        ...standardParams(input),
        parent: required(input, "parent"),
        deviceIds: strList(input, "deviceIds"),
        deviceNumIds: strList(input, "deviceNumIds"),
        fieldMask: str(input, "fieldMask"),
        associationsDeviceId: str(input, "associationsDeviceId"),
        associationsGatewayId: str(input, "associationsGatewayId"),
        gatewayType: str(input, "gatewayType") as "GATEWAY_TYPE_UNSPECIFIED" | "GATEWAY" | "NON_GATEWAY" | undefined,
        pageSize: num(input, "pageSize"),
        pageToken: str(input, "pageToken"),
      }),
  },
  {
    name: "devices_create",
    description: "Creates a device inside a device registry.",
    method: "POST",
    path: "/v1/{parent}/devices",
    operationId: "cloudiot.projects.locations.registries.devices.create",
    inputSchema: z.object({ ...standardShape, parent: registryParent, body: jsonBody }).strict(),
    execute: (client, input) =>
      client.devicesCreate({ ...standardParams(input), parent: required(input, "parent"), body: obj(input, "body") }),
  },
  {
    name: "registries_list",
    description: "Lists device registries under a project and region.",
    method: "GET",
    path: "/v1/{parent}/registries",
    operationId: "cloudiot.projects.locations.registries.list",
    inputSchema: z
      .object({
        ...standardShape,
        parent: projectParent,
        pageSize: z.number().int().min(0).optional().describe("Maximum registries per page"),
        pageToken: z.string().min(1).optional().describe("Continuation token from a previous call"),
      })
      .strict(),
    execute: (client, input) =>
      client.registriesList({
        ...standardParams(input),
        parent: required(input, "parent"),
        pageSize: num(input, "pageSize"),
        pageToken: str(input, "pageToken"),
      }),
  },
  {
    name: "registries_create",
    description: "Creates a device registry that contains devices.",
    method: "POST",
    path: "/v1/{parent}/registries",
    operationId: "cloudiot.projects.locations.registries.create",
    inputSchema: z.object({ ...standardShape, parent: projectParent, body: jsonBody }).strict(),
    execute: (client, input) =>
      client.registriesCreate({ ...standardParams(input), parent: required(input, "parent"), body: obj(input, "body") }),
  },
  {
    name: "bind_device_to_gateway",
    description: "Associates a device with a gateway in a registry.",
    method: "POST",
    path: "/v1/{parent}:bindDeviceToGateway",
    operationId: "cloudiot.projects.locations.registries.bindDeviceToGateway",
    inputSchema: z.object({ ...standardShape, parent: registryParent, body: jsonBody }).strict(),
    execute: (client, input) =>
      client.bindDeviceToGateway({
        ...standardParams(input),
        parent: required(input, "parent"),
        body: obj(input, "body"),
      }),
  },
  {
    name: "unbind_device_from_gateway",
    description: "Removes the association between a device and a gateway.",
    method: "POST",
    path: "/v1/{parent}:unbindDeviceFromGateway",
    operationId: "cloudiot.projects.locations.registries.unbindDeviceFromGateway",
    inputSchema: z.object({ ...standardShape, parent: registryParent, body: jsonBody }).strict(),
    execute: (client, input) =>
      client.unbindDeviceFromGateway({
        ...standardParams(input),
        parent: required(input, "parent"),
        body: obj(input, "body"),
      }),
  },
  {
    name: "get_iam_policy",
    description: "Gets the IAM access control policy for a resource.",
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "cloudiot.projects.locations.registries.groups.getIamPolicy",
    inputSchema: z.object({ ...standardShape, resource: resourceName, body: jsonBody }).strict(),
    execute: (client, input) =>
      client.getIamPolicy({ ...standardParams(input), resource: required(input, "resource"), body: obj(input, "body") }),
  },
  {
    name: "set_iam_policy",
    description: "Replaces the IAM policy on a resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "cloudiot.projects.locations.registries.groups.setIamPolicy",
    inputSchema: z.object({ ...standardShape, resource: resourceName, body: jsonBody }).strict(),
    execute: (client, input) =>
      client.setIamPolicy({ ...standardParams(input), resource: required(input, "resource"), body: obj(input, "body") }),
  },
  {
    name: "test_iam_permissions",
    description: "Returns the subset of requested permissions the caller holds on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "cloudiot.projects.locations.registries.groups.testIamPermissions",
    inputSchema: z.object({ ...standardShape, resource: resourceName, body: jsonBody }).strict(),
    execute: (client, input) =>
      client.testIamPermissions({
        ...standardParams(input),
        resource: required(input, "resource"),
        body: obj(input, "body"),
      }),
  },
];

async function run(client: CloudIotClient, blueprint: ToolBlueprint, input: unknown): Promise<McpToolResult> {
  const parsed = blueprint.inputSchema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input: ${detail}`));
  }
  try {
    return textResult(await blueprint.execute(client, asRecord(parsed.data)));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudIotClient): readonly McpTool[] {
  return BLUEPRINTS.map((blueprint) => ({
    name: blueprint.name,
    description: blueprint.description,
    method: blueprint.method,
    path: blueprint.path,
    operationId: blueprint.operationId,
    inputSchema: blueprint.inputSchema,
    handler: (input: unknown) => run(client, blueprint, input),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudIotClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudIotClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudIotClient());

export type { ClientOptions };
