/**
 * Semantic MCP server for the GKE Hub API (v1alpha).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client in `./client`.
 */
import { z } from "zod";
import { GkeHubClient, type Feature, type JsonObject } from "./client";

// ---------------------------------------------------------------------------
// Reusable schemas
// ---------------------------------------------------------------------------

const labelsSchema = z.record(z.string()).describe("Resource labels as key/value pairs.");

const exprSchema = z
  .object({
    expression: z.string().optional().describe("Textual representation in CEL syntax."),
    title: z.string().optional().describe("Short title for the expression."),
    description: z.string().optional().describe("Longer description of the expression."),
    location: z.string().optional().describe("Location of the expression for error reporting."),
  })
  .passthrough();

const bindingSchema = z
  .object({
    role: z.string().optional().describe("IAM role assigned to the members."),
    members: z.array(z.string()).optional().describe("Principals the role is bound to."),
    condition: exprSchema.optional(),
  })
  .passthrough();

const auditLogConfigSchema = z
  .object({
    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
    exemptedMembers: z.array(z.string()).optional(),
  })
  .passthrough();

const auditConfigSchema = z
  .object({
    service: z.string().optional(),
    auditLogConfigs: z.array(auditLogConfigSchema).optional(),
  })
  .passthrough();

const policySchema = z
  .object({
    version: z.number().int().optional().describe("Policy format version (0, 1 or 3)."),
    bindings: z.array(bindingSchema).optional(),
    auditConfigs: z.array(auditConfigSchema).optional(),
    etag: z.string().optional().describe("Opaque optimistic-concurrency token."),
  })
  .passthrough();

const roleSchema = z
  .object({
    predefinedRole: z.enum(["UNKNOWN", "ADMIN", "EDIT", "VIEW", "ANTHOS_SUPPORT"]).optional(),
  })
  .passthrough();

const rbacRoleBindingSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the RBACRoleBinding."),
    labels: labelsSchema.optional(),
    role: roleSchema.optional(),
    user: z.string().optional().describe("User as seen by the Kubernetes cluster."),
    group: z.string().optional().describe("Group as seen by the Kubernetes cluster."),
  })
  .passthrough();

const membershipSchema = z
  .object({
    name: z.string().optional(),
    labels: labelsSchema.optional(),
    description: z.string().optional(),
    externalId: z.string().optional(),
    authority: z
      .object({
        issuer: z.string().optional(),
        workloadIdentityPool: z.string().optional(),
        identityProvider: z.string().optional(),
        oidcJwks: z.string().optional(),
      })
      .passthrough()
      .optional(),
    endpoint: z.record(z.unknown()).optional(),
    monitoringConfig: z.record(z.unknown()).optional(),
  })
  .passthrough();

const featureSchema = z
  .object({
    name: z.string().optional(),
    labels: labelsSchema.optional(),
    spec: z.record(z.unknown()).optional(),
    membershipSpecs: z.record(z.unknown()).optional(),
    scopeSpecs: z.record(z.unknown()).optional(),
    fleetDefaultMemberConfig: z.record(z.unknown()).optional(),
  })
  .passthrough();

const fleetSchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional().describe("User-assigned display name (4-30 characters)."),
    labels: labelsSchema.optional(),
    defaultClusterConfig: z
      .object({
        securityPostureConfig: z
          .object({
            mode: z.enum(["MODE_UNSPECIFIED", "DISABLED", "BASIC"]).optional(),
            vulnerabilityMode: z
              .enum([
                "VULNERABILITY_MODE_UNSPECIFIED",
                "VULNERABILITY_DISABLED",
                "VULNERABILITY_BASIC",
                "VULNERABILITY_ENTERPRISE",
              ])
              .optional(),
          })
          .passthrough()
          .optional(),
        binaryAuthorizationConfig: z
          .object({
            evaluationMode: z
              .enum(["EVALUATION_MODE_UNSPECIFIED", "DISABLED", "POLICY_BINDINGS"])
              .optional(),
            policyBindings: z
              .array(z.object({ name: z.string().optional() }).passthrough())
              .optional(),
          })
          .passthrough()
          .optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

const namespaceSchema = z
  .object({
    name: z.string().optional(),
    labels: labelsSchema.optional(),
    namespaceLabels: labelsSchema.optional(),
    scope: z.string().optional().describe("Scope associated with the namespace."),
  })
  .passthrough();

const membershipBindingSchema = z
  .object({
    name: z.string().optional(),
    labels: labelsSchema.optional(),
    scope: z.string().optional().describe("Scope resource name bound to the membership."),
  })
  .passthrough();

const scopeSchema = z
  .object({
    name: z.string().optional(),
    labels: labelsSchema.optional(),
    namespaceLabels: labelsSchema.optional(),
  })
  .passthrough();

const validateCreateMembershipBodySchema = z
  .object({
    membership: membershipSchema.optional(),
    membershipId: z.string().optional(),
  })
  .passthrough();

// ---------------------------------------------------------------------------
// Tool plumbing
// ---------------------------------------------------------------------------

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: GkeHubClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: GkeHubClient) => Promise<unknown>;
}

