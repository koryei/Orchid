/**
 * Semantic MCP (Model Context Protocol) server surface for the Managed Service
 * for Microsoft Active Directory API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link ManagedIdentitiesClient}.
 */
import { z } from "zod";
import { ManagedIdentitiesClient } from "./client";

/** A single MCP tool exposing one managed-identities operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ManagedIdentitiesClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ManagedIdentitiesClient) => Promise<unknown>;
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
    handler: (args: unknown, client: ManagedIdentitiesClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .describe(
    "Google resource name, e.g. projects/{project_id}/locations/global/domains/{domain_name}"
  );

const jsonBody = z
  .record(z.string(), z.unknown())
  .optional()
  .describe("JSON request body forwarded to the API");

const filter = z.string().optional().describe("Standard list filter");
const orderBy = z.string().optional().describe("Sorting order of the results");
const pageSize = z.number().int().positive().optional().describe("Maximum number of items to return");
const pageToken = z.string().optional().describe("Token from a previous list response");
const updateMask = z.string().optional().describe("Field mask selecting the fields to update");
const requestedPolicyVersion = z
  .number()
  .int()
  .min(0)
  .max(3)
  .optional()
  .describe("Maximum policy version used to format the IAM policy");

const listFields = { filter, orderBy, pageSize, pageToken };

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "check_migration_permission",
    description: "Checks the current DomainMigration state of a domain.",
    method: "POST",
    path: "/v1/{domain}:checkMigrationPermission",
    inputSchema: z.object({ domain: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.checkMigrationPermission(input.domain, input.body),
  }),
  defineTool({
    name: "disable_migration",
    description: "Disables Domain Migration for a domain.",
    method: "POST",
    path: "/v1/{domain}:disableMigration",
    inputSchema: z.object({ domain: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.disableMigration(input.domain, input.body),
  }),
  defineTool({
    name: "domain_join_machine",
    description: "Joins a Compute Engine VM to a managed domain.",
    method: "POST",
    path: "/v1/{domain}:domainJoinMachine",
    inputSchema: z.object({ domain: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.domainJoinMachine(input.domain, input.body),
  }),
  defineTool({
    name: "enable_migration",
    description: "Enables Domain Migration for a domain.",
    method: "POST",
    path: "/v1/{domain}:enableMigration",
    inputSchema: z.object({ domain: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.enableMigration(input.domain, input.body),
  }),
  defineTool({
    name: "extend_schema",
    description: "Extends the Active Directory schema of a domain.",
    method: "POST",
    path: "/v1/{domain}:extendSchema",
    inputSchema: z.object({ domain: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.extendSchema(input.domain, input.body),
  }),
  defineTool({
    name: "delete_peering",
    description: "Deletes the identified peering.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.deletePeering(input.name),
  }),
  defineTool({
    name: "get_peering",
    description: "Gets details of a single peering.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...listFields }).strict(),
    handler: (input, client) =>
      client.getPeering(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "patch_peering",
    description: "Updates the labels of the specified peering.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, body: jsonBody, updateMask }).strict(),
    handler: (input, client) => client.patchPeering(input.name, input.body, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "get_ldaps_settings",
    description: "Gets the LDAPS settings of a domain.",
    method: "GET",
    path: "/v1/{name}/ldapssettings",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.getLdapsSettings(input.name),
  }),
  defineTool({
    name: "update_ldaps_settings",
    description: "Patches the LDAPS settings of a domain.",
    method: "PATCH",
    path: "/v1/{name}/ldapssettings",
    inputSchema: z.object({ name: resourceName, body: jsonBody, updateMask }).strict(),
    handler: (input, client) =>
      client.updateLdapsSettings(input.name, input.body, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "list_locations",
    description: "Lists the supported locations for this service.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z.object({ name: resourceName, ...listFields }).strict(),
    handler: (input, client) =>
      client.listLocations(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "attach_trust",
    description: "Adds an Active Directory trust to a domain.",
    method: "POST",
    path: "/v1/{name}:attachTrust",
    inputSchema: z.object({ name: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.attachTrust(input.name, input.body),
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation of a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z.object({ name: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.cancelOperation(input.name, input.body),
  }),
  defineTool({
    name: "detach_trust",
    description: "Removes an Active Directory trust from a domain.",
    method: "POST",
    path: "/v1/{name}:detachTrust",
    inputSchema: z.object({ name: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.detachTrust(input.name, input.body),
  }),
  defineTool({
    name: "reconfigure_trust",
    description: "Updates the DNS conditional forwarder of a trust.",
    method: "POST",
    path: "/v1/{name}:reconfigureTrust",
    inputSchema: z.object({ name: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.reconfigureTrust(input.name, input.body),
  }),
  defineTool({
    name: "reset_admin_password",
    description: "Resets the administrator password of a domain.",
    method: "POST",
    path: "/v1/{name}:resetAdminPassword",
    inputSchema: z.object({ name: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.resetAdminPassword(input.name, input.body),
  }),
  defineTool({
    name: "restore_domain",
    description: "Restores a domain from a backup.",
    method: "POST",
    path: "/v1/{name}:restore",
    inputSchema: z.object({ name: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.restoreDomain(input.name, input.body),
  }),
  defineTool({
    name: "validate_trust",
    description: "Validates a trust state against the target domain.",
    method: "POST",
    path: "/v1/{name}:validateTrust",
    inputSchema: z.object({ name: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.validateTrust(input.name, input.body),
  }),
  defineTool({
    name: "list_backups",
    description: "Lists backups in a given domain.",
    method: "GET",
    path: "/v1/{parent}/backups",
    inputSchema: z.object({ parent: resourceName, ...listFields }).strict(),
    handler: (input, client) =>
      client.listBackups(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_backup",
    description: "Creates a backup for a domain.",
    method: "POST",
    path: "/v1/{parent}/backups",
    inputSchema: z
      .object({ parent: resourceName, body: jsonBody, backupId: z.string().optional() })
      .strict(),
    handler: (input, client) => client.createBackup(input.parent, input.body, { backupId: input.backupId }),
  }),
  defineTool({
    name: "list_domains",
    description: "Lists the managed Active Directory domains in a project.",
    method: "GET",
    path: "/v1/{parent}/domains",
    inputSchema: z.object({ parent: resourceName, ...listFields }).strict(),
    handler: (input, client) =>
      client.listDomains(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_domain",
    description: "Creates a Microsoft AD managed domain.",
    method: "POST",
    path: "/v1/{parent}/domains",
    inputSchema: z
      .object({ parent: resourceName, body: jsonBody, domainName: z.string().optional() })
      .strict(),
    handler: (input, client) => client.createDomain(input.parent, input.body, { domainName: input.domainName }),
  }),
  defineTool({
    name: "list_peerings",
    description: "Lists peerings in a given project.",
    method: "GET",
    path: "/v1/{parent}/peerings",
    inputSchema: z.object({ parent: resourceName, ...listFields }).strict(),
    handler: (input, client) =>
      client.listPeerings(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_peering",
    description: "Creates a peering for a Managed AD instance.",
    method: "POST",
    path: "/v1/{parent}/peerings",
    inputSchema: z
      .object({ parent: resourceName, body: jsonBody, peeringId: z.string().optional() })
      .strict(),
    handler: (input, client) => client.createPeering(input.parent, input.body, { peeringId: input.peeringId }),
  }),
  defineTool({
    name: "list_sql_integrations",
    description: "Lists SQL integrations in a given domain.",
    method: "GET",
    path: "/v1/{parent}/sqlIntegrations",
    inputSchema: z.object({ parent: resourceName, ...listFields }).strict(),
    handler: (input, client) =>
      client.listSqlIntegrations(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the IAM access control policy for a resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z.object({ resource: resourceName, requestedPolicyVersion }).strict(),
    handler: (input, client) =>
      client.getIamPolicy(input.resource, { requestedPolicyVersion: input.requestedPolicyVersion }),
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the IAM access control policy on a resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z.object({ resource: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns the permissions a caller has on a resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z.object({ resource: resourceName, body: jsonBody }).strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body),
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
  client: ManagedIdentitiesClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
