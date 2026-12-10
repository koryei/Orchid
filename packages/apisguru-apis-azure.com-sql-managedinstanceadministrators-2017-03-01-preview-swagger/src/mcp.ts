import { z } from "zod";
import {
  ManagedInstanceAdministratorsClient,
  type ClientOptions,
} from "./client.js";

const administratorPropertiesSchema = z
  .object({
    administratorType: z
      .literal("ActiveDirectory")
      .describe("Type of the managed instance administrator."),
    login: z.string().min(1).describe("Login name of the managed instance administrator."),
    sid: z.string().min(1).describe("SID (object ID) of the managed instance administrator."),
    tenantId: z.string().min(1).optional().describe("Tenant ID of the managed instance administrator."),
  })
  .strict();

const administratorContractSchema = z
  .object({
    properties: administratorPropertiesSchema
      .optional()
      .describe("The properties of a managed instance administrator."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe(
    "The name of the resource group that contains the resource. You can obtain this value from the Azure Resource Manager API or the portal."
  );
const managedInstanceName = z.string().min(1).describe("The name of the managed instance.");
const administratorName = z
  .string()
  .min(1)
  .describe("The administrator name. The only supported value is ActiveDirectory.");

const instanceScopeShape = { subscriptionId, resourceGroupName, managedInstanceName };
const administratorScopeShape = { ...instanceScopeShape, administratorName };

export const AdministratorsListByInstanceInput = z.object(instanceScopeShape).strict();
export const AdministratorsDeleteInput = z.object(administratorScopeShape).strict();
export const AdministratorsGetInput = z.object(administratorScopeShape).strict();
export const AdministratorsCreateOrUpdateInput = z
  .object({
    ...administratorScopeShape,
    body: administratorContractSchema.describe("The requested administrator parameters."),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const ADMINISTRATORS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/administrators";
const ADMINISTRATOR_PATH = `${ADMINISTRATORS_PATH}/{administratorName}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new ManagedInstanceAdministratorsClient(options);
  return [
    {
      name: "sql_managed_instance_administrators_list_by_instance",
      description: "Gets a list of managed instance administrators.",
      method: "GET",
      path: ADMINISTRATORS_PATH,
      operationId: "ManagedInstanceAdministrators_ListByInstance",
      inputSchema: AdministratorsListByInstanceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AdministratorsListByInstanceInput.parse(input);
        return client.listByInstance(parsed);
      },
    },
    {
      name: "sql_managed_instance_administrators_delete",
      description: "Deletes a managed instance administrator.",
      method: "DELETE",
      path: ADMINISTRATOR_PATH,
      operationId: "ManagedInstanceAdministrators_Delete",
      inputSchema: AdministratorsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AdministratorsDeleteInput.parse(input);
        await client.deleteAdministrator(parsed);
        return { deleted: true };
      },
    },
    {
      name: "sql_managed_instance_administrators_get",
      description: "Gets a managed instance administrator.",
      method: "GET",
      path: ADMINISTRATOR_PATH,
      operationId: "ManagedInstanceAdministrators_Get",
      inputSchema: AdministratorsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AdministratorsGetInput.parse(input);
        return client.getAdministrator(parsed);
      },
    },
    {
      name: "sql_managed_instance_administrators_create_or_update",
      description: "Creates or updates a managed instance administrator.",
      method: "PUT",
      path: ADMINISTRATOR_PATH,
      operationId: "ManagedInstanceAdministrators_CreateOrUpdate",
      inputSchema: AdministratorsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = AdministratorsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateAdministrator(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
