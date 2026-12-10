import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AuthorizationCode,
  type ClientOptions,
  type JsonObject,
  type Operation,
  type Policy,
  type Registration,
  type TestIamPermissionsResponse,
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

/** Semantic MCP server exposing every operation of the Cloud Domains API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-domains-v1alpha2-openapi";
const SERVER_VERSION = "0.0.1";

const jsonBody = z.record(z.unknown()).optional();

const common = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return response with indentations and line breaks"),
  quotaUser: z.string().min(1).optional().describe("Quota identity string"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const nameArg = {
  name: z.string().min(1).describe("Resource name in projects/*/locations/*/registrations/* format"),
};

const registrationArg = {
  registration: z
    .string()
    .min(1)
    .describe("Required. Registration name in projects/*/locations/*/registrations/* format"),
};

const locationArg = {
  location: z.string().min(1).describe("Required. The location in projects/*/locations/* format"),
};

const parentArg = {
  parent: z.string().min(1).describe("Required. Parent resource in projects/*/locations/* format"),
};

const resourceArg = {
  resource: z.string().min(1).describe("REQUIRED: The resource the IAM request applies to"),
};

const schemas = {
  retrieveImportableDomains: z
    .object({
      ...locationArg,
      pageSize: z.number().int().optional().describe("Maximum number of results to return"),
      pageToken: z.string().optional().describe("Next page token from a prior response"),
      ...common,
    })
    .strict(),
  retrieveRegisterParameters: z
    .object({
      ...locationArg,
      domainName: z.string().optional().describe("Required. The domain name in Punycode format"),
      ...common,
    })
    .strict(),
  retrieveTransferParameters: z
    .object({
      ...locationArg,
      domainName: z.string().optional().describe("Required. The domain name in Punycode format"),
      ...common,
    })
    .strict(),
  searchDomains: z
    .object({
      ...locationArg,
      query: z.string().optional().describe("Required. String used to search for available domain names"),
      ...common,
    })
    .strict(),
  deleteRegistration: z.object({ ...nameArg, ...common }).strict(),
  getRegistration: z.object({ ...nameArg, ...common }).strict(),
  patchRegistration: z
    .object({
      ...nameArg,
      updateMask: z.string().optional().describe("Required. Comma-separated field mask describing fields to update"),
      body: jsonBody.describe("Registration fields to patch"),
      ...common,
    })
    .strict(),
  listLocations: z
    .object({
      ...nameArg,
      filter: z.string().optional().describe("Filter to narrow down results"),
      pageSize: z.number().int().optional().describe("Maximum number of results to return"),
      pageToken: z.string().optional().describe("Page token from the previous response"),
      ...common,
    })
    .strict(),
  listOperations: z
    .object({
      ...nameArg,
      filter: z.string().optional().describe("The standard list filter"),
      pageSize: z.number().int().optional().describe("The standard list page size"),
      pageToken: z.string().optional().describe("The standard list page token"),
      ...common,
    })
    .strict(),
  exportRegistration: z.object({ ...nameArg, body: jsonBody, ...common }).strict(),
  listRegistrations: z
    .object({
      ...parentArg,
      filter: z.string().optional().describe("Filter expression restricting returned registrations"),
      pageSize: z.number().int().optional().describe("Maximum number of results to return"),
      pageToken: z.string().optional().describe("Next page token from a prior response"),
      ...common,
    })
    .strict(),
  importRegistration: z.object({ ...parentArg, body: jsonBody.describe("ImportDomainRequest payload"), ...common }).strict(),
  registerDomain: z.object({ ...parentArg, body: jsonBody.describe("RegisterDomainRequest payload"), ...common }).strict(),
  transferDomain: z.object({ ...parentArg, body: jsonBody.describe("TransferDomainRequest payload"), ...common }).strict(),
  configureContactSettings: z
    .object({ ...registrationArg, body: jsonBody.describe("ConfigureContactSettingsRequest payload"), ...common })
    .strict(),
  configureDnsSettings: z
    .object({ ...registrationArg, body: jsonBody.describe("ConfigureDnsSettingsRequest payload"), ...common })
    .strict(),
  configureManagementSettings: z
    .object({ ...registrationArg, body: jsonBody.describe("ConfigureManagementSettingsRequest payload"), ...common })
    .strict(),
  resetAuthorizationCode: z
    .object({ ...registrationArg, body: jsonBody.describe("ResetAuthorizationCodeRequest payload"), ...common })
    .strict(),
  retrieveAuthorizationCode: z.object({ ...registrationArg, ...common }).strict(),
  getIamPolicy: z
    .object({
      ...resourceArg,
      requestedPolicyVersion: z.number().int().optional().describe("Maximum policy version to format the policy"),
      ...common,
    })
    .strict(),
  setIamPolicy: z.object({ ...resourceArg, body: jsonBody.describe("SetIamPolicyRequest payload"), ...common }).strict(),
  testIamPermissions: z
    .object({ ...resourceArg, body: jsonBody.describe("TestIamPermissionsRequest payload"), ...common })
    .strict(),
};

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "registrations_retrieve_importable_domains",
      description:
        "Lists domain names from Google Domains that can be imported to Cloud Domains using ImportDomain (deprecated).",
      method: "GET",
      path: "/v1alpha2/{location}/registrations:retrieveImportableDomains",
      operationId: "domains.projects.locations.registrations.retrieveImportableDomains",
      inputSchema: schemas.retrieveImportableDomains,
      handler: (input) =>
        run(schemas.retrieveImportableDomains, input, (p): Promise<JsonObject> => client.retrieveImportableDomains(p)),
    },
    {
      name: "registrations_retrieve_register_parameters",
      description: "Gets parameters needed to register a new domain name, including price and availability.",
      method: "GET",
      path: "/v1alpha2/{location}/registrations:retrieveRegisterParameters",
      operationId: "domains.projects.locations.registrations.retrieveRegisterParameters",
      inputSchema: schemas.retrieveRegisterParameters,
      handler: (input) =>
        run(schemas.retrieveRegisterParameters, input, (p): Promise<JsonObject> => client.retrieveRegisterParameters(p)),
    },
    {
      name: "registrations_retrieve_transfer_parameters",
      description: "Gets parameters needed to transfer a domain from another registrar to Cloud Domains (deprecated).",
      method: "GET",
      path: "/v1alpha2/{location}/registrations:retrieveTransferParameters",
      operationId: "domains.projects.locations.registrations.retrieveTransferParameters",
      inputSchema: schemas.retrieveTransferParameters,
      handler: (input) =>
        run(schemas.retrieveTransferParameters, input, (p): Promise<JsonObject> => client.retrieveTransferParameters(p)),
    },
    {
      name: "registrations_search_domains",
      description: "Searches for available domain names similar to the provided query.",
      method: "GET",
      path: "/v1alpha2/{location}/registrations:searchDomains",
      operationId: "domains.projects.locations.registrations.searchDomains",
      inputSchema: schemas.searchDomains,
      handler: (input) => run(schemas.searchDomains, input, (p): Promise<JsonObject> => client.searchDomains(p)),
    },
    {
      name: "registrations_delete",
      description: "Deletes a Registration resource.",
      method: "DELETE",
      path: "/v1alpha2/{name}",
      operationId: "domains.projects.locations.registrations.delete",
      inputSchema: schemas.deleteRegistration,
      handler: (input) =>
        run(schemas.deleteRegistration, input, (p): Promise<Operation> => client.deleteRegistration(p)),
    },
    {
      name: "registrations_get",
      description: "Gets the details of a Registration resource.",
      method: "GET",
      path: "/v1alpha2/{name}",
      operationId: "domains.projects.locations.registrations.get",
      inputSchema: schemas.getRegistration,
      handler: (input) => run(schemas.getRegistration, input, (p): Promise<Registration> => client.getRegistration(p)),
    },
    {
      name: "registrations_patch",
      description: "Updates select fields of a Registration resource, notably labels.",
      method: "PATCH",
      path: "/v1alpha2/{name}",
      operationId: "domains.projects.locations.registrations.patch",
      inputSchema: schemas.patchRegistration,
      handler: (input) =>
        run(schemas.patchRegistration, input, (p): Promise<Operation> => client.patchRegistration(p)),
    },
    {
      name: "locations_list",
      description: "Lists information about the supported locations for this service.",
      method: "GET",
      path: "/v1alpha2/{name}/locations",
      operationId: "domains.projects.locations.list",
      inputSchema: schemas.listLocations,
      handler: (input) => run(schemas.listLocations, input, (p): Promise<JsonObject> => client.listLocations(p)),
    },
    {
      name: "operations_list",
      description: "Lists operations that match the specified filter in the request.",
      method: "GET",
      path: "/v1alpha2/{name}/operations",
      operationId: "domains.projects.locations.operations.list",
      inputSchema: schemas.listOperations,
      handler: (input) => run(schemas.listOperations, input, (p): Promise<JsonObject> => client.listOperations(p)),
    },
    {
      name: "registrations_export",
      description: "Exports a Registration resource so it is no longer managed by Cloud Domains (deprecated).",
      method: "POST",
      path: "/v1alpha2/{name}:export",
      operationId: "domains.projects.locations.registrations.export",
      inputSchema: schemas.exportRegistration,
      handler: (input) =>
        run(schemas.exportRegistration, input, (p): Promise<Operation> => client.exportRegistration(p)),
    },
    {
      name: "registrations_list",
      description: "Lists the Registration resources in a project.",
      method: "GET",
      path: "/v1alpha2/{parent}/registrations",
      operationId: "domains.projects.locations.registrations.list",
      inputSchema: schemas.listRegistrations,
      handler: (input) =>
        run(schemas.listRegistrations, input, (p): Promise<JsonObject> => client.listRegistrations(p)),
    },
    {
      name: "registrations_import",
      description: "Imports a domain name from Google Domains for use in Cloud Domains (deprecated).",
      method: "POST",
      path: "/v1alpha2/{parent}/registrations:import",
      operationId: "domains.projects.locations.registrations.import",
      inputSchema: schemas.importRegistration,
      handler: (input) =>
        run(schemas.importRegistration, input, (p): Promise<Operation> => client.importRegistration(p)),
    },
    {
      name: "registrations_register",
      description: "Registers a new domain name and creates a corresponding Registration resource.",
      method: "POST",
      path: "/v1alpha2/{parent}/registrations:register",
      operationId: "domains.projects.locations.registrations.register",
      inputSchema: schemas.registerDomain,
      handler: (input) => run(schemas.registerDomain, input, (p): Promise<Operation> => client.registerDomain(p)),
    },
    {
      name: "registrations_transfer",
      description: "Transfers a domain name from another registrar to Cloud Domains (deprecated).",
      method: "POST",
      path: "/v1alpha2/{parent}/registrations:transfer",
      operationId: "domains.projects.locations.registrations.transfer",
      inputSchema: schemas.transferDomain,
      handler: (input) => run(schemas.transferDomain, input, (p): Promise<Operation> => client.transferDomain(p)),
    },
    {
      name: "registrations_configure_contact_settings",
      description: "Updates a Registration's contact settings.",
      method: "POST",
      path: "/v1alpha2/{registration}:configureContactSettings",
      operationId: "domains.projects.locations.registrations.configureContactSettings",
      inputSchema: schemas.configureContactSettings,
      handler: (input) =>
        run(schemas.configureContactSettings, input, (p): Promise<Operation> => client.configureContactSettings(p)),
    },
    {
      name: "registrations_configure_dns_settings",
      description: "Updates a Registration's DNS settings.",
      method: "POST",
      path: "/v1alpha2/{registration}:configureDnsSettings",
      operationId: "domains.projects.locations.registrations.configureDnsSettings",
      inputSchema: schemas.configureDnsSettings,
      handler: (input) =>
        run(schemas.configureDnsSettings, input, (p): Promise<Operation> => client.configureDnsSettings(p)),
    },
    {
      name: "registrations_configure_management_settings",
      description: "Updates a Registration's management settings.",
      method: "POST",
      path: "/v1alpha2/{registration}:configureManagementSettings",
      operationId: "domains.projects.locations.registrations.configureManagementSettings",
      inputSchema: schemas.configureManagementSettings,
      handler: (input) =>
        run(
          schemas.configureManagementSettings,
          input,
          (p): Promise<Operation> => client.configureManagementSettings(p)
        ),
    },
    {
      name: "registrations_reset_authorization_code",
      description: "Resets the authorization code of the Registration to a new random string.",
      method: "POST",
      path: "/v1alpha2/{registration}:resetAuthorizationCode",
      operationId: "domains.projects.locations.registrations.resetAuthorizationCode",
      inputSchema: schemas.resetAuthorizationCode,
      handler: (input) =>
        run(schemas.resetAuthorizationCode, input, (p): Promise<AuthorizationCode> => client.resetAuthorizationCode(p)),
    },
    {
      name: "registrations_retrieve_authorization_code",
      description: "Gets the authorization code of the Registration for transferring to another registrar.",
      method: "GET",
      path: "/v1alpha2/{registration}:retrieveAuthorizationCode",
      operationId: "domains.projects.locations.registrations.retrieveAuthorizationCode",
      inputSchema: schemas.retrieveAuthorizationCode,
      handler: (input) =>
        run(
          schemas.retrieveAuthorizationCode,
          input,
          (p): Promise<AuthorizationCode> => client.retrieveAuthorizationCode(p)
        ),
    },
    {
      name: "registrations_get_iam_policy",
      description: "Gets the access control policy for a resource.",
      method: "GET",
      path: "/v1alpha2/{resource}:getIamPolicy",
      operationId: "domains.projects.locations.registrations.getIamPolicy",
      inputSchema: schemas.getIamPolicy,
      handler: (input) => run(schemas.getIamPolicy, input, (p): Promise<Policy> => client.getIamPolicy(p)),
    },
    {
      name: "registrations_set_iam_policy",
      description: "Sets the access control policy on the specified resource.",
      method: "POST",
      path: "/v1alpha2/{resource}:setIamPolicy",
      operationId: "domains.projects.locations.registrations.setIamPolicy",
      inputSchema: schemas.setIamPolicy,
      handler: (input) => run(schemas.setIamPolicy, input, (p): Promise<Policy> => client.setIamPolicy(p)),
    },
    {
      name: "registrations_test_iam_permissions",
      description: "Returns permissions that a caller has on the specified resource.",
      method: "POST",
      path: "/v1alpha2/{resource}:testIamPermissions",
      operationId: "domains.projects.locations.registrations.testIamPermissions",
      inputSchema: schemas.testIamPermissions,
      handler: (input) =>
        run(
          schemas.testIamPermissions,
          input,
          (p): Promise<TestIamPermissionsResponse> => client.testIamPermissions(p)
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
