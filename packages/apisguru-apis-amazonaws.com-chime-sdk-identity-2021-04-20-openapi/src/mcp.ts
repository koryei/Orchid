import { z } from "zod";
import {
  ApiError,
  ChimeIdentityClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Chime SDK Identity API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-chime-sdk-identity-2021-04-20-openapi";
const SERVER_VERSION = "2021-04-20";

const arnSchema = z
  .string()
  .min(5)
  .max(1600)
  .describe("Amazon Resource Name of the target Chime SDK Identity resource");

const nameSchema = z.string().min(1).max(256).describe("Resource name");
const metadataSchema = z.string().min(0).max(1024).describe("Metadata, at most 1KB of UTF-8");
const clientRequestTokenSchema = z
  .string()
  .min(2)
  .max(64)
  .regex(/^[-_a-zA-Z0-9]*$/)
  .describe("Idempotency token unique to this request");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key"),
    Value: z.string().min(1).max(256).describe("Tag value"),
  })
  .strict();

const tagsSchema = z.array(tagSchema).min(1).max(50).describe("Tags assigned to the resource");

const paginationShape = {
  maxResults: z.number().int().min(1).max(50).optional().describe("Maximum number of items to return"),
  nextToken: z.string().min(0).max(2048).optional().describe("Token from a previous response"),
  MaxResults: z.string().optional().describe("Pagination limit"),
  NextToken: z.string().optional().describe("Pagination token"),
};

const expirationSettingsSchema = z
  .object({
    ExpirationDays: z.number().int().min(1).max(5475).describe("Days before automatic deletion"),
    ExpirationCriterion: z
      .literal("CREATED_TIMESTAMP")
      .describe("Condition under which the user expires"),
  })
  .describe("Settings controlling automatic AppInstanceUser deletion");

const invokedBySchema = z
  .object({
    StandardMessages: z.enum(["AUTO", "ALL", "MENTIONS", "NONE"]),
    TargetedMessages: z.enum(["ALL", "NONE"]),
  })
  .strict();

const lexConfigurationSchema = z
  .object({
    RespondsTo: z.enum(["STANDARD_MESSAGES"]).optional(),
    InvokedBy: invokedBySchema.optional(),
    LexBotAliasArn: z.string().min(15).max(2048).describe("ARN of the Amazon Lex V2 bot alias"),
    LocaleId: z.string().describe("Language and locale of the Amazon Lex V2 bot"),
    WelcomeIntent: z.string().min(1).max(100).optional(),
  })
  .strict();

const configurationSchema = z
  .object({ Lex: lexConfigurationSchema })
  .describe("Configuration data for an AppInstanceBot");

const allowMessagesSchema = z.enum(["ALL", "NONE"]);

const endpointAttributesSchema = z
  .object({
    DeviceToken: z.string().min(1).max(1600).describe("GCM, APNS or APNS_SANDBOX device token"),
    VoipDeviceToken: z.string().min(1).max(1600).optional().describe("APNS VOIP device token"),
  })
  .strict();

