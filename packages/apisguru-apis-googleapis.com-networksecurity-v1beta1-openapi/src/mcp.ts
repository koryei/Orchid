import { z } from "zod";
import { ApiError, NetworkSecurityClient, SDK_ENDPOINTS, redactSecrets, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Network Security API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-networksecurity-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

/** Bounds enforced by every MCP schema so a hostile payload cannot exhaust the server. */
export const MCP_LIMITS = {
  nameLength: 512,
  shortNameLength: 256,
  textLength: 4_096,
  descriptionLength: 2_048,
  tokenLength: 4_096,
  arrayItems: 256,
  itemLength: 1_024,
  labelEntries: 64,
  labelKeyLength: 63,
  labelValueLength: 63,
  permissions: 128,
  policyBindings: 64,
  policyMembers: 256,
} as const;

const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const TRAVERSAL = /(?:^|[/\\])\.\.(?:[/\\]|$)|%2e|%2f|%5c|%00/i;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Reject control characters and line breaks before a value can reach a header. */
function noLineBreaks(value: string): boolean {
  return !CONTROL_CHARS.test(value) && !value.includes("\r") && !value.includes("\n");
}

/** Names must be traversal-free and free of control characters. */
function safeName(value: string): boolean {
  return noLineBreaks(value) && !TRAVERSAL.test(value);
}

/** Look up the OpenAPI operation metadata for an operation id. */
function endpointOf(operationId: string): EndpointSpec {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return found;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text }] };
}

/**
 * Convert a failure into a tool error result.
 *
 * Credentials are redacted and validation details are reduced to field paths,
 * so neither a rejected token nor a hostile input value is echoed back.
 */
function errorResult(error: unknown): McpToolResult {
  let message: string;
  if (error instanceof z.ZodError) {
    const fields = error.issues
      .slice(0, 5)
      .map((issue) => (issue.path.length > 0 ? issue.path.join(".") : "input"))
      .join(", ");
    message = `Invalid input for: ${fields}`;
  } else if (error instanceof ApiError) {
    message = `${error.status}: ${redactSecrets(error.message)}`;
  } else if (error instanceof Error) {
    message = redactSecrets(error.message);
  } else {
    message = "Unknown error";
  }
  return { content: [{ type: "text", text: message }], isError: true };
}

/**
 * Bind an operation to a strict Zod schema and an executable SDK call.
 * Validation failures and transport failures are returned as MCP error results.
 */
