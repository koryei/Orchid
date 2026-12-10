/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Binary Authorization API (v1).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link BinaryAuthorizationClient}.
 */
import { z } from "zod";
import { BinaryAuthorizationClient } from "./client";

/** A single MCP tool exposing one Binary Authorization operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: BinaryAuthorizationClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  call: (client: BinaryAuthorizationClient, input: z.infer<S>) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function op<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (args: unknown, client: BinaryAuthorizationClient): Promise<unknown> =>
      spec.call(client, spec.inputSchema.parse(args)),
  };
}

// ---- shared input schemas --------------------------------------------------

/** A Google Cloud resource name, e.g. `projects/my-project/attestors/my-attestor`. */
const resourceName = z
  .string()
  .min(3)
  .max(512)
  .regex(/^[A-Za-z0-9_.:@+-]+(\/[A-Za-z0-9_.:@+-]+)*$/, "must be a slash-separated resource name")
  .describe("Google Cloud resource name, e.g. `projects/my-project/attestors/my-attestor`");

const pageSize = z.number().int().min(1).max(1000).optional().describe("Maximum number of results per page");
const pageToken = z.string().min(1).optional().describe("Token from a previous response's `nextPageToken`");

const attestorBody = z
  .object({
    name: z.string().optional().describe("Resource name in the format `projects/*/attestors/*`"),
    description: z.string().optional().describe("A descriptive comment"),
    etag: z.string().optional().describe("Checksum for optimistic concurrency control"),
    updateTime: z.string().optional().describe("Output only. Time when the attestor was last updated"),
    userOwnedGrafeasNote: z
      .object({
        noteReference: z.string().optional().describe("Grafeas note name: `projects/*/notes/*`"),
        publicKeys: z.array(z.record(z.string(), z.unknown())).optional().describe("Public keys verifying attestations"),
        delegationServiceAccountEmail: z.string().optional().describe("Output only. Delegation service account"),
      })
      .strict()
      .optional()
      .describe("How an attestation is read and used during policy enforcement"),
  })
  .strict();

const attestationOccurrenceBody = z
  .object({
    serializedPayload: z.string().optional().describe("Base64 serialized payload verified by `signatures`"),
    signatures: z
      .array(z.record(z.string(), z.unknown()))
      .optional()
      .describe("Signatures over `serializedPayload`"),
    jwts: z.array(z.record(z.string(), z.unknown())).optional().describe("JWTs encoding self-contained attestations"),
  })
  .strict();

const validateAttestationBody = z
  .object({
    attestation: attestationOccurrenceBody.describe("The `AttestationOccurrence` to be verified"),
    occurrenceNote: z.string().min(1).describe("Resource name of the Note the Occurrence is associated with"),
    occurrenceResourceUri: z.string().min(1).describe("URI of the artifact the Occurrence refers to"),
  })
  .strict();

const platformPolicyBody = z
  .object({
    name: z.string().optional().describe("Output only. `projects/*/platforms/*/policies/*`"),
    description: z.string().optional().describe("A description comment about the policy"),
    updateTime: z.string().optional().describe("Output only. Time when the policy was last updated"),
    gkePolicy: z
      .object({
        imageAllowlist: z
          .object({ allowPattern: z.array(z.string()).optional() })
          .strict()
          .optional()
          .describe("Images exempted from this policy"),
        checkSets: z
          .array(z.record(z.string(), z.unknown()))
          .optional()
          .describe("`CheckSet` objects to apply, ordered by decreasing scope specificity"),
      })
      .strict()
      .optional()
      .describe("GKE platform-specific policy"),
  })
  .strict();

const kubernetesResourceBody = z
  .object({
    resource: z
      .record(z.string(), z.unknown())
      .describe("Required. JSON object representing a Kubernetes resource to evaluate"),
  })
  .strict();

const iamPolicyBody = z
  .object({
    policy: z
      .object({
        version: z.number().int().min(0).max(3).optional().describe("Format version of the policy (0, 1 or 3)"),
        etag: z.string().optional().describe("Opaque concurrency-control token"),
        bindings: z
          .array(
            z
              .object({
                role: z.string().min(1).describe("Role assigned to the members"),
                members: z.array(z.string().min(1)).describe("Principals granted the role"),
                condition: z
                  .object({
                    title: z.string().optional(),
                    description: z.string().optional(),
                    expression: z.string().optional(),
                    location: z.string().optional(),
                  })
                  .strict()
                  .optional()
                  .describe("CEL condition gating the binding"),
              })
              .strict()
          )
          .describe("Role-to-principal bindings"),
      })
      .strict()
      .describe("The complete policy to apply to the resource"),
  })
  .strict();

