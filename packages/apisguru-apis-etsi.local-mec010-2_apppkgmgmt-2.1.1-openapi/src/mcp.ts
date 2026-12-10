import { z } from "zod";
import { ApiError, OrchidClient, type AppPkgInfo, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the ETSI MEC AppPkgMgmt API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-etsi.local-mec010-2_apppkgmgmt-2.1.1-openapi";
const SERVER_VERSION = "2.1.1";

const filterShape = {
  filter: z.string().optional().describe("Attribute-based filtering parameters per ETSI GS MEC 009"),
  all_fields: z.string().optional().describe("Include all complex attributes in the response"),
  fields: z.string().optional().describe("Complex attributes to include in the response"),
  exclude_fields: z.string().optional().describe("Complex attributes to exclude from the response"),
  exclude_default: z.string().optional().describe("Exclude the following complex attributes from the response"),
};

const filterSchema = z.object(filterShape).strict();

const appPkgIdSchema = z
  .object({
    appPkgId: z.string().min(1).describe("Identifier of an on-boarded individual application package"),
  })
  .strict();

const appPkgIdFilterSchema = z
  .object({
    appPkgId: z.string().min(1).describe("Identifier of an on-boarded individual application package"),
    ...filterShape,
  })
  .strict();

const appDIdSchema = z
  .object({
    appDId: z.string().min(1).describe("Identifier of an application descriptor"),
  })
  .strict();

const appDIdFilterSchema = z
  .object({
    appDId: z.string().min(1).describe("Identifier of an application descriptor"),
    ...filterShape,
  })
  .strict();

const checksumSchema = z
  .object({
    algorithm: z.string().min(1).describe("Checksum algorithm, e.g. SHA-256"),
    hash: z.string().min(1).describe("Hexadecimal value of the checksum"),
  })
  .strict();

const createAppPkgSchema = z
  .object({
    appPkgName: z.string().min(1).describe("Name of the application package to be onboarded"),
    appPkgVersion: z.string().min(1).describe("Version of the application package to be onboarded"),
    appPkgPath: z.string().min(1).describe("URI locating the application package content"),
    appProvider: z.string().optional().describe("Provider name of the application package"),
    checksum: checksumSchema,
    userDefinedData: z.record(z.unknown()).optional().describe("Vendor specific key/value data"),
  })
  .strict();

const modificationSchema = z
  .object({
    appPkgId: z.string().min(1).describe("Identifier of an on-boarded individual application package"),
    operationState: z.enum(["DISABLED", "ENABLED"]).describe("Operational state to be set"),
  })
  .strict();

const uploadSchema = z
  .object({
    appPkgId: z.string().min(1).describe("Identifier of an on-boarded individual application package"),
    content: z.string().min(1).describe("Application package archive content (base64 or raw text payload)"),
  })
  .strict();

const uploadByAppDSchema = z
  .object({
    appDId: z.string().min(1).describe("Identifier of an application descriptor"),
    content: z.string().min(1).describe("Application package archive content (base64 or raw text payload)"),
  })
  .strict();

const subscriptionTypeSchema = z.enum([
  "AppPackageOnBoarding",
  "AppPacakgeOperationChange",
  "AppPackageDeletion",
]);

const createSubscriptionSchema = z
  .object({
    callbackUri: z.string().url().describe("URI of the endpoint the notification is sent to"),
    subsctiptionType: subscriptionTypeSchema.describe("Subscribed notification type"),
    appPkgFilter: z.array(z.string()).optional().describe("Attribute-based filters on application packages"),
  })
  .strict();

const subscriptionIdSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Identifier of an individual subscription"),
  })
  .strict();

