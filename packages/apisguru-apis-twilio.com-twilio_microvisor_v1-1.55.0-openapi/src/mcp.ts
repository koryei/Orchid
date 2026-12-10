/**
 * Semantic MCP (Model Context Protocol) server surface for Twilio Microvisor v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link MicrovisorClient}.
 */
import { z } from "zod";
import { MicrovisorClient } from "./client";

/** A single MCP tool exposing one Microvisor operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: MicrovisorClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: MicrovisorClient) => Promise<unknown>;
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
    handler: (args: unknown, client: MicrovisorClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const sid = z
  .string()
  .regex(/^[A-Z]{2}[0-9a-fA-F]{32}$/)
  .describe("A 34-character Twilio resource SID such as KA or UV followed by 32 hex characters");

const configKey = z.string().min(1).max(100).describe("The config or secret key; up to 100 characters");
const configValue = z.string().min(1).max(4096).describe("The config or secret value; up to 4096 characters");

const pageSchema = {
  PageSize: z.number().int().min(1).max(1000).optional().describe("How many resources to return per page"),
  Page: z.number().int().min(0).optional().describe("The page index for client state"),
  PageToken: z.string().optional().describe("The page token provided by the API"),
};

const listSchema = z.object({ ...pageSchema }).strict();

const keyedSchema = z.object({ Key: configKey }).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_app",
    description: "Retrieve a list of all Apps for an Account.",
    method: "GET",
    path: "/v1/Apps",
    inputSchema: listSchema,
    handler: (input, client) => client.listApp(input),
  }),
  defineTool({
    name: "fetch_app_manifest",
    description: "Retrieve the Manifest for an App.",
    method: "GET",
    path: "/v1/Apps/{AppSid}/Manifest",
    inputSchema: z.object({ AppSid: sid }).strict(),
    handler: (input, client) => client.fetchAppManifest(input.AppSid),
  }),
  defineTool({
    name: "delete_app",
    description: "Delete a specific App.",
    method: "DELETE",
    path: "/v1/Apps/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.deleteApp(input.Sid),
  }),
  defineTool({
    name: "fetch_app",
    description: "Fetch a specific App.",
    method: "GET",
    path: "/v1/Apps/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchApp(input.Sid),
  }),
  defineTool({
    name: "list_account_config",
    description: "Retrieve a list of all Configs for an Account.",
    method: "GET",
    path: "/v1/Configs",
    inputSchema: listSchema,
    handler: (input, client) => client.listAccountConfig(input),
  }),
  defineTool({
    name: "create_account_config",
    description: "Create a config for an Account.",
    method: "POST",
    path: "/v1/Configs",
    inputSchema: z.object({ Key: configKey, Value: configValue }).strict(),
    handler: (input, client) => client.createAccountConfig({ Key: input.Key, Value: input.Value }),
  }),
  defineTool({
    name: "delete_account_config",
    description: "Delete a config for an Account.",
    method: "DELETE",
    path: "/v1/Configs/{Key}",
    inputSchema: keyedSchema,
    handler: (input, client) => client.deleteAccountConfig(input.Key),
  }),
  defineTool({
    name: "fetch_account_config",
    description: "Retrieve a Config for an Account.",
    method: "GET",
    path: "/v1/Configs/{Key}",
    inputSchema: keyedSchema,
    handler: (input, client) => client.fetchAccountConfig(input.Key),
  }),
  defineTool({
    name: "update_account_config",
    description: "Update a config for an Account.",
    method: "POST",
    path: "/v1/Configs/{Key}",
    inputSchema: z.object({ Key: configKey, Value: configValue }).strict(),
    handler: (input, client) => client.updateAccountConfig(input.Key, { Value: input.Value }),
  }),
  defineTool({
    name: "list_device",
    description: "Retrieve a list of all Devices registered with the Account.",
    method: "GET",
    path: "/v1/Devices",
    inputSchema: listSchema,
    handler: (input, client) => client.listDevice(input),
  }),
  defineTool({
    name: "list_device_config",
    description: "Retrieve a list of all Configs for a Device.",
    method: "GET",
    path: "/v1/Devices/{DeviceSid}/Configs",
    inputSchema: z.object({ DeviceSid: sid, ...pageSchema }).strict(),
    handler: (input, client) =>
      client.listDeviceConfig(input.DeviceSid, { PageSize: input.PageSize, Page: input.Page, PageToken: input.PageToken }),
  }),
  defineTool({
    name: "create_device_config",
    description: "Create a config for a Microvisor Device.",
    method: "POST",
    path: "/v1/Devices/{DeviceSid}/Configs",
    inputSchema: z.object({ DeviceSid: sid, Key: configKey, Value: configValue }).strict(),
    handler: (input, client) => client.createDeviceConfig(input.DeviceSid, { Key: input.Key, Value: input.Value }),
  }),
  defineTool({
    name: "delete_device_config",
    description: "Delete a config for a Microvisor Device.",
    method: "DELETE",
    path: "/v1/Devices/{DeviceSid}/Configs/{Key}",
    inputSchema: z.object({ DeviceSid: sid, Key: configKey }).strict(),
    handler: (input, client) => client.deleteDeviceConfig(input.DeviceSid, input.Key),
  }),
  defineTool({
    name: "fetch_device_config",
    description: "Retrieve a Config for a Device.",
    method: "GET",
    path: "/v1/Devices/{DeviceSid}/Configs/{Key}",
    inputSchema: z.object({ DeviceSid: sid, Key: configKey }).strict(),
    handler: (input, client) => client.fetchDeviceConfig(input.DeviceSid, input.Key),
  }),
  defineTool({
    name: "update_device_config",
    description: "Update a config for a Microvisor Device.",
    method: "POST",
    path: "/v1/Devices/{DeviceSid}/Configs/{Key}",
    inputSchema: z.object({ DeviceSid: sid, Key: configKey, Value: configValue }).strict(),
    handler: (input, client) => client.updateDeviceConfig(input.DeviceSid, input.Key, { Value: input.Value }),
  }),
  defineTool({
    name: "list_device_secret",
    description: "Retrieve a list of all Secrets for a Device.",
    method: "GET",
    path: "/v1/Devices/{DeviceSid}/Secrets",
    inputSchema: z.object({ DeviceSid: sid, ...pageSchema }).strict(),
    handler: (input, client) =>
      client.listDeviceSecret(input.DeviceSid, {
        PageSize: input.PageSize,
        Page: input.Page,
        PageToken: input.PageToken,
      }),
  }),
  defineTool({
    name: "create_device_secret",
    description: "Create a secret for a Microvisor Device.",
    method: "POST",
    path: "/v1/Devices/{DeviceSid}/Secrets",
    inputSchema: z.object({ DeviceSid: sid, Key: configKey, Value: configValue }).strict(),
    handler: (input, client) => client.createDeviceSecret(input.DeviceSid, { Key: input.Key, Value: input.Value }),
  }),
  defineTool({
    name: "delete_device_secret",
    description: "Delete a secret for a Microvisor Device.",
    method: "DELETE",
    path: "/v1/Devices/{DeviceSid}/Secrets/{Key}",
    inputSchema: z.object({ DeviceSid: sid, Key: configKey }).strict(),
    handler: (input, client) => client.deleteDeviceSecret(input.DeviceSid, input.Key),
  }),
  defineTool({
    name: "fetch_device_secret",
    description: "Retrieve a Secret for a Device.",
    method: "GET",
    path: "/v1/Devices/{DeviceSid}/Secrets/{Key}",
    inputSchema: z.object({ DeviceSid: sid, Key: configKey }).strict(),
    handler: (input, client) => client.fetchDeviceSecret(input.DeviceSid, input.Key),
  }),
  defineTool({
    name: "update_device_secret",
    description: "Update a secret for a Microvisor Device.",
    method: "POST",
    path: "/v1/Devices/{DeviceSid}/Secrets/{Key}",
    inputSchema: z.object({ DeviceSid: sid, Key: configKey, Value: configValue }).strict(),
    handler: (input, client) => client.updateDeviceSecret(input.DeviceSid, input.Key, { Value: input.Value }),
  }),
  defineTool({
    name: "fetch_device",
    description: "Fetch a specific Device.",
    method: "GET",
    path: "/v1/Devices/{Sid}",
    inputSchema: z.object({ Sid: sid }).strict(),
    handler: (input, client) => client.fetchDevice(input.Sid),
  }),
  defineTool({
    name: "update_device",
    description: "Update a specific Device.",
    method: "POST",
    path: "/v1/Devices/{Sid}",
    inputSchema: z
      .object({
        Sid: sid,
        LoggingEnabled: z.boolean().optional().describe("Enable application logging for 24 hours"),
        RestartApp: z.boolean().optional().describe("Restart the App running on the Device"),
        TargetApp: z.string().optional().describe("The SID or unique name of the App to target"),
        UniqueName: z.string().optional().describe("A unique, addressable name for the Device"),
      })
      .strict(),
    handler: (input, client) =>
      client.updateDevice(input.Sid, {
        LoggingEnabled: input.LoggingEnabled,
        RestartApp: input.RestartApp,
        TargetApp: input.TargetApp,
        UniqueName: input.UniqueName,
      }),
  }),
  defineTool({
    name: "list_account_secret",
    description: "Retrieve a list of all Secrets for an Account.",
    method: "GET",
    path: "/v1/Secrets",
    inputSchema: listSchema,
    handler: (input, client) => client.listAccountSecret(input),
  }),
  defineTool({
    name: "create_account_secret",
    description: "Create a secret for an Account.",
    method: "POST",
    path: "/v1/Secrets",
    inputSchema: z.object({ Key: configKey, Value: configValue }).strict(),
    handler: (input, client) => client.createAccountSecret({ Key: input.Key, Value: input.Value }),
  }),
  defineTool({
    name: "delete_account_secret",
    description: "Delete a secret for an Account.",
    method: "DELETE",
    path: "/v1/Secrets/{Key}",
    inputSchema: keyedSchema,
    handler: (input, client) => client.deleteAccountSecret(input.Key),
  }),
  defineTool({
    name: "fetch_account_secret",
    description: "Retrieve a Secret for an Account.",
    method: "GET",
    path: "/v1/Secrets/{Key}",
    inputSchema: keyedSchema,
    handler: (input, client) => client.fetchAccountSecret(input.Key),
  }),
  defineTool({
    name: "update_account_secret",
    description: "Update a secret for an Account.",
    method: "POST",
    path: "/v1/Secrets/{Key}",
    inputSchema: z.object({ Key: configKey, Value: configValue }).strict(),
    handler: (input, client) => client.updateAccountSecret(input.Key, { Value: input.Value }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: MicrovisorClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
