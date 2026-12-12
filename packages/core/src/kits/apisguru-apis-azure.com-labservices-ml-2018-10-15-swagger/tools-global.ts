import { z } from "zod";
import type { OrchidClient } from "./client";
import type {
  EnvironmentOperationsPayload,
  GetEnvironmentResponse,
  GetPersonalPreferencesResponse,
  ListEnvironmentsPayload,
  ListEnvironmentsResponse,
  ListLabsResponse,
  OperationBatchStatusPayload,
  OperationBatchStatusResponse,
  OperationStatusPayload,
  OperationStatusResponse,
  PersonalPreferencesOperationsPayload,
  ProviderOperationResult,
  RegisterPayload,
  ResetPasswordPayload,
} from "./client";
import { GLOBAL_USER, S, run, type McpTool } from "./mcp-schema";

export function globalUserTools(client: OrchidClient): readonly McpTool[] {
  const providerSchema = z.object({ apiVersion: S.apiVersionSchema }).strict();
  const envSchema = z
    .object({ userName: S.userNameSchema, body: S.environmentOperationsPayloadSchema, apiVersion: S.apiVersionSchema })
    .strict();
  const getEnvironmentSchema = z
    .object({
      userName: S.userNameSchema,
      body: S.environmentOperationsPayloadSchema,
      $expand: S.expandSchema,
      apiVersion: S.apiVersionSchema,
    })
    .strict();
  const batchSchema = z
    .object({ userName: S.userNameSchema, body: S.operationBatchStatusPayloadSchema, apiVersion: S.apiVersionSchema })
    .strict();
  const statusSchema = z
    .object({ userName: S.userNameSchema, body: S.operationStatusPayloadSchema, apiVersion: S.apiVersionSchema })
    .strict();
  const prefsSchema = z
    .object({
      userName: S.userNameSchema,
      body: S.personalPreferencesPayloadSchema,
      apiVersion: S.apiVersionSchema,
    })
    .strict();
  const environmentsSchema = z
    .object({ userName: S.userNameSchema, body: S.listEnvironmentsPayloadSchema, apiVersion: S.apiVersionSchema })
    .strict();
  const labsSchema = z.object({ userName: S.userNameSchema, apiVersion: S.apiVersionSchema }).strict();
  const registerSchema = z
    .object({ userName: S.userNameSchema, body: S.registerPayloadSchema, apiVersion: S.apiVersionSchema })
    .strict();
  const resetSchema = z
    .object({ userName: S.userNameSchema, body: S.resetPasswordPayloadSchema, apiVersion: S.apiVersionSchema })
    .strict();

  return [
    {
      name: "provider_operations_list",
      description: "Lists the REST API operations supported by the Microsoft.LabServices resource provider.",
      method: "GET",
      path: "/providers/Microsoft.LabServices/operations",
      operationId: "ProviderOperations_List",
      inputSchema: providerSchema,
      handler: (input) =>
        run(providerSchema, input, async (p): Promise<ProviderOperationResult> =>
          client.providerOperationsList({ apiVersion: p.apiVersion })
        ),
    },
    {
      name: "global_users_get_environment",
      description: "Gets the virtual machine details of an environment for a user.",
      method: "POST",
      path: `${GLOBAL_USER}/getEnvironment`,
      operationId: "GlobalUsers_GetEnvironment",
      inputSchema: getEnvironmentSchema,
      handler: (input) =>
        run(getEnvironmentSchema, input, async (p): Promise<GetEnvironmentResponse> =>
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
      inputSchema: batchSchema,
      handler: (input) =>
        run(batchSchema, input, async (p): Promise<OperationBatchStatusResponse> =>
          client.globalUsersGetOperationBatchStatus(p.userName, p.body as OperationBatchStatusPayload, {
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "global_users_get_operation_status",
      description: "Gets the status of a long running operation.",
      method: "POST",
      path: `${GLOBAL_USER}/getOperationStatus`,
      operationId: "GlobalUsers_GetOperationStatus",
      inputSchema: statusSchema,
      handler: (input) =>
        run(statusSchema, input, async (p): Promise<OperationStatusResponse> =>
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
      inputSchema: prefsSchema,
      handler: (input) =>
        run(prefsSchema, input, async (p): Promise<GetPersonalPreferencesResponse> =>
          client.globalUsersGetPersonalPreferences(p.userName, p.body as PersonalPreferencesOperationsPayload, {
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "global_users_list_environments",
      description: "Lists the environments owned by a user.",
      method: "POST",
      path: `${GLOBAL_USER}/listEnvironments`,
      operationId: "GlobalUsers_ListEnvironments",
      inputSchema: environmentsSchema,
      handler: (input) =>
        run(environmentsSchema, input, async (p): Promise<ListEnvironmentsResponse> =>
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
      inputSchema: labsSchema,
      handler: (input) =>
        run(labsSchema, input, async (p): Promise<ListLabsResponse> =>
          client.globalUsersListLabs(p.userName, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "global_users_register",
      description: "Registers a user to a managed lab.",
      method: "POST",
      path: `${GLOBAL_USER}/register`,
      operationId: "GlobalUsers_Register",
      inputSchema: registerSchema,
      handler: (input) =>
        run(registerSchema, input, async (p): Promise<void> =>
          client.globalUsersRegister(p.userName, p.body as RegisterPayload, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "global_users_reset_password",
      description: "Resets the user password on an environment (long running operation).",
      method: "POST",
      path: `${GLOBAL_USER}/resetPassword`,
      operationId: "GlobalUsers_ResetPassword",
      inputSchema: resetSchema,
      handler: (input) =>
        run(resetSchema, input, async (p): Promise<void> =>
          client.globalUsersResetPassword(p.userName, p.body as ResetPasswordPayload, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "global_users_start_environment",
      description: "Starts all resources inside an environment (long running operation).",
      method: "POST",
      path: `${GLOBAL_USER}/startEnvironment`,
      operationId: "GlobalUsers_StartEnvironment",
      inputSchema: envSchema,
      handler: (input) =>
        run(envSchema, input, async (p): Promise<void> =>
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
      inputSchema: envSchema,
      handler: (input) =>
        run(envSchema, input, async (p): Promise<void> =>
          client.globalUsersStopEnvironment(p.userName, p.body as EnvironmentOperationsPayload, {
            apiVersion: p.apiVersion,
          })
        ),
    },
  ];
}
