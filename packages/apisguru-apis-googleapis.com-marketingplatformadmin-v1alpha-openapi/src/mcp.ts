import { z } from "zod";
import {
  ApiError,
  MarketingPlatformAdminClient,
  type AnalyticsAccountLink,
  type AnalyticsServiceLevel,
  type ClientOptions,
  type CommonQueryParams,
  type ListAnalyticsAccountLinksResponse,
  type SetPropertyServiceLevelResponse,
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

/** Semantic MCP server exposing every operation of the Marketing Platform Admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-marketingplatformadmin-v1alpha-openapi";
const SERVER_VERSION = "v1alpha";

/**
 * Google resource name (for example `organizations/123/analyticsAccountLinks/456`).
 * Slashes separate segments; empty, `.` and `..` segments are rejected.
 */
const resourceName = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(1024)
    .regex(
      /^(?!.*(?:^|\/)\.\.?(?:\/|$))[A-Za-z0-9][A-Za-z0-9._~@:/-]*$/,
      `${label} must be a plain resource name without "." or ".." segments`
    )
    .describe(`${label} (example: ${example})`);

/** Fields shared by every tool, mirroring the OpenAPI system query parameters. */
const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include."),
  key: z.string().optional().describe("API key of the calling project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return an indented response."),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier (max 40 chars)."),
  uploadProtocol: z.string().optional().describe("Upload protocol (raw, multipart)."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
};

const linkVerificationStateSchema = z
  .enum([
    "LINK_VERIFICATION_STATE_UNSPECIFIED",
    "LINK_VERIFICATION_STATE_VERIFIED",
    "LINK_VERIFICATION_STATE_NOT_VERIFIED",
  ])
  .describe("Verification state of the link between the account and the organization.");

const serviceLevelSchema = z
  .enum([
    "ANALYTICS_SERVICE_LEVEL_UNSPECIFIED",
    "ANALYTICS_SERVICE_LEVEL_STANDARD",
    "ANALYTICS_SERVICE_LEVEL_360",
  ])
  .describe("Service level assigned to the Analytics property.");

const analyticsAccountLinkSchema = z
  .object({
    analyticsAccount: z
      .string()
      .min(1)
      .describe(
        "Immutable AnalyticsAdmin API account resource name: analyticsadmin.googleapis.com/accounts/{account_id}"
      ),
    name: z
      .string()
      .optional()
      .describe("Resource name: organizations/{org_id}/analyticsAccountLinks/{analytics_account_link_id}"),
    displayName: z.string().optional().describe("Output only. Human readable Analytics account name."),
    linkVerificationState: linkVerificationStateSchema.optional(),
  })
  .strict()
  .describe("A link between a Google Analytics account and a Google Marketing Platform organization.");

const listSchema = z
  .object({
    parent: resourceName("parent", "organizations/123"),
    pageSize: z
      .number()
      .int()
      .min(1)
      .max(1000)
      .optional()
      .describe("Maximum number of links to return (default 50, max 1000)."),
    pageToken: z.string().optional().describe("Token from a previous ListAnalyticsAccountLinks call."),
    ...commonFields,
  })
  .strict();

const createSchema = z
  .object({
    parent: resourceName("parent", "organizations/123"),
    body: analyticsAccountLinkSchema,
    ...commonFields,
  })
  .strict();

const deleteSchema = z
  .object({
    name: resourceName("name", "organizations/123/analyticsAccountLinks/456"),
    ...commonFields,
  })
  .strict();

const setServiceLevelSchema = z
  .object({
    analyticsAccountLink: resourceName("analyticsAccountLink", "organizations/123/analyticsAccountLinks/456"),
    body: z
      .object({
        analyticsProperty: z
          .string()
          .min(1)
          .describe("AnalyticsAdmin property resource name: analyticsadmin.googleapis.com/properties/{id}"),
        serviceLevel: serviceLevelSchema.optional(),
      })
      .strict()
      .describe("Request message for SetPropertyServiceLevel."),
    ...commonFields,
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

function commonQuery(input: CommonQueryParams): CommonQueryParams {
  return input;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MarketingPlatformAdminClient): readonly McpTool[] {
  return [
    {
      name: "list_analytics_account_links",
      description:
        "Lists the Google Analytics accounts linked to a Google Marketing Platform organization (GET /v1alpha/{parent}/analyticsAccountLinks).",
      method: "GET",
      path: "/v1alpha/{parent}/analyticsAccountLinks",
      operationId: "marketingplatformadmin.organizations.analyticsAccountLinks.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<ListAnalyticsAccountLinksResponse> =>
            client.listAnalyticsAccountLinks(parsed.parent, {
              ...commonQuery(parsed),
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
            })
        ),
    },
    {
      name: "create_analytics_account_link",
      description:
        "Creates the link between an Analytics account and a Google Marketing Platform organization (POST /v1alpha/{parent}/analyticsAccountLinks).",
      method: "POST",
      path: "/v1alpha/{parent}/analyticsAccountLinks",
      operationId: "marketingplatformadmin.organizations.analyticsAccountLinks.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<AnalyticsAccountLink> =>
          client.createAnalyticsAccountLink(parsed.parent, parsed.body, commonQuery(parsed))
        ),
    },
    {
      name: "delete_analytics_account_link",
      description:
        "Deletes an AnalyticsAccountLink, detaching the Analytics account from the organization (DELETE /v1alpha/{name}).",
      method: "DELETE",
      path: "/v1alpha/{name}",
      operationId: "marketingplatformadmin.organizations.analyticsAccountLinks.delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) =>
          client.deleteAnalyticsAccountLink(parsed.name, commonQuery(parsed))
        ),
    },
    {
      name: "set_property_service_level",
      description:
        "Updates the service level for an Analytics property of a linked account (POST /v1alpha/{analyticsAccountLink}:setPropertyServiceLevel).",
      method: "POST",
      path: "/v1alpha/{analyticsAccountLink}:setPropertyServiceLevel",
      operationId:
        "marketingplatformadmin.organizations.analyticsAccountLinks.setPropertyServiceLevel",
      inputSchema: setServiceLevelSchema,
      handler: (input) =>
        run(setServiceLevelSchema, input, async (parsed): Promise<SetPropertyServiceLevelResponse> => {
          const body: { analyticsProperty: string; serviceLevel?: AnalyticsServiceLevel } = {
            analyticsProperty: parsed.body.analyticsProperty,
          };
          if (parsed.body.serviceLevel !== undefined) {
            body.serviceLevel = parsed.body.serviceLevel;
          }
          return client.setPropertyServiceLevel(
            parsed.analyticsAccountLink,
            body,
            commonQuery(parsed)
          );
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MarketingPlatformAdminClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MarketingPlatformAdminClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MarketingPlatformAdminClient());

export type { ClientOptions };
