/**
 * Semantic MCP server for the GKE Hub API (v1beta1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  GkeHubClient,
  type CommonParams,
  type GenerateConnectManifestParams,
  type GenerateExclusivityManifestParams,
  type GetIamPolicyParams,
  type JsonObject,
  type Membership,
  type MembershipCreateParams,
  type MembershipListParams,
  type MembershipPatchParams,
  type OperationDeleteParams,
  type OperationParams,
  type SetIamPolicyRequest,
  type TestIamPermissionsRequest,
  type ValidateExclusivityParams,
} from "./client";

const commonParamsShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include."),
  key: z.string().optional().describe("API key for the project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().optional().describe("Quota identifier for the caller."),
  upload_protocol: z.string().optional().describe("Upload protocol for media requests."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media requests."),
};

const nameSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe(
    "Resource name, e.g. projects/my-project/locations/global/memberships/my-membership or projects/my-project/locations/global/operations/operation-1."
  );

const parentSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Parent resource, e.g. projects/my-project/locations/global.");

const resourceSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe(
    "Target resource for the IAM call, e.g. projects/my-project/locations/global/memberships/my-membership."
  );

const membershipSchema = z
  .object({
    name: z.string().optional().describe("Full resource name of the membership."),
    description: z
      .string()
      .max(63)
      .optional()
      .describe("Human readable description, limited to 63 characters."),
    externalId: z.string().optional().describe("Externally managed identifier of the membership."),
    infrastructureType: z
      .enum(["INFRASTRUCTURE_TYPE_UNSPECIFIED", "ON_PREM", "MULTI_CLOUD"])
      .optional()
      .describe("Infrastructure type the membership runs on."),
    labels: z.record(z.string()).optional().describe("GCP labels for this membership."),
    authority: z
      .object({
        issuer: z.string().optional().describe("JWT issuer URI for workload identity."),
        oidcJwks: z.string().optional().describe("OIDC verification keys in JWKS format."),
      })
      .optional()
      .describe("How to identify workloads from this membership."),
    monitoringConfig: z
      .object({
        cluster: z.string().optional().describe("Cluster name used to report metrics."),
        clusterHash: z.string().optional().describe("Stable hash of the cluster resource."),
        kubernetesMetricsPrefix: z.string().optional().describe("Prefix for Kubernetes metrics."),
        location: z.string().optional().describe("Location used to report metrics."),
        projectId: z.string().optional().describe("Project used to report metrics."),
      })
      .optional()
      .describe("Monitoring configuration for this membership."),
    endpoint: z
      .object({
        gkeCluster: z
          .object({ resourceLink: z.string().optional() })
          .optional()
          .describe("Self-link of the GKE cluster resource."),
        multiCloudCluster: z
          .object({ resourceLink: z.string().optional() })
          .optional()
          .describe("Self-link of the multi-cloud cluster resource."),
        onPremCluster: z
          .object({
            adminCluster: z.boolean().optional(),
            clusterType: z
              .enum(["CLUSTERTYPE_UNSPECIFIED", "BOOTSTRAP", "HYBRID", "STANDALONE", "USER"])
              .optional(),
            resourceLink: z.string().optional(),
          })
          .optional()
          .describe("Specific information for a GKE On-Prem cluster."),
        applianceCluster: z.object({ resourceLink: z.string().optional() }).optional(),
        edgeCluster: z.object({ resourceLink: z.string().optional() }).optional(),
        kubernetesResource: z
          .object({
            membershipCrManifest: z.string().optional(),
            resourceOptions: z
              .object({
                connectVersion: z.string().optional(),
                k8sVersion: z.string().optional(),
                v1beta1Crd: z.boolean().optional(),
              })
              .optional(),
          })
          .optional()
          .describe("In-cluster Kubernetes resources for a registered cluster."),
      })
      .optional()
      .describe("Endpoint information to reach this member."),
  })
  .describe("Membership contains information about a member cluster.");

const policySchema = z
  .object({
    version: z.number().int().min(0).max(3).optional().describe("IAM policy format version."),
    etag: z.string().optional().describe("Optimistic concurrency token."),
    bindings: z
      .array(
        z.object({
          role: z.string().optional().describe("Role granted to the members."),
          members: z.array(z.string()).optional().describe("Principals the role applies to."),
          condition: z
            .object({
              title: z.string().optional(),
              description: z.string().optional(),
              expression: z.string().optional(),
              location: z.string().optional(),
            })
            .optional()
            .describe("Condition controlling when the binding applies."),
        })
      )
      .optional()
      .describe("Role bindings of the policy."),
    auditConfigs: z
      .array(
        z.object({
          service: z.string().optional(),
          auditLogConfigs: z
            .array(
              z.object({
                logType: z
                  .enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"])
                  .optional(),
                exemptedMembers: z.array(z.string()).optional(),
              })
            )
            .optional(),
        })
      )
      .optional()
      .describe("Cloud audit logging configuration."),
  })
  .describe("An Identity and Access Management policy.");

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

/** Lazily created default client used when a handler gets no explicit one. */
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
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function splitParams(input: JsonObject): CommonParams {
  return input as CommonParams;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "operations.delete",
    description: "Deletes a long-running operation the client is no longer interested in.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    inputSchema: z.object({
      name: nameSchema.describe("The name of the operation resource to be deleted."),
      force: z
        .boolean()
        .optional()
        .describe("If true, any subresource of this Membership is also deleted."),
      requestId: z
        .string()
        .optional()
        .describe("Unique request ID so retries are recognised as duplicates."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { name, force, requestId, ...rest } = input;
      const params: OperationDeleteParams = { force, requestId, ...splitParams(rest) };
      return client.deleteOperation(name, params);
    },
  }),
  defineTool({
    name: "operations.get",
    description: "Gets the latest state of a long-running operation.",
    method: "GET",
    path: "/v1beta1/{name}",
    inputSchema: z.object({
      name: nameSchema.describe("The name of the operation resource."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { name, ...rest } = input;
      return client.getOperation(name, splitParams(rest));
    },
  }),
  defineTool({
    name: "memberships.patch",
    description: "Updates an existing Membership with the supplied field mask.",
    method: "PATCH",
    path: "/v1beta1/{name}",
    inputSchema: z.object({
      name: nameSchema.describe(
        "Membership resource name: projects/[project_id]/locations/global/memberships/[membership_id]."
      ),
      requestId: z
        .string()
        .optional()
        .describe("Unique request ID so retries are recognised as duplicates."),
      updateMask: z
        .string()
        .optional()
        .describe("Required field mask naming the fields to update."),
      membership: membershipSchema.describe("Membership fields to write."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { name, requestId, updateMask, membership, ...rest } = input;
      const params: MembershipPatchParams = { requestId, updateMask, ...splitParams(rest) };
      return client.patchMembership(name, membership as Membership, params);
    },
  }),
  defineTool({
    name: "locations.list",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v1beta1/{name}/locations",
    inputSchema: z.object({
      name: nameSchema.describe("The resource that owns the locations collection."),
      filter: z.string().optional().describe("Filter narrowing the result, e.g. displayName=tokyo."),
      pageSize: z.number().int().min(1).optional().describe("Maximum number of results."),
      pageToken: z.string().optional().describe("Page token from a previous response."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { name, filter, pageSize, pageToken, ...rest } = input;
      const params: OperationParams = { filter, pageSize, pageToken, ...splitParams(rest) };
      return client.listLocations(name, params);
    },
  }),
  defineTool({
    name: "operations.list",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v1beta1/{name}/operations",
    inputSchema: z.object({
      name: nameSchema.describe("The name of the operation's parent resource."),
      filter: z.string().optional().describe("The standard list filter."),
      pageSize: z.number().int().min(1).optional().describe("The standard list page size."),
      pageToken: z.string().optional().describe("The standard list page token."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { name, filter, pageSize, pageToken, ...rest } = input;
      const params: OperationParams = { filter, pageSize, pageToken, ...splitParams(rest) };
      return client.listOperations(name, params);
    },
  }),
  defineTool({
    name: "operations.cancel",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1beta1/{name}:cancel",
    inputSchema: z.object({
      name: nameSchema.describe("The name of the operation resource to be cancelled."),
      cancelOperationRequest: z
        .object({})
        .optional()
        .describe("The request message for Operations.CancelOperation."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { name, cancelOperationRequest, ...rest } = input;
      return client.cancelOperation(
        name,
        (cancelOperationRequest ?? {}) as JsonObject,
        splitParams(rest)
      );
    },
  }),
  defineTool({
    name: "memberships.generateConnectManifest",
    description: "Generates the manifest for deployment of the GKE Connect agent.",
    method: "GET",
    path: "/v1beta1/{name}:generateConnectManifest",
    inputSchema: z.object({
      name: nameSchema.describe("Membership resource name the agent will associate with."),
      "connectAgent.name": z.string().optional().describe("Do not set."),
      "connectAgent.namespace": z
        .string()
        .optional()
        .describe("Namespace for GKE Connect agent resources; defaults to gke-connect."),
      "connectAgent.proxy": z
        .string()
        .optional()
        .describe("Proxy URI used by the agent for outbound traffic, e.g. http://proxy:3128."),
      imagePullSecretContent: z
        .string()
        .optional()
        .describe("Image pull secret content for the registry, if not public."),
      isUpgrade: z.boolean().optional().describe("If true, generate resources for upgrade only."),
      registry: z
        .string()
        .optional()
        .describe("Registry to fetch the connect agent image from; defaults to gcr.io/gkeconnect."),
      version: z.string().optional().describe("Connect agent version; defaults to the latest."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { name, ...rest } = input;
      return client.generateConnectManifest(name, rest as GenerateConnectManifestParams);
    },
  }),
  defineTool({
    name: "memberships.generateExclusivityManifest",
    description:
      "Generates the manifests to update the exclusivity artifacts in the cluster if needed.",
    method: "GET",
    path: "/v1beta1/{name}:generateExclusivityManifest",
    inputSchema: z.object({
      name: nameSchema.describe("Membership resource name in projects/*/locations/*/memberships/*."),
      crManifest: z
        .string()
        .optional()
        .describe("YAML manifest of the membership CR; leave empty if it does not exist."),
      crdManifest: z
        .string()
        .optional()
        .describe("YAML manifest of the membership CRD; leave empty if it does not exist."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { name, ...rest } = input;
      return client.generateExclusivityManifest(name, rest as GenerateExclusivityManifestParams);
    },
  }),
  defineTool({
    name: "memberships.list",
    description: "Lists Memberships in a given project and location.",
    method: "GET",
    path: "/v1beta1/{parent}/memberships",
    inputSchema: z.object({
      parent: parentSchema,
      filter: z
        .string()
        .optional()
        .describe("Filter expression, e.g. labels.foo = bar or state = CREATING."),
      orderBy: z.string().optional().describe("Fields to sort the output by."),
      pageSize: z.number().int().min(1).optional().describe("Number of resources to return."),
      pageToken: z.string().optional().describe("Token from a previous ListMemberships call."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { parent, filter, orderBy, pageSize, pageToken, ...rest } = input;
      const params: MembershipListParams = {
        filter,
        orderBy,
        pageSize,
        pageToken,
        ...splitParams(rest),
      };
      return client.listMemberships(parent, params);
    },
  }),
  defineTool({
    name: "memberships.create",
    description: "Creates a new Membership in the given project and location.",
    method: "POST",
    path: "/v1beta1/{parent}/memberships",
    inputSchema: z.object({
      parent: parentSchema,
      membershipId: z
        .string()
        .min(1)
        .max(63)
        .regex(/^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/)
        .optional()
        .describe("Client chosen RFC 1123 DNS-label ID for the membership."),
      requestId: z
        .string()
        .optional()
        .describe("Unique request ID so retries are recognised as duplicates."),
      membership: membershipSchema.describe("The Membership to create."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { parent, membershipId, requestId, membership, ...rest } = input;
      const params: MembershipCreateParams = { membershipId, requestId, ...splitParams(rest) };
      return client.createMembership(parent, membership as Membership, params);
    },
  }),
  defineTool({
    name: "memberships.validateExclusivity",
    description: "Validates the state of exclusivity in the cluster.",
    method: "GET",
    path: "/v1beta1/{parent}/memberships:validateExclusivity",
    inputSchema: z.object({
      parent: parentSchema,
      crManifest: z
        .string()
        .optional()
        .describe("YAML of the membership CR in the cluster; empty if it does not exist."),
      intendedMembership: z
        .string()
        .optional()
        .describe("Intended membership name under the parent used for validation."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.validateExclusivity(parent, rest as ValidateExclusivityParams);
    },
  }),
  defineTool({
    name: "memberships.getIamPolicy",
    description: "Gets the access control policy for a resource.",
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    inputSchema: z.object({
      resource: resourceSchema,
      "options.requestedPolicyVersion": z
        .number()
        .int()
        .min(0)
        .max(3)
        .optional()
        .describe("Maximum policy version used to format the policy."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { resource, ...rest } = input;
      return client.getIamPolicy(resource, rest as GetIamPolicyParams);
    },
  }),
  defineTool({
    name: "memberships.setIamPolicy",
    description: "Sets the access control policy on the specified resource.",
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    inputSchema: z.object({
      resource: resourceSchema,
      policy: policySchema.describe("The complete policy to be applied to the resource."),
      updateMask: z
        .string()
        .optional()
        .describe("Field mask specifying which fields of the policy to modify."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { resource, policy, updateMask, ...rest } = input;
      const body: SetIamPolicyRequest = { policy, updateMask };
      return client.setIamPolicy(resource, body, splitParams(rest));
    },
  }),
  defineTool({
    name: "memberships.testIamPermissions",
    description: "Returns permissions that a caller has on the specified resource.",
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    inputSchema: z.object({
      resource: resourceSchema,
      permissions: z
        .array(z.string().min(1))
        .min(1)
        .describe("The set of permissions to check for the resource."),
      ...commonParamsShape,
    }),
    handler: (input, client) => {
      const { resource, permissions, ...rest } = input;
      const body: TestIamPermissionsRequest = { permissions };
      return client.testIamPermissions(resource, body, splitParams(rest));
    },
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