let sharedClient: GkeHubClient | null = null;

/** Lazily created default client used when a handler receives no explicit one. */
export function getSharedClient(): GkeHubClient {
  if (sharedClient === null) {
    sharedClient = new GkeHubClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: GkeHubClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

const nameParam = z.string().min(1).describe("Resource name path parameter.");
const parentParam = z.string().min(1).describe("Parent resource name path parameter.");
const resourceParam = z.string().min(1).describe("Resource whose IAM policy is addressed.");
const scopeNameParam = z.string().min(1).describe("Scope resource name.");

const pageParams = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of items to return."),
  pageToken: z.string().optional().describe("Token for the next page of results."),
};

/**
 * Every MCP tool exposed by this server, one per OpenAPI operation.
 */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "rbacrolebindings_get",
    description: "Returns the details of a Scope RBACRoleBinding.",
    method: "GET",
    path: "/v1alpha/{name}",
    inputSchema: z.object({ name: nameParam }),
    handler: (input, client) => client.getRbacrolebinding(input),
  }),
  defineTool({
    name: "rbacrolebindings_delete",
    description: "Deletes a Scope RBACRoleBinding and returns the long-running operation.",
    method: "DELETE",
    path: "/v1alpha/{name}",
    inputSchema: z.object({
      name: nameParam,
      force: z
        .boolean()
        .optional()
        .describe("If true, subresources of the Membership are deleted as well."),
      requestId: z.string().optional().describe("Idempotency UUID for the request."),
    }),
    handler: (input, client) =>
      client.deleteRbacrolebinding(
        { name: input.name },
        { query: { force: input.force, requestId: input.requestId } }
      ),
  }),
  defineTool({
    name: "rbacrolebindings_patch",
    description: "Updates a Scope RBACRoleBinding.",
    method: "PATCH",
    path: "/v1alpha/{name}",
    inputSchema: z.object({
      name: nameParam,
      updateMask: z.string().optional().describe("Comma-separated fields to update."),
      body: rbacRoleBindingSchema,
    }),
    handler: (input, client) =>
      client.patchRbacrolebinding({ name: input.name }, input.body, {
        query: { updateMask: input.updateMask },
      }),
  }),
  defineTool({
    name: "locations_list",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v1alpha/{name}/locations",
    inputSchema: z.object({
      name: nameParam,
      filter: z.string().optional().describe("Filter expression in AIP-160 syntax."),
      ...pageParams,
    }),
    handler: (input, client) =>
      client.listLocations(
        { name: input.name },
        { query: { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken } }
      ),
  }),
  defineTool({
    name: "operations_list",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v1alpha/{name}/operations",
    inputSchema: z.object({
      name: nameParam,
      filter: z.string().optional().describe("Standard list filter."),
      ...pageParams,
    }),
    handler: (input, client) =>
      client.listOperations(
        { name: input.name },
        { query: { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken } }
      ),
  }),
  defineTool({
    name: "operations_cancel",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1alpha/{name}:cancel",
    inputSchema: z.object({
      name: nameParam,
      body: z.object({}).passthrough().optional(),
    }),
    handler: (input, client) => client.cancelOperation({ name: input.name }, input.body ?? {}),
  }),
  defineTool({
    name: "memberships_generateConnectManifest",
    description: "Generates the manifest for deployment of the GKE connect agent.",
    method: "GET",
    path: "/v1alpha/{name}:generateConnectManifest",
    inputSchema: z.object({
      name: nameParam,
      imagePullSecretContent: z.string().optional(),
      isUpgrade: z.boolean().optional(),
      namespace: z.string().optional(),
      proxy: z.string().optional(),
      registry: z.string().optional(),
      version: z.string().optional(),
    }),
    handler: (input, client) =>
      client.generateConnectManifest(
        { name: input.name },
        {
          query: {
            imagePullSecretContent: input.imagePullSecretContent,
            isUpgrade: input.isUpgrade,
            namespace: input.namespace,
            proxy: input.proxy,
            registry: input.registry,
            version: input.version,
          },
        }
      ),
  }),
  defineTool({
    name: "bindings_list",
    description: "Lists MembershipBindings for a Membership.",
    method: "GET",
    path: "/v1alpha/{parent}/bindings",
    inputSchema: z.object({
      parent: parentParam,
      filter: z.string().optional().describe("Filter expression in AIP-160 syntax."),
      ...pageParams,
    }),
    handler: (input, client) =>
      client.listBindings(
        { parent: input.parent },
        { query: { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken } }
      ),
  }),
  defineTool({
    name: "bindings_create",
    description: "Creates a MembershipBinding in the given Membership.",
    method: "POST",
    path: "/v1alpha/{parent}/bindings",
    inputSchema: z.object({
      parent: parentParam,
      membershipBindingId: z.string().min(1).describe("Client chosen ID for the MembershipBinding."),
      body: membershipBindingSchema,
    }),
    handler: (input, client) =>
      client.createBinding({ parent: input.parent }, input.body, {
        query: { membershipBindingId: input.membershipBindingId },
      }),
  }),
  defineTool({
    name: "features_list",
    description: "Lists Features in a given project and location.",
    method: "GET",
    path: "/v1alpha/{parent}/features",
    inputSchema: z.object({
      parent: parentParam,
      filter: z.string().optional(),
      orderBy: z.string().optional(),
      ...pageParams,
    }),
    handler: (input, client) =>
      client.listFeatures(
        { parent: input.parent },
        {
          query: {
            filter: input.filter,
            orderBy: input.orderBy,
            pageSize: input.pageSize,
            pageToken: input.pageToken,
          },
        }
      ),
  }),
  defineTool({
    name: "features_create",
    description: "Adds a new Feature to the fleet.",
    method: "POST",
    path: "/v1alpha/{parent}/features",
    inputSchema: z.object({
      parent: parentParam,
      featureId: z.string().optional().describe("ID of the feature to create."),
      requestId: z.string().optional().describe("Idempotency UUID for the request."),
      body: featureSchema,
    }),
    handler: (input, client) =>
      client.createFeature({ parent: input.parent }, input.body as Feature, {
        query: { featureId: input.featureId, requestId: input.requestId },
      }),
  }),
  defineTool({
    name: "fleets_list",
    description: "Returns all fleets within an organization or project the caller can access.",
    method: "GET",
    path: "/v1alpha/{parent}/fleets",
    inputSchema: z.object({ parent: parentParam, ...pageParams }),
    handler: (input, client) =>
      client.listFleets(
        { parent: input.parent },
        { query: { pageSize: input.pageSize, pageToken: input.pageToken } }
      ),
  }),
  defineTool({
    name: "fleets_create",
    description: "Creates a fleet in the given project and location.",
    method: "POST",
    path: "/v1alpha/{parent}/fleets",
    inputSchema: z.object({ parent: parentParam, body: fleetSchema }),
    handler: (input, client) => client.createFleet({ parent: input.parent }, input.body),
  }),
  defineTool({
    name: "memberships_list",
    description: "Lists Memberships in a given project and location.",
    method: "GET",
    path: "/v1alpha/{parent}/memberships",
    inputSchema: z.object({
      parent: parentParam,
      filter: z.string().optional(),
      orderBy: z.string().optional(),
      ...pageParams,
    }),
    handler: (input, client) =>
      client.listMemberships(
        { parent: input.parent },
        {
          query: {
            filter: input.filter,
            orderBy: input.orderBy,
            pageSize: input.pageSize,
            pageToken: input.pageToken,
          },
        }
      ),
  }),
  defineTool({
    name: "memberships_create",
    description: "Creates a new Membership and registers a cluster with the fleet.",
    method: "POST",
    path: "/v1alpha/{parent}/memberships",
    inputSchema: z.object({
      parent: parentParam,
      membershipId: z
        .string()
        .regex(/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/)
        .max(63)
        .describe("RFC 1123 DNS label used as the membership ID."),
      requestId: z.string().optional().describe("Idempotency UUID for the request."),
      body: membershipSchema,
    }),
    handler: (input, client) =>
      client.createMembership({ parent: input.parent }, input.body, {
        query: { membershipId: input.membershipId, requestId: input.requestId },
      }),
  }),
  defineTool({
    name: "memberships_listAdmin",
    description: "Lists Memberships of admin clusters in a given project and location.",
    method: "GET",
    path: "/v1alpha/{parent}/memberships:listAdmin",
    inputSchema: z.object({
      parent: parentParam,
      filter: z.string().optional(),
      orderBy: z.string().optional(),
      ...pageParams,
    }),
    handler: (input, client) =>
      client.listAdminMemberships(
        { parent: input.parent },
        {
          query: {
            filter: input.filter,
            orderBy: input.orderBy,
            pageSize: input.pageSize,
            pageToken: input.pageToken,
          },
        }
      ),
  }),
  defineTool({
    name: "memberships_validateCreate",
    description: "Preflight check for CreateMembership: verifies permissions and ID availability.",
    method: "POST",
    path: "/v1alpha/{parent}/memberships:validateCreate",
    inputSchema: z.object({ parent: parentParam, body: validateCreateMembershipBodySchema }),
    handler: (input, client) => client.validateCreateMembership({ parent: input.parent }, input.body),
  }),
  defineTool({
    name: "namespaces_list",
    description: "Lists fleet namespaces of a Scope.",
    method: "GET",
    path: "/v1alpha/{parent}/namespaces",
    inputSchema: z.object({ parent: parentParam, ...pageParams }),
    handler: (input, client) =>
      client.listNamespaces(
        { parent: input.parent },
        { query: { pageSize: input.pageSize, pageToken: input.pageToken } }
      ),
  }),
  defineTool({
    name: "namespaces_create",
    description: "Creates a fleet namespace inside a Scope.",
    method: "POST",
    path: "/v1alpha/{parent}/namespaces",
    inputSchema: z.object({
      parent: parentParam,
      scopeNamespaceId: z
        .string()
        .regex(/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/)
        .max(63)
        .describe("RFC 1123 DNS label used as the namespace ID."),
      body: namespaceSchema,
    }),
    handler: (input, client) =>
      client.createNamespace({ parent: input.parent }, input.body, {
        query: { scopeNamespaceId: input.scopeNamespaceId },
      }),
  }),
  defineTool({
    name: "rbacrolebindings_list",
    description: "Lists all Scope RBACRoleBindings.",
    method: "GET",
    path: "/v1alpha/{parent}/rbacrolebindings",
    inputSchema: z.object({ parent: parentParam, ...pageParams }),
    handler: (input, client) =>
      client.listRbacrolebindings(
        { parent: input.parent },
        { query: { pageSize: input.pageSize, pageToken: input.pageToken } }
      ),
  }),
  defineTool({
    name: "rbacrolebindings_create",
    description: "Creates a Scope RBACRoleBinding.",
    method: "POST",
    path: "/v1alpha/{parent}/rbacrolebindings",
    inputSchema: z.object({
      parent: parentParam,
      rbacrolebindingId: z
        .string()
        .regex(/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/)
        .max(63)
        .describe("RFC 1123 DNS label used as the RBACRoleBinding ID."),
      body: rbacRoleBindingSchema,
    }),
    handler: (input, client) =>
      client.createRbacrolebinding({ parent: input.parent }, input.body, {
        query: { rbacrolebindingId: input.rbacrolebindingId },
      }),
  }),
  defineTool({
    name: "rbacrolebindings_generateMembershipRBACRoleBindingYAML",
    description:
      "Generates a YAML of the RBAC policies for the specified RoleBinding and impersonation resources.",
    method: "POST",
    path: "/v1alpha/{parent}/rbacrolebindings:generateMembershipRBACRoleBindingYAML",
    inputSchema: z.object({
      parent: parentParam,
      rbacrolebindingId: z.string().optional().describe("Client chosen ID for the RBACRoleBinding."),
      body: rbacRoleBindingSchema,
    }),
    handler: (input, client) =>
      client.generateMembershipRbacRoleBindingYaml({ parent: input.parent }, input.body, {
        query: { rbacrolebindingId: input.rbacrolebindingId },
      }),
  }),
  defineTool({
    name: "scopes_list",
    description: "Lists Scopes in a project and location.",
    method: "GET",
    path: "/v1alpha/{parent}/scopes",
    inputSchema: z.object({ parent: parentParam, ...pageParams }),
    handler: (input, client) =>
      client.listScopes(
        { parent: input.parent },
        { query: { pageSize: input.pageSize, pageToken: input.pageToken } }
      ),
  }),
  defineTool({
    name: "scopes_create",
    description: "Creates a Scope in the given project and location.",
    method: "POST",
    path: "/v1alpha/{parent}/scopes",
    inputSchema: z.object({
      parent: parentParam,
      scopeId: z.string().min(1).describe("Client chosen ID for the Scope."),
      body: scopeSchema,
    }),
    handler: (input, client) =>
      client.createScope({ parent: input.parent }, input.body, {
        query: { scopeId: input.scopeId },
      }),
  }),
  defineTool({
    name: "scopes_listPermitted",
    description: "Lists Scopes the caller is permitted to see.",
    method: "GET",
    path: "/v1alpha/{parent}/scopes:listPermitted",
    inputSchema: z.object({ parent: parentParam, ...pageParams }),
    handler: (input, client) =>
      client.listPermittedScopes(
        { parent: input.parent },
        { query: { pageSize: input.pageSize, pageToken: input.pageToken } }
      ),
  }),
  defineTool({
    name: "scopes_listMemberships",
    description: "Lists Memberships bound to a Scope across all regions.",
    method: "GET",
    path: "/v1alpha/{scopeName}:listMemberships",
    inputSchema: z.object({
      scopeName: scopeNameParam,
      filter: z.string().optional(),
      ...pageParams,
    }),
    handler: (input, client) =>
      client.listScopeMemberships(
        { scopeName: input.scopeName },
        { query: { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken } }
      ),
  }),
  defineTool({
    name: "scopes_getIamPolicy",
    description: "Gets the access control policy for a resource.",
    method: "GET",
    path: "/v1alpha/{resource}:getIamPolicy",
    inputSchema: z.object({
      resource: resourceParam,
      requestedPolicyVersion: z
        .number()
        .int()
        .min(0)
        .max(3)
        .optional()
        .describe("Maximum policy version used to format the policy."),
    }),
    handler: (input, client) =>
      client.getIamPolicy(
        { resource: input.resource },
        { query: { "options.requestedPolicyVersion": input.requestedPolicyVersion } }
      ),
  }),
  defineTool({
    name: "scopes_setIamPolicy",
    description: "Sets the access control policy on the specified resource.",
    method: "POST",
    path: "/v1alpha/{resource}:setIamPolicy",
    inputSchema: z.object({
      resource: resourceParam,
      body: z
        .object({
          policy: policySchema.optional(),
          updateMask: z.string().optional(),
        })
        .passthrough(),
    }),
    handler: (input, client) => client.setIamPolicy({ resource: input.resource }, input.body),
  }),
  defineTool({
    name: "scopes_testIamPermissions",
    description: "Returns permissions that a caller has on the specified resource.",
    method: "POST",
    path: "/v1alpha/{resource}:testIamPermissions",
    inputSchema: z.object({
      resource: resourceParam,
      body: z.object({ permissions: z.array(z.string()).optional() }).passthrough(),
    }),
    handler: (input, client) => client.testIamPermissions({ resource: input.resource }, input.body),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: GkeHubClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
