import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Domain,
  type DomainAvailabilityCheckResult,
  type DomainCollection,
  type DomainControlCenterSsoRequest,
  type DomainOwnershipIdentifier,
  type DomainOwnershipIdentifierCollection,
  type NameIdentifierCollection,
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

/** Semantic MCP server exposing every operation of the Azure Domains API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-domains-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PREFIX = "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration";
const GROUP_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration";
const DOMAIN_PATH = `${GROUP_PREFIX}/domains/{domainName}`;
const OWNERSHIP_PATH = `${DOMAIN_PATH}/domainOwnershipIdentifiers/{name}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("API Version query parameter, e.g. 2019-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID, a GUID-formatted string");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("Name of the resource group to which the resource belongs");

const domainNameSchema = z.string().min(1).describe("Name of the domain");

const ownershipIdentifierNameSchema = z.string().min(1).describe("Name of the ownership identifier");

const subscriptionShape = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const groupShape = {
  ...subscriptionShape,
  resourceGroupName: resourceGroupNameSchema,
};

const domainShape = {
  ...groupShape,
  domainName: domainNameSchema,
};

const ownershipShape = {
  ...domainShape,
  name: ownershipIdentifierNameSchema,
};

const addressSchema = z
  .object({
    address1: z.string().optional(),
    address2: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
    postalCode: z.string().optional(),
    state: z.string().optional(),
  })
  .strict();

const contactSchema = z
  .object({
    addressMailing: addressSchema.optional(),
    email: z.string().optional(),
    fax: z.string().optional(),
    jobTitle: z.string().optional(),
    nameFirst: z.string().optional(),
    nameLast: z.string().optional(),
    nameMiddle: z.string().optional(),
    organization: z.string().optional(),
    phone: z.string().optional(),
  })
  .strict();

const consentSchema = z
  .object({
    agreedAt: z.string().optional(),
    agreedBy: z.string().optional(),
    agreementKeys: z.array(z.string()).optional(),
  })
  .strict();

const hostNameSchema = z
  .object({
    azureResourceName: z.string().optional(),
    azureResourceType: z.enum(["Website", "TrafficManager"]).optional(),
    customHostNameDnsRecordType: z.enum(["CName", "A"]).optional(),
    hostNameType: z.enum(["Verified", "Managed"]).optional(),
    name: z.string().optional(),
    siteNames: z.array(z.string()).optional(),
  })
  .strict();

const domainPropertiesSchema = z
  .object({
    authCode: z.string().optional(),
    autoRenew: z.boolean().optional(),
    consent: consentSchema.optional(),
    contactAdmin: contactSchema.optional(),
    contactBilling: contactSchema.optional(),
    contactRegistrant: contactSchema.optional(),
    contactTech: contactSchema.optional(),
    createdTime: z.string().optional(),
    dnsType: z.enum(["AzureDns", "DefaultDomainRegistrarDns"]).optional(),
    dnsZoneId: z.string().optional(),
    domainNotRenewableReasons: z
      .array(
        z.enum([
          "RegistrationStatusNotSupportedForRenewal",
          "ExpirationNotInRenewalTimeRange",
          "SubscriptionNotActive",
        ])
      )
      .optional(),
    expirationTime: z.string().optional(),
    lastRenewedTime: z.string().optional(),
    managedHostNames: z.array(hostNameSchema).optional(),
    nameServers: z.array(z.string()).optional(),
    privacy: z.boolean().optional(),
    provisioningState: z.enum(["Succeeded", "Failed", "Canceled", "InProgress", "Deleting"]).optional(),
    readyForDnsRecordManagement: z.boolean().optional(),
    registrationStatus: z.string().optional(),
    targetDnsType: z.enum(["AzureDns", "DefaultDomainRegistrarDns"]).optional(),
  })
  .strict();

const resourceShape = {
  id: z.string().optional(),
  kind: z.string().optional(),
  location: z.string().optional(),
  name: z.string().optional(),
  tags: z.record(z.string()).optional(),
  type: z.string().optional(),
};

const domainSchema = z
  .object({
    ...resourceShape,
    properties: domainPropertiesSchema.optional(),
  })
  .strict();

const ownershipIdentifierSchema = z
  .object({
    ...resourceShape,
    properties: z
      .object({
        ownershipId: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const checkAvailabilitySchema = z
  .object({
    ...subscriptionShape,
    body: z
      .object({
        name: z.string().optional(),
      })
      .strict()
      .describe("Name of the domain"),
  })
  .strict();

const subscriptionOnlySchema = z.object({ ...subscriptionShape }).strict();

const listRecommendationsSchema = z
  .object({
    ...subscriptionShape,
    body: z
      .object({
        keywords: z.string().optional(),
        maxDomainRecommendations: z.number().int().optional(),
      })
      .strict()
      .describe("Search parameters for domain name recommendations"),
  })
  .strict();

const groupOnlySchema = z.object({ ...groupShape }).strict();

const domainOnlySchema = z.object({ ...domainShape }).strict();

const domainDeleteSchema = z
  .object({
    ...domainShape,
    forceHardDeleteDomain: z
      .boolean()
      .optional()
      .describe(
        "Specify true to delete the domain immediately; the default false deletes it after 24 hours"
      ),
  })
  .strict();

const domainBodySchema = z
  .object({
    ...domainShape,
    body: domainSchema.describe("Domain registration information"),
  })
  .strict();

const ownershipOnlySchema = z.object({ ...ownershipShape }).strict();

const ownershipBodySchema = z
  .object({
    ...ownershipShape,
    body: ownershipIdentifierSchema.describe("A JSON representation of the domain ownership properties"),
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
      name: "domains_check_availability",
      description: `Checks if a domain is available for registration via POST ${SUBSCRIPTION_PREFIX}/checkDomainAvailability.`,
      method: "POST",
      path: `${SUBSCRIPTION_PREFIX}/checkDomainAvailability`,
      operationId: "Domains_CheckAvailability",
      inputSchema: checkAvailabilitySchema,
      handler: (input) =>
        run(checkAvailabilitySchema, input, async (parsed): Promise<DomainAvailabilityCheckResult> =>
          client.checkAvailability({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "domains_list",
      description: `Gets all domains in a subscription via GET ${SUBSCRIPTION_PREFIX}/domains.`,
      method: "GET",
      path: `${SUBSCRIPTION_PREFIX}/domains`,
      operationId: "Domains_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<DomainCollection> =>
          client.domainsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "domains_get_control_center_sso_request",
      description: `Generates a single sign-on request for the domain management portal via POST ${SUBSCRIPTION_PREFIX}/generateSsoRequest.`,
      method: "POST",
      path: `${SUBSCRIPTION_PREFIX}/generateSsoRequest`,
      operationId: "Domains_GetControlCenterSsoRequest",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<DomainControlCenterSsoRequest> =>
          client.getControlCenterSsoRequest({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "domains_list_recommendations",
      description: `Gets domain name recommendations based on keywords via POST ${SUBSCRIPTION_PREFIX}/listDomainRecommendations.`,
      method: "POST",
      path: `${SUBSCRIPTION_PREFIX}/listDomainRecommendations`,
      operationId: "Domains_ListRecommendations",
      inputSchema: listRecommendationsSchema,
      handler: (input) =>
        run(listRecommendationsSchema, input, async (parsed): Promise<NameIdentifierCollection> =>
          client.listRecommendations({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "domains_list_by_resource_group",
      description: `Gets all domains in a resource group via GET ${GROUP_PREFIX}/domains.`,
      method: "GET",
      path: `${GROUP_PREFIX}/domains`,
      operationId: "Domains_ListByResourceGroup",
      inputSchema: groupOnlySchema,
      handler: (input) =>
        run(groupOnlySchema, input, async (parsed): Promise<DomainCollection> =>
          client.domainsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "domains_delete",
      description: `Deletes a domain via DELETE ${DOMAIN_PATH}.`,
      method: "DELETE",
      path: DOMAIN_PATH,
      operationId: "Domains_Delete",
      inputSchema: domainDeleteSchema,
      handler: (input) =>
        run(domainDeleteSchema, input, async (parsed): Promise<void> => {
          await client.domainsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainName: parsed.domainName,
            apiVersion: parsed.apiVersion,
            forceHardDeleteDomain: parsed.forceHardDeleteDomain,
          });
        }),
    },
    {
      name: "domains_get",
      description: `Gets a domain via GET ${DOMAIN_PATH}.`,
      method: "GET",
      path: DOMAIN_PATH,
      operationId: "Domains_Get",
      inputSchema: domainOnlySchema,
      handler: (input) =>
        run(domainOnlySchema, input, async (parsed): Promise<Domain> =>
          client.domainsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainName: parsed.domainName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "domains_update",
      description: `Creates or updates a domain via PATCH ${DOMAIN_PATH}.`,
      method: "PATCH",
      path: DOMAIN_PATH,
      operationId: "Domains_Update",
      inputSchema: domainBodySchema,
      handler: (input) =>
        run(domainBodySchema, input, async (parsed): Promise<Domain> =>
          client.domainsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainName: parsed.domainName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "domains_create_or_update",
      description: `Creates or updates a domain via PUT ${DOMAIN_PATH}.`,
      method: "PUT",
      path: DOMAIN_PATH,
      operationId: "Domains_CreateOrUpdate",
      inputSchema: domainBodySchema,
      handler: (input) =>
        run(domainBodySchema, input, async (parsed): Promise<Domain> =>
          client.domainsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainName: parsed.domainName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "domains_list_ownership_identifiers",
      description: `Lists domain ownership identifiers via GET ${DOMAIN_PATH}/domainOwnershipIdentifiers.`,
      method: "GET",
      path: `${DOMAIN_PATH}/domainOwnershipIdentifiers`,
      operationId: "Domains_ListOwnershipIdentifiers",
      inputSchema: domainOnlySchema,
      handler: (input) =>
        run(domainOnlySchema, input, async (parsed): Promise<DomainOwnershipIdentifierCollection> =>
          client.listOwnershipIdentifiers({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainName: parsed.domainName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "domains_delete_ownership_identifier",
      description: `Deletes an ownership identifier for a domain via DELETE ${OWNERSHIP_PATH}.`,
      method: "DELETE",
      path: OWNERSHIP_PATH,
      operationId: "Domains_DeleteOwnershipIdentifier",
      inputSchema: ownershipOnlySchema,
      handler: (input) =>
        run(ownershipOnlySchema, input, async (parsed): Promise<void> => {
          await client.deleteOwnershipIdentifier({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainName: parsed.domainName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "domains_get_ownership_identifier",
      description: `Gets an ownership identifier for a domain via GET ${OWNERSHIP_PATH}.`,
      method: "GET",
      path: OWNERSHIP_PATH,
      operationId: "Domains_GetOwnershipIdentifier",
      inputSchema: ownershipOnlySchema,
      handler: (input) =>
        run(ownershipOnlySchema, input, async (parsed): Promise<DomainOwnershipIdentifier> =>
          client.getOwnershipIdentifier({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainName: parsed.domainName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "domains_update_ownership_identifier",
      description: `Creates or updates an ownership identifier for a domain via PATCH ${OWNERSHIP_PATH}.`,
      method: "PATCH",
      path: OWNERSHIP_PATH,
      operationId: "Domains_UpdateOwnershipIdentifier",
      inputSchema: ownershipBodySchema,
      handler: (input) =>
        run(ownershipBodySchema, input, async (parsed): Promise<DomainOwnershipIdentifier> =>
          client.updateOwnershipIdentifier({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainName: parsed.domainName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "domains_create_or_update_ownership_identifier",
      description: `Creates or updates an ownership identifier for a domain via PUT ${OWNERSHIP_PATH}.`,
      method: "PUT",
      path: OWNERSHIP_PATH,
      operationId: "Domains_CreateOrUpdateOwnershipIdentifier",
      inputSchema: ownershipBodySchema,
      handler: (input) =>
        run(ownershipBodySchema, input, async (parsed): Promise<DomainOwnershipIdentifier> =>
          client.createOrUpdateOwnershipIdentifier({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainName: parsed.domainName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "domains_renew",
      description: `Renews a domain via POST ${DOMAIN_PATH}/renew.`,
      method: "POST",
      path: `${DOMAIN_PATH}/renew`,
      operationId: "Domains_Renew",
      inputSchema: domainOnlySchema,
      handler: (input) =>
        run(domainOnlySchema, input, async (parsed): Promise<void> => {
          await client.domainsRenew({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            domainName: parsed.domainName,
            apiVersion: parsed.apiVersion,
          });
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
