/**
 * Semantic MCP server for the AWS IAM Roles Anywhere API (2018-05-10).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  RolesAnywhereClient,
  type AmazonResourceName,
  type JsonObject,
  type NotificationChannel,
  type NotificationEvent,
  type Tag,
  type TrustAnchorType,
} from "./client";

const uuidSchema = z
  .string()
  .regex(/^[a-f0-9]{8}-([a-z0-9]{4}-){3}[a-z0-9]{12}$/)
  .describe("Unique identifier in UUID form, e.g. 11111111-2222-3333-4444-555555555555.");

const resourceArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:[^:]+:[^:]*:[^:]*:[^:]*:.+$/)
  .describe("Amazon resource name, e.g. arn:aws:rolesanywhere:us-east-1:123456789012:profile/abc.");

const trustAnchorArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:aws(-[^:]+)?:rolesanywhere(:.*){2}(:trust-anchor.*)$/)
  .describe("ARN of a trust anchor, e.g. arn:aws:rolesanywhere:us-east-1:123456789012:trust-anchor/abc.");

const roleArnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:aws(-[^:]+)?:iam(:.*){2}(:role.*)$/)
  .describe("ARN of an IAM role that this profile may assume, e.g. arn:aws:iam::123456789012:role/r.");

const resourceNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[ a-zA-Z0-9-_]*$/)
  .describe("Resource name; letters, digits, spaces, hyphen and underscore only.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(10000)
  .describe("Opaque pagination token returned by a previous truncated response.");

const pageSizeSchema = z
  .number()
  .int()
  .positive()
  .describe("Maximum number of resources to return in the paginated list.");

const tagSchema = z
  .object({
    key: z
      .string()
      .min(1)
      .max(128)
      .regex(/^[ a-zA-Z0-9_.:/=+@-]*$/)
      .describe("Tag key."),
    value: z
      .string()
      .min(0)
      .max(256)
      .regex(/^[ a-zA-Z0-9_.:/=+@-]*$/)
      .describe("Tag value."),
  })
  .describe("A label that consists of a key and value you define.");

const tagsSchema = z.array(tagSchema).max(200).describe("Tags to attach to the resource.");

const notificationEventSchema = z
  .enum(["CA_CERTIFICATE_EXPIRY", "END_ENTITY_CERTIFICATE_EXPIRY"])
  .describe("Event to which this notification setting is applied.");

const notificationChannelSchema = z
  .enum(["ALL"])
  .describe("Channel of notification; omit to apply the setting to all channels.");

const notificationSettingSchema = z
  .object({
    enabled: z.boolean().describe("Whether the notification setting is enabled."),
    event: notificationEventSchema,
    channel: notificationChannelSchema.optional(),
    threshold: z
      .number()
      .int()
      .min(1)
      .max(360)
      .optional()
      .describe("Number of days before the event; required when enabled."),
  })
  .describe("Customizable notification settings applied to notification events.");

const notificationSettingKeySchema = z
  .object({
    event: notificationEventSchema,
    channel: notificationChannelSchema.optional(),
  })
  .describe("Notification setting key to reset: event plus optional channel.");

const sourceSchema = z
  .object({
    sourceData: z
      .object({
        acmPcaArn: z
          .string()
          .optional()
          .describe("ARN of the Private CA used for AWS_ACM_PCA trust anchors."),
        x509CertificateData: z
          .string()
          .min(1)
          .max(8000)
          .optional()
          .describe("PEM-encoded certificate bundle for CERTIFICATE_BUNDLE trust anchors."),
      })
      .optional()
      .describe("The data field of the trust anchor depending on its type."),
    sourceType: z
      .enum(["AWS_ACM_PCA", "CERTIFICATE_BUNDLE", "SELF_SIGNED_REPOSITORY"])
      .optional()
      .describe("The type of the trust anchor."),
  })
  .describe("The trust anchor type and its related certificate data.");

const paginationShape = {
  nextToken: nextTokenSchema.optional(),
  pageSize: pageSizeSchema.optional(),
};

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: RolesAnywhereClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: RolesAnywhereClient) => Promise<unknown>;
}

let sharedClient: RolesAnywhereClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): RolesAnywhereClient {
  if (sharedClient === null) {
    sharedClient = new RolesAnywhereClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: RolesAnywhereClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateProfile",
    description: "Creates a profile, a list of the roles that Roles Anywhere is trusted to assume.",
    method: "POST",
    path: "/profiles",
    inputSchema: z.object({
      name: resourceNameSchema,
      roleArns: z.array(roleArnSchema).max(50).describe("IAM roles this profile can assume."),
      durationSeconds: z
        .number()
        .int()
        .min(900)
        .max(3600)
        .optional()
        .describe("Lifetime of the vended session credentials, in seconds."),
      enabled: z.boolean().optional().describe("Whether the profile is enabled."),
      managedPolicyArns: z
        .array(z.string().min(1).max(200))
        .max(50)
        .optional()
        .describe("Managed policy ARNs applied to the vended session credentials."),
      requireInstanceProperties: z
        .boolean()
        .optional()
        .describe("Whether instance properties are required in temporary credential requests."),
      sessionPolicy: z
        .string()
        .optional()
        .describe("Session policy applied to the trust boundary of the vended credentials."),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createProfile(input),
  }),
  defineTool({
    name: "ListProfiles",
    description: "Lists all profiles in the authenticated account and region.",
    method: "GET",
    path: "/profiles",
    inputSchema: z.object(paginationShape),
    handler: (input, client) => client.listProfiles(input),
  }),
  defineTool({
    name: "CreateTrustAnchor",
    description:
      "Creates a trust anchor establishing trust between Roles Anywhere and a certificate authority.",
    method: "POST",
    path: "/trustanchors",
    inputSchema: z.object({
      name: resourceNameSchema,
      source: sourceSchema,
      enabled: z.boolean().optional().describe("Whether the trust anchor is enabled."),
      notificationSettings: z
        .array(notificationSettingSchema)
        .max(50)
        .optional()
        .describe("Notification settings to associate with the trust anchor."),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createTrustAnchor(input),
  }),
  defineTool({
    name: "ListTrustAnchors",
    description: "Lists the trust anchors in the authenticated account and region.",
    method: "GET",
    path: "/trustanchors",
    inputSchema: z.object(paginationShape),
    handler: (input, client) => client.listTrustAnchors(input),
  }),
  defineTool({
    name: "DeleteCrl",
    description: "Deletes a certificate revocation list (CRL).",
    method: "DELETE",
    path: "/crl/{crlId}",
    inputSchema: z.object({ crlId: uuidSchema }),
    handler: (input, client) => client.deleteCrl(input),
  }),
  defineTool({
    name: "GetCrl",
    description: "Gets a certificate revocation list (CRL).",
    method: "GET",
    path: "/crl/{crlId}",
    inputSchema: z.object({ crlId: uuidSchema }),
    handler: (input, client) => client.getCrl(input),
  }),
  defineTool({
    name: "UpdateCrl",
    description: "Updates the name or data of a certificate revocation list (CRL).",
    method: "PATCH",
    path: "/crl/{crlId}",
    inputSchema: z.object({
      crlId: uuidSchema,
      crlData: z
        .string()
        .min(1)
        .max(300000)
        .optional()
        .describe("The x509 v3 specified certificate revocation list."),
      name: resourceNameSchema.optional(),
    }),
    handler: (input, client) => client.updateCrl(input),
  }),
  defineTool({
    name: "DeleteProfile",
    description: "Deletes a profile.",
    method: "DELETE",
    path: "/profile/{profileId}",
    inputSchema: z.object({ profileId: uuidSchema }),
    handler: (input, client) => client.deleteProfile(input),
  }),
  defineTool({
    name: "GetProfile",
    description: "Gets a profile.",
    method: "GET",
    path: "/profile/{profileId}",
    inputSchema: z.object({ profileId: uuidSchema }),
    handler: (input, client) => client.getProfile(input),
  }),
  defineTool({
    name: "UpdateProfile",
    description: "Updates a profile: its roles, policies, session duration and name.",
    method: "PATCH",
    path: "/profile/{profileId}",
    inputSchema: z.object({
      profileId: uuidSchema,
      durationSeconds: z.number().int().min(900).max(3600).optional(),
      managedPolicyArns: z.array(z.string().min(1).max(200)).max(50).optional(),
      name: resourceNameSchema.optional(),
      roleArns: z.array(roleArnSchema).max(50).optional(),
      sessionPolicy: z.string().min(1).max(100000).optional(),
    }),
    handler: (input, client) => client.updateProfile(input),
  }),
  defineTool({
    name: "DeleteTrustAnchor",
    description: "Deletes a trust anchor.",
    method: "DELETE",
    path: "/trustanchor/{trustAnchorId}",
    inputSchema: z.object({ trustAnchorId: uuidSchema }),
    handler: (input, client) => client.deleteTrustAnchor(input),
  }),
  defineTool({
    name: "GetTrustAnchor",
    description: "Gets a trust anchor.",
    method: "GET",
    path: "/trustanchor/{trustAnchorId}",
    inputSchema: z.object({ trustAnchorId: uuidSchema }),
    handler: (input, client) => client.getTrustAnchor(input),
  }),
  defineTool({
    name: "UpdateTrustAnchor",
    description: "Updates the name or source of a trust anchor.",
    method: "PATCH",
    path: "/trustanchor/{trustAnchorId}",
    inputSchema: z.object({
      trustAnchorId: uuidSchema,
      name: resourceNameSchema.optional(),
      source: sourceSchema.optional(),
    }),
    handler: (input, client) => client.updateTrustAnchor(input),
  }),
  defineTool({
    name: "DisableCrl",
    description: "Disables a certificate revocation list (CRL).",
    method: "POST",
    path: "/crl/{crlId}/disable",
    inputSchema: z.object({ crlId: uuidSchema }),
    handler: (input, client) => client.disableCrl(input),
  }),
  defineTool({
    name: "DisableProfile",
    description: "Disables a profile. When disabled, temporary credential requests fail.",
    method: "POST",
    path: "/profile/{profileId}/disable",
    inputSchema: z.object({ profileId: uuidSchema }),
    handler: (input, client) => client.disableProfile(input),
  }),
  defineTool({
    name: "DisableTrustAnchor",
    description: "Disables a trust anchor. When disabled, requests specifying it are unauthorized.",
    method: "POST",
    path: "/trustanchor/{trustAnchorId}/disable",
    inputSchema: z.object({ trustAnchorId: uuidSchema }),
    handler: (input, client) => client.disableTrustAnchor(input),
  }),
  defineTool({
    name: "EnableCrl",
    description: "Enables a certificate revocation list (CRL) so listed certificates are rejected.",
    method: "POST",
    path: "/crl/{crlId}/enable",
    inputSchema: z.object({ crlId: uuidSchema }),
    handler: (input, client) => client.enableCrl(input),
  }),
  defineTool({
    name: "EnableProfile",
    description: "Enables temporary credential requests for a profile.",
    method: "POST",
    path: "/profile/{profileId}/enable",
    inputSchema: z.object({ profileId: uuidSchema }),
    handler: (input, client) => client.enableProfile(input),
  }),
  defineTool({
    name: "EnableTrustAnchor",
    description: "Enables a trust anchor so certificates in its chain are authorized for trust.",
    method: "POST",
    path: "/trustanchor/{trustAnchorId}/enable",
    inputSchema: z.object({ trustAnchorId: uuidSchema }),
    handler: (input, client) => client.enableTrustAnchor(input),
  }),
  defineTool({
    name: "GetSubject",
    description:
      "Gets a subject, which associates a certificate identity with authentication attempts.",
    method: "GET",
    path: "/subject/{subjectId}",
    inputSchema: z.object({ subjectId: uuidSchema }),
    handler: (input, client) => client.getSubject(input),
  }),
  defineTool({
    name: "ImportCrl",
    description: "Imports a certificate revocation list (CRL) for a trust anchor.",
    method: "POST",
    path: "/crls",
    inputSchema: z.object({
      crlData: z.string().min(1).max(300000).describe("The x509 v3 specified CRL."),
      name: resourceNameSchema,
      trustAnchorArn: trustAnchorArnSchema,
      enabled: z.boolean().optional().describe("Whether the CRL is enabled."),
      tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.importCrl(input),
  }),
  defineTool({
    name: "ListCrls",
    description: "Lists all certificate revocation lists in the authenticated account and region.",
    method: "GET",
    path: "/crls",
    inputSchema: z.object(paginationShape),
    handler: (input, client) => client.listCrls(input),
  }),
  defineTool({
    name: "ListSubjects",
    description: "Lists the subjects in the authenticated account and region.",
    method: "GET",
    path: "/subjects",
    inputSchema: z.object(paginationShape),
    handler: (input, client) => client.listSubjects(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags attached to the resource.",
    method: "GET",
    path: "/ListTagsForResource#resourceArn",
    inputSchema: z.object({ resourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "PutNotificationSettings",
    description: "Attaches a list of notification settings to a trust anchor.",
    method: "PATCH",
    path: "/put-notifications-settings",
    inputSchema: z.object({
      notificationSettings: z
        .array(notificationSettingSchema)
        .max(50)
        .describe("Notification settings to associate with the trust anchor."),
      trustAnchorId: uuidSchema,
    }),
    handler: (input, client) => client.putNotificationSettings(input),
  }),
  defineTool({
    name: "ResetNotificationSettings",
    description: "Resets the custom notification settings of a trust anchor to the defaults.",
    method: "PATCH",
    path: "/reset-notifications-settings",
    inputSchema: z.object({
      notificationSettingKeys: z
        .array(notificationSettingKeySchema)
        .max(50)
        .describe("Notification setting keys to reset."),
      trustAnchorId: uuidSchema,
    }),
    handler: (input, client) => client.resetNotificationSettings(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Attaches tags to a resource.",
    method: "POST",
    path: "/TagResource",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tags: tagsSchema,
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a resource.",
    method: "POST",
    path: "/UntagResource",
    inputSchema: z.object({
      resourceArn: resourceArnSchema,
      tagKeys: z
        .array(
          z
            .string()
            .min(1)
            .max(128)
            .regex(/^[ a-zA-Z0-9_.:/=+@-]*$/)
        )
        .max(200)
        .describe("Tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: RolesAnywhereClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Tag shape, re-exported for tool consumers. */
export type RolesAnywhereTag = Tag;
/** Trust anchor type, re-exported for tool consumers. */
export type RolesAnywhereTrustAnchorType = TrustAnchorType;
/** Notification event, re-exported for tool consumers. */
export type RolesAnywhereNotificationEvent = NotificationEvent;
/** Notification channel, re-exported for tool consumers. */
export type RolesAnywhereNotificationChannel = NotificationChannel;
/** Resource ARN alias, re-exported for tool consumers. */
export type RolesAnywhereResourceArn = AmazonResourceName;
