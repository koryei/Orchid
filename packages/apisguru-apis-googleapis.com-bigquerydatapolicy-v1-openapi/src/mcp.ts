/**
 * Semantic MCP (Model Context Protocol) server surface for the BigQuery Data
 * Policy API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link DataPolicyClient}.
 */
import { z } from "zod";
import { DataPolicyClient } from "./client";
import type { GlobalQueryParams } from "./client";

/** A single MCP tool exposing one data-policy operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: DataPolicyClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: DataPolicyClient) => Promise<unknown>;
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
    handler: (args: unknown, client: DataPolicyClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

/**
 * True when a Google resource name is a sequence of non-empty segments that
 * contain no traversal (`.` / `..`), no backslashes and no line breaks.
 */
function isSafeResourceName(value: string): boolean {
  if (/[\\\r\n]/.test(value)) return false;
  return value.split("/").every((segment) => segment.length > 0 && segment !== "." && segment !== "..");
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .refine(isSafeResourceName, "Resource name must be a slash-separated path without traversal segments")
  .describe(
    "Google resource name, e.g. projects/123/locations/us/dataPolicies/policy_1 or projects/123/locations/us"
  );

/**
 * The global Google API query parameters accepted by every method. The `xgafv`
 * field is emitted on the wire as `$.xgafv` by the SDK.
 */
const globalParams = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota bucket, up to 40 arbitrary characters"),
  upload_protocol: z.string().optional().describe("Upload protocol for media"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
};

const predefinedExpression = z
  .enum([
    "PREDEFINED_EXPRESSION_UNSPECIFIED",
    "SHA256",
    "ALWAYS_NULL",
    "DEFAULT_MASKING_VALUE",
    "LAST_FOUR_CHARACTERS",
    "FIRST_FOUR_CHARACTERS",
    "EMAIL_MASK",
    "DATE_YEAR_MASK",
  ])
  .describe("A predefined masking expression");

const dataMaskingPolicySchema = z
  .object({
    predefinedExpression: predefinedExpression.optional(),
    routine: z
      .string()
      .optional()
      .describe("BigQuery routine holding the custom masking routine, projects/{p}/datasets/{d}/routines/{r}"),
  })
  .strict()
  .describe("The data masking policy specifying the masking rule");

const dataPolicyType = z
  .enum(["DATA_POLICY_TYPE_UNSPECIFIED", "COLUMN_LEVEL_SECURITY_POLICY", "DATA_MASKING_POLICY"])
  .describe("Type of data policy");

const dataPolicySchema = z
  .object({
    dataMaskingPolicy: dataMaskingPolicySchema.optional(),
    dataPolicyId: z.string().optional().describe("User-assigned human readable ID, unique within a project"),
    dataPolicyType: dataPolicyType.optional(),
    name: z.string().optional().describe("Output only. Resource name of this data policy"),
    policyTag: z.string().optional().describe("Policy tag resource name the data policy is bound to"),
  })
  .strict()
  .describe("Represents the label-policy binding");

const exprSchema = z
  .object({
    description: z.string().optional(),
    expression: z.string().optional().describe("Textual representation of an expression in CEL syntax"),
    location: z.string().optional(),
    title: z.string().optional(),
  })
  .strict()
  .describe("A textual expression in the Common Expression Language syntax");

const auditLogConfigSchema = z
  .object({
    exemptedMembers: z.array(z.string()).optional(),
    logType: z.enum(["LOG_TYPE_UNSPECIFIED", "ADMIN_READ", "DATA_WRITE", "DATA_READ"]).optional(),
  })
  .strict()
  .describe("Configuration for logging a type of permissions");

const auditConfigSchema = z
  .object({
    auditLogConfigs: z.array(auditLogConfigSchema).optional(),
    service: z.string().optional(),
  })
  .strict()
  .describe("Audit configuration for a service");

const bindingSchema = z
  .object({
    condition: exprSchema.optional(),
    members: z.array(z.string()).optional().describe("Principals granted the role"),
    role: z.string().optional().describe("Role assigned to the members, e.g. roles/viewer"),
  })
  .strict()
  .describe("Associates members, or principals, with a role");

const policySchema = z
  .object({
    auditConfigs: z.array(auditConfigSchema).optional(),
    bindings: z.array(bindingSchema).optional(),
    etag: z.string().optional().describe("Base64 encoded optimistic concurrency token"),
    version: z.number().int().nonnegative().optional().describe("IAM policy format version"),
  })
  .strict()
  .describe("An Identity and Access Management policy");

const getPolicyOptionsSchema = z
  .object({
    requestedPolicyVersion: z.number().int().nonnegative().optional(),
  })
  .strict()
  .describe("Encapsulates settings provided to GetIamPolicy");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_data_policy",
    description:
      "Gets the BigQuery data policy specified by its resource name, returning its type, policy tag and masking rule.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName.describe(
          "Required. Resource name of the requested data policy, projects/{p}/locations/{l}/dataPolicies/{id}"
        ),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => client.getDataPolicy(input.name, input as GlobalQueryParams),
  }),
  defineTool({
    name: "delete_data_policy",
    description: "Deletes the BigQuery data policy specified by its resource name.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName.describe(
          "Required. Resource name of the data policy to delete, projects/{p}/locations/{l}/dataPolicies/{id}"
        ),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => client.deleteDataPolicy(input.name, input as GlobalQueryParams),
  }),
  defineTool({
    name: "patch_data_policy",
    description:
      "Updates the metadata of an existing data policy; the update mask selects which fields are changed.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName.describe(
          "Output only. Resource name of this data policy, projects/{p}/locations/{l}/dataPolicies/{id}"
        ),
        updateMask: z
          .string()
          .optional()
          .describe("Field mask of the fields to update; defaults to every updatable field"),
        body: dataPolicySchema,
        ...globalParams,
      })
      .strict(),
    handler: (input, client) =>
      client.patchDataPolicy(input.name, input.body, {
        updateMask: input.updateMask,
        ...(input as GlobalQueryParams),
      }),
  }),
  defineTool({
    name: "rename_data_policy",
    description: "Renames the id (display name) of the specified BigQuery data policy.",
    method: "POST",
    path: "/v1/{name}:rename",
    inputSchema: z
      .object({
        name: resourceName.describe(
          "Required. Resource name of the data policy to rename, projects/{p}/locations/{l}/dataPolicies/{id}"
        ),
        body: z
          .object({
            newDataPolicyId: z.string().min(1).describe("Required. The new data policy id"),
          })
          .strict()
          .describe("Request message for the RenameDataPolicy method"),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => client.renameDataPolicy(input.name, input.body, input as GlobalQueryParams),
  }),
  defineTool({
    name: "list_data_policies",
    description:
      "Lists all of the data policies in the specified parent project, optionally filtered by policy tag.",
    method: "GET",
    path: "/v1/{parent}/dataPolicies",
    inputSchema: z
      .object({
        parent: resourceName.describe("Required. Resource name of the project to list, projects/{p}/locations/{l}"),
        filter: z
          .string()
          .optional()
          .describe('Policy tag filter, e.g. "policy_tag: projects/1/locations/us/taxonomies/2/policyTags/3"'),
        pageSize: z
          .number()
          .int()
          .min(1)
          .max(1000)
          .optional()
          .describe("Maximum number of data policies to return, defaults to 50"),
        pageToken: z.string().optional().describe("nextPageToken from a previous list request"),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) =>
      client.listDataPolicies(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        ...(input as GlobalQueryParams),
      }),
  }),
  defineTool({
    name: "create_data_policy",
    description:
      "Creates a new data policy under a project with the given dataPolicyId, policy tag and data policy type.",
    method: "POST",
    path: "/v1/{parent}/dataPolicies",
    inputSchema: z
      .object({
        parent: resourceName.describe(
          "Required. Resource name of the project the data policy belongs to, projects/{p}/locations/{l}"
        ),
        body: dataPolicySchema,
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => client.createDataPolicy(input.parent, input.body, input as GlobalQueryParams),
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the IAM policy for the specified BigQuery data policy resource.",
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName.describe("REQUIRED: The resource for which the policy is being requested"),
        body: z
          .object({
            options: getPolicyOptionsSchema.optional(),
          })
          .strict()
          .describe("Request message for the GetIamPolicy method")
          .optional(),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => client.getIamPolicy(input.resource, input.body ?? {}, input as GlobalQueryParams),
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the IAM policy for the specified BigQuery data policy resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName.describe("REQUIRED: The resource for which the policy is being specified"),
        body: z
          .object({
            policy: policySchema.optional(),
            updateMask: z
              .string()
              .optional()
              .describe("Field mask of the policy fields to modify, defaults to bindings and etag"),
          })
          .strict()
          .describe("Request message for the SetIamPolicy method"),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body, input as GlobalQueryParams),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the caller's permissions on the specified BigQuery data policy resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z
      .object({
        resource: resourceName.describe(
          "REQUIRED: The resource for which the permission detail is being requested"
        ),
        body: z
          .object({
            permissions: z
              .array(z.string())
              .optional()
              .describe("The set of permissions to check; wildcards are not allowed"),
          })
          .strict()
          .describe("Request message for the TestIamPermissions method"),
        ...globalParams,
      })
      .strict(),
    handler: (input, client) =>
      client.testIamPermissions(input.resource, input.body, input as GlobalQueryParams),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: DataPolicyClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
