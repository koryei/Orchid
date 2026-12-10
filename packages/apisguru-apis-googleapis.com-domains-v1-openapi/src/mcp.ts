import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the Google Cloud Domains API v1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-domains-v1-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  access_token: z.string().min(1).optional().describe("OAuth access token query parameter"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key overriding the client key"),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Arbitrary quota identity for server-side apps"),
  upload_protocol: z.string().optional().describe("Upload protocol for media (raw, multipart)"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
};

const jsonBody = z.record(z.string(), z.unknown()).optional().describe("JSON request body");

const locationPath = z.string().min(1).describe("Location in the format projects/*/locations/*");
const namePath = z.string().min(1).describe("Resource name, e.g. projects/*/locations/*/registrations/*");
const parentPath = z.string().min(1).describe("Parent in the format projects/*/locations/*");
const registrationPath = z.string().min(1).describe("Registration name in the format projects/*/locations/*/registrations/*");
const resourcePath = z.string().min(1).describe("Resource name for IAM operations");

const paging = {
  pageSize: z.number().int().nonnegative().optional().describe("Maximum number of results to return"),
  pageToken: z.string().optional().describe("Page token from a prior response's next_page_token"),
};

const retrieveImportableDomainsSchema = z.object({ ...commonShape, location: locationPath, ...paging }).strict();

const retrieveRegisterParametersSchema = z
  .object({
    ...commonShape,
    location: locationPath,
    domainName: z.string().min(1).describe("Domain name, Punycode for Unicode names"),
  })
  .strict();

const retrieveTransferParametersSchema = z
  .object({
    ...commonShape,
    location: locationPath,
    domainName: z.string().min(1).describe("Domain name, Punycode for Unicode names"),
  })
  .strict();

const searchDomainsSchema = z
  .object({
    ...commonShape,
    location: locationPath,
    query: z.string().min(1).describe("String used to search for available domain names"),
  })
  .strict();

const deleteRegistrationSchema = z.object({ ...commonShape, name: namePath }).strict();

const getRegistrationSchema = z.object({ ...commonShape, name: namePath }).strict();

const patchRegistrationSchema = z
  .object({
    ...commonShape,
    name: namePath,
    updateMask: z.string().optional().describe("Comma-separated field mask of fields to update"),
    body: jsonBody,
  })
  .strict();

const listLocationsSchema = z
  .object({
    ...commonShape,
    name: namePath,
    filter: z.string().optional().describe("Filter expression, e.g. displayName=tokyo"),
    ...paging,
  })
  .strict();

const listOperationsSchema = z
  .object({
    ...commonShape,
    name: namePath,
    filter: z.string().optional().describe("Standard list filter"),
    ...paging,
  })
  .strict();

const exportRegistrationSchema = z.object({ ...commonShape, name: namePath, body: jsonBody }).strict();

const listRegistrationsSchema = z
  .object({
    ...commonShape,
    parent: parentPath,
    filter: z.string().optional().describe("Filter expression restricting returned registrations"),
    ...paging,
  })
  .strict();

const importRegistrationSchema = z.object({ ...commonShape, parent: parentPath, body: jsonBody }).strict();

const registerDomainSchema = z.object({ ...commonShape, parent: parentPath, body: jsonBody }).strict();

const transferDomainSchema = z.object({ ...commonShape, parent: parentPath, body: jsonBody }).strict();

const configureContactSettingsSchema = z
  .object({ ...commonShape, registration: registrationPath, body: jsonBody })
  .strict();

const configureDnsSettingsSchema = z
  .object({ ...commonShape, registration: registrationPath, body: jsonBody })
  .strict();

const configureManagementSettingsSchema = z
  .object({ ...commonShape, registration: registrationPath, body: jsonBody })
  .strict();

const resetAuthorizationCodeSchema = z
  .object({ ...commonShape, registration: registrationPath, body: jsonBody })
  .strict();

const retrieveAuthorizationCodeSchema = z
  .object({ ...commonShape, registration: registrationPath })
  .strict();

const getIamPolicySchema = z
  .object({
    ...commonShape,
    resource: resourcePath,
    requestedPolicyVersion: z
      .number()
      .int()
      .optional()
      .describe("Maximum policy version used to format the policy (0, 1 or 3)"),
  })
  .strict();