const notificationSchema = z
  .object({
    id: z.string().min(1).describe("Notification identifier"),
    notificationType: z
      .enum(["AppPackageOnBoarded", "AppPacakgeEnabled", "AppPacakgeDisabled", "AppPackageDeleted"])
      .describe("Discriminator for the notification type"),
    subscriptionId: z.string().min(1).describe("Identifier of the subscription related to this notification"),
    timeStamp: z
      .object({
        seconds: z.number().int().nonnegative().describe("Seconds part of the Unix time"),
        nanoSeconds: z.number().int().nonnegative().describe("Nanoseconds part of the Unix time"),
      })
      .strict(),
    appPkgId: z.string().min(1).describe("Identifier of the onboarded application package"),
    appDId: z.string().min(1).describe("Identifier of the application descriptor"),
    operationalState: z.enum(["DISABLED", "ENABLED"]).describe("Operational state of the package"),
    _links: z
      .object({ subscription: z.object({ href: z.string().url() }).strict() })
      .strict()
      .describe("Links related to this notification"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

async function run<S extends z.ZodTypeAny, O>(
  schema: S,
  input: unknown,
  execute: (parsed: z.infer<S>) => Promise<O>
): Promise<McpToolResult> {
  let parsed: z.infer<S>;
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

interface ToolDef<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: S;
  readonly exec: (client: OrchidClient, input: z.infer<S>) => Promise<unknown>;
}

function bind<S extends z.ZodTypeAny>(client: OrchidClient, def: ToolDef<S>): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input) => run(def.schema, input, (parsed) => def.exec(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    bind(client, {
      name: "list_app_packages",
      description: "Query information relating to on-boarded application packages in the MEO (GET /app_packages).",
      method: "GET",
      path: "/app_packages",
      operationId: "app_packagesGET",
      schema: filterSchema,
      exec: (c, v): Promise<AppPkgInfo[]> => c.listAppPackages(v),
    }),
    bind(client, {
      name: "create_app_package",
      description: "Create a resource for on-boarding an application package to a MEO (POST /app_packages).",
      method: "POST",
      path: "/app_packages",
      operationId: "app_packagesPOST",
      schema: createAppPkgSchema,
      exec: (c, v): Promise<AppPkgInfo[]> => c.createAppPackage(v),
    }),
    bind(client, {
      name: "get_app_package",
      description: "Query information related to one application package (GET /app_packages/{appPkgId}).",
      method: "GET",
      path: "/app_packages/{appPkgId}",
      operationId: "app_packageGET",
      schema: appPkgIdSchema,
      exec: (c, v): Promise<AppPkgInfo> => c.getAppPackage(v.appPkgId),
    }),
    bind(client, {
      name: "update_app_package_state",
      description: "Update the operational state of an application package (PATCH /app_packages/{appPkgId}).",
      method: "PATCH",
      path: "/app_packages/{appPkgId}",
      operationId: "app_packagePATCH",
      schema: modificationSchema,
      exec: (c, v) => c.updateAppPackage(v.appPkgId, { operationState: v.operationState }),
    }),
    bind(client, {
      name: "delete_app_package",
      description: "Delete an individual application package resource (DELETE /app_packages/{appPkgId}).",
      method: "DELETE",
      path: "/app_packages/{appPkgId}",
      operationId: "app_packageDELETE",
      schema: appPkgIdSchema,
      exec: (c, v): Promise<void> => c.deleteAppPackage(v.appPkgId),
    }),
    bind(client, {
      name: "get_app_descriptor",
      description: "Read the AppD content of an on-boarded package (GET /app_packages/{appPkgId}/appd).",
      method: "GET",
      path: "/app_packages/{appPkgId}/appd",
      operationId: "appPkgIdGET",
      schema: appPkgIdFilterSchema,
      exec: (c, v): Promise<string> => c.getAppDescriptor(v.appPkgId, v),
    }),
    bind(client, {
      name: "get_package_content",
      description: "Fetch the package content by appPkgId (GET /app_packages/{appPkgId}/package_content).",
      method: "GET",
      path: "/app_packages/{appPkgId}/package_content",
      operationId: "appPkgGET",
      schema: appPkgIdSchema,
      exec: (c, v): Promise<string> => c.getPackageContent(v.appPkgId),
    }),
    bind(client, {
      name: "upload_package_content",
      description: "Upload application package content by appPkgId (PUT /app_packages/{appPkgId}/package_content).",
      method: "PUT",
      path: "/app_packages/{appPkgId}/package_content",
      operationId: "appPkgPUT",
      schema: uploadSchema,
      exec: (c, v): Promise<void> => c.uploadPackageContent(v.appPkgId, v.content),
    }),
    bind(client, {
      name: "get_app_descriptor_by_appd",
      description: "Read the AppD content by AppD id (GET /onboarded_app_packages/{appDId}/appd).",
      method: "GET",
      path: "/onboarded_app_packages/{appDId}/appd",
      operationId: "appDGET",
      schema: appDIdFilterSchema,
      exec: (c, v): Promise<string> => c.getAppDescriptorByAppD(v.appDId, v),
    }),
    bind(client, {
      name: "get_package_content_by_appd",
      description: "Fetch package content by AppD id (GET /onboarded_app_packages/{appDId}/package_content).",
      method: "GET",
      path: "/onboarded_app_packages/{appDId}/package_content",
      operationId: "appDIdGET",
      schema: appDIdSchema,
      exec: (c, v): Promise<string> => c.getPackageContentByAppD(v.appDId),
    }),
    bind(client, {
      name: "upload_package_content_by_appd",
      description: "Upload package content by AppD id (PUT /onboarded_app_packages/{appDId}/package_content).",
      method: "PUT",
      path: "/onboarded_app_packages/{appDId}/package_content",
      operationId: "appDIdPUT",
      schema: uploadByAppDSchema,
      exec: (c, v): Promise<void> => c.uploadPackageContentByAppD(v.appDId, v.content),
    }),
    bind(client, {
      name: "list_subscriptions",
      description: "Retrieve subscriptions to application package resources (GET /subscriptions).",
      method: "GET",
      path: "/subscriptions",
      operationId: "subscriptionsGET",
      schema: z.object({}).strict(),
      exec: (c) => c.listSubscriptions(),
    }),
    bind(client, {
      name: "create_subscription",
      description: "Subscribe to notifications about on-boarding an application package (POST /subscriptions).",
      method: "POST",
      path: "/subscriptions",
      operationId: "subscriptionsPOST",
      schema: createSubscriptionSchema,
      exec: (c, v) => c.createSubscription(v),
    }),
    bind(client, {
      name: "get_subscription",
      description: "Represent an individual subscription (GET /subscriptions/{subscriptionId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}",
      operationId: "individualSubscriptionGET",
      schema: subscriptionIdSchema,
      exec: (c, v) => c.getSubscription(v.subscriptionId),
    }),
    bind(client, {
      name: "delete_subscription",
      description: "Delete an individual subscription (DELETE /subscriptions/{subscriptionId}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}",
      operationId: "individualSubscriptionDELETE",
      schema: subscriptionIdSchema,
      exec: (c, v): Promise<void> => c.deleteSubscription(v.subscriptionId),
    }),
    bind(client, {
      name: "send_app_package_notification",
      description: "Register a notification endpoint for package operations (POST /user_defined_notification).",
      method: "POST",
      path: "/user_defined_notification",
      operationId: "app_pkg_notificationPOST",
      schema: notificationSchema,
      exec: (c, v): Promise<void> => c.sendNotification(v),
    }),
  ];
  return tools;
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
