import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessTokensResponse,
  type ClientOptions,
  type DeviceListResponse,
  type DeviceResponse,
  type RemoteConnectUserDeviceResponse,
  type UserResponse,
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

/** Semantic MCP server exposing every operation of the STF API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openstf.io-2.3.0-swagger";
const SERVER_VERSION = "2.3.0";

const serialSchema = z
  .string()
  .min(1)
  .describe("Device serial identifying a single device, e.g. 0123456789ABCDEF");

const fieldsSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Comma separated list of fields; only listed fields are returned");

const listSchema = z.object({ fields: fieldsSchema }).strict();

const serialOnlySchema = z.object({ serial: serialSchema }).strict();

const serialWithFieldsSchema = z.object({ serial: serialSchema, fields: fieldsSchema }).strict();

const emptySchema = z.object({}).strict();

const addUserDeviceSchema = z
  .object({
    serial: serialSchema,
    timeout: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Device timeout in ms; idle devices are disconnected after this period"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_devices",
      description:
        "List every STF device, including disconnected and offline ones, from GET /devices.",
      method: "GET",
      path: "/devices",
      operationId: "getDevices",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DeviceListResponse> =>
          client.getDevices({ fields: parsed.fields })
        ),
    },
    {
      name: "get_device_by_serial",
      description: "Return information about a single device from GET /devices/{serial}.",
      method: "GET",
      path: "/devices/{serial}",
      operationId: "getDeviceBySerial",
      inputSchema: serialWithFieldsSchema,
      handler: (input) =>
        run(serialWithFieldsSchema, input, async (parsed): Promise<DeviceResponse> =>
          client.getDeviceBySerial(parsed.serial, { fields: parsed.fields })
        ),
    },
    {
      name: "get_user",
      description: "Return the profile of the current authorized user from GET /user.",
      method: "GET",
      path: "/user",
      operationId: "getUser",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<UserResponse> => client.getUser()),
    },
    {
      name: "get_user_access_tokens",
      description: "List the titles of all valid access tokens from GET /user/accessTokens.",
      method: "GET",
      path: "/user/accessTokens",
      operationId: "getUserAccessTokens",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<AccessTokensResponse> => client.getUserAccessTokens()),
    },
    {
      name: "get_user_devices",
      description: "List devices owned by the current authorized user from GET /user/devices.",
      method: "GET",
      path: "/user/devices",
      operationId: "getUserDevices",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DeviceListResponse> =>
          client.getUserDevices({ fields: parsed.fields })
        ),
    },
    {
      name: "add_user_device",
      description: "Request a new device for the current user via POST /user/devices.",
      method: "POST",
      path: "/user/devices",
      operationId: "addUserDevice",
      inputSchema: addUserDeviceSchema,
      handler: (input) =>
        run(addUserDeviceSchema, input, async (parsed): Promise<unknown> =>
          client.addUserDevice({ serial: parsed.serial, timeout: parsed.timeout })
        ),
    },
    {
      name: "delete_user_device_by_serial",
      description: "Release a device held by the current user via DELETE /user/devices/{serial}.",
      method: "DELETE",
      path: "/user/devices/{serial}",
      operationId: "deleteUserDeviceBySerial",
      inputSchema: serialOnlySchema,
      handler: (input) =>
        run(serialOnlySchema, input, async (parsed): Promise<unknown> =>
          client.deleteUserDeviceBySerial(parsed.serial)
        ),
    },
    {
      name: "get_user_device_by_serial",
      description:
        "Return information about a device owned by the user from GET /user/devices/{serial}.",
      method: "GET",
      path: "/user/devices/{serial}",
      operationId: "getUserDeviceBySerial",
      inputSchema: serialWithFieldsSchema,
      handler: (input) =>
        run(serialWithFieldsSchema, input, async (parsed): Promise<DeviceResponse> =>
          client.getUserDeviceBySerial(parsed.serial, { fields: parsed.fields })
        ),
    },
    {
      name: "remote_disconnect_user_device_by_serial",
      description:
        "Disconnect a remote device session via DELETE /user/devices/{serial}/remoteConnect.",
      method: "DELETE",
      path: "/user/devices/{serial}/remoteConnect",
      operationId: "remoteDisconnectUserDeviceBySerial",
      inputSchema: serialOnlySchema,
      handler: (input) =>
        run(serialOnlySchema, input, async (parsed): Promise<unknown> =>
          client.remoteDisconnectUserDeviceBySerial(parsed.serial)
        ),
    },
    {
      name: "remote_connect_user_device_by_serial",
      description:
        "Connect a device remotely via POST /user/devices/{serial}/remoteConnect, returning the remote connect URL.",
      method: "POST",
      path: "/user/devices/{serial}/remoteConnect",
      operationId: "remoteConnectUserDeviceBySerial",
      inputSchema: serialOnlySchema,
      handler: (input) =>
        run(serialOnlySchema, input, async (parsed): Promise<RemoteConnectUserDeviceResponse> =>
          client.remoteConnectUserDeviceBySerial(parsed.serial)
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