const pathAppInstanceArn = { appInstanceArn: arnSchema };
const pathAppInstanceBotArn = { appInstanceBotArn: arnSchema };
const pathAppInstanceUserArn = { appInstanceUserArn: arnSchema };
const pathEndpointId = { endpointId: z.string().min(0).max(64).describe("Endpoint identifier") };

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function define<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(
          new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
        );
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ChimeIdentityClient): readonly McpTool[] {
  return [
    define({
      name: "create_app_instance",
      description: "Create an AppInstance (POST /app-instances) and return its ARN.",
      method: "POST",
      path: "/app-instances",
      operationId: "CreateAppInstance",
      schema: z
        .object({
          Name: nameSchema,
          Metadata: metadataSchema.optional(),
          ClientRequestToken: clientRequestTokenSchema,
          Tags: tagsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.createAppInstance(p),
    }),
    define({
      name: "list_app_instances",
      description: "List every AppInstance in the account (GET /app-instances).",
      method: "GET",
      path: "/app-instances",
      operationId: "ListAppInstances",
      schema: z.object(paginationShape).strict(),
      execute: (p) => client.listAppInstances(p),
    }),
    define({
      name: "create_app_instance_admin",
      description: "Promote an AppInstanceUser or AppInstanceBot to admin (POST /app-instances/{appInstanceArn}/admins).",
      method: "POST",
      path: "/app-instances/{appInstanceArn}/admins",
      operationId: "CreateAppInstanceAdmin",
      schema: z
        .object({ ...pathAppInstanceArn, AppInstanceAdminArn: arnSchema })
        .strict(),
      execute: (p) => client.createAppInstanceAdmin(p),
    }),
    define({
      name: "list_app_instance_admins",
      description: "List administrators of an AppInstance (GET /app-instances/{appInstanceArn}/admins).",
      method: "GET",
      path: "/app-instances/{appInstanceArn}/admins",
      operationId: "ListAppInstanceAdmins",
      schema: z.object({ ...pathAppInstanceArn, ...paginationShape }).strict(),
      execute: (p) => client.listAppInstanceAdmins(p),
    }),
    define({
      name: "create_app_instance_bot",
      description: "Create an AppInstanceBot with a Lex V2 configuration (POST /app-instance-bots).",
      method: "POST",
      path: "/app-instance-bots",
      operationId: "CreateAppInstanceBot",
      schema: z
        .object({
          AppInstanceArn: arnSchema,
          Name: nameSchema.optional(),
          Metadata: metadataSchema.optional(),
          ClientRequestToken: clientRequestTokenSchema,
          Tags: tagsSchema.optional(),
          Configuration: configurationSchema,
        })
        .strict(),
      execute: (p) => client.createAppInstanceBot(p),
    }),
    define({
      name: "create_app_instance_user",
      description: "Create an AppInstanceUser (POST /app-instance-users).",
      method: "POST",
      path: "/app-instance-users",
      operationId: "CreateAppInstanceUser",
      schema: z
        .object({
          AppInstanceArn: arnSchema,
          AppInstanceUserId: z.string().min(1).max(64),
          Name: z.string().min(1).max(100),
          Metadata: metadataSchema.optional(),
          ClientRequestToken: clientRequestTokenSchema,
          Tags: tagsSchema.optional(),
          ExpirationSettings: expirationSettingsSchema.optional(),
        })
        .strict(),
      execute: (p) => client.createAppInstanceUser(p),
    }),
    define({
      name: "delete_app_instance",
      description: "Delete an AppInstance and all associated data (DELETE /app-instances/{appInstanceArn}).",
      method: "DELETE",
      path: "/app-instances/{appInstanceArn}",
      operationId: "DeleteAppInstance",
      schema: z.object(pathAppInstanceArn).strict(),
      execute: (p) => client.deleteAppInstance(p),
    }),
    define({
      name: "describe_app_instance",
      description: "Return the full details of an AppInstance (GET /app-instances/{appInstanceArn}).",
      method: "GET",
      path: "/app-instances/{appInstanceArn}",
      operationId: "DescribeAppInstance",
      schema: z.object(pathAppInstanceArn).strict(),
      execute: (p) => client.describeAppInstance(p),
    }),
    define({
      name: "update_app_instance",
      description: "Update AppInstance metadata (PUT /app-instances/{appInstanceArn}).",
      method: "PUT",
      path: "/app-instances/{appInstanceArn}",
      operationId: "UpdateAppInstance",
      schema: z
        .object({ ...pathAppInstanceArn, Name: nameSchema, Metadata: metadataSchema })
        .strict(),
      execute: (p) => client.updateAppInstance(p),
    }),
    define({
      name: "delete_app_instance_admin",
      description:
        "Demote an AppInstanceAdmin to user or bot (DELETE /app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}).",
      method: "DELETE",
      path: "/app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}",
      operationId: "DeleteAppInstanceAdmin",
      schema: z.object({ ...pathAppInstanceArn, appInstanceAdminArn: arnSchema }).strict(),
      execute: (p) => client.deleteAppInstanceAdmin(p),
    }),
    define({
      name: "describe_app_instance_admin",
      description:
        "Return the full details of an AppInstanceAdmin (GET /app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}).",
      method: "GET",
      path: "/app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}",
      operationId: "DescribeAppInstanceAdmin",
      schema: z.object({ ...pathAppInstanceArn, appInstanceAdminArn: arnSchema }).strict(),
      execute: (p) => client.describeAppInstanceAdmin(p),
    }),
    define({
      name: "delete_app_instance_bot",
      description: "Delete an AppInstanceBot (DELETE /app-instance-bots/{appInstanceBotArn}).",
      method: "DELETE",
      path: "/app-instance-bots/{appInstanceBotArn}",
      operationId: "DeleteAppInstanceBot",
      schema: z.object(pathAppInstanceBotArn).strict(),
      execute: (p) => client.deleteAppInstanceBot(p),
    }),
    define({
      name: "describe_app_instance_bot",
      description: "Return the details of an AppInstanceBot (GET /app-instance-bots/{appInstanceBotArn}).",
      method: "GET",
      path: "/app-instance-bots/{appInstanceBotArn}",
      operationId: "DescribeAppInstanceBot",
      schema: z.object(pathAppInstanceBotArn).strict(),
      execute: (p) => client.describeAppInstanceBot(p),
    }),
    define({
      name: "update_app_instance_bot",
      description: "Update the name, metadata or configuration of an AppInstanceBot (PUT /app-instance-bots/{appInstanceBotArn}).",
      method: "PUT",
      path: "/app-instance-bots/{appInstanceBotArn}",
      operationId: "UpdateAppInstanceBot",
      schema: z
        .object({
          ...pathAppInstanceBotArn,
          Name: nameSchema,
          Metadata: metadataSchema,
          Configuration: configurationSchema.optional(),
        })
        .strict(),
      execute: (p) => client.updateAppInstanceBot(p),
    }),
    define({
      name: "delete_app_instance_user",
      description: "Delete an AppInstanceUser (DELETE /app-instance-users/{appInstanceUserArn}).",
      method: "DELETE",
      path: "/app-instance-users/{appInstanceUserArn}",
      operationId: "DeleteAppInstanceUser",
      schema: z.object(pathAppInstanceUserArn).strict(),
      execute: (p) => client.deleteAppInstanceUser(p),
    }),
    define({
      name: "describe_app_instance_user",
      description: "Return the full details of an AppInstanceUser (GET /app-instance-users/{appInstanceUserArn}).",
      method: "GET",
      path: "/app-instance-users/{appInstanceUserArn}",
      operationId: "DescribeAppInstanceUser",
      schema: z.object(pathAppInstanceUserArn).strict(),
      execute: (p) => client.describeAppInstanceUser(p),
    }),
    define({
      name: "update_app_instance_user",
      description: "Update the name and metadata of an AppInstanceUser (PUT /app-instance-users/{appInstanceUserArn}).",
      method: "PUT",
      path: "/app-instance-users/{appInstanceUserArn}",
      operationId: "UpdateAppInstanceUser",
      schema: z
        .object({
          ...pathAppInstanceUserArn,
          Name: z.string().min(1).max(100),
          Metadata: metadataSchema,
        })
        .strict(),
      execute: (p) => client.updateAppInstanceUser(p),
    }),
    define({
      name: "deregister_app_instance_user_endpoint",
      description:
        "Deregister an endpoint (DELETE /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}).",
      method: "DELETE",
      path: "/app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}",
      operationId: "DeregisterAppInstanceUserEndpoint",
      schema: z.object({ ...pathAppInstanceUserArn, ...pathEndpointId }).strict(),
      execute: (p) => client.deregisterAppInstanceUserEndpoint(p),
    }),
    define({
      name: "describe_app_instance_user_endpoint",
      description:
        "Return the details of an endpoint (GET /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}).",
      method: "GET",
      path: "/app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}",
      operationId: "DescribeAppInstanceUserEndpoint",
      schema: z.object({ ...pathAppInstanceUserArn, ...pathEndpointId }).strict(),
      execute: (p) => client.describeAppInstanceUserEndpoint(p),
    }),
    define({
      name: "update_app_instance_user_endpoint",
      description:
        "Update the name or AllowMessages flag of an endpoint (PUT /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}).",
      method: "PUT",
      path: "/app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}",
      operationId: "UpdateAppInstanceUserEndpoint",
      schema: z
        .object({
          ...pathAppInstanceUserArn,
          ...pathEndpointId,
          Name: z.string().min(0).max(1600).optional(),
          AllowMessages: allowMessagesSchema.optional(),
        })
        .strict(),
      execute: (p) => client.updateAppInstanceUserEndpoint(p),
    }),
    define({
      name: "get_app_instance_retention_settings",
      description:
        "Get the retention settings of an AppInstance (GET /app-instances/{appInstanceArn}/retention-settings).",
      method: "GET",
      path: "/app-instances/{appInstanceArn}/retention-settings",
      operationId: "GetAppInstanceRetentionSettings",
      schema: z.object(pathAppInstanceArn).strict(),
      execute: (p) => client.getAppInstanceRetentionSettings(p),
    }),
    define({
      name: "put_app_instance_retention_settings",
      description:
        "Set the retention settings of an AppInstance (PUT /app-instances/{appInstanceArn}/retention-settings).",
      method: "PUT",
      path: "/app-instances/{appInstanceArn}/retention-settings",
      operationId: "PutAppInstanceRetentionSettings",
      schema: z
        .object({
          ...pathAppInstanceArn,
          AppInstanceRetentionSettings: z
            .object({
              ChannelRetentionSettings: z
                .object({
                  RetentionDays: z.number().int().min(1).max(5475).optional(),
                })
                .strict()
                .optional(),
            })
            .strict(),
        })
        .strict(),
      execute: (p) => client.putAppInstanceRetentionSettings(p),
    }),
    define({
      name: "list_app_instance_bots",
      description: "List the AppInstanceBots of an AppInstance (GET /app-instance-bots).",
      method: "GET",
      path: "/app-instance-bots#app-instance-arn",
      operationId: "ListAppInstanceBots",
      schema: z.object({ ...pathAppInstanceArn, ...paginationShape }).strict(),
      execute: (p) => client.listAppInstanceBots(p),
    }),
    define({
      name: "list_app_instance_user_endpoints",
      description:
        "List the endpoints of an AppInstanceUser (GET /app-instance-users/{appInstanceUserArn}/endpoints).",
      method: "GET",
      path: "/app-instance-users/{appInstanceUserArn}/endpoints",
      operationId: "ListAppInstanceUserEndpoints",
      schema: z.object({ ...pathAppInstanceUserArn, ...paginationShape }).strict(),
      execute: (p) => client.listAppInstanceUserEndpoints(p),
    }),
    define({
      name: "register_app_instance_user_endpoint",
      description:
        "Register a push-notification endpoint for a user (POST /app-instance-users/{appInstanceUserArn}/endpoints).",
      method: "POST",
      path: "/app-instance-users/{appInstanceUserArn}/endpoints",
      operationId: "RegisterAppInstanceUserEndpoint",
      schema: z
        .object({
          ...pathAppInstanceUserArn,
          Name: z.string().min(0).max(1600).optional(),
          Type: z.enum(["APNS", "APNS_SANDBOX", "GCM"]),
          ResourceArn: arnSchema,
          EndpointAttributes: endpointAttributesSchema,
          ClientRequestToken: clientRequestTokenSchema,
          AllowMessages: allowMessagesSchema.optional(),
        })
        .strict(),
      execute: (p) => client.registerAppInstanceUserEndpoint(p),
    }),
    define({
      name: "list_app_instance_users",
      description: "List the AppInstanceUsers of an AppInstance (GET /app-instance-users).",
      method: "GET",
      path: "/app-instance-users#app-instance-arn",
      operationId: "ListAppInstanceUsers",
      schema: z.object({ ...pathAppInstanceArn, ...paginationShape }).strict(),
      execute: (p) => client.listAppInstanceUsers(p),
    }),
    define({
      name: "list_tags_for_resource",
      description: "List the tags of a resource (GET /tags).",
      method: "GET",
      path: "/tags#arn",
      operationId: "ListTagsForResource",
      schema: z.object({ arn: arnSchema }).strict(),
      execute: (p) => client.listTagsForResource(p),
    }),
    define({
      name: "put_app_instance_user_expiration_settings",
      description:
        "Set the expiration settings of an AppInstanceUser (PUT /app-instance-users/{appInstanceUserArn}/expiration-settings).",
      method: "PUT",
      path: "/app-instance-users/{appInstanceUserArn}/expiration-settings",
      operationId: "PutAppInstanceUserExpirationSettings",
      schema: z
        .object({ ...pathAppInstanceUserArn, ExpirationSettings: expirationSettingsSchema.optional() })
        .strict(),
      execute: (p) => client.putAppInstanceUserExpirationSettings(p),
    }),
    define({
      name: "tag_resource",
      description: "Apply tags to a resource (POST /tags?operation=tag-resource).",
      method: "POST",
      path: "/tags#operation=tag-resource",
      operationId: "TagResource",
      schema: z.object({ ResourceARN: arnSchema, Tags: tagsSchema }).strict(),
      execute: (p) => client.tagResource(p),
    }),
    define({
      name: "untag_resource",
      description: "Remove tags from a resource (POST /tags?operation=untag-resource).",
      method: "POST",
      path: "/tags#operation=untag-resource",
      operationId: "UntagResource",
      schema: z
        .object({
          ResourceARN: arnSchema,
          TagKeys: z.array(z.string().min(1).max(128)).min(1).max(50),
        })
        .strict(),
      execute: (p) => client.untagResource(p),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ChimeIdentityClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ChimeIdentityClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ChimeIdentityClient());

export type { ClientOptions };
