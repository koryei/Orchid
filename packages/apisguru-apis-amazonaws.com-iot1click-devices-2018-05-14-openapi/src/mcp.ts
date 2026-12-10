import { z } from "zod";
import {
  ApiError,
  Iot1ClickDevicesClient,
  type ClientOptions,
  type ClaimDevicesByClaimCodeResponse,
  type DescribeDeviceResponse,
  type DeviceEvent,
  type DeviceMethod,
  type FinalizeDeviceClaimResponse,
  type GetDeviceMethodsResponse,
  type InitiateDeviceClaimResponse,
  type InvokeDeviceMethodResponse,
  type ListDeviceEventsResponse,
  type ListDevicesResponse,
  type ListTagsForResourceResponse,
  type UnclaimDeviceResponse,
  type UpdateDeviceStateResponse,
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

/** Semantic MCP server exposing every operation of the IoT 1-Click Devices API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-iot1click-devices-2018-05-14-openapi";
const SERVER_VERSION = "2018-05-14";

const deviceId = z.string().min(1).describe("The unique identifier of the device.");
const resourceArn = z.string().min(1).describe("The ARN of the resource.");
const tags = z.record(z.string()).describe("Key/value pairs defining the resource tags.");
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(250)
  .optional()
  .describe("Maximum number of results per request (default 100).");
const nextToken = z.string().min(1).optional().describe("Token to retrieve the next page of results.");

const claimDevicesByClaimCodeSchema = z
  .object({
    claimCode: z
      .string()
      .min(12)
      .max(40)
      .describe('The claim code, starting with "C-", as provided by the device manufacturer.'),
  })
  .strict();

const describeDeviceSchema = z.object({ deviceId }).strict();

const finalizeDeviceClaimSchema = z.object({ deviceId, tags: tags.optional() }).strict();

const getDeviceMethodsSchema = z.object({ deviceId }).strict();

const deviceMethodSchema = z
  .object({
    DeviceType: z.string().min(1).optional().describe('The type of the device, such as "button".'),
    MethodName: z.string().min(1).optional().describe("The name of the method applicable to the deviceType."),
  })
  .strict();

const invokeDeviceMethodSchema = z
  .object({
    deviceId,
    deviceMethod: deviceMethodSchema.optional().describe("The device method to invoke."),
    deviceMethodParameters: z
      .string()
      .optional()
      .describe("A JSON encoded string containing the device method request parameters."),
  })
  .strict();

const initiateDeviceClaimSchema = z.object({ deviceId }).strict();

const listDeviceEventsSchema = z
  .object({
    deviceId,
    fromTimeStamp: z
      .string()
      .datetime({ offset: true })
      .describe("Start date for the device event query, ISO 8601 (for example 2018-03-28T15:45:12.880Z)."),
    toTimeStamp: z
      .string()
      .datetime({ offset: true })
      .describe("End date for the device event query, ISO 8601 (for example 2018-03-28T15:45:12.880Z)."),
    maxResults,
    nextToken,
  })
  .strict();

const listDevicesSchema = z
  .object({
    deviceType: z.string().min(1).optional().describe('The type of the device, such as "button".'),
    maxResults,
    nextToken,
  })
  .strict();

const listTagsForResourceSchema = z.object({ resourceArn }).strict();

const tagResourceSchema = z.object({ resourceArn, tags }).strict();

const unclaimDeviceSchema = z.object({ deviceId }).strict();

const untagResourceSchema = z
  .object({
    resourceArn,
    tagKeys: z.array(z.string().min(1)).min(1).describe('Tag keys to delete, for example ["key1","key2"].'),
  })
  .strict();

const updateDeviceStateSchema = z
  .object({
    deviceId,
    enabled: z.boolean().optional().describe("If true the device is enabled, if false it is disabled."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: Iot1ClickDevicesClient): readonly McpTool[] {
  return [
    {
      name: "claim_devices_by_claim_code",
      description:
        "Adds device(s) to your account if and only if you received a claim code with the device(s).",
      method: "PUT",
      path: "/claims/{claimCode}",
      operationId: "ClaimDevicesByClaimCode",
      inputSchema: claimDevicesByClaimCodeSchema,
      handler: (input) =>
        run(
          claimDevicesByClaimCodeSchema,
          input,
          async (parsed): Promise<ClaimDevicesByClaimCodeResponse> =>
            client.claimDevicesByClaimCode({ claimCode: parsed.claimCode })
        ),
    },
    {
      name: "describe_device",
      description: "Given a device ID, returns a DescribeDeviceResponse object describing the device.",
      method: "GET",
      path: "/devices/{deviceId}",
      operationId: "DescribeDevice",
      inputSchema: describeDeviceSchema,
      handler: (input) =>
        run(
          describeDeviceSchema,
          input,
          async (parsed): Promise<DescribeDeviceResponse> => client.describeDevice({ deviceId: parsed.deviceId })
        ),
    },
    {
      name: "finalize_device_claim",
      description: "Given a device ID, finalizes the claim request for the associated device.",
      method: "PUT",
      path: "/devices/{deviceId}/finalize-claim",
      operationId: "FinalizeDeviceClaim",
      inputSchema: finalizeDeviceClaimSchema,
      handler: (input) =>
        run(
          finalizeDeviceClaimSchema,
          input,
          async (parsed): Promise<FinalizeDeviceClaimResponse> =>
            client.finalizeDeviceClaim({ deviceId: parsed.deviceId, tags: parsed.tags })
        ),
    },
    {
      name: "get_device_methods",
      description: "Given a device ID, returns the invokable methods associated with the device.",
      method: "GET",
      path: "/devices/{deviceId}/methods",
      operationId: "GetDeviceMethods",
      inputSchema: getDeviceMethodsSchema,
      handler: (input) =>
        run(
          getDeviceMethodsSchema,
          input,
          async (parsed): Promise<GetDeviceMethodsResponse> =>
            client.getDeviceMethods({ deviceId: parsed.deviceId })
        ),
    },
    {
      name: "invoke_device_method",
      description: "Given a device ID, issues a request to invoke a named device method (with possible parameters).",
      method: "POST",
      path: "/devices/{deviceId}/methods",
      operationId: "InvokeDeviceMethod",
      inputSchema: invokeDeviceMethodSchema,
      handler: (input) =>
        run(
          invokeDeviceMethodSchema,
          input,
          async (parsed): Promise<InvokeDeviceMethodResponse> =>
            client.invokeDeviceMethod({
              deviceId: parsed.deviceId,
              deviceMethod: parsed.deviceMethod as DeviceMethod | undefined,
              deviceMethodParameters: parsed.deviceMethodParameters,
            })
        ),
    },
    {
      name: "initiate_device_claim",
      description: "Given a device ID, initiates a claim request for the associated device.",
      method: "PUT",
      path: "/devices/{deviceId}/initiate-claim",
      operationId: "InitiateDeviceClaim",
      inputSchema: initiateDeviceClaimSchema,
      handler: (input) =>
        run(
          initiateDeviceClaimSchema,
          input,
          async (parsed): Promise<InitiateDeviceClaimResponse> =>
            client.initiateDeviceClaim({ deviceId: parsed.deviceId })
        ),
    },
    {
      name: "list_device_events",
      description: "Using a device ID, returns the events associated with the device within a time range.",
      method: "GET",
      path: "/devices/{deviceId}/events#fromTimeStamp&toTimeStamp",
      operationId: "ListDeviceEvents",
      inputSchema: listDeviceEventsSchema,
      handler: (input) =>
        run(
          listDeviceEventsSchema,
          input,
          async (parsed): Promise<ListDeviceEventsResponse> =>
            client.listDeviceEvents({
              deviceId: parsed.deviceId,
              fromTimeStamp: parsed.fromTimeStamp,
              toTimeStamp: parsed.toTimeStamp,
              maxResults: parsed.maxResults,
              nextToken: parsed.nextToken,
            })
        ),
    },
    {
      name: "list_devices",
      description: "Lists the 1-Click compatible devices associated with your AWS account.",
      method: "GET",
      path: "/devices",
      operationId: "ListDevices",
      inputSchema: listDevicesSchema,
      handler: (input) =>
        run(
          listDevicesSchema,
          input,
          async (parsed): Promise<ListDevicesResponse> =>
            client.listDevices({
              deviceType: parsed.deviceType,
              maxResults: parsed.maxResults,
              nextToken: parsed.nextToken,
            })
        ),
    },
    {
      name: "list_tags_for_resource",
      description: "Lists the tags associated with the specified resource ARN.",
      method: "GET",
      path: "/tags/{resource-arn}",
      operationId: "ListTagsForResource",
      inputSchema: listTagsForResourceSchema,
      handler: (input) =>
        run(
          listTagsForResourceSchema,
          input,
          async (parsed): Promise<ListTagsForResourceResponse> =>
            client.listTagsForResource({ resourceArn: parsed.resourceArn })
        ),
    },
    {
      name: "tag_resource",
      description: "Adds or updates the tags associated with the resource ARN.",
      method: "POST",
      path: "/tags/{resource-arn}",
      operationId: "TagResource",
      inputSchema: tagResourceSchema,
      handler: (input) =>
        run(tagResourceSchema, input, async (parsed): Promise<void> => {
          await client.tagResource({ resourceArn: parsed.resourceArn, tags: parsed.tags });
        }),
    },
    {
      name: "unclaim_device",
      description: "Disassociates a device from your AWS account using its device ID.",
      method: "PUT",
      path: "/devices/{deviceId}/unclaim",
      operationId: "UnclaimDevice",
      inputSchema: unclaimDeviceSchema,
      handler: (input) =>
        run(
          unclaimDeviceSchema,
          input,
          async (parsed): Promise<UnclaimDeviceResponse> => client.unclaimDevice({ deviceId: parsed.deviceId })
        ),
    },
    {
      name: "untag_resource",
      description: "Using tag keys, deletes the tags (key/value pairs) associated with the resource ARN.",
      method: "DELETE",
      path: "/tags/{resource-arn}#tagKeys",
      operationId: "UntagResource",
      inputSchema: untagResourceSchema,
      handler: (input) =>
        run(untagResourceSchema, input, async (parsed): Promise<void> => {
          await client.untagResource({ resourceArn: parsed.resourceArn, tagKeys: parsed.tagKeys });
        }),
    },
    {
      name: "update_device_state",
      description: "Using a Boolean value, enables or disables the device given a device ID.",
      method: "PUT",
      path: "/devices/{deviceId}/state",
      operationId: "UpdateDeviceState",
      inputSchema: updateDeviceStateSchema,
      handler: (input) =>
        run(
          updateDeviceStateSchema,
          input,
          async (parsed): Promise<UpdateDeviceStateResponse> =>
            client.updateDeviceState({ deviceId: parsed.deviceId, enabled: parsed.enabled })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: Iot1ClickDevicesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new Iot1ClickDevicesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new Iot1ClickDevicesClient());

export type { ClientOptions, DeviceEvent, DeviceMethod };
