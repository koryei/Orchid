import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContainerThreatDetectionSettings,
  type WebSecurityScannerSettings,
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

/** Semantic MCP server exposing every operation of the Security Command Center API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-securitycenter-v1beta2-openapi";
const SERVER_VERSION = "0.0.1";

const enablementState = z
  .enum(["ENABLEMENT_STATE_UNSPECIFIED", "INHERITED", "ENABLED", "DISABLED"])
  .describe("Enablement state at this level of the resource hierarchy");

const globalShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)"),
  accessToken: z.string().min(1).optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key for the request"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return response with indentation"),
  quotaUser: z.string().min(1).optional().describe("Opaque quota identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media"),
};

const configSchema = z
  .object({
    moduleEnablementState: enablementState.optional(),
    value: z.record(z.unknown()).optional().describe("Properties of the module configuration"),
  })
  .strict();

const settingsBodySchema = z
  .object({
    modules: z.record(configSchema).optional().describe("Per-module configuration map"),
    name: z.string().optional().describe("Resource name of the settings"),
    serviceAccount: z.string().optional().describe("Output only. Scanning service account"),
    serviceEnablementState: enablementState.optional(),
    updateTime: z.string().optional().describe("Output only. Last update timestamp"),
  })
  .strict();

const getNameSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe(
        "Required. Resource name, e.g. projects/{project}/containerThreatDetectionSettings or organizations/{organization}/webSecurityScannerSettings"
      ),
    ...globalShape,
  })
  .strict();

const updateNameSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Resource name of the ContainerThreatDetectionSettings resource to update"),
    updateMask: z.string().optional().describe("The list of fields to be updated"),
    body: settingsBodySchema.optional().describe("The settings payload to apply"),
    ...globalShape,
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
      name: "get_container_threat_detection_settings",
      description:
        "Get the ContainerThreatDetectionSettings resource for an organization, folder, project or cluster via GET /v1beta2/{name}.",
      method: "GET",
      path: "/v1beta2/{name}",
      operationId: "securitycenter.projects.locations.clusters.getContainerThreatDetectionSettings",
      inputSchema: getNameSchema,
      handler: (input) =>
        run(
          getNameSchema,
          input,
          async (parsed): Promise<ContainerThreatDetectionSettings> =>
            client.getContainerThreatDetectionSettings({
              name: parsed.name,
              dollarXgafv: parsed.dollarXgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadProtocol: parsed.uploadProtocol,
              uploadType: parsed.uploadType,
            })
        ),
    },
    {
      name: "update_container_threat_detection_settings",
      description:
        "Update the ContainerThreatDetectionSettings resource, optionally limited to updateMask fields, via PATCH /v1beta2/{name}.",
      method: "PATCH",
      path: "/v1beta2/{name}",
      operationId: "securitycenter.projects.locations.clusters.updateContainerThreatDetectionSettings",
      inputSchema: updateNameSchema,
      handler: (input) =>
        run(
          updateNameSchema,
          input,
          async (parsed): Promise<ContainerThreatDetectionSettings> =>
            client.updateContainerThreatDetectionSettings({
              name: parsed.name,
              updateMask: parsed.updateMask,
              body: parsed.body,
              dollarXgafv: parsed.dollarXgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadProtocol: parsed.uploadProtocol,
              uploadType: parsed.uploadType,
            })
        ),
    },
    {
      name: "calculate_web_security_scanner_settings",
      description:
        "Calculate the effective WebSecurityScannerSettings from the resource hierarchy via GET /v1beta2/{name}:calculate.",
      method: "GET",
      path: "/v1beta2/{name}:calculate",
      operationId: "securitycenter.projects.webSecurityScannerSettings.calculate",
      inputSchema: getNameSchema,
      handler: (input) =>
        run(
          getNameSchema,
          input,
          async (parsed): Promise<WebSecurityScannerSettings> =>
            client.calculateWebSecurityScannerSettings({
              name: parsed.name,
              dollarXgafv: parsed.dollarXgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadProtocol: parsed.uploadProtocol,
              uploadType: parsed.uploadType,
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
