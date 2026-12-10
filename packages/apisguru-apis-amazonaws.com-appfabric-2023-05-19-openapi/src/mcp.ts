/**
 * Semantic MCP server for the Amazon Web Services AppFabric API.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AppFabricClient,
  type BatchGetUserAccessTasksRequest,
  type ConnectAppAuthorizationRequest,
  type CreateAppAuthorizationRequest,
  type CreateAppBundleRequest,
  type CreateIngestionDestinationRequest,
  type CreateIngestionRequest,
  type JsonObject,
  type StartUserAccessTasksRequest,
  type TagResourceRequest,
  type UpdateAppAuthorizationRequest,
  type UpdateIngestionDestinationRequest,
} from "./client";

const identifierSchema = z
  .string()
  .min(1)
  .max(1011)
  .describe("Amazon Resource Name (ARN) or UUID of the AppFabric resource.");

const arnSchema = z
  .string()
  .min(1)
  .max(1011)
  .regex(/^arn:.+/, "must be an ARN")
  .describe("Amazon Resource Name (ARN) of the resource.");

const tagSchema = z.object({
  key: z.string().min(1).max(128).describe("Tag key."),
  value: z.string().max(256).describe("Tag value."),
});

const paginationShape = {
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Maximum number of results returned per call."),
  nextToken: z
    .string()
    .min(1)
    .max(2048)
    .optional()
    .describe("Pagination token returned by a previous call."),
};

const credentialSchema = z
  .object({
    oauth2Credential: z
      .object({ clientId: z.string().min(1), clientSecret: z.string().min(1) })
      .optional()
      .describe("OAuth2 client credential information."),
    apiKeyCredential: z
      .object({ apiKey: z.string().min(1) })
      .optional()
      .describe("API key credential information."),
  })
  .describe("Credential information for the application.");

const tenantSchema = z.object({
  tenantIdentifier: z.string().min(1).max(1024).describe("The ID of the application tenant."),
  tenantDisplayName: z.string().min(1).max(2048).describe("The display name of the tenant."),
});

const destinationConfigurationSchema = z
  .object({
    auditLog: z
      .object({
        destination: z
          .object({
            s3Bucket: z.object({ bucketName: z.string(), prefix: z.string().optional() }).optional(),
            firehoseStream: z.object({ streamName: z.string() }).optional(),
          })
          .optional(),
      })
      .optional(),
  })
  .describe("Contains information about the destination of ingested data.");

const processingConfigurationSchema = z
  .object({
    auditLog: z
      .object({
        schema: z.enum(["ocsf", "raw"]).describe("The event schema for the audit logs."),
        format: z.enum(["json", "parquet"]).describe("The format for the audit logs."),
      })
      .optional(),
  })
  .describe("Contains information about how ingested data is processed.");

const clientTokenSchema = z
  .string()
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .optional()
  .describe("Idempotency token; a UUID is generated when omitted.");

const appNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("The name of the application, for example SLACK, ASANA, JIRA, M365, ZOOM, OKTA.");

const tagListSchema = z.array(tagSchema).min(0).max(50).optional();

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AppFabricClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AppFabricClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: AppFabricClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: AppFabricClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AppFabricClient {
  if (sharedClient === null) {
    sharedClient = new AppFabricClient();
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
    handler: (input: unknown, client?: AppFabricClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "batchGetUserAccessTasks",
    description: "Gets user access details in a batch request by polling previously started tasks.",
    method: "POST",
    path: "/useraccess/batchget",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      taskIdList: z.array(z.string().uuid()).min(1).max(50).describe("The task IDs to poll."),
    }),
    handler: (input, client) => client.batchGetUserAccessTasks(input as BatchGetUserAccessTasksRequest),
  }),
  defineTool({
    name: "connectAppAuthorization",
    description:
      "Establishes a connection between AppFabric and an application so AppFabric can call its APIs.",
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}/connect",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      appAuthorizationIdentifier: identifierSchema,
      authRequest: z
        .object({
          redirectUri: z.string().max(1024).describe("The redirect URL registered with the application."),
          code: z.string().min(1).max(2048).describe("The authorization code returned by the application."),
        })
        .optional()
        .describe("OAuth2 authorization information, required for oauth2 authorizations."),
    }),
    handler: (input, client) =>
      client.connectAppAuthorization(
        input.appBundleIdentifier,
        input.appAuthorizationIdentifier,
        { authRequest: input.authRequest } as ConnectAppAuthorizationRequest
      ),
  }),
  defineTool({
    name: "createAppAuthorization",
    description: "Creates an app authorization within an app bundle so AppFabric can connect to an application.",
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      app: appNameSchema,
      credential: credentialSchema,
      tenant: tenantSchema,
      authType: z.enum(["oauth2", "apiKey"]).describe("The authorization type."),
      clientToken: clientTokenSchema,
      tags: tagListSchema.describe("Tags to assign to the resource."),
    }),
    handler: (input, client) =>
      client.createAppAuthorization(
        input.appBundleIdentifier,
        {
          app: input.app,
          credential: input.credential,
          tenant: input.tenant,
          authType: input.authType,
          clientToken: input.clientToken,
          tags: input.tags,
        } as CreateAppAuthorizationRequest
      ),
  }),
  defineTool({
    name: "listAppAuthorizations",
    description: "Returns a list of all app authorizations configured for an app bundle.",
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations",
    inputSchema: z.object({ appBundleIdentifier: identifierSchema, ...paginationShape }),
    handler: (input, client) =>
      client.listAppAuthorizations(input.appBundleIdentifier, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
  }),
  defineTool({
    name: "createAppBundle",
    description: "Creates an app bundle to collect data from an application using AppFabric.",
    method: "POST",
    path: "/appbundles",
    inputSchema: z.object({
      clientToken: clientTokenSchema,
      customerManagedKeyIdentifier: identifierSchema
        .optional()
        .describe("ARN of the KMS key used to encrypt the application data."),
      tags: tagListSchema.describe("Tags to assign to the resource."),
    }),
    handler: (input, client) =>
      client.createAppBundle({
        clientToken: input.clientToken,
        customerManagedKeyIdentifier: input.customerManagedKeyIdentifier,
        tags: input.tags,
      } as CreateAppBundleRequest),
  }),
  defineTool({
    name: "listAppBundles",
    description: "Returns a list of app bundles.",
    method: "GET",
    path: "/appbundles",
    inputSchema: z.object({ ...paginationShape }),
    handler: (input, client) =>
      client.listAppBundles({ maxResults: input.maxResults, nextToken: input.nextToken }),
  }),
  defineTool({
    name: "createIngestion",
    description: "Creates a data ingestion for an application.",
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/ingestions",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      app: appNameSchema,
      tenantId: z.string().min(1).max(1024).describe("The ID of the application tenant."),
      ingestionType: z.enum(["auditLog"]).describe("The ingestion type."),
      clientToken: clientTokenSchema,
      tags: tagListSchema.describe("Tags to assign to the resource."),
    }),
    handler: (input, client) =>
      client.createIngestion(input.appBundleIdentifier, {
        app: input.app,
        tenantId: input.tenantId,
        ingestionType: input.ingestionType,
        clientToken: input.clientToken,
        tags: input.tags,
      } as CreateIngestionRequest),
  }),
  defineTool({
    name: "listIngestions",
    description: "Returns a list of all ingestions configured for an app bundle.",
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/ingestions",
    inputSchema: z.object({ appBundleIdentifier: identifierSchema, ...paginationShape }),
    handler: (input, client) =>
      client.listIngestions(input.appBundleIdentifier, {
        maxResults: input.maxResults,
        nextToken: input.nextToken,
      }),
  }),
  defineTool({
    name: "createIngestionDestination",
    description:
      "Creates an ingestion destination specifying how ingested data is processed and where it is delivered.",
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      ingestionIdentifier: identifierSchema,
      processingConfiguration: processingConfigurationSchema,
      destinationConfiguration: destinationConfigurationSchema,
      clientToken: clientTokenSchema,
      tags: tagListSchema.describe("Tags to assign to the resource."),
    }),
    handler: (input, client) =>
      client.createIngestionDestination(input.appBundleIdentifier, input.ingestionIdentifier, {
        processingConfiguration: input.processingConfiguration,
        destinationConfiguration: input.destinationConfiguration,
        clientToken: input.clientToken,
        tags: input.tags,
      } as CreateIngestionDestinationRequest),
  }),
  defineTool({
    name: "listIngestionDestinations",
    description: "Returns a list of all ingestion destinations configured for an ingestion.",
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      ingestionIdentifier: identifierSchema,
      ...paginationShape,
    }),
    handler: (input, client) =>
      client.listIngestionDestinations(
        input.appBundleIdentifier,
        input.ingestionIdentifier,
        { maxResults: input.maxResults, nextToken: input.nextToken }
      ),
  }),
  defineTool({
    name: "deleteAppAuthorization",
    description: "Deletes an app authorization after its associated ingestion has been deleted.",
    method: "DELETE",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      appAuthorizationIdentifier: identifierSchema,
    }),
    handler: (input, client) =>
      client.deleteAppAuthorization(input.appBundleIdentifier, input.appAuthorizationIdentifier),
  }),
  defineTool({
    name: "getAppAuthorization",
    description: "Returns information about an app authorization.",
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      appAuthorizationIdentifier: identifierSchema,
    }),
    handler: (input, client) =>
      client.getAppAuthorization(input.appBundleIdentifier, input.appAuthorizationIdentifier),
  }),
  defineTool({
    name: "updateAppAuthorization",
    description:
      "Updates an app authorization. A connected authorization returns to PendingConnect after an update.",
    method: "PATCH",
    path: "/appbundles/{appBundleIdentifier}/appauthorizations/{appAuthorizationIdentifier}",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      appAuthorizationIdentifier: identifierSchema,
      credential: credentialSchema.optional(),
      tenant: tenantSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateAppAuthorization(
        input.appBundleIdentifier,
        input.appAuthorizationIdentifier,
        { credential: input.credential, tenant: input.tenant } as UpdateAppAuthorizationRequest
      ),
  }),
  defineTool({
    name: "deleteAppBundle",
    description: "Deletes an app bundle after all associated app authorizations have been deleted.",
    method: "DELETE",
    path: "/appbundles/{appBundleIdentifier}",
    inputSchema: z.object({ appBundleIdentifier: identifierSchema }),
    handler: (input, client) => client.deleteAppBundle(input.appBundleIdentifier),
  }),
  defineTool({
    name: "getAppBundle",
    description: "Returns information about an app bundle.",
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}",
    inputSchema: z.object({ appBundleIdentifier: identifierSchema }),
    handler: (input, client) => client.getAppBundle(input.appBundleIdentifier),
  }),
  defineTool({
    name: "deleteIngestion",
    description: "Deletes an ingestion after it is stopped and its ingestion destinations are deleted.",
    method: "DELETE",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      ingestionIdentifier: identifierSchema,
    }),
    handler: (input, client) =>
      client.deleteIngestion(input.appBundleIdentifier, input.ingestionIdentifier),
  }),
  defineTool({
    name: "getIngestion",
    description: "Returns information about an ingestion.",
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      ingestionIdentifier: identifierSchema,
    }),
    handler: (input, client) =>
      client.getIngestion(input.appBundleIdentifier, input.ingestionIdentifier),
  }),
  defineTool({
    name: "deleteIngestionDestination",
    description:
      "Deletes an ingestion destination, removing the association between an ingestion and its destination.",
    method: "DELETE",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      ingestionIdentifier: identifierSchema,
      ingestionDestinationIdentifier: identifierSchema,
    }),
    handler: (input, client) =>
      client.deleteIngestionDestination(
        input.appBundleIdentifier,
        input.ingestionIdentifier,
        input.ingestionDestinationIdentifier
      ),
  }),
  defineTool({
    name: "getIngestionDestination",
    description: "Returns information about an ingestion destination.",
    method: "GET",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      ingestionIdentifier: identifierSchema,
      ingestionDestinationIdentifier: identifierSchema,
    }),
    handler: (input, client) =>
      client.getIngestionDestination(
        input.appBundleIdentifier,
        input.ingestionIdentifier,
        input.ingestionDestinationIdentifier
      ),
  }),
  defineTool({
    name: "updateIngestionDestination",
    description: "Updates an ingestion destination's processing and delivery configuration.",
    method: "PATCH",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/ingestiondestinations/{ingestionDestinationIdentifier}",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      ingestionIdentifier: identifierSchema,
      ingestionDestinationIdentifier: identifierSchema,
      destinationConfiguration: destinationConfigurationSchema,
    }),
    handler: (input, client) =>
      client.updateIngestionDestination(
        input.appBundleIdentifier,
        input.ingestionIdentifier,
        input.ingestionDestinationIdentifier,
        {
          destinationConfiguration: input.destinationConfiguration,
        } as UpdateIngestionDestinationRequest
      ),
  }),
  defineTool({
    name: "listTagsForResource",
    description: "Returns a list of tags for a resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema }),
    handler: (input, client) => client.listTagsForResource(input.resourceArn),
  }),
  defineTool({
    name: "tagResource",
    description: "Assigns one or more tags (key-value pairs) to the specified resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tags: z.array(tagSchema).min(0).max(50).describe("The tags to assign to the resource."),
    }),
    handler: (input, client) =>
      client.tagResource(input.resourceArn, { tags: input.tags } as TagResourceRequest),
  }),
  defineTool({
    name: "startIngestion",
    description: "Starts (enables) an ingestion, which collects data from an application.",
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/start",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      ingestionIdentifier: identifierSchema,
    }),
    handler: (input, client) =>
      client.startIngestion(input.appBundleIdentifier, input.ingestionIdentifier),
  }),
  defineTool({
    name: "startUserAccessTasks",
    description:
      "Starts tasks that search user access status for a specific email address across applications.",
    method: "POST",
    path: "/useraccess/start",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      email: z
        .string()
        .max(320)
        .regex(/^[a-zA-Z0-9.!#$%&’*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*$/, "must be an email address")
        .describe("The email address of the target user."),
    }),
    handler: (input, client) => client.startUserAccessTasks(input as StartUserAccessTasksRequest),
  }),
  defineTool({
    name: "stopIngestion",
    description: "Stops (disables) an ingestion.",
    method: "POST",
    path: "/appbundles/{appBundleIdentifier}/ingestions/{ingestionIdentifier}/stop",
    inputSchema: z.object({
      appBundleIdentifier: identifierSchema,
      ingestionIdentifier: identifierSchema,
    }),
    handler: (input, client) =>
      client.stopIngestion(input.appBundleIdentifier, input.ingestionIdentifier),
  }),
  defineTool({
    name: "untagResource",
    description: "Removes a tag or tags from a resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z
        .array(z.string().min(1).max(128))
        .min(0)
        .max(200)
        .describe("The keys of the tags to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input.resourceArn, input.tagKeys),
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
  client?: AppFabricClient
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
