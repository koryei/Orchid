import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Binary Authorization API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-binaryauthorization-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
  key: z.string().min(1).optional().describe("API key."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for the request."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol."),
};

const jsonObject = z.record(z.string(), z.unknown());

const attestorSchema = z
  .object({
    name: z.string().min(1).describe("Required. Resource name: projects/*/attestors/*."),
    description: z.string().optional().describe("Optional descriptive comment."),
    etag: z.string().optional().describe("Optional checksum for optimistic concurrency."),
    updateTime: z.string().optional().describe("Output only. Last update timestamp."),
    userOwnedDrydockNote: jsonObject.optional().describe("A Drydock attestation authority note."),
  })
  .strict();

const validateSchema = z
  .object({
    attestor: z.string().min(1).describe("Required. Attestor name: projects/*/attestors/*."),
    occurrenceNote: z.string().min(1).describe("Required. Note resource name of the occurrence."),
    occurrenceResourceUri: z.string().min(1).describe("Required. URI of the artifact."),
    attestation: jsonObject.optional().describe("The AttestationOccurrence to verify."),
    ...commonQuery,
  })
  .strict();

const nameSchema = z
  .object({
    name: z.string().min(1).describe("Required. Full resource name of the target."),
    ...commonQuery,
  })
  .strict();

const updateSchema = z
  .object({
    name: z.string().min(1).describe("Required. Attestor name: projects/*/attestors/*."),
    attestor: attestorSchema.describe("Attestor body to write."),
    ...commonQuery,
  })
  .strict();

const listSchema = z
  .object({
    parent: z.string().min(1).describe("Required. Project name: projects/*."),
    pageSize: z.number().int().positive().optional().describe("Requested page size."),
    pageToken: z.string().optional().describe("Token from a previous list response."),
    ...commonQuery,
  })
  .strict();

const createSchema = z
  .object({
    parent: z.string().min(1).describe("Required. Parent of this attestor: projects/*."),
    attestorId: z.string().min(1).optional().describe("Required. The attestor ID."),
    attestor: attestorSchema.describe("Attestor body to create."),
    ...commonQuery,
  })
  .strict();

const getIamSchema = z
  .object({
    resource: z.string().min(1).describe("Required. Resource whose policy is requested."),
    requestedPolicyVersion: z
      .number()
      .int()
      .optional()
      .describe("Optional maximum policy version used to format the policy."),
    ...commonQuery,
  })
  .strict();

const setIamSchema = z
  .object({
    resource: z.string().min(1).describe("Required. Resource whose policy is being specified."),
    policy: jsonObject.describe("Complete IAM policy to apply."),
    ...commonQuery,
  })
  .strict();

const testIamSchema = z
  .object({
    resource: z.string().min(1).describe("Required. Resource whose permissions are checked."),
    permissions: z
      .array(z.string().min(1))
      .min(1)
      .describe("Set of permissions to check, wildcards not allowed."),
    ...commonQuery,
  })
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
      name: "validate_attestation_occurrence",
      description:
        "Returns whether the given Attestation for the given image URI was signed by the given Attestor.",
      method: "POST",
      path: "/v1beta1/{attestor}:validateAttestationOccurrence",
      operationId: "binaryauthorization.projects.attestors.validateAttestationOccurrence",
      inputSchema: validateSchema,
      handler: (input) =>
        run(validateSchema, input, async (parsed) =>
          client.validateAttestationOccurrence(
            parsed.attestor,
            {
              attestation: parsed.attestation,
              occurrenceNote: parsed.occurrenceNote,
              occurrenceResourceUri: parsed.occurrenceResourceUri,
            },
            { query: pickCommonQuery(parsed) }
          )
        ),
    },
    {
      name: "delete_attestor",
      description: "Deletes an attestor. Returns NOT_FOUND if the attestor does not exist.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "binaryauthorization.projects.attestors.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) =>
          client.deleteAttestor(parsed.name, { query: pickCommonQuery(parsed) })
        ),
    },
    {
      name: "get_system_policy",
      description: "Gets the current system policy in the specified location.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "binaryauthorization.systempolicy.getPolicy",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) =>
          client.getSystemPolicy(parsed.name, { query: pickCommonQuery(parsed) })
        ),
    },
    {
      name: "update_attestor",
      description: "Updates an attestor. Returns NOT_FOUND if the attestor does not exist.",
      method: "PUT",
      path: "/v1beta1/{name}",
      operationId: "binaryauthorization.projects.attestors.update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.updateAttestor(parsed.name, parsed.attestor, { query: pickCommonQuery(parsed) })
        ),
    },
    {
      name: "list_attestors",
      description: "Lists attestors. Returns INVALID_ARGUMENT if the project does not exist.",
      method: "GET",
      path: "/v1beta1/{parent}/attestors",
      operationId: "binaryauthorization.projects.attestors.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listAttestors(
            parsed.parent,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            { query: pickCommonQuery(parsed) }
          )
        ),
    },
    {
      name: "create_attestor",
      description: "Creates an attestor and returns a copy of the new attestor.",
      method: "POST",
      path: "/v1beta1/{parent}/attestors",
      operationId: "binaryauthorization.projects.attestors.create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed) =>
          client.createAttestor(
            parsed.parent,
            parsed.attestor,
            { attestorId: parsed.attestorId },
            { query: pickCommonQuery(parsed) }
          )
        ),
    },
    {
      name: "get_iam_policy",
      description: "Gets the access control policy for a resource.",
      method: "GET",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "binaryauthorization.projects.policy.getIamPolicy",
      inputSchema: getIamSchema,
      handler: (input) =>
        run(getIamSchema, input, async (parsed) =>
          client.getIamPolicy(
            parsed.resource,
            { requestedPolicyVersion: parsed.requestedPolicyVersion },
            { query: pickCommonQuery(parsed) }
          )
        ),
    },
    {
      name: "set_iam_policy",
      description: "Sets the access control policy on the specified resource, replacing any existing policy.",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "binaryauthorization.projects.policy.setIamPolicy",
      inputSchema: setIamSchema,
      handler: (input) =>
        run(setIamSchema, input, async (parsed) =>
          client.setIamPolicy(parsed.resource, { policy: parsed.policy }, { query: pickCommonQuery(parsed) })
        ),
    },
    {
      name: "test_iam_permissions",
      description: "Returns permissions that a caller has on the specified resource.",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "binaryauthorization.projects.policy.testIamPermissions",
      inputSchema: testIamSchema,
      handler: (input) =>
        run(testIamSchema, input, async (parsed) =>
          client.testIamPermissions(
            parsed.resource,
            { permissions: parsed.permissions },
            { query: pickCommonQuery(parsed) }
          )
        ),
    },
  ];
}

function pickCommonQuery(parsed: Record<string, unknown>): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const key of [
    "$.xgafv",
    "access_token",
    "alt",
    "callback",
    "fields",
    "key",
    "oauth_token",
    "prettyPrint",
    "quotaUser",
    "uploadType",
    "upload_protocol",
  ]) {
    const value = parsed[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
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
