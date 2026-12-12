import { z } from "zod";
import type { OrchidClient } from "./client";
import type {
  AddUsersPayload,
  Environment,
  EnvironmentSetting,
  Lab,
  LabUser,
  PageOf,
  PublishPayload,
  ResetPasswordPayload,
} from "./client";
import {
  ENV,
  ENV_SETTING,
  LAB,
  LAB_ACCOUNT,
  LAB_USER,
  LAB_USERS,
  P,
  S,
  run,
  type McpTool,
} from "./mcp-schema";

export function labResourceTools(client: OrchidClient): readonly McpTool[] {
  const labListSchema = z.object({ ...S.accountShape, ...S.listShape }).strict();
  const labSchema = z.object({ ...S.labShape }).strict();
  const labGetSchema = z.object({ ...S.labShape, $expand: S.expandSchema }).strict();
  const labBodySchema = z.object({ ...S.labShape, body: S.resourceBodySchema }).strict();
  const addUsersSchema = z.object({ ...S.labShape, body: S.addUsersPayloadSchema }).strict();
  const settingListSchema = z.object({ ...S.labShape, ...S.listShape }).strict();
  const settingSchema = z.object({ ...S.settingShape }).strict();
  const settingGetSchema = z.object({ ...S.settingShape, $expand: S.expandSchema }).strict();
  const settingBodySchema = z.object({ ...S.settingShape, body: S.resourceBodySchema }).strict();
  const publishSchema = z.object({ ...S.settingShape, body: S.publishPayloadSchema }).strict();
  const envListSchema = z.object({ ...S.settingShape, ...S.listShape }).strict();
  const envSchema = z.object({ ...S.envShape }).strict();
  const envGetSchema = z.object({ ...S.envShape, $expand: S.expandSchema }).strict();
  const envBodySchema = z.object({ ...S.envShape, body: S.resourceBodySchema }).strict();
  const envResetSchema = z.object({ ...S.envShape, body: S.resetPasswordPayloadSchema }).strict();
  const usersListSchema = z.object({ ...S.labShape, ...S.listShape }).strict();
  const userSchema = z.object({ ...S.labUserShape }).strict();
  const userGetSchema = z.object({ ...S.labUserShape, $expand: S.expandSchema }).strict();
  const userBodySchema = z.object({ ...S.labUserShape, body: S.resourceBodySchema }).strict();

  const listQuery = (p: { $expand?: string; $filter?: string; $top?: number; $orderby?: string }) => ({
    $expand: p.$expand,
    $filter: p.$filter,
    $top: p.$top,
    $orderby: p.$orderby,
  });

  return [
    {
      name: "labs_list",
      description: "Lists the labs in a lab account.",
      method: "GET",
      path: `${LAB_ACCOUNT}/labs`,
      operationId: "Labs_List",
      inputSchema: labListSchema,
      handler: (input) =>
        run(labListSchema, input, async (p): Promise<PageOf<Lab>> =>
          client.labsList(P.account(p), listQuery(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "labs_get",
      description: "Gets a lab.",
      method: "GET",
      path: LAB,
      operationId: "Labs_Get",
      inputSchema: labGetSchema,
      handler: (input) =>
        run(labGetSchema, input, async (p): Promise<Lab> =>
          client.labsGet(P.lab(p), { $expand: p.$expand }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "labs_create_or_update",
      description: "Creates or replaces an existing lab.",
      method: "PUT",
      path: LAB,
      operationId: "Labs_CreateOrUpdate",
      inputSchema: labBodySchema,
      handler: (input) =>
        run(labBodySchema, input, async (p): Promise<Lab> =>
          client.labsCreateOrUpdate(P.lab(p), p.body as Lab, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "labs_update",
      description: "Modifies the properties of a lab.",
      method: "PATCH",
      path: LAB,
      operationId: "Labs_Update",
      inputSchema: labBodySchema,
      handler: (input) =>
        run(labBodySchema, input, async (p): Promise<Lab> =>
          client.labsUpdate(P.lab(p), p.body as Lab, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "labs_delete",
      description: "Deletes a lab (long running operation).",
      method: "DELETE",
      path: LAB,
      operationId: "Labs_Delete",
      inputSchema: labSchema,
      handler: (input) =>
        run(labSchema, input, async (p): Promise<void> =>
          client.labsDelete(P.lab(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "labs_add_users",
      description: "Adds users to a lab by email address.",
      method: "POST",
      path: `${LAB}/addUsers`,
      operationId: "Labs_AddUsers",
      inputSchema: addUsersSchema,
      handler: (input) =>
        run(addUsersSchema, input, async (p): Promise<void> =>
          client.labsAddUsers(P.lab(p), p.body as AddUsersPayload, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "labs_register",
      description: "Registers the current user to a managed lab.",
      method: "POST",
      path: `${LAB}/register`,
      operationId: "Labs_Register",
      inputSchema: labSchema,
      handler: (input) =>
        run(labSchema, input, async (p): Promise<void> =>
          client.labsRegister(P.lab(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_list",
      description: "Lists the environment settings in a lab.",
      method: "GET",
      path: `${LAB}/environmentsettings`,
      operationId: "EnvironmentSettings_List",
      inputSchema: settingListSchema,
      handler: (input) =>
        run(settingListSchema, input, async (p): Promise<PageOf<EnvironmentSetting>> =>
          client.environmentSettingsList(P.lab(p), listQuery(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_get",
      description: "Gets an environment setting.",
      method: "GET",
      path: ENV_SETTING,
      operationId: "EnvironmentSettings_Get",
      inputSchema: settingGetSchema,
      handler: (input) =>
        run(settingGetSchema, input, async (p): Promise<EnvironmentSetting> =>
          client.environmentSettingsGet(P.setting(p), { $expand: p.$expand }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_create_or_update",
      description: "Creates or replaces an environment setting (long running operation).",
      method: "PUT",
      path: ENV_SETTING,
      operationId: "EnvironmentSettings_CreateOrUpdate",
      inputSchema: settingBodySchema,
      handler: (input) =>
        run(settingBodySchema, input, async (p): Promise<EnvironmentSetting> =>
          client.environmentSettingsCreateOrUpdate(P.setting(p), p.body as EnvironmentSetting, {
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
      inputSchema: settingBodySchema,
      handler: (input) =>
        run(settingBodySchema, input, async (p): Promise<EnvironmentSetting> =>
          client.environmentSettingsUpdate(P.setting(p), p.body as EnvironmentSetting, {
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
      inputSchema: settingSchema,
      handler: (input) =>
        run(settingSchema, input, async (p): Promise<void> =>
          client.environmentSettingsDelete(P.setting(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_claim_any",
      description: "Claims a random environment for a user in an environment setting.",
      method: "POST",
      path: `${ENV_SETTING}/claimAny`,
      operationId: "EnvironmentSettings_ClaimAny",
      inputSchema: settingSchema,
      handler: (input) =>
        run(settingSchema, input, async (p): Promise<void> =>
          client.environmentSettingsClaimAny(P.setting(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_publish",
      description: "Provisions or deprovisions required resources for an environment setting.",
      method: "POST",
      path: `${ENV_SETTING}/publish`,
      operationId: "EnvironmentSettings_Publish",
      inputSchema: publishSchema,
      handler: (input) =>
        run(publishSchema, input, async (p): Promise<void> =>
          client.environmentSettingsPublish(P.setting(p), p.body as PublishPayload, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_start",
      description: "Starts all resources inside the environment setting template (long running operation).",
      method: "POST",
      path: `${ENV_SETTING}/start`,
      operationId: "EnvironmentSettings_Start",
      inputSchema: settingSchema,
      handler: (input) =>
        run(settingSchema, input, async (p): Promise<void> =>
          client.environmentSettingsStart(P.setting(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environment_settings_stop",
      description: "Stops all resources inside the environment setting template (long running operation).",
      method: "POST",
      path: `${ENV_SETTING}/stop`,
      operationId: "EnvironmentSettings_Stop",
      inputSchema: settingSchema,
      handler: (input) =>
        run(settingSchema, input, async (p): Promise<void> =>
          client.environmentSettingsStop(P.setting(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_list",
      description: "Lists the environments in an environment setting.",
      method: "GET",
      path: `${ENV_SETTING}/environments`,
      operationId: "Environments_List",
      inputSchema: envListSchema,
      handler: (input) =>
        run(envListSchema, input, async (p): Promise<PageOf<Environment>> =>
          client.environmentsList(P.setting(p), listQuery(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_get",
      description: "Gets an environment.",
      method: "GET",
      path: ENV,
      operationId: "Environments_Get",
      inputSchema: envGetSchema,
      handler: (input) =>
        run(envGetSchema, input, async (p): Promise<Environment> =>
          client.environmentsGet(P.env(p), { $expand: p.$expand }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_create_or_update",
      description: "Creates or replaces an existing environment.",
      method: "PUT",
      path: ENV,
      operationId: "Environments_CreateOrUpdate",
      inputSchema: envBodySchema,
      handler: (input) =>
        run(envBodySchema, input, async (p): Promise<Environment> =>
          client.environmentsCreateOrUpdate(P.env(p), p.body as Environment, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_update",
      description: "Modifies the properties of an environment.",
      method: "PATCH",
      path: ENV,
      operationId: "Environments_Update",
      inputSchema: envBodySchema,
      handler: (input) =>
        run(envBodySchema, input, async (p): Promise<Environment> =>
          client.environmentsUpdate(P.env(p), p.body as Environment, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_delete",
      description: "Deletes an environment (long running operation).",
      method: "DELETE",
      path: ENV,
      operationId: "Environments_Delete",
      inputSchema: envSchema,
      handler: (input) =>
        run(envSchema, input, async (p): Promise<void> =>
          client.environmentsDelete(P.env(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_claim",
      description: "Claims an environment and assigns it to the user.",
      method: "POST",
      path: `${ENV}/claim`,
      operationId: "Environments_Claim",
      inputSchema: envSchema,
      handler: (input) =>
        run(envSchema, input, async (p): Promise<void> =>
          client.environmentsClaim(P.env(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_reset_password",
      description: "Resets the user password on an environment (long running operation).",
      method: "POST",
      path: `${ENV}/resetPassword`,
      operationId: "Environments_ResetPassword",
      inputSchema: envResetSchema,
      handler: (input) =>
        run(envResetSchema, input, async (p): Promise<void> =>
          client.environmentsResetPassword(P.env(p), p.body as ResetPasswordPayload, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_start",
      description: "Starts an environment by starting all its resources (long running operation).",
      method: "POST",
      path: `${ENV}/start`,
      operationId: "Environments_Start",
      inputSchema: envSchema,
      handler: (input) =>
        run(envSchema, input, async (p): Promise<void> =>
          client.environmentsStart(P.env(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "environments_stop",
      description: "Stops an environment by stopping all its resources (long running operation).",
      method: "POST",
      path: `${ENV}/stop`,
      operationId: "Environments_Stop",
      inputSchema: envSchema,
      handler: (input) =>
        run(envSchema, input, async (p): Promise<void> =>
          client.environmentsStop(P.env(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "users_list",
      description: "Lists the users in a lab.",
      method: "GET",
      path: LAB_USERS,
      operationId: "Users_List",
      inputSchema: usersListSchema,
      handler: (input) =>
        run(usersListSchema, input, async (p): Promise<PageOf<LabUser>> =>
          client.usersList(P.lab(p), listQuery(p), { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "users_get",
      description: "Gets a user registered to a lab.",
      method: "GET",
      path: LAB_USER,
      operationId: "Users_Get",
      inputSchema: userGetSchema,
      handler: (input) =>
        run(userGetSchema, input, async (p): Promise<LabUser> =>
          client.usersGet(P.user(p), { $expand: p.$expand }, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "users_create_or_update",
      description: "Creates or replaces an existing user of a lab.",
      method: "PUT",
      path: LAB_USER,
      operationId: "Users_CreateOrUpdate",
      inputSchema: userBodySchema,
      handler: (input) =>
        run(userBodySchema, input, async (p): Promise<LabUser> =>
          client.usersCreateOrUpdate(P.user(p), p.body as LabUser, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "users_update",
      description: "Modifies the properties of a user.",
      method: "PATCH",
      path: LAB_USER,
      operationId: "Users_Update",
      inputSchema: userBodySchema,
      handler: (input) =>
        run(userBodySchema, input, async (p): Promise<LabUser> =>
          client.usersUpdate(P.user(p), p.body as LabUser, { apiVersion: p.apiVersion })
        ),
    },
    {
      name: "users_delete",
      description: "Deletes a user from a lab (long running operation).",
      method: "DELETE",
      path: LAB_USER,
      operationId: "Users_Delete",
      inputSchema: userSchema,
      handler: (input) =>
        run(userSchema, input, async (p): Promise<void> =>
          client.usersDelete(P.user(p), { apiVersion: p.apiVersion })
        ),
    },
  ];
}
