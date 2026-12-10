import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessInformationContract,
  type DeployConfigurationParameters,
  type OperationResultContract,
  type SaveConfigurationParameter,
  type TenantConfigurationSyncStateContract,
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

/** Semantic MCP server exposing every operation of the tenant service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimtenant-2016-10-10-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const TENANT_PATH = `${SERVICE_BASE}/tenant`;
const ACCESS_PATH = `${TENANT_PATH}/access`;
const ACCESS_GIT_PATH = `${ACCESS_PATH}/git`;
const CONFIG_PATH = `${TENANT_PATH}/configuration`;
const POLICY_PATH = `${TENANT_PATH}/policy`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");

const serviceNameSchema = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");

const ifMatchSchema = z
  .string()
  .min(1)
  .describe("ETag of the entity; use * for an unconditional operation");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-10-10)");

const policySchema = z.string().min(1).describe("The policy document contents (XML)");

const serviceFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serviceName: serviceNameSchema,
  apiVersion: apiVersionSchema,
};

const serviceSchema = z.object(serviceFields).strict();
const servicePolicySchema = z.object({ ...serviceFields, ifMatch: ifMatchSchema }).strict();
const servicePolicyPutSchema = z
  .object({ ...serviceFields, ifMatch: ifMatchSchema, policy: policySchema })
  .strict();

const accessUpdateSchema = z
  .object({
    ...serviceFields,
    ifMatch: ifMatchSchema,
    enabled: z.boolean().describe("Tenant access information of the API Management service"),
  })
  .strict();

const branchSchema = z
  .string()
  .min(1)
  .describe("The name of the Git branch used by the configuration operation");

const forceSchema = z
  .boolean()
  .optional()
  .describe("Whether to force the configuration operation even if the repository has newer changes");

const configurationSchema = z.object({ ...serviceFields, branch: branchSchema, force: forceSchema }).strict();

function textResult(data: unknown): McpToolResult {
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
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

interface ServiceArgs {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

function serviceArgs(parsed: ServiceArgs): ServiceArgs {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serviceName: parsed.serviceName,
  };
}

function configurationArgs(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  branch: string;
  force?: boolean;
}): { params: ServiceArgs; body: DeployConfigurationParameters } {
  return {
    params: serviceArgs(parsed),
    body: parsed.force === undefined ? { branch: parsed.branch } : { branch: parsed.branch, force: parsed.force },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tenant_access_get",
      description: "Gets tenant access information details: GET .../tenant/access.",
      method: "GET",
      path: ACCESS_PATH,
      operationId: "TenantAccess_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.tenantAccessGet(serviceArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tenant_access_update",
      description: "Updates tenant access information details: PATCH .../tenant/access. Requires If-Match.",
      method: "PATCH",
      path: ACCESS_PATH,
      operationId: "TenantAccess_Update",
      inputSchema: accessUpdateSchema,
      handler: (input) =>
        run(accessUpdateSchema, input, async (parsed): Promise<string> => {
          await client.tenantAccessUpdate(
            serviceArgs(parsed),
            { enabled: parsed.enabled },
            parsed.ifMatch,
            { apiVersion: parsed.apiVersion }
          );
          return "201 Created: tenant access information updated";
        }),
    },
    {
      name: "tenant_access_git_get",
      description: "Gets the Git access configuration for the tenant: GET .../tenant/access/git.",
      method: "GET",
      path: ACCESS_GIT_PATH,
      operationId: "TenantAccessGit_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<AccessInformationContract> =>
          client.tenantAccessGitGet(serviceArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tenant_access_git_regenerate_primary_key",
      description: "Regenerates the primary access key for GIT: POST .../tenant/access/git/regeneratePrimaryKey.",
      method: "POST",
      path: `${ACCESS_GIT_PATH}/regeneratePrimaryKey`,
      operationId: "TenantAccessGit_RegeneratePrimaryKey",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<string> => {
          await client.tenantAccessGitRegeneratePrimaryKey(serviceArgs(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: primary GIT key regenerated";
        }),
    },
    {
      name: "tenant_access_git_regenerate_secondary_key",
      description: "Regenerates the secondary access key for GIT: POST .../tenant/access/git/regenerateSecondaryKey.",
      method: "POST",
      path: `${ACCESS_GIT_PATH}/regenerateSecondaryKey`,
      operationId: "TenantAccessGit_RegenerateSecondaryKey",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<string> => {
          await client.tenantAccessGitRegenerateSecondaryKey(serviceArgs(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: secondary GIT key regenerated";
        }),
    },
    {
      name: "tenant_access_regenerate_primary_key",
      description: "Regenerates the primary access key: POST .../tenant/access/regeneratePrimaryKey.",
      method: "POST",
      path: `${ACCESS_PATH}/regeneratePrimaryKey`,
      operationId: "TenantAccess_RegeneratePrimaryKey",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<string> => {
          await client.tenantAccessRegeneratePrimaryKey(serviceArgs(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: primary access key regenerated";
        }),
    },
    {
      name: "tenant_access_regenerate_secondary_key",
      description: "Regenerates the secondary access key: POST .../tenant/access/regenerateSecondaryKey.",
      method: "POST",
      path: `${ACCESS_PATH}/regenerateSecondaryKey`,
      operationId: "TenantAccess_RegenerateSecondaryKey",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<string> => {
          await client.tenantAccessRegenerateSecondaryKey(serviceArgs(parsed), {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: secondary access key regenerated";
        }),
    },
    {
      name: "tenant_configuration_deploy",
      description:
        "Applies changes from the specified Git branch to the configuration database: POST .../tenant/configuration/deploy.",
      method: "POST",
      path: `${CONFIG_PATH}/deploy`,
      operationId: "TenantConfiguration_Deploy",
      inputSchema: configurationSchema,
      handler: (input) =>
        run(configurationSchema, input, async (parsed): Promise<OperationResultContract> => {
          const { params, body } = configurationArgs(parsed);
          return client.tenantConfigurationDeploy(params, body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "tenant_configuration_save",
      description:
        "Creates a commit with the current configuration snapshot in the Git branch: POST .../tenant/configuration/save.",
      method: "POST",
      path: `${CONFIG_PATH}/save`,
      operationId: "TenantConfiguration_Save",
      inputSchema: configurationSchema,
      handler: (input) =>
        run(configurationSchema, input, async (parsed): Promise<OperationResultContract> => {
          const { params, body } = configurationArgs(parsed);
          const save: SaveConfigurationParameter = body;
          return client.tenantConfigurationSave(params, save, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "tenant_configuration_sync_state_get",
      description:
        "Gets the status of the most recent synchronization between the configuration database and Git: GET .../tenant/configuration/syncState.",
      method: "GET",
      path: `${CONFIG_PATH}/syncState`,
      operationId: "TenantConfigurationSyncState_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<TenantConfigurationSyncStateContract> =>
          client.tenantConfigurationSyncStateGet(serviceArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tenant_configuration_validate",
      description:
        "Validates the changes in the specified Git branch: POST .../tenant/configuration/validate.",
      method: "POST",
      path: `${CONFIG_PATH}/validate`,
      operationId: "TenantConfiguration_Validate",
      inputSchema: configurationSchema,
      handler: (input) =>
        run(configurationSchema, input, async (parsed): Promise<OperationResultContract> => {
          const { params, body } = configurationArgs(parsed);
          return client.tenantConfigurationValidate(params, body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "tenant_policy_delete",
      description: "Deletes the global tenant policy configuration: DELETE .../tenant/policy. Requires If-Match.",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "TenantPolicy_Delete",
      inputSchema: servicePolicySchema,
      handler: (input) =>
        run(servicePolicySchema, input, async (parsed): Promise<string> => {
          await client.tenantPolicyDelete(serviceArgs(parsed), parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "204 No Content: tenant policy deleted";
        }),
    },
    {
      name: "tenant_policy_get",
      description: "Gets the global policy configuration of the tenant: GET .../tenant/policy.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "TenantPolicy_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<string> =>
          client.tenantPolicyGet(serviceArgs(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "tenant_policy_create_or_update",
      description:
        "Creates or updates the global policy configuration for the tenant: PUT .../tenant/policy. Requires If-Match.",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "TenantPolicy_CreateOrUpdate",
      inputSchema: servicePolicyPutSchema,
      handler: (input) =>
        run(servicePolicyPutSchema, input, async (parsed): Promise<string> => {
          await client.tenantPolicyCreateOrUpdate(serviceArgs(parsed), parsed.policy, parsed.ifMatch, {
            apiVersion: parsed.apiVersion,
          });
          return "Tenant policy created or updated";
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