const iamPermissionsBody = z
  .object({
    permissions: z
      .array(z.string().min(1))
      .describe("Permissions to check, e.g. `binaryauthorization.attestors.get`"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  op({
    name: "validate_attestation_occurrence",
    description:
      "Returns whether the given `Attestation` for the given image URI was signed by the given `Attestor`.",
    method: "POST",
    path: "/v1/{attestor}:validateAttestationOccurrence",
    inputSchema: z.object({ attestor: resourceName, body: validateAttestationBody }).strict(),
    call: (c, i) => c.validateAttestationOccurrence(i.attestor, i.body),
  }),
  op({
    name: "delete_platform_policy",
    description: "Deletes a platform policy. Returns `NOT_FOUND` if the policy doesn't exist.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName }).strict(),
    call: (c, i) => c.deletePlatformPolicy(i.name),
  }),
  op({
    name: "get_system_policy",
    description: "Gets the current system policy in the specified location.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName }).strict(),
    call: (c, i) => c.getSystemPolicy(i.name),
  }),
  op({
    name: "replace_platform_policy",
    description: "Replaces a platform policy. Returns `NOT_FOUND` if the policy doesn't exist.",
    method: "PUT",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, body: platformPolicyBody }).strict(),
    call: (c, i) => c.replacePlatformPolicy(i.name, i.body),
  }),
  op({
    name: "evaluate_gke_policy",
    description:
      "Evaluates a Kubernetes object versus a GKE platform policy. Returns `NOT_FOUND` if the policy doesn't exist, `INVALID_ARGUMENT` if the policy or request is malformed and `PERMISSION_DENIED` if the client lacks permissions.",
    method: "POST",
    path: "/v1/{name}:evaluate",
    inputSchema: z.object({ name: resourceName, body: kubernetesResourceBody }).strict(),
    call: (c, i) => c.evaluateGkePolicy(i.name, i.body),
  }),
  op({
    name: "list_attestors",
    description: "Lists attestors. Returns `INVALID_ARGUMENT` if the project does not exist.",
    method: "GET",
    path: "/v1/{parent}/attestors",
    inputSchema: z.object({ parent: resourceName, pageSize, pageToken }).strict(),
    call: (c, i) => c.listAttestors(i.parent, { pageSize: i.pageSize, pageToken: i.pageToken }),
  }),
  op({
    name: "create_attestor",
    description:
      "Creates an attestor, and returns a copy of the new attestor. Returns `NOT_FOUND` if the project does not exist, `INVALID_ARGUMENT` if the request is malformed, `ALREADY_EXISTS` if the attestor already exists.",
    method: "POST",
    path: "/v1/{parent}/attestors",
    inputSchema: z
      .object({ parent: resourceName, attestorId: z.string().min(1).optional(), body: attestorBody })
      .strict(),
    call: (c, i) => c.createAttestor(i.parent, i.body, { attestorId: i.attestorId }),
  }),
  op({
    name: "list_platform_policies",
    description:
      "Lists platform policies owned by a project in the specified platform. Returns `INVALID_ARGUMENT` if the project or the platform doesn't exist.",
    method: "GET",
    path: "/v1/{parent}/policies",
    inputSchema: z.object({ parent: resourceName, pageSize, pageToken }).strict(),
    call: (c, i) => c.listPlatformPolicies(i.parent, { pageSize: i.pageSize, pageToken: i.pageToken }),
  }),
  op({
    name: "create_platform_policy",
    description:
      "Creates a platform policy, and returns a copy of it. Returns `NOT_FOUND` if the project or platform doesn't exist, `INVALID_ARGUMENT` if the request is malformed, `ALREADY_EXISTS` if the policy already exists, and `INVALID_ARGUMENT` if the policy contains a platform-specific policy that does not match the platform value specified in the URL.",
    method: "POST",
    path: "/v1/{parent}/policies",
    inputSchema: z
      .object({ parent: resourceName, policyId: z.string().min(1).optional(), body: platformPolicyBody })
      .strict(),
    call: (c, i) => c.createPlatformPolicy(i.parent, i.body, { policyId: i.policyId }),
  }),
  op({
    name: "get_iam_policy",
    description:
      "Gets the access control policy for a resource. Returns an empty policy if the resource exists and does not have a policy set.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        requestedPolicyVersion: z
          .number()
          .int()
          .min(0)
          .max(3)
          .optional()
          .describe("Maximum policy version used to format the policy (0, 1 or 3)"),
      })
      .strict(),
    call: (c, i) => c.getIamPolicy(i.resource, { requestedPolicyVersion: i.requestedPolicyVersion }),
  }),
  op({
    name: "set_iam_policy",
    description:
      "Sets the access control policy on the specified resource. Replaces any existing policy. Can return `NOT_FOUND`, `INVALID_ARGUMENT`, and `PERMISSION_DENIED` errors.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z.object({ resource: resourceName, body: iamPolicyBody }).strict(),
    call: (c, i) => c.setIamPolicy(i.resource, i.body),
  }),
  op({
    name: "test_iam_permissions",
    description:
      "Returns permissions that a caller has on the specified resource. If the resource does not exist, this returns an empty set of permissions, not a `NOT_FOUND` error.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z.object({ resource: resourceName, body: iamPermissionsBody }).strict(),
    call: (c, i) => c.testIamPermissions(i.resource, i.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: BinaryAuthorizationClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
