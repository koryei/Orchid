import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type AddUsersPayload,
  type ClientOptions,
  type CreateLabProperties,
  type Environment,
  type EnvironmentOperationsPayload,
  type EnvironmentSetting,
  type GalleryImage,
  type GetEnvironmentResponse,
  type GetPersonalPreferencesResponse,
  type GetRegionalAvailabilityResponse,
  type Lab,
  type LabAccount,
  type LabUser,
  type ListEnvironmentsPayload,
  type ListEnvironmentsResponse,
  type ListLabsResponse,
  type OperationBatchStatusPayload,
  type OperationBatchStatusResponse,
  type OperationResult,
  type OperationStatusPayload,
  type OperationStatusResponse,
  type PageOf,
  type PersonalPreferencesOperationsPayload,
  type ProviderOperationResult,
  type PublishPayload,
  type RegisterPayload,
  type ResetPasswordPayload,
} from "./client";
import { redactSecrets, sanitizeRecord } from "./guard";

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

const SERVER_NAME = "apisguru-apis-azure.com-labservices-ml-2018-10-15-swagger";
const SERVER_VERSION = "0.0.1";

/** Tool names and endpoint paths are restricted to this inert character set. */
const SAFE_NAME = /^[A-Za-z0-9_./{}-]+$/;

const GLOBAL_USER = "/providers/Microsoft.LabServices/users/{userName}";
const LAB_ACCOUNT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts/{labAccountName}";
const LAB = `${LAB_ACCOUNT}/labs/{labName}`;
const ENV_SETTING = `${LAB}/environmentsettings/{environmentSettingName}`;
const ENV = `${ENV_SETTING}/environments/{environmentName}`;
const GALLERY = `${LAB_ACCOUNT}/galleryimages/{galleryImageName}`;
const LAB_USERS = `${LAB}/users`;
const LAB_USER = `${LAB_USERS}/{userName}`;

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

const labAccountNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the lab account.");

const labNameSchema = z.string().min(1).max(128).describe("The name of the lab.");

const environmentSettingNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the environment setting.");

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
    urls: z
      .array(z.string().min(1).max(2048))
      .min(1)
      .max(50)
      .describe("The operation urls to poll."),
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
    emailAddresses: z
      .array(z.string().min(3).max(320))
      .min(1)
      .max(100)
      .describe("List of user email addresses."),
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

