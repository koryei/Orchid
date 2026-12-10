import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DeviceSecurityGroup,
  type DeviceSecurityGroupList,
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

/** Semantic MCP server exposing every operation of the device security groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-devicesecuritygroups-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const resourceId = z
  .string()
  .min(1)
  .describe(
    "The identifier of the IoT Hub resource, e.g. subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.Devices/iotHubs/{hub}"
  );
const deviceSecurityGroupName = z
  .string()
  .min(1)
  .describe("The name of the device security group (case insensitive)");

const listSchema = z.object({ resourceId }).strict();
const itemSchema = z.object({ resourceId, deviceSecurityGroupName }).strict();

const customRuleBase = {
  description: z.string().optional(),
  displayName: z.string().optional(),
  isEnabled: z.boolean(),
  ruleType: z.string().min(1),
};

const allowlistRule = z
  .object({
    ...customRuleBase,
    allowlistValues: z.array(z.string()),
    ruleType: z.enum(["ConnectionToIpNotAllowed", "LocalUserNotAllowed", "ProcessNotAllowed"]),
    valueType: z.enum(["IpCidr", "String"]).optional(),
  })
  .strict();

const denylistRule = z
  .object({
    ...customRuleBase,
    denylistValues: z.array(z.string()),
    valueType: z.enum(["IpCidr", "String"]).optional(),
  })
  .strict();

const thresholdRule = z
  .object({
    ...customRuleBase,
    maxThreshold: z.number().int(),
    minThreshold: z.number().int(),
  })
  .strict();

const timeWindowRule = z
  .object({
    ...customRuleBase,
    maxThreshold: z.number().int(),
    minThreshold: z.number().int(),
    timeWindowSize: z.string().min(1).describe("The time window size in ISO 8601 duration format"),
  })
  .strict();

const deviceSecurityGroup = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        allowlistRules: z.array(allowlistRule).optional(),
        denylistRules: z.array(denylistRule).optional(),
        thresholdRules: z.array(thresholdRule).optional(),
        timeWindowRules: z.array(timeWindowRule).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const createSchema = z.object({ resourceId, deviceSecurityGroupName, body: deviceSecurityGroup }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "device_security_groups_list",
      description: "List the device security groups of the specified IoT Hub resource.",
      method: "GET",
      path: "/{resourceId}/providers/Microsoft.Security/deviceSecurityGroups",
      operationId: "DeviceSecurityGroups_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<DeviceSecurityGroupList> => client.listDeviceSecurityGroups(parsed.resourceId)
        ),
    },
    {
      name: "device_security_groups_delete",
      description: "Delete the device security group of the specified IoT Hub resource.",
      method: "DELETE",
      path: "/{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}",
      operationId: "DeviceSecurityGroups_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<void> => {
          await client.deleteDeviceSecurityGroup(parsed.resourceId, parsed.deviceSecurityGroupName);
        }),
    },
    {
      name: "device_security_groups_get",
      description: "Get the device security group of the specified IoT Hub resource.",
      method: "GET",
      path: "/{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}",
      operationId: "DeviceSecurityGroups_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(
          itemSchema,
          input,
          async (parsed): Promise<DeviceSecurityGroup> =>
            client.getDeviceSecurityGroup(parsed.resourceId, parsed.deviceSecurityGroupName)
        ),
    },
    {
      name: "device_security_groups_create_or_update",
      description: "Create or update the device security group on the specified IoT Hub resource.",
      method: "PUT",
      path: "/{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}",
      operationId: "DeviceSecurityGroups_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(
          createSchema,
          input,
          async (parsed): Promise<DeviceSecurityGroup> =>
            client.createOrUpdateDeviceSecurityGroup(
              parsed.resourceId,
              parsed.deviceSecurityGroupName,
              parsed.body as DeviceSecurityGroup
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
