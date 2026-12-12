import { z } from "zod";
import {
  ApiManagementSettingsClient,
  type ClientOptions,
  type TenantSettingsCollection,
  type TenantSettingsContract,
} from "./client.js";

const ScopeShape = {
  subscriptionId: z.string().min(1).describe("Azure subscription id."),
  resourceGroupName: z.string().min(1).describe("Resource group holding the API Management service."),
  serviceName: z.string().min(1).describe("API Management service instance name."),
  apiVersion: z
    .string()
    .min(1)
    .optional()
    .describe("Azure Resource Manager API version. Defaults to 2023-09-01-preview."),
};

export const ListTenantSettingsInput = z
  .object({
    ...ScopeShape,
    filter: z.string().min(1).optional().describe("OData filter. The service currently ignores it."),
  })
  .strict();

export const GetTenantSettingInput = z
  .object({
    ...ScopeShape,
    settingsType: z
      .string()
      .min(1)
      .describe("Settings type, for example public or Microsoft.WindowsAzure.ApiManagement.Gateway.Security."),
  })
  .strict();

export type ListTenantSettingsInput = z.infer<typeof ListTenantSettingsInput>;
export type GetTenantSettingInput = z.infer<typeof GetTenantSettingInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export function createListTenantSettingsTool(
  options: ClientOptions = {}
): McpTool<ListTenantSettingsInput, TenantSettingsCollection> {
  return {
    name: "list_tenant_settings",
    description:
      "List the tenant-wide settings (such as portal sign-in configuration) of an Azure API Management service instance.",
    method: "GET",
    path: `${SERVICE_PATH}/settings`,
    operationId: "TenantSettings_ListByService",
    inputSchema: ListTenantSettingsInput,
    handler: async (input: ListTenantSettingsInput): Promise<TenantSettingsCollection> => {
      const parsed = ListTenantSettingsInput.parse(input);
      const client = new ApiManagementSettingsClient(options);
      return client.listTenantSettings(parsed);
    },
  };
}

export function createGetTenantSettingTool(
  options: ClientOptions = {}
): McpTool<GetTenantSettingInput, TenantSettingsContract> {
  return {
    name: "get_tenant_setting",
    description:
      "Fetch a single tenant setting of an Azure API Management service instance by settings type.",
    method: "GET",
    path: `${SERVICE_PATH}/settings/{settingsType}`,
    operationId: "TenantSettings_Get",
    inputSchema: GetTenantSettingInput,
    handler: async (input: GetTenantSettingInput): Promise<TenantSettingsContract> => {
      const parsed = GetTenantSettingInput.parse(input);
      const client = new ApiManagementSettingsClient(options);
      return client.getTenantSetting(parsed);
    },
  };
}

export type AnyMcpTool = McpTool<unknown, unknown>;

function asAnyTool<TIn, TOut>(tool: McpTool<TIn, TOut>): AnyMcpTool {
  return tool as unknown as AnyMcpTool;
}

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  asAnyTool(createListTenantSettingsTool()),
  asAnyTool(createGetTenantSettingTool()),
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
