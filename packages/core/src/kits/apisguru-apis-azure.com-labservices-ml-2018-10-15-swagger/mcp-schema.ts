import { z } from "zod";
import { ApiError } from "./client";
import { redactSecrets } from "./guard";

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

/** Semantic MCP server exposing every operation of the Managed Labs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

export const SERVER_NAME = "apisguru-apis-azure.com-labservices-ml-2018-10-15-swagger";
export const SERVER_VERSION = "0.0.1";

/** Tool names and endpoint paths are restricted to this inert character set. */
const SAFE_NAME = /^[A-Za-z0-9_./{}-]+$/;

export const GLOBAL_USER = "/providers/Microsoft.LabServices/users/{userName}";
export const LAB_ACCOUNT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}";
export const LAB = `${LAB_ACCOUNT}/labs/{labName}`;
export const ENV_SETTING = `${LAB}/environmentsettings/{environmentSettingName}`;
export const ENV = `${ENV_SETTING}/environments/{environmentName}`;
export const GALLERY = `${LAB_ACCOUNT}/galleryimages/{galleryImageName}`;
export const LAB_USERS = `${LAB}/users`;
export const LAB_USER = `${LAB_USERS}/{userName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription ID (GUID).");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const labAccountNameSchema = z.string().min(1).max(128).describe("The name of the lab account.");

const labNameSchema = z.string().min(1).max(128).describe("The name of the lab.");

const environmentSettingNameSchema = z.string().min(1).max(128).describe("The name of the environment setting.");

const environmentNameSchema = z.string().min(1).max(128).describe("The name of the environment.");

const galleryImageNameSchema = z.string().min(1).max(128).describe("The name of the gallery image.");

const userNameSchema = z.string().min(1).max(128).describe("The name of the user.");

const locationNameSchema = z.string().min(1).max(128).describe("The name of the Azure location.");

const operationNameSchema = z.string().min(1).max(256).describe("The name of the long running operation.");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2018-10-15).");

const expandSchema = z
  .string()
  .max(512)
  .optional()
  .describe("Specify the $expand query, e.g. 'properties($expand=sizeConfiguration)'.");
const filterSchema = z.string().max(512).optional().describe("The filter to apply to the operation.");
const topSchema = z.number().int().min(1).max(100).optional().describe("The maximum number of resources to return.");
const orderbySchema = z
  .string()
  .max(256)
  .optional()
  .describe("The ordering expression for the results, using OData notation.");

const accountShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  labAccountName: labAccountNameSchema,
  apiVersion: apiVersionSchema,
};

const labShape = { ...accountShape, labName: labNameSchema };
const settingShape = { ...labShape, environmentSettingName: environmentSettingNameSchema };
const envShape = { ...settingShape, environmentName: environmentNameSchema };
const galleryShape = { ...accountShape, galleryImageName: galleryImageNameSchema };
const labUserShape = { ...labShape, userName: userNameSchema };
const listShape = {
  $expand: expandSchema,
  $filter: filterSchema,
  $top: topSchema,
  $orderby: orderbySchema,
};

const resourceBodySchema = z
  .object({
    id: z.string().max(2048).optional(),
    name: z.string().max(256).optional(),
    type: z.string().max(256).optional(),
    location: z.string().max(128).optional(),
    tags: z.record(z.string().max(256)).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict()
  .describe("An Azure resource envelope.");

const environmentOperationsPayloadSchema = z
  .object({ environmentId: z.string().min(1).max(2048).describe("The resourceId of the environment.") })
  .strict();

const resetPasswordPayloadSchema = z
  .object({
    environmentId: z.string().min(1).max(2048).describe("The resourceId of the environment."),
    password: z.string().max(256).optional().describe("The password to assign to the user."),
    username: z.string().max(128).optional().describe("The username for which the password will be reset."),
  })
  .strict();

const operationStatusPayloadSchema = z
  .object({ operationUrl: z.string().min(1).max(2048).describe("The operation url of the long running operation.") })
  .strict();

const operationBatchStatusPayloadSchema = z
  .object({
    urls: z.array(z.string().min(1).max(2048)).min(1).max(50).describe("The operation urls to poll."),
  })
  .strict();

const listEnvironmentsPayloadSchema = z
  .object({ labId: z.string().max(2048).optional().describe("The resource Id of the lab.") })
  .strict();

const registerPayloadSchema = z
  .object({ registrationCode: z.string().max(256).optional().describe("The registration code of the lab.") })
  .strict();

const personalPreferencesPayloadSchema = z
  .object({
    addRemove: z.enum(["Add", "Remove"]).optional().describe("Whether to add or remove a favorite lab."),
    labAccountResourceId: z.string().max(2048).optional().describe("Resource Id of the lab account."),
    labResourceId: z.string().max(2048).optional().describe("Resource Id of the lab to add/remove from favorites."),
  })
  .strict();

const addUsersPayloadSchema = z
  .object({
    emailAddresses: z.array(z.string().min(3).max(320)).min(1).max(100).describe("List of user email addresses."),
  })
  .strict();

const publishPayloadSchema = z
  .object({ useExistingImage: z.boolean().optional().describe("Whether to use the existing VM image.") })
  .strict();

const createLabPropertiesSchema = z
  .object({
    name: z.string().min(1).max(128).describe("The name of the resource."),
    location: z.string().max(128).optional().describe("The location of the resource."),
    tags: z.record(z.string().max(256)).optional().describe("The tags of the resource."),
    labCreationParameters: z
      .object({ maxUsersInLab: z.number().int().min(1).max(1000).optional() })
      .strict()
      .optional()
      .describe("Settings related to creating a lab."),
    environmentSettingCreationParameters: z
      .record(z.unknown())
      .optional()
      .describe("Settings related to creating an environment setting."),
  })
  .strict();

/** Every schema and shape a tool part needs, grouped for one import. */
export const S = {
  subscriptionIdSchema,
  resourceGroupNameSchema,
  labAccountNameSchema,
  labNameSchema,
  environmentSettingNameSchema,
  environmentNameSchema,
  galleryImageNameSchema,
  userNameSchema,
  locationNameSchema,
  operationNameSchema,
  apiVersionSchema,
  expandSchema,
  accountShape,
  labShape,
  settingShape,
  envShape,
  galleryShape,
  labUserShape,
  listShape,
  resourceBodySchema,
  environmentOperationsPayloadSchema,
  resetPasswordPayloadSchema,
  operationStatusPayloadSchema,
  operationBatchStatusPayloadSchema,
  listEnvironmentsPayloadSchema,
  registerPayloadSchema,
  personalPreferencesPayloadSchema,
  addUsersPayloadSchema,
  publishPayloadSchema,
  createLabPropertiesSchema,
};

/** Parameter objects derived from the shared shapes. */
export const P = {
  account: (p: z.infer<z.ZodObject<typeof accountShape>>) => ({
    subscriptionId: p.subscriptionId,
    resourceGroupName: p.resourceGroupName,
    labAccountName: p.labAccountName,
  }),
  lab: (p: z.infer<z.ZodObject<typeof labShape>>) => ({
    subscriptionId: p.subscriptionId,
    resourceGroupName: p.resourceGroupName,
    labAccountName: p.labAccountName,
    labName: p.labName,
  }),
  setting: (p: z.infer<z.ZodObject<typeof settingShape>>) => ({
    subscriptionId: p.subscriptionId,
    resourceGroupName: p.resourceGroupName,
    labAccountName: p.labAccountName,
    labName: p.labName,
    environmentSettingName: p.environmentSettingName,
  }),
  env: (p: z.infer<z.ZodObject<typeof envShape>>) => ({
    subscriptionId: p.subscriptionId,
    resourceGroupName: p.resourceGroupName,
    labAccountName: p.labAccountName,
    labName: p.labName,
    environmentSettingName: p.environmentSettingName,
    environmentName: p.environmentName,
  }),
  user: (p: z.infer<z.ZodObject<typeof labUserShape>>) => ({
    subscriptionId: p.subscriptionId,
    resourceGroupName: p.resourceGroupName,
    labAccountName: p.labAccountName,
    labName: p.labName,
    userName: p.userName,
  }),
};

/** Refuse endpoint metadata that could smuggle a path or a header. */
export function assertSafeEndpoint(name: string, path: string): void {
  if (!SAFE_NAME.test(name)) {
    throw new Error(`Unsafe tool name: ${name}`);
  }
  if (!SAFE_NAME.test(path) || !path.startsWith("/") || path.includes("..")) {
    throw new Error(`Unsafe tool path: ${path}`);
  }
}

export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Errors are redacted and never echo a credential. */
export function errorResult(error: unknown, secrets: readonly string[] = []): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, secrets);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

export async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error("Invalid tool input"));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}
