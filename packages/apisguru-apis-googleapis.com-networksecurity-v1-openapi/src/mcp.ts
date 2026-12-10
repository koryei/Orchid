import { z } from "zod";
import { ApiError, NetworkSecurityClient, type ClientOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-networksecurity-v1-openapi";
const SERVER_VERSION = "v1";

/** A Google Cloud resource name, e.g. `projects/p/locations/l/addressGroups/g`. */
const resourceName = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(512)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, `${label} must be a safe resource name`)
    .describe(`${label} (example: ${example})`);

const parentName = resourceName("parent", "projects/my-project/locations/global");
const addressGroupName = resourceName(
  "addressGroup",
  "projects/my-project/locations/global/addressGroups/my-group"
);
const urlListName = resourceName("name", "projects/my-project/locations/global/urlLists/my-list");
const operationName = resourceName("name", "projects/my-project/locations/global/operations/op-1");
const iamResource = resourceName(
  "resource",
  "projects/my-project/locations/global/serverTlsPolicies/my-policy"
);
const regionName = resourceName("name", "projects/my-project/locations/global");

const jsonObject = z.record(z.unknown()).describe("Arbitrary JSON request body");
const pageSize = z.number().int().min(1).max(1000).optional().describe("Maximum results per page");
const pageToken = z.string().min(1).optional().describe("Continuation token from a previous call");
const filter = z.string().optional().describe("Filter expression (AIP-160 syntax)");
const body = jsonObject.optional();

