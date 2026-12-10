import { z } from "zod";
import {
  ApiError,
  ManagedIdentitiesClient,
  type CallOptions,
  type ClientOptions,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the Managed AD API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-managedidentities-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

/** A Google Cloud resource name such as `projects/p/locations/global/domains/d`. */
const resourceName = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(1024)
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9._-]*(?:\/[A-Za-z0-9._-]+)*$/,
      `${label} must be a slash separated resource name`
    )
    .describe(`${label} (example: ${example})`);

const domain = resourceName("domain", "projects/my-project/locations/global/domains/example.com");
const name = resourceName("name", "projects/my-project/locations/global/peerings/example");
const parent = resourceName("parent", "projects/my-project/locations/global");
const resource = resourceName("resource", "projects/my-project/locations/global/peerings/example");

const filter = z.string().max(1024).optional().describe("Standard list filter.");
const orderBy = z.string().max(256).optional().describe("Specifies the ordering of results.");
const pageSize = z.number().int().min(1).optional().describe("Maximum number of items to return.");
const pageToken = z.string().max(4096).optional().describe("Token returned by a previous list request.");
const updateMask = z.string().max(1024).optional().describe("Mask of fields to update.");
const backupId = z.string().max(255).optional().describe("Unique backup identifier.");
const domainName = z.string().max(255).optional().describe("Fully qualified domain name, e.g. mydomain.myorg.com.");
const peeringId = z.string().max(255).optional().describe("Unique peering identifier.");
const requestedPolicyVersion = z
  .number()
  .int()
  .min(0)
  .max(3)
  .optional()
  .describe("Maximum policy version used to format the policy.");

/** Query parameters shared by every Managed AD method. */
const commonQueryShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector for the fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier for server-side quota purposes."),
  uploadType: z.string().optional().describe("Legacy upload protocol."),
  upload_protocol: z.string().optional().describe("Upload protocol."),
};

