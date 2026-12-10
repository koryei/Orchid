import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DomainService,
  type DomainServiceListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-domainservices-2017-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the API version query parameter (default 2017-01-01)");

const subscriptionSchema = z
  .string()
  .min(1)
  .describe("Azure subscription id that owns the Domain Service resources");

const resourceGroupSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "resourceGroupName must match ^[-\\w\\._\\(\\)]+$")
  .describe("Resource group name (case insensitive, 1-90 characters)");

const domainServiceNameSchema = z
  .string()
  .min(1)
  .describe("Name of the Domain Service, e.g. zdomain.zforest.com");

const enabledDisabledSchema = z.enum(["Enabled", "Disabled"]);

const domainSecuritySettingsSchema = z
  .object({
    ntlmV1: enabledDisabledSchema.optional().describe("Enable or disable NTLM v1 authentication"),
    syncNtlmPasswords: enabledDisabledSchema.optional().describe("Enable or disable NTLM password sync"),
    tlsV1: enabledDisabledSchema.optional().describe("Enable or disable TLS v1"),
  })
  .strict();

const ldapsSettingsSchema = z
  .object({
    externalAccess: enabledDisabledSchema.optional().describe("Secure LDAP access over the internet"),
    ldaps: enabledDisabledSchema.optional().describe("Enable or disable Secure LDAP"),
    pfxCertificate: z.string().optional().describe("Base64 encoded pfx certificate for Secure LDAP"),
    pfxCertificatePassword: z.string().optional().describe("Password decrypting the pfx certificate"),
  })
  .strict();

const notificationSettingsSchema = z
  .object({
    additionalRecipients: z.array(z.string()).optional().describe("Additional email recipients"),
    notifyDcAdmins: enabledDisabledSchema.optional().describe("Notify domain controller admins"),
    notifyGlobalAdmins: enabledDisabledSchema.optional().describe("Notify global admins"),
  })
  .strict();

const domainServicePropertiesSchema = z
  .object({
    domainName: z.string().optional().describe("Azure domain name to deploy Domain Services to"),
    domainSecuritySettings: domainSecuritySettingsSchema.optional(),
    filteredSync: enabledDisabledSchema.optional().describe("Group-based filtered sync flag"),
    ldapsSettings: ldapsSettingsSchema.optional(),
    notificationSettings: notificationSettingsSchema.optional(),
    subnetId: z.string().optional().describe("Subnet resource id hosting the Domain Service"),
  })
  .strict();

const domainServiceBodySchema = z
  .object({
    location: z.string().optional().describe("Azure region of the resource"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional().describe("Resource etag"),
    properties: domainServicePropertiesSchema.optional(),
  })
  .strict()
  .describe("Domain Service resource payload");

const operationsListSchema = z.object({}).strict();

const listBySubscriptionSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceParamsSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    domainServiceName: domainServiceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const writeParamsSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    domainServiceName: domainServiceNameSchema,
    apiVersion: apiVersionSchema,
    body: domainServiceBodySchema,
  })
  .strict();

const SINGLE_RESOURCE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices/{domainServiceName}";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      name: "list_operations",
      description:
        "List all available Domain Services operations from GET /providers/Microsoft.AAD/operations.",
      method: "GET",
      path: "/providers/Microsoft.AAD/operations",
      operationId: "DomainServiceOperations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationEntityListResult> =>
          client.listOperations()
        ),
    },
    {
      name: "list_domain_services",
      description:
        "List every Domain Service in a subscription across all resource groups.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices",
      operationId: "DomainServices_List",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed): Promise<DomainServiceListResult> =>
          client.listDomainServices({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_domain_services_by_resource_group",
      description: "List every Domain Service inside one resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices",
      operationId: "DomainServices_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<DomainServiceListResult> =>
          client.listDomainServicesByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "delete_domain_service",
      description: "Delete an existing Domain Service resource (long running operation).",
      method: "DELETE",
      path: SINGLE_RESOURCE_PATH,
      operationId: "DomainServices_Delete",
      inputSchema: resourceParamsSchema,
      handler: (input) =>
        run(resourceParamsSchema, input, async (parsed): Promise<string> => {
          await client.deleteDomainService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainServiceName: parsed.domainServiceName,
            apiVersion: parsed.apiVersion,
          });
          return `Deleted ${parsed.domainServiceName}`;
        }),
    },
    {
      name: "get_domain_service",
      description: "Retrieve the JSON representation of one Domain Service resource.",
      method: "GET",
      path: SINGLE_RESOURCE_PATH,
      operationId: "DomainServices_Get",
      inputSchema: resourceParamsSchema,
      handler: (input) =>
        run(resourceParamsSchema, input, async (parsed): Promise<DomainService> =>
          client.getDomainService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainServiceName: parsed.domainServiceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "update_domain_service",
      description: "Update patchable properties of an existing Domain Service resource.",
      method: "PATCH",
      path: SINGLE_RESOURCE_PATH,
      operationId: "DomainServices_Update",
      inputSchema: writeParamsSchema,
      handler: (input) =>
        run(writeParamsSchema, input, async (parsed): Promise<DomainService> =>
          client.updateDomainService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainServiceName: parsed.domainServiceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "create_or_update_domain_service",
      description: "Create a Domain Service, or update the patchable properties of an existing one.",
      method: "PUT",
      path: SINGLE_RESOURCE_PATH,
      operationId: "DomainServices_CreateOrUpdate",
      inputSchema: writeParamsSchema,
      handler: (input) =>
        run(writeParamsSchema, input, async (parsed): Promise<DomainService> =>
          client.createOrUpdateDomainService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainServiceName: parsed.domainServiceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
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