function bind<S extends z.ZodTypeAny>(
  client: NetworkSecurityClient,
  spec: {
    name: string;
    description: string;
    operationId: string;
    schema: S;
    execute: (client: NetworkSecurityClient, input: z.infer<S>) => Promise<unknown>;
  }
): McpTool<S> {
  const endpoint = endpointOf(spec.operationId);
  return {
    name: spec.name,
    description: spec.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: spec.schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = spec.schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await spec.execute(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const boundedName = z
  .string()
  .min(1)
  .max(MCP_LIMITS.nameLength)
  .refine(safeName, "Name must not contain control characters or path traversal sequences");

const boundedText = (max: number): z.ZodType<string> =>
  z
    .string()
    .max(max)
    .refine(noLineBreaks, "Value must not contain control characters or line breaks");

const boundedItem = z
  .string()
  .min(1)
  .max(MCP_LIMITS.itemLength)
  .refine(noLineBreaks, "Item must not contain control characters or line breaks");

const boundedItems = z.array(boundedItem).max(MCP_LIMITS.arrayItems);

const labelsSchema = z
  .record(
    z
      .string()
      .min(1)
      .max(MCP_LIMITS.labelKeyLength)
      .refine((key) => !FORBIDDEN_KEYS.has(key), "Unsafe label key"),
    z
      .string()
      .max(MCP_LIMITS.labelValueLength)
      .refine(noLineBreaks, "Label value must not contain control characters or line breaks")
  )
  .refine((labels) => Object.keys(labels).length <= MCP_LIMITS.labelEntries, "Too many labels");

const resourceName = boundedName.describe("Resource name, e.g. projects/p/locations/global/addressGroups/group");
const parentName = boundedName.describe("Parent resource, e.g. projects/p/locations/global");
const pageSize = z.number().int().positive().max(1_000).optional().describe("Maximum results per page");
const pageToken = boundedText(MCP_LIMITS.tokenLength).optional().describe("Continuation token from a previous response");
const filterParam = boundedText(MCP_LIMITS.textLength).optional().describe("Filter expression in AIP-160 syntax");
const orderByParam = boundedText(MCP_LIMITS.shortNameLength).optional().describe("Sort order of the results");
const requestIdParam = boundedText(MCP_LIMITS.shortNameLength).optional().describe("Idempotent request identifier (UUID)");
const labelsParam = labelsSchema.optional().describe("Label tags as key/value pairs");
const shortIdParam = z
  .string()
  .min(1)
  .max(MCP_LIMITS.shortNameLength)
  .refine(safeName, "Identifier must not contain control characters or path traversal sequences")
  .optional();

const pageSchema = {
  pageSize,
  pageToken,
};

const listSchema = {
  pageSize,
  pageToken,
  filter: filterParam,
  orderBy: orderByParam,
};

const itemsRequestSchema = z
  .object({
    items: boundedItems.describe("Items to add to or remove from the group"),
    requestId: requestIdParam,
  })
  .strict();

const cloneItemsSchema = z
  .object({
    sourceAddressGroup: resourceName.describe("Source address group to clone items from"),
    requestId: requestIdParam,
  })
  .strict();

const addressGroupBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the address group"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    capacity: z.number().int().nonnegative().max(1_000_000).optional().describe("Capacity of the address group"),
    items: boundedItems.optional().describe("IP/DNS items held by the group"),
    labels: labelsParam,
    type: z.enum(["TYPE_UNSPECIFIED", "IPV4", "IPV6"]).optional().describe("Address family of the group"),
  })
  .strict();

const urlListBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the URL list"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    values: boundedItems.optional().describe("FQDNs and URLs"),
  })
  .strict();

const cancelOperationSchema = z.object({ requestId: requestIdParam }).strict();

const authorizationPolicyBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the policy"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    action: z.enum(["ACTION_UNSPECIFIED", "ALLOW", "DENY"]).optional().describe("Action on rule match"),
    labels: labelsParam,
  })
  .strict();

const clientTlsPolicyBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the policy"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    sni: boundedText(MCP_LIMITS.shortNameLength).optional().describe("Server Name Indication presented during the handshake"),
    labels: labelsParam,
  })
  .strict();

const firewallEndpointAssociationBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the association"),
    network: boundedText(MCP_LIMITS.nameLength).optional().describe("URL of the network being associated"),
    firewallEndpoint: boundedText(MCP_LIMITS.nameLength).optional().describe("URL of the firewall endpoint being associated"),
    tlsInspectionPolicy: boundedText(MCP_LIMITS.nameLength).optional().describe("URL of the TLS inspection policy"),
    labels: labelsParam,
  })
  .strict();

const firewallEndpointBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the endpoint"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    billingProjectId: boundedText(MCP_LIMITS.shortNameLength).optional().describe("Project billed for endpoint uptime"),
    labels: labelsParam,
  })
  .strict();

const gatewaySecurityPolicyBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the policy"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    tlsInspectionPolicy: boundedText(MCP_LIMITS.nameLength).optional().describe("TLS inspection policy used by rules that enable it"),
  })
  .strict();

const gatewaySecurityPolicyRuleBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the rule"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    priority: z.number().int().nonnegative().max(2_147_483_647).optional().describe("Rule priority, lower is higher precedence"),
    enabled: z.boolean().optional().describe("Whether the rule is enforced"),
    sessionMatcher: boundedText(MCP_LIMITS.textLength).optional().describe("CEL expression matching the session"),
    applicationMatcher: boundedText(MCP_LIMITS.textLength).optional().describe("CEL expression matching L7 criteria"),
    basicProfile: z.enum(["BASIC_PROFILE_UNSPECIFIED", "ALLOW", "DENY"]).optional().describe("Primitive action"),
    tlsInspectionEnabled: z.boolean().optional().describe("Whether TLS inspection applies to matched traffic"),
  })
  .strict();

const securityProfileGroupBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the group"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    threatPreventionProfile: boundedText(MCP_LIMITS.nameLength).optional().describe("Reference to a threat prevention profile"),
    labels: labelsParam,
  })
  .strict();

const securityProfileBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the profile"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    type: z.enum(["PROFILE_TYPE_UNSPECIFIED", "THREAT_PREVENTION"]).optional().describe("Configured profile type"),
    labels: labelsParam,
  })
  .strict();

const serverTlsPolicyBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the policy"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    allowOpen: z.boolean().optional().describe("Whether plaintext connections are allowed"),
    labels: labelsParam,
  })
  .strict();

const tlsInspectionPolicyBodySchema = z
  .object({
    name: boundedText(MCP_LIMITS.nameLength).optional().describe("Resource name of the policy"),
    description: boundedText(MCP_LIMITS.descriptionLength).optional().describe("Free-text description"),
    caPool: boundedText(MCP_LIMITS.nameLength).optional().describe("CA pool used to issue interception certificates"),
    trustConfig: boundedText(MCP_LIMITS.nameLength).optional().describe("Trust config used when connecting to the TLS server"),
    excludePublicCaSet: z.boolean().optional().describe("Whether the default public CA set is excluded"),
    minTlsVersion: z
      .enum(["TLS_VERSION_UNSPECIFIED", "TLS_1_0", "TLS_1_1", "TLS_1_2", "TLS_1_3"])
      .optional()
      .describe("Minimum TLS version negotiated"),
    tlsFeatureProfile: z
      .enum(["PROFILE_UNSPECIFIED", "PROFILE_COMPATIBLE", "PROFILE_MODERN", "PROFILE_RESTRICTED", "PROFILE_CUSTOM"])
      .optional()
      .describe("TLS feature profile"),
    customTlsFeatures: z
      .array(boundedText(MCP_LIMITS.shortNameLength))
      .max(64)
      .optional()
      .describe("Custom TLS cipher suites for the CUSTOM profile"),
  })
  .strict();

const iamBindingSchema = z
  .object({
    role: boundedText(MCP_LIMITS.shortNameLength).optional().describe("Role granted by this binding"),
    members: z.array(boundedItem).max(MCP_LIMITS.policyMembers).optional().describe("Principals receiving the role"),
  })
  .strict();

const iamPolicySchema = z
  .object({
    version: z.number().int().nonnegative().max(3).optional().describe("Policy format version"),
    etag: boundedText(MCP_LIMITS.shortNameLength).optional().describe("Optimistic concurrency token"),
    bindings: z.array(iamBindingSchema).max(MCP_LIMITS.policyBindings).optional().describe("Role bindings of the policy"),
  })
  .strict();

