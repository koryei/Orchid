/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Runtime Configuration API v1beta1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link RuntimeConfigClient}.
 */
import { z } from "zod";
import { RuntimeConfigClient } from "./client";

/** A single MCP tool exposing one Runtime Configuration operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: RuntimeConfigClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: RuntimeConfigClient) => Promise<unknown>;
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
    handler: (args: unknown, client: RuntimeConfigClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Fully-qualified Google resource name, e.g. projects/my-project/configs/my-config");

const variableName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Variable resource name: projects/[PROJECT_ID]/configs/[CONFIG_NAME]/variables/[VARIABLE_NAME]");

const waiterName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Waiter resource name: projects/[PROJECT_ID]/configs/[CONFIG_NAME]/waiters/[WAITER_NAME]");

const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for server-side applications"),
  upload_protocol: z.string().optional().describe("Upload protocol for media, e.g. raw or multipart"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
};

const pageFields = {
  pageSize: z.number().int().nonnegative().optional().describe("Maximum number of results per page"),
  pageToken: z.string().optional().describe("Continuation token from a previous list response"),
};

const requestIdField = {
  requestId: z
    .string()
    .max(64)
    .optional()
    .describe("Idempotency key; duplicate requests with the same value are ignored"),
};

const statusSchema = z
  .object({
    code: z.number().int().optional().describe("google.rpc.Code value"),
    message: z.string().optional().describe("Developer-facing error message"),
    details: z.array(z.record(z.string(), z.unknown())).optional().describe("Structured error details"),
  })
  .strict();

const variableSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the variable"),
    value: z.string().optional().describe("Base64-encoded binary value, at most 4096 bytes"),
    text: z.string().optional().describe("UTF-8 string value, at most 4096 bytes"),
    updateTime: z.string().optional().describe("Output only. Last update timestamp (RFC 3339)"),
    state: z
      .enum(["VARIABLE_STATE_UNSPECIFIED", "UPDATED", "DELETED"])
      .optional()
      .describe("Output only. Current variable state"),
  })
  .strict();

const runtimeConfigSchema = z
  .object({
    name: z.string().optional().describe("Resource name: projects/[PROJECT_ID]/configs/[CONFIG_NAME]"),
    description: z.string().optional().describe("Optional human readable description"),
  })
  .strict();

const cardinalitySchema = z
  .object({
    path: z.string().optional().describe("Root of the variable subtree to monitor, e.g. /foo"),
    number: z.number().int().optional().describe("Number of variables under path required to meet the condition"),
  })
  .strict();

const endConditionSchema = z
  .object({
    cardinality: cardinalitySchema.optional().describe("Cardinality condition of this end condition"),
  })
  .strict();

const waiterSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the waiter"),
    timeout: z.string().optional().describe("Timeout as a google-duration string, e.g. 60s"),
    done: z.boolean().optional().describe("Output only. Whether the waiter finished"),
    error: statusSchema.optional().describe("Output only. Failure or timeout status"),
    success: endConditionSchema.optional().describe("Required success condition"),
    failure: endConditionSchema.optional().describe("Optional failure condition, takes precedence over success"),
    createTime: z.string().optional().describe("Output only. Creation timestamp"),
  })
  .strict();

const policySchema = z
  .object({
    version: z.number().int().optional().describe("Policy format version: 0, 1 or 3"),
    bindings: z
      .array(
        z
          .object({
            role: z.string().optional().describe("IAM role, e.g. roles/viewer"),
            members: z.array(z.string()).optional().describe("Principals bound to the role"),
            condition: z
              .object({
                expression: z.string().optional(),
                title: z.string().optional(),
                description: z.string().optional(),
                location: z.string().optional(),
              })
              .strict()
              .optional()
              .describe("Optional CEL condition"),
          })
          .strict()
      )
      .optional()
      .describe("Role bindings of this policy"),
    etag: z.string().optional().describe("Optimistic concurrency control token"),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_waiter",
    description: "Deletes the waiter with the specified name.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    inputSchema: z
      .object({
        name: waiterName,
        recursive: z.boolean().optional().describe("Recursively delete variables sharing the waiter prefix"),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { name, ...rest } = input;
      return client.deleteWaiter(name, rest);
    },
  }),
  defineTool({
    name: "get_waiter",
    description: "Gets information about a single waiter.",
    method: "GET",
    path: "/v1beta1/{name}",
    inputSchema: z.object({ name: waiterName, ...commonQuery }).strict(),
    handler: (input, client) => {
      const { name, ...rest } = input;
      return client.getWaiter(name, rest);
    },
  }),
  defineTool({
    name: "update_variable",
    description: "Updates an existing variable with a new value.",
    method: "PUT",
    path: "/v1beta1/{name}",
    inputSchema: z.object({ name: variableName, body: variableSchema, ...commonQuery }).strict(),
    handler: (input, client) => {
      const { name, body, ...rest } = input;
      return client.updateVariable(name, body, rest);
    },
  }),
  defineTool({
    name: "watch_variable",
    description:
      "Watches a specific variable and waits for a change in its value, returning the new value or timing out.",
    method: "POST",
    path: "/v1beta1/{name}:watch",
    inputSchema: z
      .object({
        name: resourceName,
        body: z
          .object({
            newerThan: z
              .string()
              .optional()
              .describe("Return immediately when the variable timestamp is newer than this value"),
          })
          .strict()
          .optional(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { name, body, ...rest } = input;
      return client.watchVariable(name, body ?? {}, rest);
    },
  }),
  defineTool({
    name: "list_variables",
    description: "Lists variables within a configuration, matching any provided filters.",
    method: "GET",
    path: "/v1beta1/{parent}/variables",
    inputSchema: z
      .object({
        parent: resourceName,
        filter: z.string().optional().describe("Variable name filter"),
        returnValues: z.boolean().optional().describe("Return variable values when the caller may read them"),
        ...pageFields,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listVariables(parent, rest);
    },
  }),
  defineTool({
    name: "create_variable",
    description: "Creates a variable within the given configuration.",
    method: "POST",
    path: "/v1beta1/{parent}/variables",
    inputSchema: z
      .object({ parent: resourceName, body: variableSchema, ...requestIdField, ...commonQuery })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...rest } = input;
      return client.createVariable(parent, body, rest);
    },
  }),
  defineTool({
    name: "list_configs",
    description: "Lists all the RuntimeConfig resources within a project.",
    method: "GET",
    path: "/v1beta1/{parent}/configs",
    inputSchema: z.object({ parent: resourceName, ...pageFields, ...commonQuery }).strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listConfigs(parent, rest);
    },
  }),
  defineTool({
    name: "create_config",
    description: "Creates a new RuntimeConfig resource with a project-unique name.",
    method: "POST",
    path: "/v1beta1/{parent}/configs",
    inputSchema: z
      .object({ parent: resourceName, body: runtimeConfigSchema, ...requestIdField, ...commonQuery })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...rest } = input;
      return client.createConfig(parent, body, rest);
    },
  }),
  defineTool({
    name: "list_waiters",
    description: "Lists waiters within the given configuration.",
    method: "GET",
    path: "/v1beta1/{parent}/waiters",
    inputSchema: z.object({ parent: resourceName, ...pageFields, ...commonQuery }).strict(),
    handler: (input, client) => {
      const { parent, ...rest } = input;
      return client.listWaiters(parent, rest);
    },
  }),
  defineTool({
    name: "create_waiter",
    description:
      "Creates a Waiter resource and returns a long-running Operation that can be polled for completion.",
    method: "POST",
    path: "/v1beta1/{parent}/waiters",
    inputSchema: z
      .object({ parent: resourceName, body: waiterSchema, ...requestIdField, ...commonQuery })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...rest } = input;
      return client.createWaiter(parent, body, rest);
    },
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the access control policy for a resource.",
    method: "GET",
    path: "/v1beta1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        "options.requestedPolicyVersion": z
          .number()
          .int()
          .optional()
          .describe("Maximum policy version used to format the policy; 0, 1 or 3"),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { resource, ...rest } = input;
      return client.getIamPolicy(resource, rest);
    },
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the access control policy on the specified resource, replacing any existing policy.",
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        body: z.object({ policy: policySchema.optional() }).strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { resource, body, ...rest } = input;
      return client.setIamPolicy(resource, body, rest);
    },
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns permissions that a caller has on the specified resource.",
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    inputSchema: z
      .object({
        resource: resourceName,
        body: z
          .object({
            permissions: z
              .array(z.string())
              .optional()
              .describe("Permissions to check; wildcards are not allowed"),
          })
          .strict(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => {
      const { resource, body, ...rest } = input;
      return client.testIamPermissions(resource, body, rest);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: RuntimeConfigClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
