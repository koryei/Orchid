import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DomainServiceListResult,
  type DomainServiceResource,
  type OperationEntityListResult,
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

/** Semantic MCP server exposing every operation of the Domain Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-domainservices-2020-01-01-swagger";
const SERVER_VERSION = "2020-01-01";

const featureFlag = z.enum(["Enabled", "Disabled"]);

const domainSecuritySettingsSchema = z
  .object({
    ntlmV1: featureFlag.optional().describe("Whether NtlmV1 is enabled or disabled"),
    syncNtlmPasswords: featureFlag.optional().describe("Whether SyncNtlmPasswords is enabled or disabled"),
    tlsV1: featureFlag.optional().describe("Whether TlsV1 is enabled or disabled"),
  })
  .strict();

const ldapsSettingsSchema = z
  .object({
    ldaps: featureFlag.optional().describe("Whether Secure LDAP is enabled or disabled"),
    externalAccess: featureFlag.optional().describe("Whether Secure LDAP access over the internet is enabled"),
    pfxCertificate: z.string().optional().describe("Base64 encoded pfx certificate"),
    pfxCertificatePassword: z.string().optional().describe("Password to decrypt the pfx certificate"),
  })
  .strict();

const notificationSettingsSchema = z
  .object({
    additionalRecipients: z.array(z.string()).optional().describe("Additional notification recipients"),
    notifyDcAdmins: featureFlag.optional().describe("Whether domain controller admins are notified"),
    notifyGlobalAdmins: featureFlag.optional().describe("Whether global admins are notified"),
  })
  .strict();

const replicaSetSchema = z
  .object({
    location: z.string().optional().describe("Virtual network location"),
    subnetId: z.string().optional().describe("Subnet id Domain Services will be deployed on"),
  })
  .strict();

const domainServicePropertiesSchema = z
  .object({
    domainName: z.string().optional().describe("The Azure domain name to deploy Domain Services to"),
    filteredSync: featureFlag.optional().describe("Group-based filtered sync flag"),
    domainSecuritySettings: domainSecuritySettingsSchema.optional(),
    ldapsSettings: ldapsSettingsSchema.optional(),
    notificationSettings: notificationSettingsSchema.optional(),
    replicaSets: z.array(replicaSetSchema).optional().describe("List of ReplicaSets"),
  })
  .strict();

const domainServiceBodySchema = z
  .object({
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("Resource etag"),
    properties: domainServicePropertiesSchema.optional(),
  })
  .strict();

const operationsListSchema = z.object({}).strict();

const subscriptionListSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Microsoft Azure subscription id"),
  })
  .strict();

const resourceGroupListSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Microsoft Azure subscription id"),
    resourceGroupName: z
      .string()
      .min(1)
      .max(90)
      .regex(/^[-\w._()]+$/, "Must match ^[-\\w\\._\\(\\)]+$")
      .describe("Resource group name within the subscription"),
  })
  .strict();

const domainServiceNameSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("Microsoft Azure subscription id"),
    resourceGroupName: z
      .string()
      .min(1)
      .max(90)
      .regex(/^[-\w._()]+$/, "Must match ^[-\\w\\._\\(\\)]+$")
      .describe("Resource group name within the subscription"),
    domainServiceName: z.string().min(1).describe("The name of the domain service"),
  })
  .strict();

const domainServiceBodyParamsSchema = domainServiceNameSchema
  .extend({ body: domainServiceBodySchema.describe("Domain Service resource payload") })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "domain_service_operations_list",
      description: "Lists all the available Domain Services operations from GET /providers/Microsoft.AAD/operations.",
      method: "GET",
      path: "/providers/Microsoft.AAD/operations",
      operationId: "DomainServiceOperations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationEntityListResult> => client.listOperations()),
    },
    {
      name: "domain_services_list",
      description:
        "Lists every Domain Service in a subscription (across resource groups) from GET /subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices",
      operationId: "DomainServices_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<DomainServiceListResult> =>
          client.listDomainServices(parsed.subscriptionId)
        ),
    },
    {
      name: "domain_services_list_by_resource_group",
      description:
        "Lists every Domain Service in one resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices",
      operationId: "DomainServices_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(resourceGroupListSchema, input, async (parsed): Promise<DomainServiceListResult> =>
          client.listDomainServicesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "domain_services_get",
      description:
        "Retrieves the JSON representation of one Domain Service from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
      operationId: "DomainServices_Get",
      inputSchema: domainServiceNameSchema,
      handler: (input) =>
        run(domainServiceNameSchema, input, async (parsed): Promise<DomainServiceResource> =>
          client.getDomainService(parsed.subscriptionId, parsed.resourceGroupName, parsed.domainServiceName)
        ),
    },
    {
      name: "domain_services_create_or_update",
      description:
        "Creates a new Domain Service (or updates the patchable properties of an existing one) via PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
      operationId: "DomainServices_CreateOrUpdate",
      inputSchema: domainServiceBodyParamsSchema,
      handler: (input) =>
        run(domainServiceBodyParamsSchema, input, async (parsed): Promise<DomainServiceResource> =>
          client.createOrUpdateDomainService(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.domainServiceName,
            parsed.body
          )
        ),
    },
    {
      name: "domain_services_update",
      description:
        "Updates an existing Domain Service with the supplied PATCH body via PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
      operationId: "DomainServices_Update",
      inputSchema: domainServiceBodyParamsSchema,
      handler: (input) =>
        run(domainServiceBodyParamsSchema, input, async (parsed): Promise<DomainServiceResource> =>
          client.updateDomainService(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.domainServiceName,
            parsed.body
          )
        ),
    },
    {
      name: "domain_services_delete",
      description:
        "Deletes an existing Domain Service (long running) via DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}",
      operationId: "DomainServices_Delete",
      inputSchema: domainServiceNameSchema,
      handler: (input) =>
        run(domainServiceNameSchema, input, async (parsed): Promise<string> => {
          await client.deleteDomainService(parsed.subscriptionId, parsed.resourceGroupName, parsed.domainServiceName);
          return "deleted";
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

export type { ClientOptions };
