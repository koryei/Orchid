import { z } from "zod";
import {
  ApiError,
  ChromePolicyClient,
  type ClientOptions,
  type ProtobufEmpty,
  type ResolveResponse,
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

/** Semantic MCP server exposing every operation of the Chrome Policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-chromepolicy-v1-openapi";
const SERVER_VERSION = "v1";

const customerSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, "customer must be a plain identifier")
  .describe('Customer id, for example "my_customer" or "C01234567"');

const resourceNameSchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, "resource name must be a relative path")
  .describe('Relative resource name, for example "customers/my_customer/policySchemas/chrome.users"');

const targetKeySchema = z
  .object({
    targetResource: z
      .string()
      .max(512)
      .optional()
      .describe('Target resource, for example "orgunits/12345" or "groups/abc"'),
    additionalTargetKeys: z
      .record(z.string())
      .optional()
      .describe("Additional target key name/value pairs identifying the target"),
  })
  .strict();

const policyValueSchema = z
  .object({
    policySchema: z.string().max(512).optional().describe("Fully qualified policy schema name"),
    value: z.record(z.unknown()).optional().describe("Value compatible with the policy schema"),
  })
  .strict();

const modifyRequestFields = {
  policyTargetKey: targetKeySchema.optional().describe("Required. Target key of the policy to modify"),
  policyValue: policyValueSchema.optional().describe("The new value for the policy"),
  updateMask: z.string().max(1024).optional().describe("Required. Comma separated policy fields to update"),
};

const deleteGroupRequestSchema = z
  .object({
    policySchema: z.string().max(512).optional().describe("Fully qualified name of the policy schema"),
    policyTargetKey: targetKeySchema.optional().describe("Required. Target key pointing to a group"),
  })
  .strict();

const inheritOrgUnitRequestSchema = z
  .object({
    policySchema: z.string().max(512).optional().describe("Fully qualified name of the policy schema"),
    policyTargetKey: targetKeySchema.optional().describe("Required. Target key pointing to an org unit"),
  })
  .strict();

const modifyGroupRequestSchema = z.object(modifyRequestFields).strict();
const modifyOrgUnitRequestSchema = z.object(modifyRequestFields).strict();

const batchDeleteGroupPoliciesSchema = z
  .object({
    customer: customerSchema,
    requests: z.array(deleteGroupRequestSchema).max(100).optional().describe("Policies to delete"),
  })
  .strict();

const batchInheritOrgUnitPoliciesSchema = z
  .object({
    customer: customerSchema,
    requests: z.array(inheritOrgUnitRequestSchema).max(100).optional().describe("Policies to inherit"),
  })
  .strict();

const batchModifyGroupPoliciesSchema = z
  .object({
    customer: customerSchema,
    requests: z.array(modifyGroupRequestSchema).max(100).optional().describe("Policies to modify"),
  })
  .strict();

const batchModifyOrgUnitPoliciesSchema = z
  .object({
    customer: customerSchema,
    requests: z.array(modifyOrgUnitRequestSchema).max(100).optional().describe("Policies to modify"),
  })
  .strict();

const priorityOrderingFields = {
  policyNamespace: z.string().max(512).optional().describe("Namespace of the policy type"),
  policySchema: z.string().max(512).optional().describe("Schema name of the policy"),
  policyTargetKey: targetKeySchema.optional().describe("Required. Target key pointing to an app"),
};

const listGroupPriorityOrderingSchema = z.object({ customer: customerSchema, ...priorityOrderingFields }).strict();

const updateGroupPriorityOrderingSchema = z
  .object({
    customer: customerSchema,
    groupIds: z.array(z.string().max(256)).max(100).optional().describe("Required. Group IDs in priority order"),
    ...priorityOrderingFields,
  })
  .strict();

const networkSettingSchema = z
  .object({
    policySchema: z.string().max(512).optional().describe("Fully qualified name of the network setting"),
    value: z.record(z.unknown()).optional().describe("Value of the network setting"),
  })
  .strict();

const defineCertificateSchema = z
  .object({
    customer: customerSchema,
    ceritificateName: z.string().max(256).optional().describe("Optional certificate name"),
    certificate: z.string().max(1_000_000).optional().describe("Raw .PEM, .CRT or .CER contents"),
    settings: z.array(networkSettingSchema).max(100).optional().describe("Certificate settings"),
    targetResource: z.string().max(512).optional().describe('Target resource, for example "orgunits/12345"'),
  })
  .strict();

const defineNetworkSchema = z
  .object({
    customer: customerSchema,
    name: z.string().max(256).optional().describe("Name of the new network"),
    settings: z.array(networkSettingSchema).max(100).optional().describe("Detailed network settings"),
    targetResource: z.string().max(512).optional().describe('Target resource, for example "orgunits/12345"'),
  })
  .strict();

const removeCertificateSchema = z
  .object({
    customer: customerSchema,
    networkId: z.string().max(256).optional().describe("GUID of the certificate to remove"),
    targetResource: z.string().max(512).optional().describe("Target resource the certificate is removed from"),
  })
  .strict();

const removeNetworkSchema = z
  .object({
    customer: customerSchema,
    networkId: z.string().max(256).optional().describe("GUID of the network to remove"),
    targetResource: z.string().max(512).optional().describe("Target resource the network is removed from"),
  })
  .strict();

const resolveSchema = z
  .object({
    customer: customerSchema,
    pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum number of policies to return"),
    pageToken: z.string().max(512).optional().describe("Page token of the request"),
    policySchemaFilter: z.string().max(512).optional().describe("Required. Schema filter, wildcards allowed in the leaf"),
    policyTargetKey: targetKeySchema.optional().describe("Required. Target resource whose policies are resolved"),
  })
  .strict();

const uploadPolicyFileSchema = z
  .object({
    customer: customerSchema,
    policyField: z
      .string()
      .max(512)
      .optional()
      .describe("Fully qualified policy schema and field name this file is uploaded for"),
  })
  .strict();

const getPolicySchemaSchema = z.object({ name: resourceNameSchema }).strict();

const listPolicySchemasSchema = z
  .object({
    parent: resourceNameSchema.describe('Customer resource, for example "customers/my_customer"'),
    filter: z.string().max(1024).optional().describe("Schema filter on resource name, description and target keys"),
    pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum number of schemas to return"),
    pageToken: z.string().max(512).optional().describe("Page token of the listing request"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
export function createMcpTools(client: ChromePolicyClient): readonly McpTool[] {
  return [
    {
      name: "upload_policy_file",
      description:
        "Create an enterprise file from user provided content and return a public download url (POST /v1/{customer}/policies/files:uploadPolicyFile).",
      method: "POST",
      path: "/v1/{customer}/policies/files:uploadPolicyFile",
      operationId: "chromepolicy.media.upload",
      inputSchema: uploadPolicyFileSchema,
      handler: (input) =>
        run(uploadPolicyFileSchema, input, async (parsed) =>
          client.uploadPolicyFile(parsed.customer, { policyField: parsed.policyField })
        ),
    },
    {
      name: "batch_delete_group_policies",
      description:
        "Delete multiple policy values applied to a group, all targets sharing the same target format (POST /v1/{customer}/policies/groups:batchDelete).",
      method: "POST",
      path: "/v1/{customer}/policies/groups:batchDelete",
      operationId: "chromepolicy.customers.policies.groups.batchDelete",
      inputSchema: batchDeleteGroupPoliciesSchema,
      handler: (input) =>
        run(batchDeleteGroupPoliciesSchema, input, async (parsed) =>
          client.batchDeleteGroupPolicies(parsed.customer, { requests: parsed.requests })
        ),
    },
    {
      name: "batch_modify_group_policies",
      description:
        "Modify multiple policy values applied to a group, all targets sharing the same target format (POST /v1/{customer}/policies/groups:batchModify).",
      method: "POST",
      path: "/v1/{customer}/policies/groups:batchModify",
      operationId: "chromepolicy.customers.policies.groups.batchModify",
      inputSchema: batchModifyGroupPoliciesSchema,
      handler: (input) =>
        run(batchModifyGroupPoliciesSchema, input, async (parsed) =>
          client.batchModifyGroupPolicies(parsed.customer, { requests: parsed.requests })
        ),
    },
    {
      name: "list_group_priority_ordering",
      description:
        "Retrieve the group priority ordering of an app; the app is supplied in additionalTargetKeyNames of the target key (POST /v1/{customer}/policies/groups:listGroupPriorityOrdering).",
      method: "POST",
      path: "/v1/{customer}/policies/groups:listGroupPriorityOrdering",
      operationId: "chromepolicy.customers.policies.groups.listGroupPriorityOrdering",
      inputSchema: listGroupPriorityOrderingSchema,
      handler: (input) =>
        run(listGroupPriorityOrderingSchema, input, async (parsed) =>
          client.listGroupPriorityOrdering(parsed.customer, {
            policyNamespace: parsed.policyNamespace,
            policySchema: parsed.policySchema,
            policyTargetKey: parsed.policyTargetKey,
          })
        ),
    },
    {
      name: "update_group_priority_ordering",
      description:
        "Update the group priority ordering of an app; the app is supplied in additionalTargetKeyNames of the target key (POST /v1/{customer}/policies/groups:updateGroupPriorityOrdering).",
      method: "POST",
      path: "/v1/{customer}/policies/groups:updateGroupPriorityOrdering",
      operationId: "chromepolicy.customers.policies.groups.updateGroupPriorityOrdering",
      inputSchema: updateGroupPriorityOrderingSchema,
      handler: (input) =>
        run(updateGroupPriorityOrderingSchema, input, async (parsed) =>
          client.updateGroupPriorityOrdering(parsed.customer, {
            groupIds: parsed.groupIds,
            policyNamespace: parsed.policyNamespace,
            policySchema: parsed.policySchema,
            policyTargetKey: parsed.policyTargetKey,
          })
        ),
    },
    {
      name: "define_certificate",
      description:
        "Create a certificate at a specified org unit for a customer (POST /v1/{customer}/policies/networks:defineCertificate).",
      method: "POST",
      path: "/v1/{customer}/policies/networks:defineCertificate",
      operationId: "chromepolicy.customers.policies.networks.defineCertificate",
      inputSchema: defineCertificateSchema,
      handler: (input) =>
        run(defineCertificateSchema, input, async (parsed) =>
          client.defineCertificate(parsed.customer, {
            ceritificateName: parsed.ceritificateName,
            certificate: parsed.certificate,
            settings: parsed.settings,
            targetResource: parsed.targetResource,
          })
        ),
    },
    {
      name: "define_network",
      description: "Define a new network for a customer (POST /v1/{customer}/policies/networks:defineNetwork).",
      method: "POST",
      path: "/v1/{customer}/policies/networks:defineNetwork",
      operationId: "chromepolicy.customers.policies.networks.defineNetwork",
      inputSchema: defineNetworkSchema,
      handler: (input) =>
        run(defineNetworkSchema, input, async (parsed) =>
          client.defineNetwork(parsed.customer, {
            name: parsed.name,
            settings: parsed.settings,
            targetResource: parsed.targetResource,
          })
        ),
    },
    {
      name: "remove_certificate",
      description:
        "Remove an existing certificate by guid (POST /v1/{customer}/policies/networks:removeCertificate).",
      method: "POST",
      path: "/v1/{customer}/policies/networks:removeCertificate",
      operationId: "chromepolicy.customers.policies.networks.removeCertificate",
      inputSchema: removeCertificateSchema,
      handler: (input) =>
        run(removeCertificateSchema, input, async (parsed) =>
          client.removeCertificate(parsed.customer, {
            networkId: parsed.networkId,
            targetResource: parsed.targetResource,
          })
        ),
    },
    {
      name: "remove_network",
      description: "Remove an existing network by guid (POST /v1/{customer}/policies/networks:removeNetwork).",
      method: "POST",
      path: "/v1/{customer}/policies/networks:removeNetwork",
      operationId: "chromepolicy.customers.policies.networks.removeNetwork",
      inputSchema: removeNetworkSchema,
      handler: (input) =>
        run(removeNetworkSchema, input, async (parsed) =>
          client.removeNetwork(parsed.customer, {
            networkId: parsed.networkId,
            targetResource: parsed.targetResource,
          })
        ),
    },
    {
      name: "batch_inherit_org_unit_policies",
      description:
        "Modify multiple policy values applied to an org unit so they inherit the parent value (POST /v1/{customer}/policies/orgunits:batchInherit).",
      method: "POST",
      path: "/v1/{customer}/policies/orgunits:batchInherit",
      operationId: "chromepolicy.customers.policies.orgunits.batchInherit",
      inputSchema: batchInheritOrgUnitPoliciesSchema,
      handler: (input) =>
        run(batchInheritOrgUnitPoliciesSchema, input, async (parsed) =>
          client.batchInheritOrgUnitPolicies(parsed.customer, { requests: parsed.requests })
        ),
    },
    {
      name: "batch_modify_org_unit_policies",
      description:
        "Modify multiple policy values applied to an org unit, all targets sharing the same target format (POST /v1/{customer}/policies/orgunits:batchModify).",
      method: "POST",
      path: "/v1/{customer}/policies/orgunits:batchModify",
      operationId: "chromepolicy.customers.policies.orgunits.batchModify",
      inputSchema: batchModifyOrgUnitPoliciesSchema,
      handler: (input) =>
        run(batchModifyOrgUnitPoliciesSchema, input, async (parsed) =>
          client.batchModifyOrgUnitPolicies(parsed.customer, { requests: parsed.requests })
        ),
    },
    {
      name: "resolve_policies",
      description:
        "Get the resolved policy values for a list of policies matching a search query (POST /v1/{customer}/policies:resolve).",
      method: "POST",
      path: "/v1/{customer}/policies:resolve",
      operationId: "chromepolicy.customers.policies.resolve",
      inputSchema: resolveSchema,
      handler: (input) =>
        run(resolveSchema, input, async (parsed): Promise<ResolveResponse> =>
          client.resolvePolicies(parsed.customer, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            policySchemaFilter: parsed.policySchemaFilter,
            policyTargetKey: parsed.policyTargetKey,
          })
        ),
    },
    {
      name: "get_policy_schema",
      description:
        "Get a specific policy schema for a customer by its resource name (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "chromepolicy.customers.policySchemas.get",
      inputSchema: getPolicySchemaSchema,
      handler: (input) =>
        run(getPolicySchemaSchema, input, async (parsed) => client.getPolicySchema(parsed.name)),
    },
    {
      name: "list_policy_schemas",
      description:
        "List policy schemas matching a filter value for a given customer (GET /v1/{parent}/policySchemas).",
      method: "GET",
      path: "/v1/{parent}/policySchemas",
      operationId: "chromepolicy.customers.policySchemas.list",
      inputSchema: listPolicySchemasSchema,
      handler: (input) =>
        run(listPolicySchemasSchema, input, async (parsed) =>
          client.listPolicySchemas(parsed.parent, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ChromePolicyClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ChromePolicyClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ChromePolicyClient());

/** Empty response payload type re-exported for tool handlers. */
export type EmptyResponse = ProtobufEmpty;

export type { ClientOptions };