const addressGroupSchema = z.object({ addressGroup: addressGroupName }).strict();
const addressGroupPagedSchema = z.object({ addressGroup: addressGroupName, pageSize, pageToken }).strict();
const addressGroupBodySchema = z.object({ addressGroup: addressGroupName, body }).strict();
const urlListNameSchema = z.object({ name: urlListName }).strict();
const parentPagedSchema = z.object({ parent: parentName, pageSize, pageToken }).strict();
const namePagedSchema = z.object({ name: regionName, pageSize, pageToken, filter }).strict();
const iamResourceBodySchema = z.object({ resource: iamResource, body }).strict();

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
export function createMcpTools(client: NetworkSecurityClient): readonly McpTool[] {
  return [
    {
      name: "address_groups_add_items",
      description: "Adds items to an address group (POST /v1/{addressGroup}:addItems).",
      method: "POST",
      path: "/v1/{addressGroup}:addItems",
      operationId: "networksecurity.projects.locations.addressGroups.addItems",
      inputSchema: addressGroupBodySchema,
      handler: (input) =>
        run(addressGroupBodySchema, input, async (parsed) =>
          client.addAddressGroupItems(parsed.addressGroup, parsed.body)
        ),
    },
    {
      name: "address_groups_clone_items",
      description: "Clones items from one address group to another (POST /v1/{addressGroup}:cloneItems).",
      method: "POST",
      path: "/v1/{addressGroup}:cloneItems",
      operationId: "networksecurity.projects.locations.addressGroups.cloneItems",
      inputSchema: addressGroupBodySchema,
      handler: (input) =>
        run(addressGroupBodySchema, input, async (parsed) =>
          client.cloneAddressGroupItems(parsed.addressGroup, parsed.body)
        ),
    },
    {
      name: "address_groups_list_references",
      description: "Lists references of an address group (GET /v1/{addressGroup}:listReferences).",
      method: "GET",
      path: "/v1/{addressGroup}:listReferences",
      operationId: "networksecurity.projects.locations.addressGroups.listReferences",
      inputSchema: addressGroupPagedSchema,
      handler: (input) =>
        run(addressGroupPagedSchema, input, async (parsed) =>
          client.listAddressGroupReferences(parsed.addressGroup, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "address_groups_remove_items",
      description: "Removes items from an address group (POST /v1/{addressGroup}:removeItems).",
      method: "POST",
      path: "/v1/{addressGroup}:removeItems",
      operationId: "networksecurity.projects.locations.addressGroups.removeItems",
      inputSchema: addressGroupBodySchema,
      handler: (input) =>
        run(addressGroupBodySchema, input, async (parsed) =>
          client.removeAddressGroupItems(parsed.addressGroup, parsed.body)
        ),
    },
    {
      name: "url_lists_delete",
      description: "Deletes a single UrlList (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "networksecurity.projects.locations.urlLists.delete",
      inputSchema: z.object({ name: urlListName, force: z.boolean().optional() }).strict(),
      handler: (input) =>
        run(
          z.object({ name: urlListName, force: z.boolean().optional() }).strict(),
          input,
          async (parsed) => client.deleteUrlList(parsed.name, { force: parsed.force })
        ),
    },
    {
      name: "url_lists_get",
      description: "Gets details of a single UrlList (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "networksecurity.projects.locations.urlLists.get",
      inputSchema: urlListNameSchema,
      handler: (input) => run(urlListNameSchema, input, async (parsed) => client.getUrlList(parsed.name)),
    },
    {
      name: "url_lists_update",
      description: "Updates the parameters of a single UrlList (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "networksecurity.projects.locations.urlLists.patch",
      inputSchema: z.object({ name: urlListName, body, updateMask: z.string().optional() }).strict(),
      handler: (input) =>
        run(
          z.object({ name: urlListName, body, updateMask: z.string().optional() }).strict(),
          input,
          async (parsed) =>
            client.updateUrlList(parsed.name, parsed.body, { updateMask: parsed.updateMask })
        ),
    },
    {
      name: "locations_list",
      description: "Lists information about the supported locations (GET /v1/{name}/locations).",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "networksecurity.projects.locations.list",
      inputSchema: namePagedSchema,
      handler: (input) =>
        run(namePagedSchema, input, async (parsed) =>
          client.listLocations(parsed.name, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "operations_list",
      description: "Lists operations matching a filter (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "networksecurity.projects.locations.operations.list",
      inputSchema: namePagedSchema,
      handler: (input) =>
        run(namePagedSchema, input, async (parsed) =>
          client.listOperations(parsed.name, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "operations_cancel",
      description: "Starts asynchronous cancellation of a long-running operation (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "networksecurity.projects.locations.operations.cancel",
      inputSchema: z.object({ name: operationName, body }).strict(),
      handler: (input) =>
        run(z.object({ name: operationName, body }).strict(), input, async (parsed) =>
          client.cancelOperation(parsed.name, parsed.body)
        ),
    },
    {
      name: "address_groups_list",
      description: "Lists address groups in a project and location (GET /v1/{parent}/addressGroups).",
      method: "GET",
      path: "/v1/{parent}/addressGroups",
      operationId: "networksecurity.projects.locations.addressGroups.list",
      inputSchema: parentPagedSchema,
      handler: (input) =>
        run(parentPagedSchema, input, async (parsed) =>
          client.listAddressGroups(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "address_groups_create",
      description: "Creates a new address group (POST /v1/{parent}/addressGroups).",
      method: "POST",
      path: "/v1/{parent}/addressGroups",
      operationId: "networksecurity.projects.locations.addressGroups.create",
      inputSchema: z
        .object({
          parent: parentName,
          addressGroupId: z.string().min(1).optional(),
          requestId: z.string().uuid().optional(),
          body,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: parentName,
              addressGroupId: z.string().min(1).optional(),
              requestId: z.string().uuid().optional(),
              body,
            })
            .strict(),
          input,
          async (parsed) =>
            client.createAddressGroup(parsed.parent, parsed.body, {
              addressGroupId: parsed.addressGroupId,
              requestId: parsed.requestId,
            })
        ),
    },
    {
      name: "authorization_policies_list",
      description: "Lists AuthorizationPolicies (GET /v1/{parent}/authorizationPolicies).",
      method: "GET",
      path: "/v1/{parent}/authorizationPolicies",
      operationId: "networksecurity.projects.locations.authorizationPolicies.list",
      inputSchema: parentPagedSchema,
      handler: (input) =>
        run(parentPagedSchema, input, async (parsed) =>
          client.listAuthorizationPolicies(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "authorization_policies_create",
      description: "Creates a new AuthorizationPolicy (POST /v1/{parent}/authorizationPolicies).",
      method: "POST",
      path: "/v1/{parent}/authorizationPolicies",
      operationId: "networksecurity.projects.locations.authorizationPolicies.create",
      inputSchema: z
        .object({
          parent: parentName,
          authorizationPolicyId: z.string().min(1).optional(),
          body,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: parentName,
              authorizationPolicyId: z.string().min(1).optional(),
              body,
            })
            .strict(),
          input,
          async (parsed) =>
            client.createAuthorizationPolicy(parsed.parent, parsed.body, {
              authorizationPolicyId: parsed.authorizationPolicyId,
            })
        ),
    },
    {
      name: "client_tls_policies_list",
      description: "Lists ClientTlsPolicies (GET /v1/{parent}/clientTlsPolicies).",
      method: "GET",
      path: "/v1/{parent}/clientTlsPolicies",
      operationId: "networksecurity.projects.locations.clientTlsPolicies.list",
      inputSchema: parentPagedSchema,
      handler: (input) =>
        run(parentPagedSchema, input, async (parsed) =>
          client.listClientTlsPolicies(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "client_tls_policies_create",
      description: "Creates a new ClientTlsPolicy (POST /v1/{parent}/clientTlsPolicies).",
      method: "POST",
      path: "/v1/{parent}/clientTlsPolicies",
      operationId: "networksecurity.projects.locations.clientTlsPolicies.create",
      inputSchema: z
        .object({
          parent: parentName,
          clientTlsPolicyId: z.string().min(1).optional(),
          body,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: parentName,
              clientTlsPolicyId: z.string().min(1).optional(),
              body,
            })
            .strict(),
          input,
          async (parsed) =>
            client.createClientTlsPolicy(parsed.parent, parsed.body, {
              clientTlsPolicyId: parsed.clientTlsPolicyId,
            })
        ),
    },
    {
      name: "gateway_security_policies_list",
      description: "Lists GatewaySecurityPolicies (GET /v1/{parent}/gatewaySecurityPolicies).",
      method: "GET",
      path: "/v1/{parent}/gatewaySecurityPolicies",
      operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.list",
      inputSchema: parentPagedSchema,
      handler: (input) =>
        run(parentPagedSchema, input, async (parsed) =>
          client.listGatewaySecurityPolicies(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "gateway_security_policies_create",
      description: "Creates a new GatewaySecurityPolicy (POST /v1/{parent}/gatewaySecurityPolicies).",
      method: "POST",
      path: "/v1/{parent}/gatewaySecurityPolicies",
      operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.create",
      inputSchema: z
        .object({
          parent: parentName,
          gatewaySecurityPolicyId: z.string().min(1).optional(),
          body,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: parentName,
              gatewaySecurityPolicyId: z.string().min(1).optional(),
              body,
            })
            .strict(),
          input,
          async (parsed) =>
            client.createGatewaySecurityPolicy(parsed.parent, parsed.body, {
              gatewaySecurityPolicyId: parsed.gatewaySecurityPolicyId,
            })
        ),
    },
    {
      name: "gateway_security_policy_rules_list",
      description: "Lists GatewaySecurityPolicyRules (GET /v1/{parent}/rules).",
      method: "GET",
      path: "/v1/{parent}/rules",
      operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.rules.list",
      inputSchema: parentPagedSchema,
      handler: (input) =>
        run(parentPagedSchema, input, async (parsed) =>
          client.listGatewaySecurityPolicyRules(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "gateway_security_policy_rules_create",
      description: "Creates a new GatewaySecurityPolicyRule (POST /v1/{parent}/rules).",
      method: "POST",
      path: "/v1/{parent}/rules",
      operationId: "networksecurity.projects.locations.gatewaySecurityPolicies.rules.create",
      inputSchema: z
        .object({
          parent: parentName,
          gatewaySecurityPolicyRuleId: z.string().min(1).optional(),
          body,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: parentName,
              gatewaySecurityPolicyRuleId: z.string().min(1).optional(),
              body,
            })
            .strict(),
          input,
          async (parsed) =>
            client.createGatewaySecurityPolicyRule(parsed.parent, parsed.body, {
              gatewaySecurityPolicyRuleId: parsed.gatewaySecurityPolicyRuleId,
            })
        ),
    },
    {
      name: "server_tls_policies_list",
      description: "Lists ServerTlsPolicies (GET /v1/{parent}/serverTlsPolicies).",
      method: "GET",
      path: "/v1/{parent}/serverTlsPolicies",
      operationId: "networksecurity.projects.locations.serverTlsPolicies.list",
      inputSchema: parentPagedSchema,
      handler: (input) =>
        run(parentPagedSchema, input, async (parsed) =>
          client.listServerTlsPolicies(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "server_tls_policies_create",
      description: "Creates a new ServerTlsPolicy (POST /v1/{parent}/serverTlsPolicies).",
      method: "POST",
      path: "/v1/{parent}/serverTlsPolicies",
      operationId: "networksecurity.projects.locations.serverTlsPolicies.create",
      inputSchema: z
        .object({
          parent: parentName,
          serverTlsPolicyId: z.string().min(1).optional(),
          body,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: parentName,
              serverTlsPolicyId: z.string().min(1).optional(),
              body,
            })
            .strict(),
          input,
          async (parsed) =>
            client.createServerTlsPolicy(parsed.parent, parsed.body, {
              serverTlsPolicyId: parsed.serverTlsPolicyId,
            })
        ),
    },
    {
      name: "tls_inspection_policies_list",
      description: "Lists TlsInspectionPolicies (GET /v1/{parent}/tlsInspectionPolicies).",
      method: "GET",
      path: "/v1/{parent}/tlsInspectionPolicies",
      operationId: "networksecurity.projects.locations.tlsInspectionPolicies.list",
      inputSchema: parentPagedSchema,
      handler: (input) =>
        run(parentPagedSchema, input, async (parsed) =>
          client.listTlsInspectionPolicies(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "tls_inspection_policies_create",
      description: "Creates a new TlsInspectionPolicy (POST /v1/{parent}/tlsInspectionPolicies).",
      method: "POST",
      path: "/v1/{parent}/tlsInspectionPolicies",
      operationId: "networksecurity.projects.locations.tlsInspectionPolicies.create",
      inputSchema: z
        .object({
          parent: parentName,
          tlsInspectionPolicyId: z.string().min(1).optional(),
          body,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              parent: parentName,
              tlsInspectionPolicyId: z.string().min(1).optional(),
              body,
            })
            .strict(),
          input,
          async (parsed) =>
            client.createTlsInspectionPolicy(parsed.parent, parsed.body, {
              tlsInspectionPolicyId: parsed.tlsInspectionPolicyId,
            })
        ),
    },
    {
      name: "url_lists_list",
      description: "Lists UrlLists in a project and location (GET /v1/{parent}/urlLists).",
      method: "GET",
      path: "/v1/{parent}/urlLists",
      operationId: "networksecurity.projects.locations.urlLists.list",
      inputSchema: parentPagedSchema,
      handler: (input) =>
        run(parentPagedSchema, input, async (parsed) =>
          client.listUrlLists(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "url_lists_create",
      description: "Creates a new UrlList (POST /v1/{parent}/urlLists).",
      method: "POST",
      path: "/v1/{parent}/urlLists",
      operationId: "networksecurity.projects.locations.urlLists.create",
      inputSchema: z.object({ parent: parentName, urlListId: z.string().min(1).optional(), body }).strict(),
      handler: (input) =>
        run(
          z.object({ parent: parentName, urlListId: z.string().min(1).optional(), body }).strict(),
          input,
          async (parsed) =>
            client.createUrlList(parsed.parent, parsed.body, { urlListId: parsed.urlListId })
        ),
    },
    {
      name: "server_tls_policies_get_iam_policy",
      description: "Gets the IAM policy for a resource (GET /v1/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "networksecurity.projects.locations.serverTlsPolicies.getIamPolicy",
      inputSchema: z
        .object({
          resource: iamResource,
          requestedPolicyVersion: z.number().int().min(0).max(3).optional(),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              resource: iamResource,
              requestedPolicyVersion: z.number().int().min(0).max(3).optional(),
            })
            .strict(),
          input,
          async (parsed) =>
            client.getServerTlsPolicyIamPolicy(parsed.resource, {
              "options.requestedPolicyVersion": parsed.requestedPolicyVersion,
            })
        ),
    },
    {
      name: "server_tls_policies_set_iam_policy",
      description: "Sets the IAM policy for a resource (POST /v1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "networksecurity.projects.locations.serverTlsPolicies.setIamPolicy",
      inputSchema: iamResourceBodySchema,
      handler: (input) =>
        run(iamResourceBodySchema, input, async (parsed) =>
          client.setServerTlsPolicyIamPolicy(parsed.resource, parsed.body)
        ),
    },
    {
      name: "server_tls_policies_test_iam_permissions",
      description: "Returns the caller's permissions on a resource (POST /v1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "networksecurity.projects.locations.serverTlsPolicies.testIamPermissions",
      inputSchema: iamResourceBodySchema,
      handler: (input) =>
        run(iamResourceBodySchema, input, async (parsed) =>
          client.testServerTlsPolicyIamPermissions(parsed.resource, parsed.body)
        ),
    },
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkSecurityClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkSecurityClient());

export type { ClientOptions };
