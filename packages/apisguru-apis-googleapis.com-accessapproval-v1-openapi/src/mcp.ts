/**
 * Semantic MCP (Model Context Protocol) server surface for the Google
 * Access Approval API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link AccessApprovalClient}.
 */
import { z } from "zod";
import { AccessApprovalClient } from "./client";

/** A single MCP tool exposing one Access Approval operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AccessApprovalClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AccessApprovalClient) => Promise<unknown>;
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
    handler: (args: unknown, client: AccessApprovalClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const resourceName = z
  .string()
  .min(1)
  .max(512)
  .describe(
    'Resource name, e.g. "projects/{project}/approvalRequests/{id}", "folders/{folder}/accessApprovalSettings" or "organizations/{organization}/accessApprovalSettings"'
  );

const parentName = z
  .string()
  .min(1)
  .max(512)
  .describe('Parent resource, e.g. "projects/{project}", "folders/{folder}" or "organizations/{organization}"');

const int32 = z.number().int().min(-2147483648).max(2147483647).describe("Signed 32-bit integer");

const enrolledService = z
  .object({
    cloudProduct: z.string().describe('Google Cloud product name to enroll, e.g. "Cloud Storage".').optional(),
    enrollmentLevel: z
      .enum(["ENROLLMENT_LEVEL_UNSPECIFIED", "BLOCK_ALL"])
      .describe("Enrollment level of the service.")
      .optional(),
  })
  .strict();

const accessApprovalSettings = z
  .object({
    name: z.string().describe("Resource name of the settings.").optional(),
    activeKeyVersion: z.string().describe("Asymmetric crypto key version used to sign approval requests.").optional(),
    enrolledServices: z.array(enrolledService).describe("Services enrolled for Access Approval.").optional(),
    notificationEmails: z
      .array(z.string().email())
      .max(50)
      .describe("Email addresses notified about approval requests.")
      .optional(),
    notificationPubsubTopic: z.string().describe("Pub/Sub topic notified about approval requests.").optional(),
    preferNoBroadApprovalRequests: z.boolean().describe("Prefer narrowly scoped approval requests.").optional(),
    preferredRequestExpirationDays: int32.describe("Preferred expiration for approval requests, in days.").optional(),
  })
  .strict();

const commonParamsShape = {
  "$.xgafv": z.enum(["1", "2"]).describe("V1 error format.").optional(),
  access_token: z.string().describe("OAuth access token.").optional(),
  alt: z.enum(["json", "media", "proto"]).describe("Data format for the response.").optional(),
  callback: z.string().describe("JSONP callback name.").optional(),
  fields: z.string().describe("Selector for the fields to include in a partial response.").optional(),
  key: z.string().describe("API key.").optional(),
  oauth_token: z.string().describe("OAuth 2.0 token for the current user.").optional(),
  prettyPrint: z.boolean().describe("Return the response with indentations and line breaks.").optional(),
  quotaUser: z.string().max(40).describe("Opaque quota identifier, at most 40 characters.").optional(),
  upload_protocol: z.string().describe("Upload protocol for media.").optional(),
  uploadType: z.string().describe("Legacy upload protocol for media.").optional(),
};

const commonParams = z.object(commonParamsShape).strict();

const listParams = z
  .object({
    ...commonParamsShape,
    filter: z
      .enum(["ALL", "PENDING", "ACTIVE", "DISMISSED", "EXPIRED", "HISTORY"])
      .describe("Filter on the type of approval requests to retrieve.")
      .optional(),
    pageSize: z.number().int().positive().describe("Requested page size.").optional(),
    pageToken: z.string().describe("Token identifying the page of results to return.").optional(),
  })
  .strict();

const updateParams = z
  .object({
    ...commonParamsShape,
    updateMask: z.string().describe("Field mask restricting which top-level settings fields are overwritten.").optional(),
  })
  .strict();

const approveMessage = z
  .object({
    expireTime: z.string().describe("Expiration time of this approval (RFC 3339).").optional(),
  })
  .strict();

const emptyMessage = z.object({}).strict().describe("Empty request message; the operation takes no body fields.");

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_access_approval_settings",
    description:
      "Deletes the Access Approval settings for a project, folder, or organization, disabling Access Approval where no ancestor keeps it enabled.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName.describe("Name of the AccessApprovalSettings to delete."),
        query: commonParams.optional(),
      })
      .strict(),
    handler: (input, client) => client.deleteAccessApprovalSettings(input.name, input.query),
  }),
  defineTool({
    name: "get_approval_request",
    description: "Gets a single approval request by resource name. Returns NOT_FOUND when the request does not exist.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName.describe(
          'The name of the approval request to retrieve, e.g. "projects/{id}/approvalRequests/{approval_request}".'
        ),
        query: commonParams.optional(),
      })
      .strict(),
    handler: (input, client) => client.getApprovalRequest(input.name, input.query),
  }),
  defineTool({
    name: "update_access_approval_settings",
    description:
      "Updates the Access Approval settings for a project, folder, or organization; the fields to update are determined by updateMask.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName.describe("Resource name of the settings being updated."),
        body: accessApprovalSettings.describe("The AccessApprovalSettings fields to write."),
        query: updateParams.optional(),
      })
      .strict(),
    handler: (input, client) => client.updateAccessApprovalSettings(input.name, input.body, input.query),
  }),
  defineTool({
    name: "approve_approval_request",
    description:
      "Approves a pending approval request and returns the updated ApprovalRequest; fails with FAILED_PRECONDITION when it is not pending.",
    method: "POST",
    path: "/v1/{name}:approve",
    inputSchema: z
      .object({
        name: resourceName.describe("Name of the approval request to approve."),
        body: approveMessage.optional(),
        query: commonParams.optional(),
      })
      .strict(),
    handler: (input, client) => client.approveApprovalRequest(input.name, input.body, input.query),
  }),
  defineTool({
    name: "dismiss_approval_request",
    description:
      "Dismisses an approval request and returns the updated ApprovalRequest; it does not deny access if another request was approved.",
    method: "POST",
    path: "/v1/{name}:dismiss",
    inputSchema: z
      .object({
        name: resourceName.describe("Name of the approval request to dismiss."),
        body: emptyMessage.optional(),
        query: commonParams.optional(),
      })
      .strict(),
    handler: (input, client) => client.dismissApprovalRequest(input.name, input.body, input.query),
  }),
  defineTool({
    name: "invalidate_approval_request",
    description:
      "Invalidates an existing approved approval request and returns the updated ApprovalRequest; fails when it is not approved.",
    method: "POST",
    path: "/v1/{name}:invalidate",
    inputSchema: z
      .object({
        name: resourceName.describe("Name of the approval request to invalidate."),
        body: emptyMessage.optional(),
        query: commonParams.optional(),
      })
      .strict(),
    handler: (input, client) => client.invalidateApprovalRequest(input.name, input.body, input.query),
  }),
  defineTool({
    name: "list_approval_requests",
    description:
      "Lists approval requests for a project, folder, or organization in reverse chronological order, optionally filtered by state.",
    method: "GET",
    path: "/v1/{parent}/approvalRequests",
    inputSchema: z
      .object({
        parent: parentName.describe('The parent resource, e.g. "projects/{project}".'),
        query: listParams.optional(),
      })
      .strict(),
    handler: (input, client) => client.listApprovalRequests(input.parent, input.query),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AccessApprovalClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
