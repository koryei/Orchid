/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Service Broker API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ServiceBrokerClient}.
 */
import { z } from "zod";
import { ServiceBrokerClient } from "./client";

/** A single MCP tool exposing one service-broker operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ServiceBrokerClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ServiceBrokerClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ServiceBrokerClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared schemas -------------------------------------------------------

/** A Google resource name such as `projects/my-project/topics/my-topic`. */
const resourceName = z
  .string()
  .min(1)
  .max(2048)
  .refine((value) => !value.includes("..") && !value.includes("\\"), {
    message: "resource must not contain path traversal sequences",
  })
  .describe("Resource name whose IAM policy is being accessed, e.g. projects/p/topics/t");

const commonQueryFields = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  callback: z.string().optional().describe("JSONP callback name"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  key: z.string().optional().describe("API key identifying the calling project"),
  accessToken: z.string().optional().describe("OAuth access token as a query parameter"),
  uploadProtocol: z.string().optional().describe("Upload protocol (raw or multipart)"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for server-side applications"),
  fields: z.string().optional().describe("Selector for the fields to include in a partial response"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
};

const exprSchema = z
  .object({
    description: z.string().optional(),
    expression: z.string().optional(),
    location: z.string().optional(),
    title: z.string().optional(),
  })
  .strict()
  .describe("Common Expression Language expression attached to a binding condition");

const bindingSchema = z
  .object({
    condition: exprSchema.optional(),
    members: z.array(z.string()).optional(),
    role: z.string().optional(),
  })
  .strict()
  .describe("Associates members with a role, optionally gated by a condition");

const policySchema = z
  .object({
    bindings: z.array(bindingSchema).optional(),
    etag: z.string().optional().describe("Base64 optimistic concurrency token"),
    version: z.number().int().min(0).max(3).optional().describe("Policy format version (0, 1 or 3)"),
  })
  .strict()
  .describe("IAM policy document");

const setIamPolicyRequestSchema = z
  .object({ policy: policySchema.optional() })
  .strict()
  .describe("Request message for setIamPolicy");

const testIamPermissionsRequestSchema = z
  .object({ permissions: z.array(z.string().min(1)).optional() })
  .strict()
  .describe("Request message for testIamPermissions");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_iam_policy",
    description:
      "Gets the IAM access control policy for a resource, returning an empty policy when the resource exists without one.",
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
          .describe("Optional policy format version to be returned (0, 1 or 3)"),
        ...commonQueryFields,
      })
      .strict(),
    handler: (input, client) => {
      const { resource, requestedPolicyVersion, ...common } = input;
      return client.getIamPolicy(resource, { ...common, requestedPolicyVersion });
    },
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the IAM access control policy on a resource, replacing any existing policy.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z.object({ resource: resourceName, body: setIamPolicyRequestSchema, ...commonQueryFields }).strict(),
    handler: (input, client) => {
      const { resource, body, ...common } = input;
      return client.setIamPolicy(resource, body, common);
    },
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the subset of the requested permissions that the caller holds on the resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z
      .object({ resource: resourceName, body: testIamPermissionsRequestSchema, ...commonQueryFields })
      .strict(),
    handler: (input, client) => {
      const { resource, body, ...common } = input;
      return client.testIamPermissions(resource, body, common);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ServiceBrokerClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
