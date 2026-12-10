/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Advisory Notifications API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link AdvisoryNotificationsClient}.
 */
import { z } from "zod";
import { AdvisoryNotificationsClient } from "./client";

/** A single MCP tool exposing one advisory-notifications operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AdvisoryNotificationsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AdvisoryNotificationsClient) => Promise<unknown>;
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
    handler: (args: unknown, client: AdvisoryNotificationsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[a-zA-Z]+\/[^/]+\/[a-zA-Z]+\/[^/]+(\/[^/]+)*$/, "must be a Google resource name")
  .describe(
    "Resource name, e.g. organizations/{organization}/locations/{location}/notifications/{notification} or projects/{project}/locations/{location}/notifications/{notification}"
  );

const languageCode = z
  .string()
  .min(2)
  .max(35)
  .describe('ISO code for the requested localization language; unset is interpreted as "en"');

const notificationView = z
  .enum(["NOTIFICATION_VIEW_UNSPECIFIED", "BASIC", "FULL"])
  .describe("Specifies which parts of the notification resource should be returned");

const systemParameters = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().optional().describe("Quota identifier for the request"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
  upload_protocol: z.string().optional().describe("Upload protocol"),
};

const textSchema = z
  .object({
    enText: z.string().optional().describe("The English copy"),
    localizationState: z
      .enum([
        "LOCALIZATION_STATE_UNSPECIFIED",
        "LOCALIZATION_STATE_NOT_APPLICABLE",
        "LOCALIZATION_STATE_PENDING",
        "LOCALIZATION_STATE_COMPLETED",
      ])
      .optional()
      .describe("Status of the localization"),
    localizedText: z.string().optional().describe("The requested localized copy"),
  })
  .strict();

const settingsBody = z
  .object({
    etag: z
      .string()
      .optional()
      .describe("Fingerprint for optimistic concurrency; must be provided for update requests"),
    name: z
      .string()
      .optional()
      .describe("Resource name: organizations/{organization}/locations/{location}/settings"),
    notificationSettings: z
      .record(
        z.string(),
        z.object({ enabled: z.boolean().optional().describe("Whether the notification type is enabled") }).strict()
      )
      .optional()
      .describe("Map of each notification type and its settings"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_notification",
    description: "Gets a single advisory notification, optionally localized to a language.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        languageCode: languageCode.optional(),
        ...systemParameters,
      })
      .strict(),
    handler: (input, client) =>
      client.getNotification(input.name, {
        languageCode: input.languageCode,
        "$.xgafv": input["$.xgafv"],
        access_token: input.access_token,
        alt: input.alt,
        callback: input.callback,
        fields: input.fields,
        key: input.key,
        oauth_token: input.oauth_token,
        prettyPrint: input.prettyPrint,
        quotaUser: input.quotaUser,
        uploadType: input.uploadType,
        upload_protocol: input.upload_protocol,
      }),
  }),
  defineTool({
    name: "update_settings",
    description: "Updates the advisory notification settings of an organization location.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName.describe(
          "Resource name of the settings: organizations/{organization}/locations/{location}/settings"
        ),
        body: settingsBody,
        ...systemParameters,
      })
      .strict(),
    handler: (input, client) =>
      client.updateSettings(input.name, input.body, {
        "$.xgafv": input["$.xgafv"],
        access_token: input.access_token,
        alt: input.alt,
        callback: input.callback,
        fields: input.fields,
        key: input.key,
        oauth_token: input.oauth_token,
        prettyPrint: input.prettyPrint,
        quotaUser: input.quotaUser,
        uploadType: input.uploadType,
        upload_protocol: input.upload_protocol,
      }),
  }),
  defineTool({
    name: "list_notifications",
    description: "Lists advisory notifications under an organization or project location.",
    method: "GET",
    path: "/v1/{parent}/notifications",
    inputSchema: z
      .object({
        parent: resourceName.describe(
          "Parent owning the collection: organizations/{organization}/locations/{location} or projects/{project}/locations/{location}"
        ),
        languageCode: languageCode.optional(),
        pageSize: z
          .number()
          .int()
          .nonnegative()
          .optional()
          .describe("Maximum number of notifications to return; the server caps the value at 50"),
        pageToken: z
          .string()
          .optional()
          .describe("A page token returned from a previous request"),
        view: notificationView.optional(),
        ...systemParameters,
      })
      .strict(),
    handler: (input, client) =>
      client.listNotifications(input.parent, {
        languageCode: input.languageCode,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
        "$.xgafv": input["$.xgafv"],
        access_token: input.access_token,
        alt: input.alt,
        callback: input.callback,
        fields: input.fields,
        key: input.key,
        oauth_token: input.oauth_token,
        prettyPrint: input.prettyPrint,
        quotaUser: input.quotaUser,
        uploadType: input.uploadType,
        upload_protocol: input.upload_protocol,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: AdvisoryNotificationsClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}

/** Re-exported text schema so consumers can type notification bodies. */
export { textSchema };
