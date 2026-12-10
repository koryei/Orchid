import { z } from "zod";
import {
  ApiError,
  DomainsClient,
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

/** Semantic MCP server exposing every operation of the Domains API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-domains-2015-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("Your Azure subscription ID (GUID formatted).");
const resourceGroupNameSchema = z.string().min(1).describe("Name of the resource group to which the resource belongs.");
const domainNameSchema = z.string().min(1).describe("Name of the domain, for example example.com.");
const ownershipNameSchema = z.string().min(1).describe("Name of the ownership identifier.");

const addressSchema = z
  .object({
    address1: z.string().optional().describe("First line of an address."),
    address2: z.string().optional().describe("The second line of the address."),
    city: z.string().optional().describe("The city for the address."),
    country: z.string().optional().describe("The country for the address."),
    postalCode: z.string().optional().describe("The postal code for the address."),
    state: z.string().optional().describe("The state or province for the address."),
  })
  .strict();

const contactSchema = z
  .object({
    addressMailing: addressSchema.optional().describe("Mailing address."),
    email: z.string().optional().describe("Email address."),
    fax: z.string().optional().describe("Fax number."),
    jobTitle: z.string().optional().describe("Job title."),
    nameFirst: z.string().optional().describe("First name."),
    nameLast: z.string().optional().describe("Last name."),
    nameMiddle: z.string().optional().describe("Middle name."),
    organization: z.string().optional().describe("Organization the contact belongs to."),
    phone: z.string().optional().describe("Phone number."),
  })
  .strict();

const consentSchema = z
  .object({
    agreedAt: z.string().optional().describe("Timestamp when the agreements were accepted."),
    agreedBy: z.string().optional().describe("Client IP address."),
    agreementKeys: z.array(z.string()).optional().describe("List of applicable legal agreement keys."),
  })
  .strict();

const hostNameSchema = z
  .object({
    azureResourceName: z.string().optional().describe("Name of the Azure resource the hostname is assigned to."),
    azureResourceType: z.string().optional().describe("Type of the Azure resource the hostname is assigned to."),
    customHostNameDnsRecordType: z.string().optional().describe("Type of the DNS record."),
    hostNameType: z.string().optional().describe("Type of the hostname."),
    name: z.string().optional().describe("Name of the hostname."),
    siteNames: z.array(z.string()).optional().describe("List of apps the hostname is assigned to."),
  })
  .strict();

const domainPropertiesSchema = z
  .object({
    authCode: z.string().optional().describe("Authorization code."),
    autoRenew: z.boolean().optional().describe("True if the domain should be automatically renewed."),
    consent: consentSchema.optional().describe("Legal agreement consent."),
    contactAdmin: contactSchema.optional().describe("Administrative contact."),
    contactBilling: contactSchema.optional().describe("Billing contact."),
    contactRegistrant: contactSchema.optional().describe("Registrant contact."),
    contactTech: contactSchema.optional().describe("Technical contact."),
    createdTime: z.string().optional().describe("Domain creation timestamp."),
    dnsType: z.enum(["AzureDns", "DefaultDomainRegistrarDns"]).optional().describe("Current DNS type."),
    dnsZoneId: z.string().optional().describe("Azure DNS Zone to use."),
    domainNotRenewableReasons: z.array(z.string()).optional().describe("Reasons why the domain is not renewable."),
    expirationTime: z.string().optional().describe("Domain expiration timestamp."),
    lastRenewedTime: z.string().optional().describe("Timestamp when the domain was renewed last time."),
    managedHostNames: z.array(hostNameSchema).optional().describe("All hostnames derived from the domain."),
    nameServers: z.array(z.string()).optional().describe("Name servers."),
    privacy: z.boolean().optional().describe("True if domain privacy is enabled."),
    provisioningState: z.string().optional().describe("Domain provisioning state."),
    readyForDnsRecordManagement: z.boolean().optional().describe("True if Azure can assign this domain to apps."),
    registrationStatus: z.string().optional().describe("Domain registration status."),
    targetDnsType: z.enum(["AzureDns", "DefaultDomainRegistrarDns"]).optional().describe("Target DNS type."),
  })
  .strict();

const tagsSchema = z.record(z.string()).optional().describe("Resource tags.");

const domainSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    kind: z.string().optional().describe("Kind of resource."),
    location: z.string().optional().describe("Resource Location."),
    name: z.string().optional().describe("Resource Name."),
    properties: domainPropertiesSchema.optional().describe("Domain resource specific properties."),
    tags: tagsSchema,
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const domainPatchResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    kind: z.string().optional().describe("Kind of resource."),
    name: z.string().optional().describe("Resource Name."),
    properties: domainPropertiesSchema.optional().describe("DomainPatchResource specific properties."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const ownershipIdentifierSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    kind: z.string().optional().describe("Kind of resource."),
    name: z.string().optional().describe("Resource Name."),
    properties: z
      .object({ ownershipId: z.string().optional().describe("Ownership Id.") })
      .strict()
      .optional()
      .describe("Ownership identifier specific properties."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const nameIdentifierSchema = z
  .object({ name: z.string().optional().describe("Name of the object.") })
  .strict();

const recommendationSearchSchema = z
  .object({
    keywords: z.string().optional().describe("Keywords to be used for generating domain recommendations."),
    maxDomainRecommendations: z.number().int().optional().describe("Maximum number of recommendations."),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const checkAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: nameIdentifierSchema.describe("Name of the domain to check."),
  })
  .strict();

const listRecommendationsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: recommendationSearchSchema.describe("Search parameters for domain name recommendations."),
  })
  .strict();

const domainInGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const domainKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    domainName: domainNameSchema,
  })
  .strict();

const domainDeleteSchema = domainKeySchema
  .extend({
    forceHardDeleteDomain: z
      .boolean()
      .optional()
      .describe("Specify true to delete the domain immediately instead of after 24 hours."),
  })
  .strict();

const domainUpdateSchema = domainKeySchema
  .extend({ body: domainPatchResourceSchema.describe("Domain registration information.") })
  .strict();

const domainCreateSchema = domainKeySchema
  .extend({ body: domainSchema.describe("Domain registration information.") })
  .strict();

const ownershipKeySchema = domainKeySchema.extend({ name: ownershipNameSchema }).strict();

const ownershipWithBodySchema = ownershipKeySchema
  .extend({ body: ownershipIdentifierSchema.describe("A JSON representation of the domain ownership properties.") })
  .strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DomainsClient): readonly McpTool[] {
  return [
    {
      name: "domains_check_availability",
      description: "Check if a domain is available for registration.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/checkDomainAvailability",
      operationId: "Domains_CheckAvailability",
      inputSchema: checkAvailabilitySchema,
      handler: (input) =>
        run(
          checkAvailabilitySchema,
          input,
          async (parsed): Promise<DomainAvailabilityCheckResult> =>
            client.checkAvailability(parsed.subscriptionId, parsed.body)
        ),
    },
    {
      name: "domains_list",
      description: "Get all domains in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/domains",
      operationId: "Domains_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<DomainCollection> => client.listDomains(parsed.subscriptionId)
        ),
    },
    {
      name: "domains_get_control_center_sso_request",
      description: "Generate a single sign-on request for the domain management portal.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/generateSsoRequest",
      operationId: "Domains_GetControlCenterSsoRequest",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(
          subscriptionOnlySchema,
          input,
          async (parsed): Promise<DomainControlCenterSsoRequest> =>
            client.getControlCenterSsoRequest(parsed.subscriptionId)
        ),
    },
    {
      name: "domains_list_recommendations",
      description: "Get domain name recommendations based on keywords.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/listDomainRecommendations",
      operationId: "Domains_ListRecommendations",
      inputSchema: listRecommendationsSchema,
      handler: (input) =>
        run(
          listRecommendationsSchema,
          input,
          async (parsed): Promise<NameIdentifierCollection> =>
            client.listRecommendations(parsed.subscriptionId, parsed.body)
        ),
    },
    {
      name: "domains_list_by_resource_group",
      description: "Get all domains in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains",
      operationId: "Domains_ListByResourceGroup",
      inputSchema: domainInGroupSchema,
      handler: (input) =>
        run(
          domainInGroupSchema,
          input,
          async (parsed): Promise<DomainCollection> =>
            client.listDomainsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "domains_delete",
      description: "Delete a domain.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}",
      operationId: "Domains_Delete",
      inputSchema: domainDeleteSchema,
      handler: (input) =>
        run(domainDeleteSchema, input, async (parsed): Promise<null> => {
          await client.deleteDomain(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.domainName,
            { forceHardDeleteDomain: parsed.forceHardDeleteDomain }
          );
          return null;
        }),
    },
    {
      name: "domains_get",
      description: "Get a domain.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}",
      operationId: "Domains_Get",
      inputSchema: domainKeySchema,
      handler: (input) =>
        run(
          domainKeySchema,
          input,
          async (parsed): Promise<Domain> =>
            client.getDomain(parsed.subscriptionId, parsed.resourceGroupName, parsed.domainName)
        ),
    },
    {
      name: "domains_update",
      description: "Creates or updates a domain (PATCH).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}",
      operationId: "Domains_Update",
      inputSchema: domainUpdateSchema,
      handler: (input) =>
        run(
          domainUpdateSchema,
          input,
          async (parsed): Promise<Domain> =>
            client.updateDomain(parsed.subscriptionId, parsed.resourceGroupName, parsed.domainName, parsed.body)
        ),
    },
    {
      name: "domains_create_or_update",
      description: "Creates or updates a domain (PUT).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}",
      operationId: "Domains_CreateOrUpdate",
      inputSchema: domainCreateSchema,
      handler: (input) =>
        run(
          domainCreateSchema,
          input,
          async (parsed): Promise<Domain> =>
            client.createOrUpdateDomain(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.domainName,
              parsed.body
            )
        ),
    },
    {
      name: "domains_list_ownership_identifiers",
      description: "Lists domain ownership identifiers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers",
      operationId: "Domains_ListOwnershipIdentifiers",
      inputSchema: domainKeySchema,
      handler: (input) =>
        run(
          domainKeySchema,
          input,
          async (parsed): Promise<DomainOwnershipIdentifierCollection> =>
            client.listOwnershipIdentifiers(parsed.subscriptionId, parsed.resourceGroupName, parsed.domainName)
        ),
    },
    {
      name: "domains_delete_ownership_identifier",
      description: "Delete ownership identifier for domain.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}",
      operationId: "Domains_DeleteOwnershipIdentifier",
      inputSchema: ownershipKeySchema,
      handler: (input) =>
        run(ownershipKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteOwnershipIdentifier(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.domainName,
            parsed.name
          );
          return null;
        }),
    },
    {
      name: "domains_get_ownership_identifier",
      description: "Get ownership identifier for domain.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}",
      operationId: "Domains_GetOwnershipIdentifier",
      inputSchema: ownershipKeySchema,
      handler: (input) =>
        run(
          ownershipKeySchema,
          input,
          async (parsed): Promise<DomainOwnershipIdentifier> =>
            client.getOwnershipIdentifier(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.domainName,
              parsed.name
            )
        ),
    },
    {
      name: "domains_update_ownership_identifier",
      description: "Creates or updates an ownership identifier for a domain (PATCH).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}",
      operationId: "Domains_UpdateOwnershipIdentifier",
      inputSchema: ownershipWithBodySchema,
      handler: (input) =>
        run(
          ownershipWithBodySchema,
          input,
          async (parsed): Promise<DomainOwnershipIdentifier> =>
            client.updateOwnershipIdentifier(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.domainName,
              parsed.name,
              parsed.body
            )
        ),
    },
    {
      name: "domains_create_or_update_ownership_identifier",
      description: "Creates or updates an ownership identifier for a domain (PUT).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/domainOwnershipIdentifiers/{name}",
      operationId: "Domains_CreateOrUpdateOwnershipIdentifier",
      inputSchema: ownershipWithBodySchema,
      handler: (input) =>
        run(
          ownershipWithBodySchema,
          input,
          async (parsed): Promise<DomainOwnershipIdentifier> =>
            client.createOrUpdateOwnershipIdentifier(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.domainName,
              parsed.name,
              parsed.body
            )
        ),
    },
    {
      name: "domains_renew",
      description: "Renew a domain.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DomainRegistration/domains/{domainName}/renew",
      operationId: "Domains_Renew",
      inputSchema: domainKeySchema,
      handler: (input) =>
        run(domainKeySchema, input, async (parsed): Promise<null> => {
          await client.renewDomain(parsed.subscriptionId, parsed.resourceGroupName, parsed.domainName);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DomainsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DomainsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DomainsClient());
