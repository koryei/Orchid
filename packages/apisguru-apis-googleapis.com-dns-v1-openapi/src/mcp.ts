import { z } from "zod";
import { ApiError, DnsClient, type CallOptions, type ClientOptions, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud DNS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-dns-v1-openapi";
const SERVER_VERSION = "v1";

/** Identifier segment used for project, zone, policy and rule names. */
const identifier = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

const project = identifier("project", "my-project");
const managedZone = identifier("managedZone", "example-zone");
const policy = identifier("policy", "example-policy");
const responsePolicy = identifier("responsePolicy", "example-response-policy");
const responsePolicyRule = identifier("responsePolicyRule", "example-rule");
const changeId = identifier("changeId", "123");
const dnsKeyId = identifier("dnsKeyId", "456");
const operation = identifier("operation", "789");

const recordName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Fully qualified domain name (example: www.example.com.)");

const recordType = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z][A-Za-z0-9]*$/, "type must be a DNS record type mnemonic")
  .describe("RRSet type (example: A)");

const resourceName = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:/@+-]*$/, "resource must be a resource name")
  .describe("Resource name (example: projects/my-project/managedZones/my-zone)");

const clientOperationId = z
  .string()
  .min(1)
  .max(255)
  .optional()
  .describe("Client supplied unique identifier for mutating requests.");

const maxResults = z.number().int().min(1).optional().describe("Maximum number of results to return.");
const pageToken = z.string().optional().describe("Token returned by a previous truncated list request.");

/** Query parameters shared by every Cloud DNS method. */
const commonQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector for the fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().optional().describe("Quota identifier for server-side quota purposes."),
  uploadType: z.string().optional().describe("Legacy upload protocol."),
  upload_protocol: z.string().optional().describe("Upload protocol."),
};

/** JSON request body accepted by the mutating operations. */
const jsonBody = z
  .record(z.string(), z.unknown())
  .describe("JSON request body serialized as application/json.");

/** Build the per-call options from the validated tool input. */
function queryOptions(input: unknown, pathKeys: readonly string[]): CallOptions {
  const query: Record<string, QueryValue> = {};
  if (typeof input === "object" && input !== null) {
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (pathKeys.includes(key)) continue;
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
  }
  return { query };
}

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

