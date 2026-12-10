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

/** Semantic MCP server exposing every operation of the Domain Services RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-domainservices-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.AAD/operations";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.AAD/domainServices";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AAD/domainServices";
const DOMAIN_SERVICE_PATH = `${RESOURCE_GROUP_PATH}/{domainServiceName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Resource group names allow letters, digits, '-', '_', '.', '(' and ')'")
  .describe("The name of the resource group within the user's subscription (case insensitive)");

const domainServiceNameSchema = z.string().min(1).describe("The name of the domain service");

const enabledDisabledSchema = z.enum(["Enabled", "Disabled"]);

const domainSecuritySettingsSchema = z
  .object({
    ntlmV1: enabledDisabledSchema.optional().describe("Whether NtlmV1 is enabled or disabled"),
    syncNtlmPasswords: enabledDisabledSchema
      .optional()
      .describe("Whether SyncNtlmPasswords is enabled or disabled"),
    tlsV1: enabledDisabledSchema.optional().describe("Whether TlsV1 is enabled or disabled"),
  })
  .strict();

const ldapsSettingsSchema = z
  .object({
    certificateNotAfter: z.string().optional().describe("NotAfter DateTime of the ldaps certificate"),
    certificateThumbprint: z.string().optional().describe("Thumbprint of the ldaps certificate"),
    externalAccess: enabledDisabledSchema
      .optional()
      .describe("Whether secure LDAP access over the internet is enabled or disabled"),
    externalAccessIpAddress: z.string().optional().describe("External access ip address"),
    ldaps: enabledDisabledSchema.optional().describe("Whether secure LDAP is enabled or disabled"),
    pfxCertificate: z
      .string()
      .optional()
      .describe("Base64 encoded representation of the certificate pfx file"),
    pfxCertificatePassword: z
      .string()
      .optional()
      .describe("The password to decrypt the provided secure LDAP certificate pfx file"),
    publicCertificate: z.string().optional().describe("Public certificate used to configure secure LDAP"),
  })
  .strict();

const notificationSettingsSchema = z
  .object({
    additionalRecipients: z.array(z.string()).optional().describe("The list of additional recipients"),
    notifyDcAdmins: enabledDisabledSchema.optional().describe("Should domain controller admins be notified"),
    notifyGlobalAdmins: enabledDisabledSchema.optional().describe("Should global admins be notified"),
  })
  .strict();

const domainServicePropertiesSchema = z
  .object({
    domainControllerIpAddress: z.array(z.string()).optional().describe("List of Domain Controller IP Address"),
    domainName: z
      .string()
      .optional()
      .describe("The name of the Azure domain the user would like to deploy Domain Services to"),
    domainSecuritySettings: domainSecuritySettingsSchema.optional(),
    filteredSync: enabledDisabledSchema
      .optional()
      .describe("Flag to turn on Group-based filtered sync"),
    healthAlerts: z
      .array(
        z
          .object({
            id: z.string().optional(),
            issue: z.string().optional(),
            lastDetected: z.string().optional(),
            name: z.string().optional(),
            raised: z.string().optional(),
            resolutionUri: z.string().optional(),
            severity: z.string().optional(),
          })
          .strict()
      )
      .optional()
      .describe("List of Domain Health Alerts"),
    healthLastEvaluated: z.string().optional().describe("Last domain evaluation run DateTime"),
    healthMonitors: z
      .array(
        z
          .object({
            details: z.string().optional(),
            id: z.string().optional(),
            name: z.string().optional(),
          })
          .strict()
      )
      .optional()
      .describe("List of Domain Health Monitors"),
    ldapsSettings: ldapsSettingsSchema.optional(),
    notificationSettings: notificationSettingsSchema.optional(),
    provisioningState: z.string().optional().describe("The current deployment or provisioning state"),
    serviceStatus: z.string().optional().describe("Status of Domain Service instance"),
    subnetId: z
      .string()
      .optional()
      .describe("The id of the subnet that Domain Services will be deployed on"),
    tenantId: z.string().optional().describe("Azure Active Directory tenant id"),
    vnetSiteId: z.string().optional().describe("Virtual network site id"),
  })
  .strict();

const domainServiceSchema = z
  .object({
    etag: z.string().optional().describe("Resource etag"),
    id: z.string().optional().describe("Resource Id"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
    properties: domainServicePropertiesSchema.optional(),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const domainServicesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const domainServicesListByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const domainServiceReadSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    domainServiceName: domainServiceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const domainServiceWriteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    domainServiceName: domainServiceNameSchema,
    apiVersion: apiVersionSchema,
    body: domainServiceSchema.describe("The domain service resource to create, update or patch"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      description: `Lists all the available Domain Services operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "DomainServiceOperations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationEntityListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "domain_services_list",
      description:
        "Lists all the domain services available under the given subscription across all resource groups from GET " +
        `${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "DomainServices_List",
      inputSchema: domainServicesListSchema,
      handler: (input) =>
        run(domainServicesListSchema, input, async (parsed): Promise<DomainServiceListResult> =>
          client.domainServicesList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "domain_services_list_by_resource_group",
      description:
        "Lists all the domain services available under the given resource group from GET " +
        `${RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "DomainServices_ListByResourceGroup",
      inputSchema: domainServicesListByResourceGroupSchema,
      handler: (input) =>
        run(
          domainServicesListByResourceGroupSchema,
          input,
          async (parsed): Promise<DomainServiceListResult> =>
            client.domainServicesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "domain_services_get",
      description:
        `Retrieves a JSON representation of the domain service from GET ${DOMAIN_SERVICE_PATH}.`,
      method: "GET",
      path: DOMAIN_SERVICE_PATH,
      operationId: "DomainServices_Get",
      inputSchema: domainServiceReadSchema,
      handler: (input) =>
        run(domainServiceReadSchema, input, async (parsed): Promise<DomainService> =>
          client.domainServicesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainServiceName: parsed.domainServiceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "domain_services_create_or_update",
      description:
        "Creates a new domain service or updates patchable properties of an existing one from PUT " +
        `${DOMAIN_SERVICE_PATH}.`,
      method: "PUT",
      path: DOMAIN_SERVICE_PATH,
      operationId: "DomainServices_CreateOrUpdate",
      inputSchema: domainServiceWriteSchema,
      handler: (input) =>
        run(domainServiceWriteSchema, input, async (parsed): Promise<DomainService> =>
          client.domainServicesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainServiceName: parsed.domainServiceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "domain_services_update",
      description:
        "Updates an existing domain service deployment using the PATCH-supported properties from PATCH " +
        `${DOMAIN_SERVICE_PATH}.`,
      method: "PATCH",
      path: DOMAIN_SERVICE_PATH,
      operationId: "DomainServices_Update",
      inputSchema: domainServiceWriteSchema,
      handler: (input) =>
        run(domainServiceWriteSchema, input, async (parsed): Promise<DomainService> =>
          client.domainServicesUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainServiceName: parsed.domainServiceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "domain_services_delete",
      description: `Deletes an existing domain service from DELETE ${DOMAIN_SERVICE_PATH}.`,
      method: "DELETE",
      path: DOMAIN_SERVICE_PATH,
      operationId: "DomainServices_Delete",
      inputSchema: domainServiceReadSchema,
      handler: (input) =>
        run(domainServiceReadSchema, input, async (parsed): Promise<undefined> =>
          client.domainServicesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainServiceName: parsed.domainServiceName,
            apiVersion: parsed.apiVersion,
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
