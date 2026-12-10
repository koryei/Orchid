import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Domain,
  type DomainCollection,
  type DomainOwnershipIdentifier,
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

const SERVER_NAME = "apisguru-apis-azure.com-web-domains-2018-02-01-swagger";
const SERVER_VERSION = "2018-02-01";

const SUB = "/subscriptions/{subscriptionId}";
const PROVIDER = "/providers/Microsoft.DomainRegistration";
const RG = "/resourceGroups/{resourceGroupName}";
const DOMAINS = `${SUB}${RG}${PROVIDER}/domains`;
const DOMAIN = `${DOMAINS}/{domainName}`;
const OWNERSHIP = `${DOMAIN}/domainOwnershipIdentifiers/{name}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Azure subscription id (GUID-formatted string)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs");
const domainName = z.string().min(1).describe("Name of the domain");
const identifierName = z.string().min(1).describe("Name of the ownership identifier");

const dnsType = z.enum(["AzureDns", "DefaultDomainRegistrarDns"]);

const addressSchema = z
  .object({
    address1: z.string().describe("First line of an Address"),
    address2: z.string().optional().describe("The second line of the Address"),
    city: z.string().describe("The city for the address"),
    country: z.string().describe("The country for the address"),
    postalCode: z.string().describe("The postal code for the address"),
    state: z.string().describe("The state or province for the address"),
  })
  .strict();

const contactSchema = z
  .object({
    addressMailing: addressSchema.optional(),
    email: z.string().describe("Email address"),
    fax: z.string().optional().describe("Fax number"),
    jobTitle: z.string().optional().describe("Job title"),
    nameFirst: z.string().describe("First name"),
    nameLast: z.string().describe("Last name"),
    nameMiddle: z.string().optional().describe("Middle name"),
    organization: z.string().optional().describe("Organization contact belongs to"),
    phone: z.string().describe("Phone number"),
  })
  .strict();

const consentSchema = z
  .object({
    agreedAt: z.string().optional().describe("Timestamp when the agreements were accepted"),
    agreedBy: z.string().optional().describe("Client IP address"),
    agreementKeys: z.array(z.string()).optional().describe("List of applicable legal agreement keys"),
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
    autoRenew: z.boolean().optional().describe("Automatically renew the domain"),
    consent: consentSchema.optional(),
    contactAdmin: contactSchema.optional(),
    contactBilling: contactSchema.optional(),
    contactRegistrant: contactSchema.optional(),
    contactTech: contactSchema.optional(),
    createdTime: z.string().optional(),
    dnsType: dnsType.optional(),
    dnsZoneId: z.string().optional().describe("Azure DNS Zone to use"),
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
    privacy: z.boolean().optional().describe("Domain privacy enabled"),
    provisioningState: z
      .enum(["Succeeded", "Failed", "Canceled", "InProgress", "Deleting"])
      .optional(),
    readyForDnsRecordManagement: z.boolean().optional(),
    registrationStatus: z.string().optional(),
    targetDnsType: dnsType.optional(),
  })
  .strict();

const azureResourceFields = {
  id: z.string().optional(),
  kind: z.string().optional(),
  location: z.string().optional(),
  name: z.string().optional(),
  tags: z.record(z.string()).optional(),
  type: z.string().optional(),
};

const domainSchema = z
  .object({ ...azureResourceFields, properties: domainPropertiesSchema.optional() })
  .strict();

const domainPatchSchema = z
  .object({ ...azureResourceFields, properties: domainPropertiesSchema.optional() })
  .strict();

const ownershipIdentifierSchema = z
  .object({
    ...azureResourceFields,
    properties: z.object({ ownershipId: z.string().optional() }).strict().optional(),
  })
  .strict();

const subscriptionOnly = z.object({ subscriptionId: subscriptionId.optional() }).strict();
const domainPath = z
  .object({
    subscriptionId: subscriptionId.optional(),
    resourceGroupName,
    domainName,
  })
  .strict();
const ownershipPath = z
  .object({
    subscriptionId: subscriptionId.optional(),
    resourceGroupName,
    domainName,
    name: identifierName,
  })
  .strict();

const availabilitySchema = z
  .object({
    subscriptionId: subscriptionId.optional(),
    name: z.string().describe("Name of the domain"),
  })
  .strict();

const recommendationSchema = z
  .object({
    subscriptionId: subscriptionId.optional(),
    keywords: z.string().optional().describe("Keywords used to generate recommendations"),
    maxDomainRecommendations: z
      .number()
      .int()
      .optional()
      .describe("Maximum number of recommendations"),
  })
  .strict();

const domainBodySchema = z
  .object({
    subscriptionId: subscriptionId.optional(),
    resourceGroupName,
    domainName,
    body: domainSchema,
  })
  .strict();

const patchBodySchema = z
  .object({
    subscriptionId: subscriptionId.optional(),
    resourceGroupName,
    domainName,
    body: domainPatchSchema,
  })
  .strict();

const ownershipBodySchema = z
  .object({
    subscriptionId: subscriptionId.optional(),
    resourceGroupName,
    domainName,
    name: identifierName,
    body: ownershipIdentifierSchema,
  })
  .strict();

const deleteDomainSchema = z
  .object({
    subscriptionId: subscriptionId.optional(),
    resourceGroupName,
    domainName,
    forceHardDeleteDomain: z
      .boolean()
      .optional()
      .describe("Delete the domain immediately instead of after 24 hours"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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

function requestOptions(parsed: { subscriptionId?: string }): { subscriptionId?: string } {
  return parsed.subscriptionId === undefined ? {} : { subscriptionId: parsed.subscriptionId };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: readonly McpTool[] = [
    {
      name: "check_domain_availability",
      description:
        "Check whether a domain is available for registration (POST /checkDomainAvailability).",
      method: "POST",
      path: `${SUB}${PROVIDER}/checkDomainAvailability`,
      operationId: "Domains_CheckAvailability",
      inputSchema: availabilitySchema,
      handler: (input) =>
        run(availabilitySchema, input, async (parsed) =>
          client.checkDomainAvailability({ name: parsed.name }, requestOptions(parsed))
        ),
    },
    {
      name: "list_domains",
      description: "Get all domains in a subscription (GET /domains).",
      method: "GET",
      path: `${SUB}${PROVIDER}/domains`,
      operationId: "Domains_List",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, async (parsed): Promise<DomainCollection> =>
          client.listDomains(requestOptions(parsed))
        ),
    },
    {
      name: "generate_sso_request",
      description:
        "Generate a single sign-on request for the domain management portal (POST /generateSsoRequest).",
      method: "POST",
      path: `${SUB}${PROVIDER}/generateSsoRequest`,
      operationId: "Domains_GetControlCenterSsoRequest",
      inputSchema: subscriptionOnly,
      handler: (input) =>
        run(subscriptionOnly, input, async (parsed) =>
          client.generateSsoRequest(requestOptions(parsed))
        ),
    },
    {
      name: "list_domain_recommendations",
      description: "Get domain name recommendations based on keywords (POST /listDomainRecommendations).",
      method: "POST",
      path: `${SUB}${PROVIDER}/listDomainRecommendations`,
      operationId: "Domains_ListRecommendations",
      inputSchema: recommendationSchema,
      handler: (input) =>
        run(recommendationSchema, input, async (parsed) =>
          client.listRecommendations(
            {
              keywords: parsed.keywords,
              maxDomainRecommendations: parsed.maxDomainRecommendations,
            },
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "list_domains_by_resource_group",
      description: "Get all domains in a resource group (GET /resourceGroups/{resourceGroupName}/domains).",
      method: "GET",
      path: DOMAINS,
      operationId: "Domains_ListByResourceGroup",
      inputSchema: z
        .object({ subscriptionId: subscriptionId.optional(), resourceGroupName })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionId.optional(), resourceGroupName }).strict(),
          input,
          async (parsed) =>
            client.listDomainsByResourceGroup(parsed.resourceGroupName, requestOptions(parsed))
        ),
    },
    {
      name: "delete_domain",
      description: "Delete a domain (DELETE /domains/{domainName}).",
      method: "DELETE",
      path: DOMAIN,
      operationId: "Domains_Delete",
      inputSchema: deleteDomainSchema,
      handler: (input) =>
        run(deleteDomainSchema, input, async (parsed) => {
          await client.deleteDomain(
            parsed.resourceGroupName,
            parsed.domainName,
            { forceHardDeleteDomain: parsed.forceHardDeleteDomain },
            requestOptions(parsed)
          );
          return { deleted: true };
        }),
    },
    {
      name: "get_domain",
      description: "Get a domain (GET /domains/{domainName}).",
      method: "GET",
      path: DOMAIN,
      operationId: "Domains_Get",
      inputSchema: domainPath,
      handler: (input) =>
        run(domainPath, input, async (parsed): Promise<Domain> =>
          client.getDomain(parsed.resourceGroupName, parsed.domainName, requestOptions(parsed))
        ),
    },
    {
      name: "update_domain",
      description: "Creates or updates a domain (PATCH /domains/{domainName}).",
      method: "PATCH",
      path: DOMAIN,
      operationId: "Domains_Update",
      inputSchema: patchBodySchema,
      handler: (input) =>
        run(patchBodySchema, input, async (parsed) =>
          client.updateDomain(
            parsed.resourceGroupName,
            parsed.domainName,
            parsed.body,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "create_or_update_domain",
      description: "Creates or updates a domain (PUT /domains/{domainName}).",
      method: "PUT",
      path: DOMAIN,
      operationId: "Domains_CreateOrUpdate",
      inputSchema: domainBodySchema,
      handler: (input) =>
        run(domainBodySchema, input, async (parsed) =>
          client.createOrUpdateDomain(
            parsed.resourceGroupName,
            parsed.domainName,
            parsed.body,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "list_ownership_identifiers",
      description:
        "Lists domain ownership identifiers (GET /domains/{domainName}/domainOwnershipIdentifiers).",
      method: "GET",
      path: `${DOMAIN}/domainOwnershipIdentifiers`,
      operationId: "Domains_ListOwnershipIdentifiers",
      inputSchema: domainPath,
      handler: (input) =>
        run(domainPath, input, async (parsed) =>
          client.listOwnershipIdentifiers(
            parsed.resourceGroupName,
            parsed.domainName,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "delete_ownership_identifier",
      description:
        "Delete ownership identifier for domain (DELETE /domainOwnershipIdentifiers/{name}).",
      method: "DELETE",
      path: OWNERSHIP,
      operationId: "Domains_DeleteOwnershipIdentifier",
      inputSchema: ownershipPath,
      handler: (input) =>
        run(ownershipPath, input, async (parsed) => {
          await client.deleteOwnershipIdentifier(
            parsed.resourceGroupName,
            parsed.domainName,
            parsed.name,
            requestOptions(parsed)
          );
          return { deleted: true };
        }),
    },
    {
      name: "get_ownership_identifier",
      description: "Get ownership identifier for domain (GET /domainOwnershipIdentifiers/{name}).",
      method: "GET",
      path: OWNERSHIP,
      operationId: "Domains_GetOwnershipIdentifier",
      inputSchema: ownershipPath,
      handler: (input) =>
        run(ownershipPath, input, async (parsed) =>
          client.getOwnershipIdentifier(
            parsed.resourceGroupName,
            parsed.domainName,
            parsed.name,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "update_ownership_identifier",
      description:
        "Creates an ownership identifier for a domain or updates identifier details for an existing identifier (PATCH /domainOwnershipIdentifiers/{name}).",
      method: "PATCH",
      path: OWNERSHIP,
      operationId: "Domains_UpdateOwnershipIdentifier",
      inputSchema: ownershipBodySchema,
      handler: (input) =>
        run(ownershipBodySchema, input, async (parsed): Promise<DomainOwnershipIdentifier> =>
          client.updateOwnershipIdentifier(
            parsed.resourceGroupName,
            parsed.domainName,
            parsed.name,
            parsed.body,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "create_or_update_ownership_identifier",
      description:
        "Creates an ownership identifier for a domain or updates identifier details for an existing identifier (PUT /domainOwnershipIdentifiers/{name}).",
      method: "PUT",
      path: OWNERSHIP,
      operationId: "Domains_CreateOrUpdateOwnershipIdentifier",
      inputSchema: ownershipBodySchema,
      handler: (input) =>
        run(ownershipBodySchema, input, async (parsed): Promise<DomainOwnershipIdentifier> =>
          client.createOrUpdateOwnershipIdentifier(
            parsed.resourceGroupName,
            parsed.domainName,
            parsed.name,
            parsed.body,
            requestOptions(parsed)
          )
        ),
    },
    {
      name: "renew_domain",
      description: "Renew a domain (POST /domains/{domainName}/renew).",
      method: "POST",
      path: `${DOMAIN}/renew`,
      operationId: "Domains_Renew",
      inputSchema: domainPath,
      handler: (input) =>
        run(domainPath, input, async (parsed) => {
          await client.renewDomain(
            parsed.resourceGroupName,
            parsed.domainName,
            requestOptions(parsed)
          );
          return { renewed: true };
        }),
    },
  ];
  return tools;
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