/** Wrap a typed operation into a validating MCP tool. */
function defineTool<Schema extends z.ZodTypeAny>(config: {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DnsClient): readonly McpTool[] {
  return [
    defineTool({
      name: "projects_get",
      description: "Fetches the representation of an existing Project (dns.projects.get).",
      method: "GET",
      path: "/dns/v1/projects/{project}",
      operationId: "dns.projects.get",
      inputSchema: z.object({ project, clientOperationId, ...commonQueryShape }).strict(),
      execute: (input) => client.projectsGet(input.project, queryOptions(input, ["project"])),
    }),
    defineTool({
      name: "managed_zones_list",
      description: "Enumerates ManagedZones that have been created but not yet deleted (dns.managedZones.list).",
      method: "GET",
      path: "/dns/v1/projects/{project}/managedZones",
      operationId: "dns.managedZones.list",
      inputSchema: z
        .object({
          project,
          dnsName: z.string().optional().describe("Restrict the list to zones with this domain name."),
          maxResults,
          pageToken,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) => client.managedZonesList(input.project, queryOptions(input, ["project"])),
    }),
    defineTool({
      name: "managed_zones_create",
      description: "Creates a new ManagedZone (dns.managedZones.create).",
      method: "POST",
      path: "/dns/v1/projects/{project}/managedZones",
      operationId: "dns.managedZones.create",
      inputSchema: z
        .object({ project, clientOperationId, body: jsonBody, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.managedZonesCreate(input.project, input.body, queryOptions(input, ["project", "body"])),
    }),
    defineTool({
      name: "managed_zones_delete",
      description: "Deletes a previously created ManagedZone (dns.managedZones.delete).",
      method: "DELETE",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}",
      operationId: "dns.managedZones.delete",
      inputSchema: z.object({ project, managedZone, clientOperationId, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.managedZonesDelete(
          input.project,
          input.managedZone,
          queryOptions(input, ["project", "managedZone"])
        ),
    }),
    defineTool({
      name: "managed_zones_get",
      description: "Fetches the representation of an existing ManagedZone (dns.managedZones.get).",
      method: "GET",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}",
      operationId: "dns.managedZones.get",
      inputSchema: z.object({ project, managedZone, clientOperationId, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.managedZonesGet(
          input.project,
          input.managedZone,
          queryOptions(input, ["project", "managedZone"])
        ),
    }),
    defineTool({
      name: "managed_zones_patch",
      description: "Applies a partial update to an existing ManagedZone (dns.managedZones.patch).",
      method: "PATCH",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}",
      operationId: "dns.managedZones.patch",
      inputSchema: z
        .object({ project, managedZone, clientOperationId, body: jsonBody, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.managedZonesPatch(
          input.project,
          input.managedZone,
          input.body,
          queryOptions(input, ["project", "managedZone", "body"])
        ),
    }),
    defineTool({
      name: "managed_zones_update",
      description: "Updates an existing ManagedZone (dns.managedZones.update).",
      method: "PUT",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}",
      operationId: "dns.managedZones.update",
      inputSchema: z
        .object({ project, managedZone, clientOperationId, body: jsonBody, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.managedZonesUpdate(
          input.project,
          input.managedZone,
          input.body,
          queryOptions(input, ["project", "managedZone", "body"])
        ),
    }),
    defineTool({
      name: "changes_list",
      description: "Enumerates Changes to a ResourceRecordSet collection (dns.changes.list).",
      method: "GET",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/changes",
      operationId: "dns.changes.list",
      inputSchema: z
        .object({
          project,
          managedZone,
          maxResults,
          pageToken,
          sortBy: z.enum(["changeSequence"]).optional().describe("Sorting criterion."),
          sortOrder: z.string().optional().describe("Sorting order: ascending or descending."),
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.changesList(
          input.project,
          input.managedZone,
          queryOptions(input, ["project", "managedZone"])
        ),
    }),
    defineTool({
      name: "changes_create",
      description: "Atomically updates the ResourceRecordSet collection (dns.changes.create).",
      method: "POST",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/changes",
      operationId: "dns.changes.create",
      inputSchema: z
        .object({ project, managedZone, clientOperationId, body: jsonBody, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.changesCreate(
          input.project,
          input.managedZone,
          input.body,
          queryOptions(input, ["project", "managedZone", "body"])
        ),
    }),
    defineTool({
      name: "changes_get",
      description: "Fetches the representation of an existing Change (dns.changes.get).",
      method: "GET",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/changes/{changeId}",
      operationId: "dns.changes.get",
      inputSchema: z
        .object({ project, managedZone, changeId, clientOperationId, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.changesGet(
          input.project,
          input.managedZone,
          input.changeId,
          queryOptions(input, ["project", "managedZone", "changeId"])
        ),
    }),
    defineTool({
      name: "dns_keys_list",
      description: "Enumerates DnsKeys of a ResourceRecordSet collection (dns.dnsKeys.list).",
      method: "GET",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/dnsKeys",
      operationId: "dns.dnsKeys.list",
      inputSchema: z
        .object({
          project,
          managedZone,
          digestType: z
            .string()
            .optional()
            .describe("Comma separated digest types to compute for key signing keys."),
          maxResults,
          pageToken,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.dnsKeysList(
          input.project,
          input.managedZone,
          queryOptions(input, ["project", "managedZone"])
        ),
    }),
    defineTool({
      name: "dns_keys_get",
      description: "Fetches the representation of an existing DnsKey (dns.dnsKeys.get).",
      method: "GET",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/dnsKeys/{dnsKeyId}",
      operationId: "dns.dnsKeys.get",
      inputSchema: z
        .object({
          project,
          managedZone,
          dnsKeyId,
          clientOperationId,
          digestType: z.string().optional().describe("Comma separated digest types."),
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.dnsKeysGet(
          input.project,
          input.managedZone,
          input.dnsKeyId,
          queryOptions(input, ["project", "managedZone", "dnsKeyId"])
        ),
    }),
    defineTool({
      name: "managed_zone_operations_list",
      description: "Enumerates Operations for the given ManagedZone (dns.managedZoneOperations.list).",
      method: "GET",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/operations",
      operationId: "dns.managedZoneOperations.list",
      inputSchema: z
        .object({
          project,
          managedZone,
          maxResults,
          pageToken,
          sortBy: z.enum(["startTime", "id"]).optional().describe("Sorting criterion."),
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.managedZoneOperationsList(
          input.project,
          input.managedZone,
          queryOptions(input, ["project", "managedZone"])
        ),
    }),
    defineTool({
      name: "managed_zone_operations_get",
      description: "Fetches the representation of an existing Operation (dns.managedZoneOperations.get).",
      method: "GET",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/operations/{operation}",
      operationId: "dns.managedZoneOperations.get",
      inputSchema: z
        .object({ project, managedZone, operation, clientOperationId, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.managedZoneOperationsGet(
          input.project,
          input.managedZone,
          input.operation,
          queryOptions(input, ["project", "managedZone", "operation"])
        ),
    }),
    defineTool({
      name: "resource_record_sets_list",
      description: "Enumerates ResourceRecordSets created but not yet deleted (dns.resourceRecordSets.list).",
      method: "GET",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets",
      operationId: "dns.resourceRecordSets.list",
      inputSchema: z
        .object({
          project,
          managedZone,
          maxResults,
          name: z.string().optional().describe("Restrict the list to this fully qualified domain name."),
          pageToken,
          type: z.string().optional().describe("Restrict the list to this record type."),
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.resourceRecordSetsList(
          input.project,
          input.managedZone,
          queryOptions(input, ["project", "managedZone"])
        ),
    }),
    defineTool({
      name: "resource_record_sets_create",
      description: "Creates a new ResourceRecordSet (dns.resourceRecordSets.create).",
      method: "POST",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets",
      operationId: "dns.resourceRecordSets.create",
      inputSchema: z
        .object({ project, managedZone, clientOperationId, body: jsonBody, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.resourceRecordSetsCreate(
          input.project,
          input.managedZone,
          input.body,
          queryOptions(input, ["project", "managedZone", "body"])
        ),
    }),
    defineTool({
      name: "resource_record_sets_delete",
      description: "Deletes a previously created ResourceRecordSet (dns.resourceRecordSets.delete).",
      method: "DELETE",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets/{name}/{type}",
      operationId: "dns.resourceRecordSets.delete",
      inputSchema: z
        .object({
          project,
          managedZone,
          name: recordName,
          type: recordType,
          clientOperationId,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.resourceRecordSetsDelete(
          input.project,
          input.managedZone,
          input.name,
          input.type,
          queryOptions(input, ["project", "managedZone", "name", "type"])
        ),
    }),
    defineTool({
      name: "resource_record_sets_get",
      description: "Fetches an existing ResourceRecordSet (dns.resourceRecordSets.get).",
      method: "GET",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets/{name}/{type}",
      operationId: "dns.resourceRecordSets.get",
      inputSchema: z
        .object({
          project,
          managedZone,
          name: recordName,
          type: recordType,
          clientOperationId,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.resourceRecordSetsGet(
          input.project,
          input.managedZone,
          input.name,
          input.type,
          queryOptions(input, ["project", "managedZone", "name", "type"])
        ),
    }),
    defineTool({
      name: "resource_record_sets_patch",
      description: "Applies a partial update to an existing ResourceRecordSet (dns.resourceRecordSets.patch).",
      method: "PATCH",
      path: "/dns/v1/projects/{project}/managedZones/{managedZone}/rrsets/{name}/{type}",
      operationId: "dns.resourceRecordSets.patch",
      inputSchema: z
        .object({
          project,
          managedZone,
          name: recordName,
          type: recordType,
          clientOperationId,
          body: jsonBody,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.resourceRecordSetsPatch(
          input.project,
          input.managedZone,
          input.name,
          input.type,
          input.body,
          queryOptions(input, ["project", "managedZone", "name", "type", "body"])
        ),
    }),
    defineTool({
      name: "policies_list",
      description: "Enumerates all Policies associated with a project (dns.policies.list).",
      method: "GET",
      path: "/dns/v1/projects/{project}/policies",
      operationId: "dns.policies.list",
      inputSchema: z.object({ project, maxResults, pageToken, ...commonQueryShape }).strict(),
      execute: (input) => client.policiesList(input.project, queryOptions(input, ["project"])),
    }),
    defineTool({
      name: "policies_create",
      description: "Creates a new Policy (dns.policies.create).",
      method: "POST",
      path: "/dns/v1/projects/{project}/policies",
      operationId: "dns.policies.create",
      inputSchema: z
        .object({ project, clientOperationId, body: jsonBody, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.policiesCreate(input.project, input.body, queryOptions(input, ["project", "body"])),
    }),
    defineTool({
      name: "policies_delete",
      description: "Deletes a previously created Policy (dns.policies.delete).",
      method: "DELETE",
      path: "/dns/v1/projects/{project}/policies/{policy}",
      operationId: "dns.policies.delete",
      inputSchema: z.object({ project, policy, clientOperationId, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.policiesDelete(
          input.project,
          input.policy,
          queryOptions(input, ["project", "policy"])
        ),
    }),
    defineTool({
      name: "policies_get",
      description: "Fetches the representation of an existing Policy (dns.policies.get).",
      method: "GET",
      path: "/dns/v1/projects/{project}/policies/{policy}",
      operationId: "dns.policies.get",
      inputSchema: z.object({ project, policy, clientOperationId, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.policiesGet(input.project, input.policy, queryOptions(input, ["project", "policy"])),
    }),
    defineTool({
      name: "policies_patch",
      description: "Applies a partial update to an existing Policy (dns.policies.patch).",
      method: "PATCH",
      path: "/dns/v1/projects/{project}/policies/{policy}",
      operationId: "dns.policies.patch",
      inputSchema: z
        .object({ project, policy, clientOperationId, body: jsonBody, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.policiesPatch(
          input.project,
          input.policy,
          input.body,
          queryOptions(input, ["project", "policy", "body"])
        ),
    }),
    defineTool({
      name: "policies_update",
      description: "Updates an existing Policy (dns.policies.update).",
      method: "PUT",
      path: "/dns/v1/projects/{project}/policies/{policy}",
      operationId: "dns.policies.update",
      inputSchema: z
        .object({ project, policy, clientOperationId, body: jsonBody, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.policiesUpdate(
          input.project,
          input.policy,
          input.body,
          queryOptions(input, ["project", "policy", "body"])
        ),
    }),
    defineTool({
      name: "response_policies_list",
      description: "Enumerates all Response Policies associated with a project (dns.responsePolicies.list).",
      method: "GET",
      path: "/dns/v1/projects/{project}/responsePolicies",
      operationId: "dns.responsePolicies.list",
      inputSchema: z.object({ project, maxResults, pageToken, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.responsePoliciesList(input.project, queryOptions(input, ["project"])),
    }),
    defineTool({
      name: "response_policies_create",
      description: "Creates a new Response Policy (dns.responsePolicies.create).",
      method: "POST",
      path: "/dns/v1/projects/{project}/responsePolicies",
      operationId: "dns.responsePolicies.create",
      inputSchema: z
        .object({ project, clientOperationId, body: jsonBody, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.responsePoliciesCreate(
          input.project,
          input.body,
          queryOptions(input, ["project", "body"])
        ),
    }),
    defineTool({
      name: "response_policies_delete",
      description: "Deletes a previously created Response Policy (dns.responsePolicies.delete).",
      method: "DELETE",
      path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}",
      operationId: "dns.responsePolicies.delete",
      inputSchema: z
        .object({ project, responsePolicy, clientOperationId, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.responsePoliciesDelete(
          input.project,
          input.responsePolicy,
          queryOptions(input, ["project", "responsePolicy"])
        ),
    }),
    defineTool({
      name: "response_policies_get",
      description: "Fetches an existing Response Policy (dns.responsePolicies.get).",
      method: "GET",
      path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}",
      operationId: "dns.responsePolicies.get",
      inputSchema: z
        .object({ project, responsePolicy, clientOperationId, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.responsePoliciesGet(
          input.project,
          input.responsePolicy,
          queryOptions(input, ["project", "responsePolicy"])
        ),
    }),
    defineTool({
      name: "response_policies_patch",
      description: "Applies a partial update to an existing Response Policy (dns.responsePolicies.patch).",
      method: "PATCH",
      path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}",
      operationId: "dns.responsePolicies.patch",
      inputSchema: z
        .object({
          project,
          responsePolicy,
          clientOperationId,
          body: jsonBody,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.responsePoliciesPatch(
          input.project,
          input.responsePolicy,
          input.body,
          queryOptions(input, ["project", "responsePolicy", "body"])
        ),
    }),
    defineTool({
      name: "response_policies_update",
      description: "Updates an existing Response Policy (dns.responsePolicies.update).",
      method: "PUT",
      path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}",
      operationId: "dns.responsePolicies.update",
      inputSchema: z
        .object({
          project,
          responsePolicy,
          clientOperationId,
          body: jsonBody,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.responsePoliciesUpdate(
          input.project,
          input.responsePolicy,
          input.body,
          queryOptions(input, ["project", "responsePolicy", "body"])
        ),
    }),
    defineTool({
      name: "response_policy_rules_list",
      description: "Enumerates all Response Policy Rules of a response policy (dns.responsePolicyRules.list).",
      method: "GET",
      path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules",
      operationId: "dns.responsePolicyRules.list",
      inputSchema: z
        .object({ project, responsePolicy, maxResults, pageToken, ...commonQueryShape })
        .strict(),
      execute: (input) =>
        client.responsePolicyRulesList(
          input.project,
          input.responsePolicy,
          queryOptions(input, ["project", "responsePolicy"])
        ),
    }),
    defineTool({
      name: "response_policy_rules_create",
      description: "Creates a new Response Policy Rule (dns.responsePolicyRules.create).",
      method: "POST",
      path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules",
      operationId: "dns.responsePolicyRules.create",
      inputSchema: z
        .object({
          project,
          responsePolicy,
          clientOperationId,
          body: jsonBody,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.responsePolicyRulesCreate(
          input.project,
          input.responsePolicy,
          input.body,
          queryOptions(input, ["project", "responsePolicy", "body"])
        ),
    }),
    defineTool({
      name: "response_policy_rules_delete",
      description: "Deletes a previously created Response Policy Rule (dns.responsePolicyRules.delete).",
      method: "DELETE",
      path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}",
      operationId: "dns.responsePolicyRules.delete",
      inputSchema: z
        .object({
          project,
          responsePolicy,
          responsePolicyRule,
          clientOperationId,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.responsePolicyRulesDelete(
          input.project,
          input.responsePolicy,
          input.responsePolicyRule,
          queryOptions(input, ["project", "responsePolicy", "responsePolicyRule"])
        ),
    }),
    defineTool({
      name: "response_policy_rules_get",
      description: "Fetches an existing Response Policy Rule (dns.responsePolicyRules.get).",
      method: "GET",
      path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}",
      operationId: "dns.responsePolicyRules.get",
      inputSchema: z
        .object({
          project,
          responsePolicy,
          responsePolicyRule,
          clientOperationId,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.responsePolicyRulesGet(
          input.project,
          input.responsePolicy,
          input.responsePolicyRule,
          queryOptions(input, ["project", "responsePolicy", "responsePolicyRule"])
        ),
    }),
    defineTool({
      name: "response_policy_rules_patch",
      description: "Applies a partial update to an existing Response Policy Rule (dns.responsePolicyRules.patch).",
      method: "PATCH",
      path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}",
      operationId: "dns.responsePolicyRules.patch",
      inputSchema: z
        .object({
          project,
          responsePolicy,
          responsePolicyRule,
          clientOperationId,
          body: jsonBody,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.responsePolicyRulesPatch(
          input.project,
          input.responsePolicy,
          input.responsePolicyRule,
          input.body,
          queryOptions(input, ["project", "responsePolicy", "responsePolicyRule", "body"])
        ),
    }),
    defineTool({
      name: "response_policy_rules_update",
      description: "Updates an existing Response Policy Rule (dns.responsePolicyRules.update).",
      method: "PUT",
      path: "/dns/v1/projects/{project}/responsePolicies/{responsePolicy}/rules/{responsePolicyRule}",
      operationId: "dns.responsePolicyRules.update",
      inputSchema: z
        .object({
          project,
          responsePolicy,
          responsePolicyRule,
          clientOperationId,
          body: jsonBody,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.responsePolicyRulesUpdate(
          input.project,
          input.responsePolicy,
          input.responsePolicyRule,
          input.body,
          queryOptions(input, ["project", "responsePolicy", "responsePolicyRule", "body"])
        ),
    }),
    defineTool({
      name: "managed_zones_get_iam_policy",
      description: "Gets the access control policy for a resource (dns.managedZones.getIamPolicy).",
      method: "POST",
      path: "/dns/v1/{resource}:getIamPolicy",
      operationId: "dns.managedZones.getIamPolicy",
      inputSchema: z
        .object({
          resource: resourceName,
          body: jsonBody.optional(),
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.managedZonesGetIamPolicy(
          input.resource,
          input.body ?? {},
          queryOptions(input, ["resource", "body"])
        ),
    }),
    defineTool({
      name: "managed_zones_set_iam_policy",
      description: "Sets the access control policy on the specified resource (dns.managedZones.setIamPolicy).",
      method: "POST",
      path: "/dns/v1/{resource}:setIamPolicy",
      operationId: "dns.managedZones.setIamPolicy",
      inputSchema: z
        .object({
          resource: resourceName,
          body: jsonBody,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.managedZonesSetIamPolicy(
          input.resource,
          input.body,
          queryOptions(input, ["resource", "body"])
        ),
    }),
    defineTool({
      name: "managed_zones_test_iam_permissions",
      description: "Returns permissions that a caller has on the specified resource (dns.managedZones.testIamPermissions).",
      method: "POST",
      path: "/dns/v1/{resource}:testIamPermissions",
      operationId: "dns.managedZones.testIamPermissions",
      inputSchema: z
        .object({
          resource: resourceName,
          body: jsonBody,
          ...commonQueryShape,
        })
        .strict(),
      execute: (input) =>
        client.managedZonesTestIamPermissions(
          input.resource,
          input.body,
          queryOptions(input, ["resource", "body"])
        ),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DnsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DnsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DnsClient());

export type { ClientOptions };