/** Refuse endpoint metadata that could smuggle a path or a header. */
function assertSafeEndpoint(name: string, path: string): void {
  if (!SAFE_NAME.test(name)) {
    throw new Error(`Unsafe tool name: ${name}`);
  }
  if (!SAFE_NAME.test(path) || !path.startsWith("/") || path.includes("..")) {
    throw new Error(`Unsafe tool path: ${path}`);
  }
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Errors are redacted and never echo a credential. */
function errorResult(error: unknown, secrets: readonly string[] = []): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, secrets);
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
    return errorResult(new Error("Invalid tool input"));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 *
 * Every tool mirrors exactly one `(METHOD, path)` pair of the OpenAPI document.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const accountParams = (p: z.infer<z.ZodObject<typeof accountShape>>) => ({
    subscriptionId: p.subscriptionId,
    resourceGroupName: p.resourceGroupName,
    labAccountName: p.labAccountName,
  });
  const labParams = (p: z.infer<z.ZodObject<typeof labShape>>) => ({
    ...accountParams(p),
    labName: p.labName,
  });
  const settingParams = (p: z.infer<z.ZodObject<typeof settingShape>>) => ({
    ...labParams(p),
    environmentSettingName: p.environmentSettingName,
  });
  const envParams = (p: z.infer<z.ZodObject<typeof envShape>>) => ({
    ...settingParams(p),
    environmentName: p.environmentName,
  });
  const userParams = (p: z.infer<z.ZodObject<typeof labUserShape>>) => ({
    ...labParams(p),
    userName: p.userName,
  });

  return [
    {
      name: "provider_operations_list",
      description: "Lists the REST API operations supported by the Microsoft.LabServices resource provider.",
      method: "GET",
      path: "/providers/Microsoft.LabServices/operations",
      operationId: "ProviderOperations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(z.object({ apiVersion: apiVersionSchema }).strict(), input, async (p): Promise<ProviderOperationResult> =>
          client.providerOperationsList({ apiVersion: p.apiVersion })
        ),
    },
    {
      name: "global_users_get_environment",
      description: "Gets the virtual machine details of an environment for a user.",
      method: "POST",
      path: `${GLOBAL_USER}/getEnvironment`,
      operationId: "GlobalUsers_GetEnvironment",
      inputSchema: z
        .object({
          userName: userNameSchema,
          body: environmentOperationsPayloadSchema,
          $expand: expandSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              userName: userNameSchema,
              body: environmentOperationsPayloadSchema,
              $expand: expandSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<GetEnvironmentResponse> =>
            client.globalUsersGetEnvironment(
              p.userName,
              p.body as EnvironmentOperationsPayload,
              { $expand: p.$expand },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "global_users_get_operation_batch_status",
      description: "Gets the status of a batch of long running operations.",
      method: "POST",
      path: `${GLOBAL_USER}/getOperationBatchStatus`,
      operationId: "GlobalUsers_GetOperationBatchStatus",
      inputSchema: z
        .object({ userName: userNameSchema, body: operationBatchStatusPayloadSchema, apiVersion: apiVersionSchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ userName: userNameSchema, body: operationBatchStatusPayloadSchema, apiVersion: apiVersionSchema })
            .strict(),
          input,
          async (p): Promise<OperationBatchStatusResponse> =>
            client.globalUsersGetOperationBatchStatus(
              p.userName,
              p.body as OperationBatchStatusPayload,
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "global_users_get_operation_status",
      description: "Gets the status of a long running operation.",
      method: "POST",
      path: `${GLOBAL_USER}/getOperationStatus`,
      operationId: "GlobalUsers_GetOperationStatus",
      inputSchema: z
        .object({ userName: userNameSchema, body: operationStatusPayloadSchema, apiVersion: apiVersionSchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ userName: userNameSchema, body: operationStatusPayloadSchema, apiVersion: apiVersionSchema })
            .strict(),
          input,
          async (p): Promise<OperationStatusResponse> =>
            client.globalUsersGetOperationStatus(p.userName, p.body as OperationStatusPayload, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "global_users_get_personal_preferences",
      description: "Gets the personal preferences (favorite labs) of a user.",
      method: "POST",
      path: `${GLOBAL_USER}/getPersonalPreferences`,
      operationId: "GlobalUsers_GetPersonalPreferences",
      inputSchema: z
        .object({ userName: userNameSchema, body: personalPreferencesPayloadSchema, apiVersion: apiVersionSchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ userName: userNameSchema, body: personalPreferencesPayloadSchema, apiVersion: apiVersionSchema })
            .strict(),
          input,
          async (p): Promise<GetPersonalPreferencesResponse> =>
            client.globalUsersGetPersonalPreferences(
              p.userName,
              p.body as PersonalPreferencesOperationsPayload,
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "global_users_list_environments",
      description: "Lists the environments owned by a user.",
      method: "POST",
      path: `${GLOBAL_USER}/listEnvironments`,
      operationId: "GlobalUsers_ListEnvironments",
      inputSchema: z
        .object({ userName: userNameSchema, body: listEnvironmentsPayloadSchema, apiVersion: apiVersionSchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ userName: userNameSchema, body: listEnvironmentsPayloadSchema, apiVersion: apiVersionSchema })
            .strict(),
          input,
          async (p): Promise<ListEnvironmentsResponse> =>
            client.globalUsersListEnvironments(p.userName, p.body as ListEnvironmentsPayload, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "global_users_list_labs",
      description: "Lists the labs available to a user.",
      method: "POST",
      path: `${GLOBAL_USER}/listLabs`,
      operationId: "GlobalUsers_ListLabs",
      inputSchema: z.object({ userName: userNameSchema, apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ userName: userNameSchema, apiVersion: apiVersionSchema }).strict(),
          input,
          async (p): Promise<ListLabsResponse> =>
            client.globalUsersListLabs(p.userName, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "global_users_register",
      description: "Registers a user to a managed lab.",
      method: "POST",
      path: `${GLOBAL_USER}/register`,
      operationId: "GlobalUsers_Register",
      inputSchema: z
        .object({ userName: userNameSchema, body: registerPayloadSchema, apiVersion: apiVersionSchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ userName: userNameSchema, body: registerPayloadSchema, apiVersion: apiVersionSchema })
            .strict(),
          input,
          async (p): Promise<void> =>
            client.globalUsersRegister(p.userName, p.body as RegisterPayload, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "global_users_reset_password",
      description: "Resets the user password on an environment (long running operation).",
      method: "POST",
      path: `${GLOBAL_USER}/resetPassword`,
      operationId: "GlobalUsers_ResetPassword",
      inputSchema: z
        .object({ userName: userNameSchema, body: resetPasswordPayloadSchema, apiVersion: apiVersionSchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ userName: userNameSchema, body: resetPasswordPayloadSchema, apiVersion: apiVersionSchema })
            .strict(),
          input,
          async (p): Promise<void> =>
            client.globalUsersResetPassword(p.userName, p.body as ResetPasswordPayload, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "global_users_start_environment",
      description: "Starts all resources inside an environment (long running operation).",
      method: "POST",
      path: `${GLOBAL_USER}/startEnvironment`,
      operationId: "GlobalUsers_StartEnvironment",
      inputSchema: z
        .object({
          userName: userNameSchema,
          body: environmentOperationsPayloadSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              userName: userNameSchema,
              body: environmentOperationsPayloadSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<void> =>
            client.globalUsersStartEnvironment(p.userName, p.body as EnvironmentOperationsPayload, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "global_users_stop_environment",
      description: "Stops all resources inside an environment (long running operation).",
      method: "POST",
      path: `${GLOBAL_USER}/stopEnvironment`,
      operationId: "GlobalUsers_StopEnvironment",
      inputSchema: z
        .object({
          userName: userNameSchema,
          body: environmentOperationsPayloadSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              userName: userNameSchema,
              body: environmentOperationsPayloadSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<void> =>
            client.globalUsersStopEnvironment(p.userName, p.body as EnvironmentOperationsPayload, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "lab_accounts_list_by_subscription",
      description: "Lists the lab accounts in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/labaccounts",
      operationId: "LabAccounts_ListBySubscription",
      inputSchema: z.object({ subscriptionId: subscriptionIdSchema, ...listShape, apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(
          z
            .object({ subscriptionId: subscriptionIdSchema, ...listShape, apiVersion: apiVersionSchema })
            .strict(),
          input,
          async (p): Promise<PageOf<LabAccount>> =>
            client.labAccountsListBySubscription(
              p.subscriptionId,
              { $expand: p.$expand, $filter: p.$filter, $top: p.$top, $orderby: p.$orderby },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "operations_get",
      description: "Gets the status of a long running operation by location and operation name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.LabServices/locations/{locationName}/operations/{operationName}",
      operationId: "Operations_Get",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          locationName: locationNameSchema,
          operationName: operationNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              locationName: locationNameSchema,
              operationName: operationNameSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<OperationResult> =>
            client.operationsGet(p.subscriptionId, p.locationName, p.operationName, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "lab_accounts_list_by_resource_group",
      description: "Lists the lab accounts in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.LabServices/labaccounts",
      operationId: "LabAccounts_ListByResourceGroup",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          ...listShape,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              ...listShape,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (p): Promise<PageOf<LabAccount>> =>
            client.labAccountsListByResourceGroup(
              { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName },
              { $expand: p.$expand, $filter: p.$filter, $top: p.$top, $orderby: p.$orderby },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "lab_accounts_get",
      description: "Gets a lab account.",
      method: "GET",
      path: LAB_ACCOUNT,
      operationId: "LabAccounts_Get",
      inputSchema: z.object({ ...accountShape, $expand: expandSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...accountShape, $expand: expandSchema }).strict(),
          input,
          async (p): Promise<LabAccount> =>
            client.labAccountsGet(accountParams(p), { $expand: p.$expand }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "lab_accounts_create_or_update",
      description: "Creates or replaces an existing lab account.",
      method: "PUT",
      path: LAB_ACCOUNT,
      operationId: "LabAccounts_CreateOrUpdate",
      inputSchema: z.object({ ...accountShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...accountShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<LabAccount> =>
            client.labAccountsCreateOrUpdate(accountParams(p), p.body as LabAccount, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "lab_accounts_update",
      description: "Modifies the properties of a lab account.",
      method: "PATCH",
      path: LAB_ACCOUNT,
      operationId: "LabAccounts_Update",
      inputSchema: z.object({ ...accountShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...accountShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<LabAccount> =>
            client.labAccountsUpdate(accountParams(p), p.body as LabAccount, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "lab_accounts_delete",
      description: "Deletes a lab account (long running operation).",
      method: "DELETE",
      path: LAB_ACCOUNT,
      operationId: "LabAccounts_Delete",
      inputSchema: z.object({ ...accountShape }).strict(),
      handler: (input) =>
        run(z.object({ ...accountShape }).strict(), input, async (p): Promise<void> =>
          client.labAccountsDelete(accountParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "lab_accounts_create_lab",
      description: "Creates a lab in a lab account with a default environment setting.",
      method: "POST",
      path: `${LAB_ACCOUNT}/createLab`,
      operationId: "LabAccounts_CreateLab",
      inputSchema: z.object({ ...accountShape, body: createLabPropertiesSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...accountShape, body: createLabPropertiesSchema }).strict(),
          input,
          async (p): Promise<void> =>
            client.labAccountsCreateLab(accountParams(p), p.body as CreateLabProperties, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "lab_accounts_get_regional_availability",
      description: "Gets regional availability information for each size category of a lab account.",
      method: "POST",
      path: `${LAB_ACCOUNT}/getRegionalAvailability`,
      operationId: "LabAccounts_GetRegionalAvailability",
      inputSchema: z.object({ ...accountShape }).strict(),
      handler: (input) =>
        run(z.object({ ...accountShape }).strict(), input, async (p): Promise<GetRegionalAvailabilityResponse> =>
          client.labAccountsGetRegionalAvailability(accountParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "gallery_images_list",
      description: "Lists the gallery images of a lab account.",
      method: "GET",
      path: `${LAB_ACCOUNT}/galleryimages`,
      operationId: "GalleryImages_List",
      inputSchema: z.object({ ...accountShape, ...listShape }).strict(),
      handler: (input) =>
        run(
          z.object({ ...accountShape, ...listShape }).strict(),
          input,
          async (p): Promise<PageOf<GalleryImage>> =>
            client.galleryImagesList(
              accountParams(p),
              { $expand: p.$expand, $filter: p.$filter, $top: p.$top, $orderby: p.$orderby },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "gallery_images_get",
      description: "Gets a gallery image of a lab account.",
      method: "GET",
      path: GALLERY,
      operationId: "GalleryImages_Get",
      inputSchema: z.object({ ...galleryShape, $expand: expandSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...galleryShape, $expand: expandSchema }).strict(),
          input,
          async (p): Promise<GalleryImage> =>
            client.galleryImagesGet(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                labAccountName: p.labAccountName,
                galleryImageName: p.galleryImageName,
              },
              { $expand: p.$expand },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "gallery_images_create_or_update",
      description: "Creates or replaces an existing gallery image.",
      method: "PUT",
      path: GALLERY,
      operationId: "GalleryImages_CreateOrUpdate",
      inputSchema: z.object({ ...galleryShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...galleryShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<GalleryImage> =>
            client.galleryImagesCreateOrUpdate(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                labAccountName: p.labAccountName,
                galleryImageName: p.galleryImageName,
              },
              p.body as GalleryImage,
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "gallery_images_update",
      description: "Modifies the properties of a gallery image.",
      method: "PATCH",
      path: GALLERY,
      operationId: "GalleryImages_Update",
      inputSchema: z.object({ ...galleryShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...galleryShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<GalleryImage> =>
            client.galleryImagesUpdate(
              {
                subscriptionId: p.subscriptionId,
                resourceGroupName: p.resourceGroupName,
                labAccountName: p.labAccountName,
                galleryImageName: p.galleryImageName,
              },
              p.body as GalleryImage,
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "gallery_images_delete",
      description: "Deletes a gallery image.",
      method: "DELETE",
      path: GALLERY,
      operationId: "GalleryImages_Delete",
      inputSchema: z.object({ ...galleryShape }).strict(),
      handler: (input) =>
        run(z.object({ ...galleryShape }).strict(), input, async (p): Promise<void> =>
          client.galleryImagesDelete(
            {
              subscriptionId: p.subscriptionId,
              resourceGroupName: p.resourceGroupName,
              labAccountName: p.labAccountName,
              galleryImageName: p.galleryImageName,
            },
            { apiVersion: p.apiVersion }
          )
        ),
    },
    {
      name: "labs_list",
      description: "Lists the labs in a lab account.",
      method: "GET",
      path: `${LAB_ACCOUNT}/labs`,
      operationId: "Labs_List",
      inputSchema: z.object({ ...accountShape, ...listShape }).strict(),
      handler: (input) =>
        run(
          z.object({ ...accountShape, ...listShape }).strict(),
          input,
          async (p): Promise<PageOf<Lab>> =>
            client.labsList(
              accountParams(p),
              { $expand: p.$expand, $filter: p.$filter, $top: p.$top, $orderby: p.$orderby },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "labs_get",
      description: "Gets a lab.",
      method: "GET",
      path: LAB,
      operationId: "Labs_Get",
      inputSchema: z.object({ ...labShape, $expand: expandSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...labShape, $expand: expandSchema }).strict(),
          input,
          async (p): Promise<Lab> => client.labsGet(labParams(p), { $expand: p.$expand }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "labs_create_or_update",
      description: "Creates or replaces an existing lab.",
      method: "PUT",
      path: LAB,
      operationId: "Labs_CreateOrUpdate",
      inputSchema: z.object({ ...labShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...labShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<Lab> =>
            client.labsCreateOrUpdate(labParams(p), p.body as Lab, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "labs_update",
      description: "Modifies the properties of a lab.",
      method: "PATCH",
      path: LAB,
      operationId: "Labs_Update",
      inputSchema: z.object({ ...labShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...labShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<Lab> => client.labsUpdate(labParams(p), p.body as Lab, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "labs_delete",
      description: "Deletes a lab (long running operation).",
      method: "DELETE",
      path: LAB,
      operationId: "Labs_Delete",
      inputSchema: z.object({ ...labShape }).strict(),
      handler: (input) =>
        run(z.object({ ...labShape }).strict(), input, async (p): Promise<void> =>
          client.labsDelete(labParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "labs_add_users",
      description: "Adds users to a lab by email address.",
      method: "POST",
      path: `${LAB}/addUsers`,
      operationId: "Labs_AddUsers",
      inputSchema: z.object({ ...labShape, body: addUsersPayloadSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...labShape, body: addUsersPayloadSchema }).strict(),
          input,
          async (p): Promise<void> =>
            client.labsAddUsers(labParams(p), p.body as AddUsersPayload, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "labs_register",
      description: "Registers the current user to a managed lab.",
      method: "POST",
      path: `${LAB}/register`,
      operationId: "Labs_Register",
      inputSchema: z.object({ ...labShape }).strict(),
      handler: (input) =>
        run(z.object({ ...labShape }).strict(), input, async (p): Promise<void> =>
          client.labsRegister(labParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_list",
      description: "Lists the environment settings in a lab.",
      method: "GET",
      path: `${LAB}/environmentsettings`,
      operationId: "EnvironmentSettings_List",
      inputSchema: z.object({ ...labShape, ...listShape }).strict(),
      handler: (input) =>
        run(
          z.object({ ...labShape, ...listShape }).strict(),
          input,
          async (p): Promise<PageOf<EnvironmentSetting>> =>
            client.environmentSettingsList(
              labParams(p),
              { $expand: p.$expand, $filter: p.$filter, $top: p.$top, $orderby: p.$orderby },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "environment_settings_get",
      description: "Gets an environment setting.",
      method: "GET",
      path: ENV_SETTING,
      operationId: "EnvironmentSettings_Get",
      inputSchema: z.object({ ...settingShape, $expand: expandSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...settingShape, $expand: expandSchema }).strict(),
          input,
          async (p): Promise<EnvironmentSetting> =>
            client.environmentSettingsGet(settingParams(p), { $expand: p.$expand }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_create_or_update",
      description: "Creates or replaces an environment setting (long running operation).",
      method: "PUT",
      path: ENV_SETTING,
      operationId: "EnvironmentSettings_CreateOrUpdate",
      inputSchema: z.object({ ...settingShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...settingShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<EnvironmentSetting> =>
            client.environmentSettingsCreateOrUpdate(settingParams(p), p.body as EnvironmentSetting, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "environment_settings_update",
      description: "Modifies the properties of an environment setting.",
      method: "PATCH",
      path: ENV_SETTING,
      operationId: "EnvironmentSettings_Update",
      inputSchema: z.object({ ...settingShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...settingShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<EnvironmentSetting> =>
            client.environmentSettingsUpdate(settingParams(p), p.body as EnvironmentSetting, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "environment_settings_delete",
      description: "Deletes an environment setting (long running operation).",
      method: "DELETE",
      path: ENV_SETTING,
      operationId: "EnvironmentSettings_Delete",
      inputSchema: z.object({ ...settingShape }).strict(),
      handler: (input) =>
        run(z.object({ ...settingShape }).strict(), input, async (p): Promise<void> =>
          client.environmentSettingsDelete(settingParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_claim_any",
      description: "Claims a random environment for a user in an environment setting.",
      method: "POST",
      path: `${ENV_SETTING}/claimAny`,
      operationId: "EnvironmentSettings_ClaimAny",
      inputSchema: z.object({ ...settingShape }).strict(),
      handler: (input) =>
        run(z.object({ ...settingShape }).strict(), input, async (p): Promise<void> =>
          client.environmentSettingsClaimAny(settingParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_publish",
      description: "Provisions or deprovisions required resources for an environment setting.",
      method: "POST",
      path: `${ENV_SETTING}/publish`,
      operationId: "EnvironmentSettings_Publish",
      inputSchema: z.object({ ...settingShape, body: publishPayloadSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...settingShape, body: publishPayloadSchema }).strict(),
          input,
          async (p): Promise<void> =>
            client.environmentSettingsPublish(settingParams(p), p.body as PublishPayload, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "environment_settings_start",
      description: "Starts all resources inside the environment setting template (long running operation).",
      method: "POST",
      path: `${ENV_SETTING}/start`,
      operationId: "EnvironmentSettings_Start",
      inputSchema: z.object({ ...settingShape }).strict(),
      handler: (input) =>
        run(z.object({ ...settingShape }).strict(), input, async (p): Promise<void> =>
          client.environmentSettingsStart(settingParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_stop",
      description: "Stops all resources inside the environment setting template (long running operation).",
      method: "POST",
      path: `${ENV_SETTING}/stop`,
      operationId: "EnvironmentSettings_Stop",
      inputSchema: z.object({ ...settingShape }).strict(),
      handler: (input) =>
        run(z.object({ ...settingShape }).strict(), input, async (p): Promise<void> =>
          client.environmentSettingsStop(settingParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_list",
      description: "Lists the environments in an environment setting.",
      method: "GET",
      path: `${ENV_SETTING}/environments`,
      operationId: "Environments_List",
      inputSchema: z.object({ ...settingShape, ...listShape }).strict(),
      handler: (input) =>
        run(
          z.object({ ...settingShape, ...listShape }).strict(),
          input,
          async (p): Promise<PageOf<Environment>> =>
            client.environmentsList(
              settingParams(p),
              { $expand: p.$expand, $filter: p.$filter, $top: p.$top, $orderby: p.$orderby },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "environments_get",
      description: "Gets an environment.",
      method: "GET",
      path: ENV,
      operationId: "Environments_Get",
      inputSchema: z.object({ ...envShape, $expand: expandSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...envShape, $expand: expandSchema }).strict(),
          input,
          async (p): Promise<Environment> =>
            client.environmentsGet(envParams(p), { $expand: p.$expand }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_create_or_update",
      description: "Creates or replaces an existing environment.",
      method: "PUT",
      path: ENV,
      operationId: "Environments_CreateOrUpdate",
      inputSchema: z.object({ ...envShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...envShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<Environment> =>
            client.environmentsCreateOrUpdate(envParams(p), p.body as Environment, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "environments_update",
      description: "Modifies the properties of an environment.",
      method: "PATCH",
      path: ENV,
      operationId: "Environments_Update",
      inputSchema: z.object({ ...envShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...envShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<Environment> =>
            client.environmentsUpdate(envParams(p), p.body as Environment, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_delete",
      description: "Deletes an environment (long running operation).",
      method: "DELETE",
      path: ENV,
      operationId: "Environments_Delete",
      inputSchema: z.object({ ...envShape }).strict(),
      handler: (input) =>
        run(z.object({ ...envShape }).strict(), input, async (p): Promise<void> =>
          client.environmentsDelete(envParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_claim",
      description: "Claims an environment and assigns it to the user.",
      method: "POST",
      path: `${ENV}/claim`,
      operationId: "Environments_Claim",
      inputSchema: z.object({ ...envShape }).strict(),
      handler: (input) =>
        run(z.object({ ...envShape }).strict(), input, async (p): Promise<void> =>
          client.environmentsClaim(envParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_reset_password",
      description: "Resets the user password on an environment (long running operation).",
      method: "POST",
      path: `${ENV}/resetPassword`,
      operationId: "Environments_ResetPassword",
      inputSchema: z.object({ ...envShape, body: resetPasswordPayloadSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...envShape, body: resetPasswordPayloadSchema }).strict(),
          input,
          async (p): Promise<void> =>
            client.environmentsResetPassword(envParams(p), p.body as ResetPasswordPayload, {
              apiVersion: p.apiVersion,
            })
        ),
    },
    {
      name: "environments_start",
      description: "Starts an environment by starting all its resources (long running operation).",
      method: "POST",
      path: `${ENV}/start`,
      operationId: "Environments_Start",
      inputSchema: z.object({ ...envShape }).strict(),
      handler: (input) =>
        run(z.object({ ...envShape }).strict(), input, async (p): Promise<void> =>
          client.environmentsStart(envParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_stop",
      description: "Stops an environment by stopping all its resources (long running operation).",
      method: "POST",
      path: `${ENV}/stop`,
      operationId: "Environments_Stop",
      inputSchema: z.object({ ...envShape }).strict(),
      handler: (input) =>
        run(z.object({ ...envShape }).strict(), input, async (p): Promise<void> =>
          client.environmentsStop(envParams(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "users_list",
      description: "Lists the users in a lab.",
      method: "GET",
      path: LAB_USERS,
      operationId: "Users_List",
      inputSchema: z.object({ ...labShape, ...listShape }).strict(),
      handler: (input) =>
        run(
          z.object({ ...labShape, ...listShape }).strict(),
          input,
          async (p): Promise<PageOf<LabUser>> =>
            client.usersList(
              labParams(p),
              { $expand: p.$expand, $filter: p.$filter, $top: p.$top, $orderby: p.$orderby },
              { apiVersion: p.apiVersion }
            )
        ),
    },
    {
      name: "users_get",
      description: "Gets a user registered to a lab.",
      method: "GET",
      path: LAB_USER,
      operationId: "Users_Get",
      inputSchema: z.object({ ...labUserShape, $expand: expandSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...labUserShape, $expand: expandSchema }).strict(),
          input,
          async (p): Promise<LabUser> =>
            client.usersGet(userParams(p), { $expand: p.$expand }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "users_create_or_update",
      description: "Creates or replaces an existing user of a lab.",
      method: "PUT",
      path: LAB_USER,
      operationId: "Users_CreateOrUpdate",
      inputSchema: z.object({ ...labUserShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...labUserShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<LabUser> =>
            client.usersCreateOrUpdate(userParams(p), p.body as LabUser, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "users_update",
      description: "Modifies the properties of a user.",
      method: "PATCH",
      path: LAB_USER,
      operationId: "Users_Update",
      inputSchema: z.object({ ...labUserShape, body: resourceBodySchema }).strict(),
      handler: (input) =>
        run(
          z.object({ ...labUserShape, body: resourceBodySchema }).strict(),
          input,
          async (p): Promise<LabUser> =>
            client.usersUpdate(userParams(p), p.body as LabUser, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "users_delete",
      description: "Deletes a user from a lab (long running operation).",
      method: "DELETE",
      path: LAB_USER,
      operationId: "Users_Delete",
      inputSchema: z.object({ ...labUserShape }).strict(),
      handler: (input) =>
        run(z.object({ ...labUserShape }).strict(), input, async (p): Promise<void> =>
          client.usersDelete(userParams(p), { apiVersion: p.apiVersion })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map<string, McpTool>();
  for (const tool of tools) {
    assertSafeEndpoint(tool.name, tool.path);
    byName.set(tool.name, tool);
  }
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
      if (!tool) {
        return {
          content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name, []).slice(0, 128)}` }],
          isError: true,
        };
      }
      const safeInput =
        input !== null && typeof input === "object" && !Array.isArray(input)
          ? sanitizeRecord(input as Record<string, unknown>)
          : input;
      return tool.handler(safeInput);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Endpoint metadata of every tool, useful for parity assertions. */
export const MCP_ENDPOINTS = SDK_ENDPOINTS;

export type { ClientOptions };