/** JSON request body accepted by the mutating operations. */
const jsonBody = z.record(z.string(), z.unknown()).describe("JSON request body serialized as application/json.");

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
export function createMcpTools(client: ManagedIdentitiesClient): readonly McpTool[] {
  return [
    defineTool({
      name: "domains_check_migration_permission",
      description:
        "CheckMigrationPermission API gets the current state of DomainMigration (managedidentities.projects.locations.global.domains.checkMigrationPermission).",
      method: "POST",
      path: "/v1beta1/{domain}:checkMigrationPermission",
      operationId: "managedidentities.projects.locations.global.domains.checkMigrationPermission",
      inputSchema: z.object({ domain, body: jsonBody.optional(), ...commonQueryShape }).strict(),
      execute: (input) =>
        client.checkMigrationPermission(input.domain, input.body ?? {}, queryOptions(input, ["domain", "body"])),
    }),
    defineTool({
      name: "domains_disable_migration",
      description:
        "Disable Domain Migration (managedidentities.projects.locations.global.domains.disableMigration).",
      method: "POST",
      path: "/v1beta1/{domain}:disableMigration",
      operationId: "managedidentities.projects.locations.global.domains.disableMigration",
      inputSchema: z.object({ domain, body: jsonBody.optional(), ...commonQueryShape }).strict(),
      execute: (input) =>
        client.disableMigration(input.domain, input.body ?? {}, queryOptions(input, ["domain", "body"])),
    }),
    defineTool({
      name: "domains_domain_join_machine",
      description:
        "DomainJoinMachine API joins a Compute Engine VM to the domain (managedidentities.projects.locations.global.domains.domainJoinMachine).",
      method: "POST",
      path: "/v1beta1/{domain}:domainJoinMachine",
      operationId: "managedidentities.projects.locations.global.domains.domainJoinMachine",
      inputSchema: z.object({ domain, body: jsonBody.optional(), ...commonQueryShape }).strict(),
      execute: (input) =>
        client.domainJoinMachine(input.domain, input.body ?? {}, queryOptions(input, ["domain", "body"])),
    }),
    defineTool({
      name: "domains_enable_migration",
      description:
        "Enable Domain Migration (managedidentities.projects.locations.global.domains.enableMigration).",
      method: "POST",
      path: "/v1beta1/{domain}:enableMigration",
      operationId: "managedidentities.projects.locations.global.domains.enableMigration",
      inputSchema: z.object({ domain, body: jsonBody.optional(), ...commonQueryShape }).strict(),
      execute: (input) =>
        client.enableMigration(input.domain, input.body ?? {}, queryOptions(input, ["domain", "body"])),
    }),
    defineTool({
      name: "domains_extend_schema",
      description:
        "Extend Schema for Domain (managedidentities.projects.locations.global.domains.extendSchema).",
      method: "POST",
      path: "/v1beta1/{domain}:extendSchema",
      operationId: "managedidentities.projects.locations.global.domains.extendSchema",
      inputSchema: z.object({ domain, body: jsonBody.optional(), ...commonQueryShape }).strict(),
      execute: (input) =>
        client.extendSchema(input.domain, input.body ?? {}, queryOptions(input, ["domain", "body"])),
    }),
    defineTool({
      name: "peerings_delete",
      description:
        "Deletes identified Peering (managedidentities.projects.locations.global.peerings.delete).",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "managedidentities.projects.locations.global.peerings.delete",
      inputSchema: z.object({ name, ...commonQueryShape }).strict(),
      execute: (input) => client.peeringsDelete(input.name, queryOptions(input, ["name"])),
    }),
    defineTool({
      name: "peerings_get",
      description: "Gets details of a single Peering (managedidentities.projects.locations.global.peerings.get).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "managedidentities.projects.locations.global.peerings.get",
      inputSchema: z.object({ name, filter, pageSize, pageToken, ...commonQueryShape }).strict(),
      execute: (input) => client.peeringsGet(input.name, queryOptions(input, ["name"])),
    }),
    defineTool({
      name: "peerings_patch",
      description:
        "Updates the labels for specified Peering (managedidentities.projects.locations.global.peerings.patch).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "managedidentities.projects.locations.global.peerings.patch",
      inputSchema: z.object({ name, updateMask, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.peeringsPatch(input.name, input.body, queryOptions(input, ["name", "body"])),
    }),
    defineTool({
      name: "domains_get_ldapssettings",
      description:
        "Gets the domain ldaps settings (managedidentities.projects.locations.global.domains.getLdapssettings).",
      method: "GET",
      path: "/v1beta1/{name}/ldapssettings",
      operationId: "managedidentities.projects.locations.global.domains.getLdapssettings",
      inputSchema: z.object({ name, ...commonQueryShape }).strict(),
      execute: (input) => client.getLdapssettings(input.name, queryOptions(input, ["name"])),
    }),
    defineTool({
      name: "domains_update_ldapssettings",
      description:
        "Patches a single ldaps settings (managedidentities.projects.locations.global.domains.updateLdapssettings).",
      method: "PATCH",
      path: "/v1beta1/{name}/ldapssettings",
      operationId: "managedidentities.projects.locations.global.domains.updateLdapssettings",
      inputSchema: z.object({ name, updateMask, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.updateLdapssettings(input.name, input.body, queryOptions(input, ["name", "body"])),
    }),
    defineTool({
      name: "locations_list",
      description:
        "Lists information about the supported locations for this service (managedidentities.projects.locations.list).",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "managedidentities.projects.locations.list",
      inputSchema: z.object({ name, filter, pageSize, pageToken, ...commonQueryShape }).strict(),
      execute: (input) => client.locationsList(input.name, queryOptions(input, ["name"])),
    }),
    defineTool({
      name: "domains_attach_trust",
      description: "Adds an AD trust to a domain (managedidentities.projects.locations.global.domains.attachTrust).",
      method: "POST",
      path: "/v1beta1/{name}:attachTrust",
      operationId: "managedidentities.projects.locations.global.domains.attachTrust",
      inputSchema: z.object({ name, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) => client.attachTrust(input.name, input.body, queryOptions(input, ["name", "body"])),
    }),
    defineTool({
      name: "operations_cancel",
      description:
        "Starts asynchronous cancellation on a long-running operation (managedidentities.projects.locations.global.operations.cancel).",
      method: "POST",
      path: "/v1beta1/{name}:cancel",
      operationId: "managedidentities.projects.locations.global.operations.cancel",
      inputSchema: z.object({ name, body: jsonBody.optional(), ...commonQueryShape }).strict(),
      execute: (input) =>
        client.operationsCancel(input.name, input.body ?? {}, queryOptions(input, ["name", "body"])),
    }),
    defineTool({
      name: "domains_detach_trust",
      description: "Removes an AD trust (managedidentities.projects.locations.global.domains.detachTrust).",
      method: "POST",
      path: "/v1beta1/{name}:detachTrust",
      operationId: "managedidentities.projects.locations.global.domains.detachTrust",
      inputSchema: z.object({ name, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) => client.detachTrust(input.name, input.body, queryOptions(input, ["name", "body"])),
    }),
    defineTool({
      name: "domains_reconfigure_trust",
      description:
        "Updates the DNS conditional forwarder (managedidentities.projects.locations.global.domains.reconfigureTrust).",
      method: "POST",
      path: "/v1beta1/{name}:reconfigureTrust",
      operationId: "managedidentities.projects.locations.global.domains.reconfigureTrust",
      inputSchema: z.object({ name, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.reconfigureTrust(input.name, input.body, queryOptions(input, ["name", "body"])),
    }),
    defineTool({
      name: "domains_reset_admin_password",
      description:
        "Resets a domain administrator password (managedidentities.projects.locations.global.domains.resetAdminPassword).",
      method: "POST",
      path: "/v1beta1/{name}:resetAdminPassword",
      operationId: "managedidentities.projects.locations.global.domains.resetAdminPassword",
      inputSchema: z.object({ name, body: jsonBody.optional(), ...commonQueryShape }).strict(),
      execute: (input) =>
        client.resetAdminPassword(input.name, input.body ?? {}, queryOptions(input, ["name", "body"])),
    }),
    defineTool({
      name: "domains_restore",
      description:
        "RestoreBackup restores the domain mentioned in the RestoreBackupRequest (managedidentities.projects.locations.global.domains.restore).",
      method: "POST",
      path: "/v1beta1/{name}:restore",
      operationId: "managedidentities.projects.locations.global.domains.restore",
      inputSchema: z.object({ name, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) => client.restore(input.name, input.body, queryOptions(input, ["name", "body"])),
    }),
    defineTool({
      name: "domains_validate_trust",
      description:
        "Validates a trust state, that the target domain is reachable and able to accept incoming trust requests (managedidentities.projects.locations.global.domains.validateTrust).",
      method: "POST",
      path: "/v1beta1/{name}:validateTrust",
      operationId: "managedidentities.projects.locations.global.domains.validateTrust",
      inputSchema: z.object({ name, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) => client.validateTrust(input.name, input.body, queryOptions(input, ["name", "body"])),
    }),
    defineTool({
      name: "backups_list",
      description:
        "Lists Backup in a given project (managedidentities.projects.locations.global.domains.backups.list).",
      method: "GET",
      path: "/v1beta1/{parent}/backups",
      operationId: "managedidentities.projects.locations.global.domains.backups.list",
      inputSchema: z.object({ parent, filter, orderBy, pageSize, pageToken, ...commonQueryShape }).strict(),
      execute: (input) => client.backupsList(input.parent, queryOptions(input, ["parent"])),
    }),
    defineTool({
      name: "backups_create",
      description:
        "Creates a Backup for a domain (managedidentities.projects.locations.global.domains.backups.create).",
      method: "POST",
      path: "/v1beta1/{parent}/backups",
      operationId: "managedidentities.projects.locations.global.domains.backups.create",
      inputSchema: z.object({ parent, backupId, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.backupsCreate(input.parent, input.body, queryOptions(input, ["parent", "body"])),
    }),
    defineTool({
      name: "domains_list",
      description:
        "Lists domains in a project (managedidentities.projects.locations.global.domains.list).",
      method: "GET",
      path: "/v1beta1/{parent}/domains",
      operationId: "managedidentities.projects.locations.global.domains.list",
      inputSchema: z.object({ parent, filter, orderBy, pageSize, pageToken, ...commonQueryShape }).strict(),
      execute: (input) => client.domainsList(input.parent, queryOptions(input, ["parent"])),
    }),
    defineTool({
      name: "domains_create",
      description:
        "Creates a Microsoft AD domain (managedidentities.projects.locations.global.domains.create).",
      method: "POST",
      path: "/v1beta1/{parent}/domains",
      operationId: "managedidentities.projects.locations.global.domains.create",
      inputSchema: z.object({ parent, domainName, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.domainsCreate(input.parent, input.body, queryOptions(input, ["parent", "body"])),
    }),
    defineTool({
      name: "peerings_list",
      description:
        "Lists Peerings in a given project (managedidentities.projects.locations.global.peerings.list).",
      method: "GET",
      path: "/v1beta1/{parent}/peerings",
      operationId: "managedidentities.projects.locations.global.peerings.list",
      inputSchema: z.object({ parent, filter, orderBy, pageSize, pageToken, ...commonQueryShape }).strict(),
      execute: (input) => client.peeringsList(input.parent, queryOptions(input, ["parent"])),
    }),
    defineTool({
      name: "peerings_create",
      description:
        "Creates a Peering for Managed AD instance (managedidentities.projects.locations.global.peerings.create).",
      method: "POST",
      path: "/v1beta1/{parent}/peerings",
      operationId: "managedidentities.projects.locations.global.peerings.create",
      inputSchema: z.object({ parent, peeringId, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.peeringsCreate(input.parent, input.body, queryOptions(input, ["parent", "body"])),
    }),
    defineTool({
      name: "sql_integrations_list",
      description:
        "Lists SqlIntegrations in a given domain (managedidentities.projects.locations.global.domains.sqlIntegrations.list).",
      method: "GET",
      path: "/v1beta1/{parent}/sqlIntegrations",
      operationId: "managedidentities.projects.locations.global.domains.sqlIntegrations.list",
      inputSchema: z.object({ parent, filter, orderBy, pageSize, pageToken, ...commonQueryShape }).strict(),
      execute: (input) => client.sqlIntegrationsList(input.parent, queryOptions(input, ["parent"])),
    }),
    defineTool({
      name: "peerings_get_iam_policy",
      description:
        "Gets the access control policy for a resource (managedidentities.projects.locations.global.peerings.getIamPolicy).",
      method: "GET",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "managedidentities.projects.locations.global.peerings.getIamPolicy",
      inputSchema: z
        .object({ resource, "options.requestedPolicyVersion": requestedPolicyVersion, ...commonQueryShape })
        .strict(),
      execute: (input) => client.getIamPolicy(input.resource, queryOptions(input, ["resource"])),
    }),
    defineTool({
      name: "peerings_set_iam_policy",
      description:
        "Sets the access control policy on the specified resource (managedidentities.projects.locations.global.peerings.setIamPolicy).",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "managedidentities.projects.locations.global.peerings.setIamPolicy",
      inputSchema: z.object({ resource, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.setIamPolicy(input.resource, input.body, queryOptions(input, ["resource", "body"])),
    }),
    defineTool({
      name: "peerings_test_iam_permissions",
      description:
        "Returns permissions that a caller has on the specified resource (managedidentities.projects.locations.global.peerings.testIamPermissions).",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "managedidentities.projects.locations.global.peerings.testIamPermissions",
      inputSchema: z.object({ resource, body: jsonBody, ...commonQueryShape }).strict(),
      execute: (input) =>
        client.testIamPermissions(input.resource, input.body, queryOptions(input, ["resource", "body"])),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ManagedIdentitiesClient): McpServer {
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
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ManagedIdentitiesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ManagedIdentitiesClient());

export type { ClientOptions };
