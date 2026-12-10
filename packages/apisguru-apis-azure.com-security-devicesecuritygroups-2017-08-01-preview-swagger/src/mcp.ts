import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the device security groups provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-security-devicesecuritygroups-2017-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH = "/{resourceId}/providers/Microsoft.Security/deviceSecurityGroups";
const GROUP_PATH = "/{resourceId}/providers/Microsoft.Security/deviceSecurityGroups/{deviceSecurityGroupName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API version for the operation, e.g. 2017-08-01-preview");

const resourceIdSchema = z
  .string()
  .min(1)
  .describe(
    "The identifier of the resource, e.g. subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.Devices/iotHubs/{iotHub}"
  );

const deviceSecurityGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the security group. The name is case insensitive.");

const customAlertRuleBase = {
  description: z.string().optional(),
  displayName: z.string().optional(),
  isEnabled: z.boolean(),
  ruleType: z.string().min(1),
};

const allowlistRuleSchema = z
  .object({
    ...customAlertRuleBase,
    valueType: z.enum(["IpCidr", "String"]).optional(),
    allowlistValues: z.array(z.string()),
  })
  .strict();

const denylistRuleSchema = z
  .object({
    ...customAlertRuleBase,
    valueType: z.enum(["IpCidr", "String"]).optional(),
    denylistValues: z.array(z.string()),
  })
  .strict();

const thresholdRuleSchema = z
  .object({
    ...customAlertRuleBase,
    maxThreshold: z.number().int(),
    minThreshold: z.number().int(),
  })
  .strict();

const timeWindowRuleSchema = z
  .object({
    ...customAlertRuleBase,
    maxThreshold: z.number().int(),
    minThreshold: z.number().int(),
    timeWindowSize: z.string().min(1),
  })
  .strict();

const deviceSecurityGroupSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        allowlistRules: z.array(allowlistRuleSchema).optional(),
        denylistRules: z.array(denylistRuleSchema).optional(),
        thresholdRules: z.array(thresholdRuleSchema).optional(),
        timeWindowRules: z.array(timeWindowRuleSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z
  .object({
    resourceId: resourceIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupSchema = z
  .object({
    resourceId: resourceIdSchema,
    deviceSecurityGroupName: deviceSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    resourceId: resourceIdSchema,
    deviceSecurityGroupName: deviceSecurityGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: deviceSecurityGroupSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      description: `Gets the list of device security groups for the specified IoT hub resource from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "DeviceSecurityGroups_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DeviceSecurityGroupList> =>
          client.deviceSecurityGroupsList({
            resourceId: parsed.resourceId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "device_security_groups_get",
      description: `Gets the device security group for the specified IoT hub resource from GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "DeviceSecurityGroups_Get",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<DeviceSecurityGroup> =>
          client.deviceSecurityGroupsGet({
            resourceId: parsed.resourceId,
            deviceSecurityGroupName: parsed.deviceSecurityGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "device_security_groups_create_or_update",
      description: `Creates or updates the device security group on a specified IoT hub resource from PUT ${GROUP_PATH}.`,
      method: "PUT",
      path: GROUP_PATH,
      operationId: "DeviceSecurityGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<DeviceSecurityGroup> =>
          client.deviceSecurityGroupsCreateOrUpdate({
            resourceId: parsed.resourceId,
            deviceSecurityGroupName: parsed.deviceSecurityGroupName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "device_security_groups_delete",
      description: `Deletes the security group from DELETE ${GROUP_PATH}.`,
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "DeviceSecurityGroups_Delete",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<undefined> =>
          client.deviceSecurityGroupsDelete({
            resourceId: parsed.resourceId,
            deviceSecurityGroupName: parsed.deviceSecurityGroupName,
            apiVersion: parsed.apiVersion,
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