const setIamPolicySchema = z
  .object({
    policy: iamPolicySchema.optional().describe("Complete policy to apply"),
    updateMask: boundedText(MCP_LIMITS.textLength).optional().describe("Fields of the policy to modify"),
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    permissions: z.array(boundedItem).max(MCP_LIMITS.permissions).describe("Permissions to check"),
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkSecurityClient): readonly McpTool[] {
  return [
    bind(client, {
      name: "add_address_group_items",
      description: "Adds items to an address group.",
      operationId: "networksecurity.projects.locations.addressGroups.addItems",
      schema: z.object({ addressGroup: resourceName, body: itemsRequestSchema }).strict(),
      execute: (c, input) => c.addAddressGroupItems(input.addressGroup, input.body),
    }),
    bind(client, {
      name: "clone_address_group_items",
      description: "Clones items from one address group to another.",
      operationId: "networksecurity.projects.locations.addressGroups.cloneItems",
      schema: z.object({ addressGroup: resourceName, body: cloneItemsSchema }).strict(),
      execute: (c, input) => c.cloneAddressGroupItems(input.addressGroup, input.body),
    }),
    bind(client, {
      name: "list_address_group_references",
      description: "Lists references of an address group.",
      operationId: "networksecurity.projects.locations.addressGroups.listReferences",
      schema: z.object({ addressGroup: resourceName, ...pageSchema }).strict(),
      execute: (c, input) => c.listAddressGroupReferences(input.addressGroup, input),
    }),
    bind(client, {
      name: "remove_address_group_items",
      description: "Removes items from an address group.",
      operationId: "networksecurity.projects.locations.addressGroups.removeItems",
      schema: z.object({ addressGroup: resourceName, body: itemsRequestSchema }).strict(),
      execute: (c, input) => c.removeAddressGroupItems(input.addressGroup, input.body),
    }),
    bind(client, {
      name: "delete_url_list",
      description: "Deletes a single URL list.",
      operationId: "networksecurity.projects.locations.urlLists.delete",
      schema: z.object({ name: resourceName, force: z.boolean().optional().describe("Delete nested rules too") }).strict(),
      execute: (c, input) => c.deleteUrlList(input.name, { force: input.force }),
    }),
    bind(client, {
      name: "get_url_list",
      description: "Gets details of a single URL list.",
      operationId: "networksecurity.projects.locations.urlLists.get",
      schema: z.object({ name: resourceName }).strict(),
      execute: (c, input) => c.getUrlList(input.name),
    }),
    bind(client, {
      name: "patch_url_list",
      description: "Updates the parameters of a single URL list.",
      operationId: "networksecurity.projects.locations.urlLists.patch",
      schema: z
        .object({
          name: resourceName,
          body: urlListBodySchema,
          updateMask: boundedText(MCP_LIMITS.textLength).optional().describe("Fields to overwrite on the resource"),
        })
        .strict(),
      execute: (c, input) => c.patchUrlList(input.name, input.body, { updateMask: input.updateMask }),
    }),
    bind(client, {
      name: "list_locations",
      description: "Lists information about the supported locations for this service.",
      operationId: "networksecurity.projects.locations.list",
      schema: z.object({ name: resourceName, ...listSchema }).strict(),
      execute: (c, input) => c.listLocations(input.name, input),
    }),
    bind(client, {
      name: "list_operations",
      description: "Lists operations that match the specified filter in the request.",
      operationId: "networksecurity.projects.locations.operations.list",
      schema: z.object({ name: resourceName, ...listSchema }).strict(),
      execute: (c, input) => c.listOperations(input.name, input),
    }),
    bind(client, {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation on a long-running operation.",
      operationId: "networksecurity.projects.locations.operations.cancel",
      schema: z.object({ name: resourceName, body: cancelOperationSchema.optional() }).strict(),
      execute: (c, input) => c.cancelOperation(input.name, input.body ?? {}),
    }),
    bind(client, {
      name: "list_address_groups",
      description: "Lists address groups in a given project and location.",
      operationId: "networksecurity.projects.locations.addressGroups.list",
      schema: z.object({ parent: parentName, ...pageSchema }).strict(),
      execute: (c, input) => c.listAddressGroups(input.parent, input),
    }),
    bind(client, {
      name: "create_address_group",
      description: "Creates a new address group in a given project and location.",
      operationId: "networksecurity.projects.locations.addressGroups.create",
      schema: z
        .object({
          parent: parentName,
          body: addressGroupBodySchema,
          addressGroupId: shortIdParam.describe("Short name of the new address group"),
          requestId: requestIdParam,
        })
        .strict(),
      execute: (c, input) =>
        c.createAddressGroup(input.parent, input.body, {
          addressGroupId: input.addressGroupId,
          requestId: input.requestId,
        }),
    }),
    bind(client, {
      name: "list_authorization_policies",
      description: "Lists authorization policies in a given project and location.",
      operationId: "networksecurity.projects.locations.authorizationPolicies.list",
      schema: z.object({ parent: parentName, ...pageSchema }).strict(),
      execute: (c, input) => c.listAuthorizationPolicies(input.parent, input),
    }),
    bind(client, {
      name: "create_authorization_policy",
      description: "Creates a new authorization policy in a given project and location.",
      operationId: "networksecurity.projects.locations.authorizationPolicies.create",
      schema: z
        .object({
          parent: parentName,
          body: authorizationPolicyBodySchema,
          authorizationPolicyId: shortIdParam.describe("Short name of the new policy"),
        })
        .strict(),
      execute: (c, input) =>
        c.createAuthorizationPolicy(input.parent, input.body, {
          authorizationPolicyId: input.authorizationPolicyId,
        }),
    }),
    bind(client, {
      name: "list_client_tls_policies",
      description: "Lists client TLS policies in a given project and location.",
      operationId: "networksecurity.projects.locations.clientTlsPolicies.list",
      schema: z.object({ parent: parentName, ...pageSchema }).strict(),
      execute: (c, input) => c.listClientTlsPolicies(input.parent, input),
    }),
    bind(client, {
      name: "create_client_tls_policy",
      description: "Creates a new client TLS policy in a given project and location.",
      operationId: "networksecurity.projects.locations.clientTlsPolicies.create",
      schema: z
        .object({
          parent: parentName,
          body: clientTlsPolicyBodySchema,
          clientTlsPolicyId: shortIdParam.describe("Short name of the new policy"),
        })
        .strict(),
      execute: (c, input) =>
        c.createClientTlsPolicy(input.parent, input.body, { clientTlsPolicyId: input.clientTlsPolicyId }),
    }),
    bind(client, {
      name: "list_firewall_endpoint_associations",
      description: "Lists firewall endpoint associations in a given project and location.",
      operationId: "networksecurity.projects.locations.firewallEndpointAssociations.list",
      schema: z.object({ parent: parentName, ...listSchema }).strict(),
      execute: (c, input) => c.listFirewallEndpointAssociations(input.parent, input),
    }),
    bind(client, {
      name: "create_firewall_endpoint_association",
      description: "Creates a new firewall endpoint association in a given project and location.",
      operationId: "networksecurity.projects.locations.firewallEndpointAssociations.create",
      schema: z
        .object({
          parent: parentName,
          body: firewallEndpointAssociationBodySchema,
          firewallEndpointAssociationId: shortIdParam.describe("Id of the new association"),
          requestId: requestIdParam,
        })
        .strict(),
      execute: (c, input) =>
        c.createFirewallEndpointAssociation(input.parent, input.body, {
          firewallEndpointAssociationId: input.firewallEndpointAssociationId,
          requestId: input.requestId,
        }),
    }),
    bind(client, {
      name: "list_firewall_endpoints",
      description: "Lists firewall endpoints in a given project or organization and location.",
      operationId: "networksecurity.organizations.locations.firewallEndpoints.list",
      schema: z.object({ parent: parentName, ...listSchema }).strict(),
      execute: (c, input) => c.listFirewallEndpoints(input.parent, input),
    }),
    bind(client, {
      name: "create_firewall_endpoint",
      description: "Creates a new firewall endpoint in a given project or organization and location.",
      operationId: "networksecurity.organizations.locations.firewallEndpoints.create",
      schema: z
        .object({
          parent: parentName,
          body: firewallEndpointBodySchema,
          firewallEndpointId: shortIdParam.describe("Id of the new endpoint"),
          requestId: requestIdParam,
        })
        .strict(),
      execute: (c, input) =>
        c.createFirewallEndpoint(input.parent, input.body, {
          firewallEndpointId: input.firewallEndpointId,
          requestId: input.requestId,
        }),
    }),
    bind(client, {
      name: "list_gateway_security_policies",
      description: "Lists gateway security policies in a given project and location.",
      operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.list",
      schema: z.object({ parent: parentName, ...pageSchema }).strict(),
      execute: (c, input) => c.listGatewaySecurityPolicies(input.parent, input),
    }),
    bind(client, {
      name: "create_gateway_security_policy",
      description: "Creates a new gateway security policy in a given project and location.",
      operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.create",
      schema: z
        .object({
          parent: parentName,
          body: gatewaySecurityPolicyBodySchema,
          gatewaySecurityPolicyId: shortIdParam.describe("Short name of the new policy"),
        })
        .strict(),
      execute: (c, input) =>
        c.createGatewaySecurityPolicy(input.parent, input.body, {
          gatewaySecurityPolicyId: input.gatewaySecurityPolicyId,
        }),
    }),
    bind(client, {
      name: "list_gateway_security_policy_rules",
      description: "Lists gateway security policy rules in a given policy.",
      operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.rules.list",
      schema: z.object({ parent: parentName, ...pageSchema }).strict(),
      execute: (c, input) => c.listGatewaySecurityPolicyRules(input.parent, input),
    }),
    bind(client, {
      name: "create_gateway_security_policy_rule",
      description: "Creates a new gateway security policy rule in a given policy.",
      operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.rules.create",
      schema: z
        .object({
          parent: parentName,
          body: gatewaySecurityPolicyRuleBodySchema,
          gatewaySecurityPolicyRuleId: shortIdParam.describe("Id of the new rule"),
        })
        .strict(),
      execute: (c, input) =>
        c.createGatewaySecurityPolicyRule(input.parent, input.body, {
          gatewaySecurityPolicyRuleId: input.gatewaySecurityPolicyRuleId,
        }),
    }),
    bind(client, {
      name: "list_security_profile_groups",
      description: "Lists security profile groups in a given organization and location.",
      operationId: "networksecurity.organizations.locations.securityProfileGroups.list",
      schema: z.object({ parent: parentName, ...pageSchema }).strict(),
      execute: (c, input) => c.listSecurityProfileGroups(input.parent, input),
    }),
    bind(client, {
      name: "create_security_profile_group",
      description: "Creates a new security profile group in a given organization and location.",
      operationId: "networksecurity.organizations.locations.securityProfileGroups.create",
      schema: z
        .object({
          parent: parentName,
          body: securityProfileGroupBodySchema,
          securityProfileGroupId: shortIdParam.describe("Short name of the new group"),
        })
        .strict(),
      execute: (c, input) =>
        c.createSecurityProfileGroup(input.parent, input.body, {
          securityProfileGroupId: input.securityProfileGroupId,
        }),
    }),
    bind(client, {
      name: "list_security_profiles",
      description: "Lists security profiles in a given organization and location.",
      operationId: "networksecurity.organizations.locations.securityProfiles.list",
      schema: z.object({ parent: parentName, ...pageSchema }).strict(),
      execute: (c, input) => c.listSecurityProfiles(input.parent, input),
    }),
    bind(client, {
      name: "create_security_profile",
      description: "Creates a new security profile in a given organization and location.",
      operationId: "networksecurity.organizations.locations.securityProfiles.create",
      schema: z
        .object({
          parent: parentName,
          body: securityProfileBodySchema,
          securityProfileId: shortIdParam.describe("Short name of the new profile"),
        })
        .strict(),
      execute: (c, input) =>
        c.createSecurityProfile(input.parent, input.body, { securityProfileId: input.securityProfileId }),
    }),
    bind(client, {
      name: "list_server_tls_policies",
      description: "Lists server TLS policies in a given project and location.",
      operationId: "networksecurity.projects.locations.serverTlsPolicies.list",
      schema: z.object({ parent: parentName, ...pageSchema }).strict(),
      execute: (c, input) => c.listServerTlsPolicies(input.parent, input),
    }),
    bind(client, {
      name: "create_server_tls_policy",
      description: "Creates a new server TLS policy in a given project and location.",
      operationId: "networksecurity.projects.locations.serverTlsPolicies.create",
      schema: z
        .object({
          parent: parentName,
          body: serverTlsPolicyBodySchema,
          serverTlsPolicyId: shortIdParam.describe("Short name of the new policy"),
        })
        .strict(),
      execute: (c, input) =>
        c.createServerTlsPolicy(input.parent, input.body, { serverTlsPolicyId: input.serverTlsPolicyId }),
    }),
    bind(client, {
      name: "list_tls_inspection_policies",
      description: "Lists TLS inspection policies in a given project and location.",
      operationId: "networksecurity.projects.locations.tlsInspectionPolicies.list",
      schema: z.object({ parent: parentName, ...pageSchema }).strict(),
      execute: (c, input) => c.listTlsInspectionPolicies(input.parent, input),
    }),
    bind(client, {
      name: "create_tls_inspection_policy",
      description: "Creates a new TLS inspection policy in a given project and location.",
      operationId: "networksecurity.projects.locations.tlsInspectionPolicies.create",
      schema: z
        .object({
          parent: parentName,
          body: tlsInspectionPolicyBodySchema,
          tlsInspectionPolicyId: shortIdParam.describe("Short name of the new policy"),
        })
        .strict(),
      execute: (c, input) =>
        c.createTlsInspectionPolicy(input.parent, input.body, {
          tlsInspectionPolicyId: input.tlsInspectionPolicyId,
        }),
    }),
    bind(client, {
      name: "list_url_lists",
      description: "Lists URL lists in a given project and location.",
      operationId: "networksecurity.projects.locations.urlLists.list",
      schema: z.object({ parent: parentName, ...pageSchema }).strict(),
      execute: (c, input) => c.listUrlLists(input.parent, input),
    }),
    bind(client, {
      name: "create_url_list",
      description: "Creates a new URL list in a given project and location.",
      operationId: "networksecurity.projects.locations.urlLists.create",
      schema: z
        .object({
          parent: parentName,
          body: urlListBodySchema,
          urlListId: shortIdParam.describe("Short name of the new URL list"),
        })
        .strict(),
      execute: (c, input) => c.createUrlList(input.parent, input.body, { urlListId: input.urlListId }),
    }),
    bind(client, {
      name: "get_iam_policy",
      description: "Gets the access control policy for a resource.",
      operationId: "networksecurity.projects.locations.serverTlsPolicies.getIamPolicy",
      schema: z
        .object({
          resource: resourceName,
          requestedPolicyVersion: z.number().int().nonnegative().max(3).optional().describe("Maximum policy version to format"),
        })
        .strict(),
      execute: (c, input) => c.getIamPolicy(input.resource, { requestedPolicyVersion: input.requestedPolicyVersion }),
    }),
    bind(client, {
      name: "set_iam_policy",
      description: "Sets the access control policy on the specified resource.",
      operationId: "networksecurity.projects.locations.serverTlsPolicies.setIamPolicy",
      schema: z.object({ resource: resourceName, body: setIamPolicySchema }).strict(),
      execute: (c, input) => c.setIamPolicy(input.resource, input.body),
    }),
    bind(client, {
      name: "test_iam_permissions",
      description: "Returns permissions that a caller has on the specified resource.",
      operationId: "networksecurity.projects.locations.serverTlsPolicies.testIamPermissions",
      schema: z.object({ resource: resourceName, body: testIamPermissionsSchema }).strict(),
      execute: (c, input) => c.testIamPermissions(input.resource, input.body),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkSecurityClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkSecurityClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkSecurityClient());
