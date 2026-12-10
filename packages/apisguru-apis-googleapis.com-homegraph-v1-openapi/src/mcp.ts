/**
 * Semantic MCP (Model Context Protocol) server surface for the HomeGraph API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link HomeGraphClient}.
 */
import { z } from "zod";
import { HomeGraphClient } from "./client";

/** A single MCP tool exposing one HomeGraph operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: HomeGraphClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: HomeGraphClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: HomeGraphClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const agentUserId = z.string().min(1).max(256).describe("Required. Third-party user ID.");
const requestId = z.string().max(256).optional().describe("Request ID used for debugging.");

/**
 * The query parameters shared by every HomeGraph operation
 * (`$.xgafv`, `access_token`, `alt`, `callback`, `fields`, `key`, `oauth_token`,
 * `prettyPrint`, `quotaUser`, `upload_protocol`, `uploadType`).
 */
const globalParams = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string for quota purposes."),
  upload_protocol: z.string().optional().describe('Upload protocol, e.g. "raw" or "multipart".'),
  uploadType: z.string().optional().describe('Legacy upload protocol, e.g. "media" or "multipart".'),
};

const globalParamsSchema = z.object(globalParams).strict();

const queryRequestSchema = z
  .object({
    agentUserId: z.string().min(1).describe("Required. Third-party user ID."),
    inputs: z
      .array(
        z
          .object({
            payload: z
              .object({
                devices: z
                  .array(z.object({ id: z.string().describe("Third-party device ID.") }).strict())
                  .describe("Third-party device IDs for which to get the device states."),
              })
              .strict()
              .optional()
              .describe("Payload containing third-party device IDs."),
          })
          .strict()
      )
      .min(1)
      .describe("Required. Inputs containing third-party device IDs for which to get the device states."),
    requestId,
  })
  .strict();

const reportStateAndNotificationRequestSchema = z
  .object({
    agentUserId: z.string().min(1).describe("Required. Third-party user ID."),
    eventId: z.string().optional().describe("Unique identifier per event (for example, a doorbell press)."),
    followUpToken: z.string().optional().describe("Deprecated follow-up token field."),
    payload: z
      .object({
        devices: z
          .object({
            notifications: z.record(z.string(), z.unknown()).optional().describe("Notifications metadata for devices."),
            states: z.record(z.string(), z.unknown()).optional().describe("States of devices to update."),
          })
          .strict()
          .optional()
          .describe("The devices for updating state and sending notifications."),
      })
      .strict()
      .optional()
      .describe("Required. State of devices to update and notification metadata for devices."),
    requestId,
  })
  .strict();

const requestSyncDevicesRequestSchema = z
  .object({
    agentUserId: z.string().min(1).describe("Required. Third-party user ID."),
    async: z
      .boolean()
      .optional()
      .describe("Optional. Queue the request and return immediately, enabling concurrent requests."),
  })
  .strict();

const syncRequestSchema = z
  .object({
    agentUserId: z.string().min(1).describe("Required. Third-party user ID."),
    requestId,
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "query_devices",
    description: "Gets the current states in Home Graph for the given set of the third-party user's devices.",
    method: "POST",
    path: "/v1/devices:query",
    inputSchema: z
      .object({
        body: queryRequestSchema,
        query: globalParamsSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.queryDevices(input.body, input.query),
  }),
  defineTool({
    name: "report_state_and_notification",
    description: "Reports device state and optionally sends device notifications for a third-party user.",
    method: "POST",
    path: "/v1/devices:reportStateAndNotification",
    inputSchema: z
      .object({
        body: reportStateAndNotificationRequestSchema,
        query: globalParamsSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.reportStateAndNotification(input.body, input.query),
  }),
  defineTool({
    name: "request_sync",
    description: "Requests Google to send an action.devices.SYNC intent to your smart home Action.",
    method: "POST",
    path: "/v1/devices:requestSync",
    inputSchema: z
      .object({
        body: requestSyncDevicesRequestSchema,
        query: globalParamsSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.requestSync(input.body, input.query),
  }),
  defineTool({
    name: "sync_devices",
    description: "Gets all the devices associated with the given third-party user.",
    method: "POST",
    path: "/v1/devices:sync",
    inputSchema: z
      .object({
        body: syncRequestSchema,
        query: globalParamsSchema.optional(),
      })
      .strict(),
    handler: (input, client) => client.syncDevices(input.body, input.query),
  }),
  defineTool({
    name: "delete_agent_user",
    description: "Unlinks the given third-party user from your smart home Action, deleting all related data.",
    method: "DELETE",
    path: "/v1/{agentUserId}",
    inputSchema: z
      .object({
        agentUserId,
        requestId,
        query: globalParamsSchema.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.deleteAgentUser(input.agentUserId, { ...input.query, requestId: input.requestId }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: HomeGraphClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