const setIamPolicySchema = z.object({ ...commonShape, resource: resourcePath, body: jsonBody }).strict();

const testIamPermissionsSchema = z.object({ ...commonShape, resource: resourcePath, body: jsonBody }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function commonOf(parsed: Record<string, unknown>): {
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
  xgafv?: "1" | "2";
} {
  return {
    access_token: parsed.access_token as string | undefined,
    alt: parsed.alt as "json" | "media" | "proto" | undefined,
    callback: parsed.callback as string | undefined,
    fields: parsed.fields as string | undefined,
    key: parsed.key as string | undefined,
    oauth_token: parsed.oauth_token as string | undefined,
    prettyPrint: parsed.prettyPrint as boolean | undefined,
    quotaUser: parsed.quotaUser as string | undefined,
    upload_protocol: parsed.upload_protocol as string | undefined,
    uploadType: parsed.uploadType as string | undefined,
    xgafv: parsed.xgafv as "1" | "2" | undefined,
  };
}

function bodyOf(parsed: { body?: JsonObject }): JsonObject | undefined {
  return parsed.body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "retrieve_importable_domains",
      description:
        "Lists domain names from Google Domains that can be imported to Cloud Domains using ImportDomain (GET /v1/{location}/registrations:retrieveImportableDomains).",
      method: "GET",
      path: "/v1/{location}/registrations:retrieveImportableDomains",
      operationId: "domains.projects.locations.registrations.retrieveImportableDomains",
      inputSchema: retrieveImportableDomainsSchema,
      handler: (input) =>
        run(retrieveImportableDomainsSchema, input, async (parsed) =>
          client.retrieveImportableDomains({
            ...commonOf(parsed),
            location: parsed.location,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "retrieve_register_parameters",
      description:
        "Gets parameters needed to register a new domain name, including price and availability (GET /v1/{location}/registrations:retrieveRegisterParameters).",
      method: "GET",
      path: "/v1/{location}/registrations:retrieveRegisterParameters",
      operationId: "domains.projects.locations.registrations.retrieveRegisterParameters",
      inputSchema: retrieveRegisterParametersSchema,
      handler: (input) =>
        run(retrieveRegisterParametersSchema, input, async (parsed) =>
          client.retrieveRegisterParameters({
            ...commonOf(parsed),
            location: parsed.location,
            domainName: parsed.domainName,
          })
        ),
    },
    {
      name: "retrieve_transfer_parameters",
      description:
        "Gets parameters needed to transfer a domain name from another registrar to Cloud Domains (GET /v1/{location}/registrations:retrieveTransferParameters).",
      method: "GET",
      path: "/v1/{location}/registrations:retrieveTransferParameters",
      operationId: "domains.projects.locations.registrations.retrieveTransferParameters",
      inputSchema: retrieveTransferParametersSchema,
      handler: (input) =>
        run(retrieveTransferParametersSchema, input, async (parsed) =>
          client.retrieveTransferParameters({
            ...commonOf(parsed),
            location: parsed.location,
            domainName: parsed.domainName,
          })
        ),
    },
    {
      name: "search_domains",
      description:
        "Searches for available domain names similar to the provided query (GET /v1/{location}/registrations:searchDomains).",
      method: "GET",
      path: "/v1/{location}/registrations:searchDomains",
      operationId: "domains.projects.locations.registrations.searchDomains",
      inputSchema: searchDomainsSchema,
      handler: (input) =>
        run(searchDomainsSchema, input, async (parsed) =>
          client.searchDomains({ ...commonOf(parsed), location: parsed.location, query: parsed.query })
        ),
    },
    {
      name: "delete_registration",
      description: "Deletes a Registration resource (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "domains.projects.locations.registrations.delete",
      inputSchema: deleteRegistrationSchema,
      handler: (input) =>
        run(deleteRegistrationSchema, input, async (parsed) =>
          client.deleteRegistration({ ...commonOf(parsed), name: parsed.name })
        ),
    },
    {
      name: "get_registration",
      description: "Gets the details of a Registration resource (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "domains.projects.locations.registrations.get",
      inputSchema: getRegistrationSchema,
      handler: (input) =>
        run(getRegistrationSchema, input, async (parsed) =>
          client.getRegistration({ ...commonOf(parsed), name: parsed.name })
        ),
    },
    {
      name: "patch_registration",
      description:
        "Updates select fields of a Registration resource, notably labels (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "domains.projects.locations.registrations.patch",
      inputSchema: patchRegistrationSchema,
      handler: (input) =>
        run(patchRegistrationSchema, input, async (parsed) =>
          client.patchRegistration({
            ...commonOf(parsed),
            name: parsed.name,
            updateMask: parsed.updateMask,
            body: bodyOf(parsed),
          })
        ),
    },
    {
      name: "list_locations",
      description: "Lists information about the supported locations for this service (GET /v1/{name}/locations).",
      method: "GET",
      path: "/v1/{name}/locations",
      operationId: "domains.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, async (parsed) =>
          client.listLocations({
            ...commonOf(parsed),
            name: parsed.name,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "list_operations",
      description: "Lists operations that match the specified filter in the request (GET /v1/{name}/operations).",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "domains.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations({
            ...commonOf(parsed),
            name: parsed.name,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "export_registration",
      description:
        "Exports a Registration resource so it is no longer managed by Cloud Domains (POST /v1/{name}:export).",
      method: "POST",
      path: "/v1/{name}:export",
      operationId: "domains.projects.locations.registrations.export",
      inputSchema: exportRegistrationSchema,
      handler: (input) =>
        run(exportRegistrationSchema, input, async (parsed) =>
          client.exportRegistration({ ...commonOf(parsed), name: parsed.name, body: bodyOf(parsed) })
        ),
    },
    {
      name: "list_registrations",
      description: "Lists the Registration resources in a project (GET /v1/{parent}/registrations).",
      method: "GET",
      path: "/v1/{parent}/registrations",
      operationId: "domains.projects.locations.registrations.list",
      inputSchema: listRegistrationsSchema,
      handler: (input) =>
        run(listRegistrationsSchema, input, async (parsed) =>
          client.listRegistrations({
            ...commonOf(parsed),
            parent: parsed.parent,
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
          })
        ),
    },
    {
      name: "import_registration",
      description:
        "Imports a domain name from Google Domains for use in Cloud Domains (POST /v1/{parent}/registrations:import).",
      method: "POST",
      path: "/v1/{parent}/registrations:import",
      operationId: "domains.projects.locations.registrations.import",
      inputSchema: importRegistrationSchema,
      handler: (input) =>
        run(importRegistrationSchema, input, async (parsed) =>
          client.importRegistration({ ...commonOf(parsed), parent: parsed.parent, body: bodyOf(parsed) })
        ),
    },
    {
      name: "register_domain",
      description:
        "Registers a new domain name and creates a corresponding Registration resource (POST /v1/{parent}/registrations:register).",
      method: "POST",
      path: "/v1/{parent}/registrations:register",
      operationId: "domains.projects.locations.registrations.register",
      inputSchema: registerDomainSchema,
      handler: (input) =>
        run(registerDomainSchema, input, async (parsed) =>
          client.registerDomain({ ...commonOf(parsed), parent: parsed.parent, body: bodyOf(parsed) })
        ),
    },
    {
      name: "transfer_domain",
      description:
        "Transfers a domain name from another registrar to Cloud Domains (POST /v1/{parent}/registrations:transfer).",
      method: "POST",
      path: "/v1/{parent}/registrations:transfer",
      operationId: "domains.projects.locations.registrations.transfer",
      inputSchema: transferDomainSchema,
      handler: (input) =>
        run(transferDomainSchema, input, async (parsed) =>
          client.transferDomain({ ...commonOf(parsed), parent: parsed.parent, body: bodyOf(parsed) })
        ),
    },
    {
      name: "configure_contact_settings",
      description:
        "Updates a Registration's contact settings (POST /v1/{registration}:configureContactSettings).",
      method: "POST",
      path: "/v1/{registration}:configureContactSettings",
      operationId: "domains.projects.locations.registrations.configureContactSettings",
      inputSchema: configureContactSettingsSchema,
      handler: (input) =>
        run(configureContactSettingsSchema, input, async (parsed) =>
          client.configureContactSettings({
            ...commonOf(parsed),
            registration: parsed.registration,
            body: bodyOf(parsed),
          })
        ),
    },
    {
      name: "configure_dns_settings",
      description: "Updates a Registration's DNS settings (POST /v1/{registration}:configureDnsSettings).",
      method: "POST",
      path: "/v1/{registration}:configureDnsSettings",
      operationId: "domains.projects.locations.registrations.configureDnsSettings",
      inputSchema: configureDnsSettingsSchema,
      handler: (input) =>
        run(configureDnsSettingsSchema, input, async (parsed) =>
          client.configureDnsSettings({
            ...commonOf(parsed),
            registration: parsed.registration,
            body: bodyOf(parsed),
          })
        ),
    },
    {
      name: "configure_management_settings",
      description:
        "Updates a Registration's management settings (POST /v1/{registration}:configureManagementSettings).",
      method: "POST",
      path: "/v1/{registration}:configureManagementSettings",
      operationId: "domains.projects.locations.registrations.configureManagementSettings",
      inputSchema: configureManagementSettingsSchema,
      handler: (input) =>
        run(configureManagementSettingsSchema, input, async (parsed) =>
          client.configureManagementSettings({
            ...commonOf(parsed),
            registration: parsed.registration,
            body: bodyOf(parsed),
          })
        ),
    },
    {
      name: "reset_authorization_code",
      description:
        "Resets the authorization code of the Registration to a new random string (POST /v1/{registration}:resetAuthorizationCode).",
      method: "POST",
      path: "/v1/{registration}:resetAuthorizationCode",
      operationId: "domains.projects.locations.registrations.resetAuthorizationCode",
      inputSchema: resetAuthorizationCodeSchema,
      handler: (input) =>
        run(resetAuthorizationCodeSchema, input, async (parsed) =>
          client.resetAuthorizationCode({
            ...commonOf(parsed),
            registration: parsed.registration,
            body: bodyOf(parsed),
          })
        ),
    },
    {
      name: "retrieve_authorization_code",
      description:
        "Gets the authorization code of the Registration for transferring the domain (GET /v1/{registration}:retrieveAuthorizationCode).",
      method: "GET",
      path: "/v1/{registration}:retrieveAuthorizationCode",
      operationId: "domains.projects.locations.registrations.retrieveAuthorizationCode",
      inputSchema: retrieveAuthorizationCodeSchema,
      handler: (input) =>
        run(retrieveAuthorizationCodeSchema, input, async (parsed) =>
          client.retrieveAuthorizationCode({ ...commonOf(parsed), registration: parsed.registration })
        ),
    },
    {
      name: "get_iam_policy",
      description:
        "Gets the access control policy for a resource (GET /v1/{resource}:getIamPolicy).",
      method: "GET",
      path: "/v1/{resource}:getIamPolicy",
      operationId: "domains.projects.locations.registrations.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, async (parsed) =>
          client.getIamPolicy({
            ...commonOf(parsed),
            resource: parsed.resource,
            requestedPolicyVersion: parsed.requestedPolicyVersion,
          })
        ),
    },
    {
      name: "set_iam_policy",
      description: "Sets the access control policy on the specified resource (POST /v1/{resource}:setIamPolicy).",
      method: "POST",
      path: "/v1/{resource}:setIamPolicy",
      operationId: "domains.projects.locations.registrations.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) =>
        run(setIamPolicySchema, input, async (parsed) =>
          client.setIamPolicy({ ...commonOf(parsed), resource: parsed.resource, body: bodyOf(parsed) })
        ),
    },
    {
      name: "test_iam_permissions",
      description:
        "Returns permissions that a caller has on the specified resource (POST /v1/{resource}:testIamPermissions).",
      method: "POST",
      path: "/v1/{resource}:testIamPermissions",
      operationId: "domains.projects.locations.registrations.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, async (parsed) =>
          client.testIamPermissions({ ...commonOf(parsed), resource: parsed.resource, body: bodyOf(parsed) })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
