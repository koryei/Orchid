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

/** Semantic MCP server exposing every operation of the Cloud Domains API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-domains-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const locationParam = z
  .string()
  .min(1)
  .describe("Required. The location in the format projects/*/locations/*.");
const nameParam = z.string().min(1).describe("Required. Resource name of the target resource.");
const parentParam = z
  .string()
  .min(1)
  .describe("Required. The parent resource, in the format projects/*/locations/*.");
const registrationParam = z.string().min(1).describe("Required. Name of the Registration resource.");
const resourceParam = z.string().min(1).describe("Required. The resource for the IAM policy request.");
const pageSize = z.number().int().min(1).optional().describe("Maximum number of results to return.");
const pageToken = z.string().min(1).optional().describe("Token identifying a page of results.");

const jsonObject = z.record(z.unknown()).describe("Arbitrary JSON request body.");
const stringMap = z.record(z.string()).describe("String key/value map.");

const registrationSchema = z
  .object({
    name: z.string().optional(),
    domainName: z.string().optional(),
    labels: stringMap.optional(),
    contactSettings: jsonObject.optional(),
    dnsSettings: jsonObject.optional(),
    managementSettings: jsonObject.optional(),
  })
  .strict()
  .describe("A Cloud Domains Registration resource.");

const moneySchema = z
  .object({
    currencyCode: z.string().optional(),
    units: z.string().optional(),
    nanos: z.number().int().optional(),
  })
  .strict()
  .describe("An amount of money with a currency type.");

const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional(),
  access_token: z.string().optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().optional(),
  fields: z.string().optional(),
  key: z.string().optional(),
  oauth_token: z.string().optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().optional(),
  upload_protocol: z.string().optional(),
  uploadType: z.string().optional(),
};

const importableDomainsSchema = z
  .object({ location: locationParam, pageSize, pageToken, ...commonQuery })
  .strict();

const retrieveRegisterParametersSchema = z
  .object({
    location: locationParam,
    domainName: z.string().min(1).optional().describe("Required. The domain name in Punycode format."),
    ...commonQuery,
  })
  .strict();

const retrieveTransferParametersSchema = z
  .object({
    location: locationParam,
    domainName: z.string().min(1).optional().describe("Required. The domain name in Punycode format."),
    ...commonQuery,
  })
  .strict();

const searchDomainsSchema = z
  .object({
    location: locationParam,
    query: z.string().min(1).optional().describe("Required. String used to search for available domain names."),
    ...commonQuery,
  })
  .strict();

const nameOnlySchema = z.object({ name: nameParam, ...commonQuery }).strict();

const nameAndBodySchema = z
  .object({ name: nameParam, body: jsonObject.optional(), ...commonQuery })
  .strict();

const patchSchema = z
  .object({
    name: nameParam,
    body: registrationSchema,
    updateMask: z.string().optional().describe("Required. Field mask of the fields to update."),
    ...commonQuery,
  })
  .strict();

const listLocationsSchema = z
  .object({
    name: nameParam.describe("The resource that owns the locations collection, if applicable."),
    filter: z.string().optional(),
    pageSize,
    pageToken,
    ...commonQuery,
  })
  .strict();

const listOperationsSchema = z
  .object({
    name: nameParam.describe("The name of the operation's parent resource."),
    filter: z.string().optional(),
    pageSize,
    pageToken,
    ...commonQuery,
  })
  .strict();

const listRegistrationsSchema = z
  .object({
    parent: parentParam,
    filter: z.string().optional(),
    pageSize,
    pageToken,
    ...commonQuery,
  })
  .strict();

const importSchema = z
  .object({
    parent: parentParam,
    body: z
      .object({ domainName: z.string().optional(), labels: stringMap.optional() })
      .strict()
      .describe("ImportDomainRequest"),
    ...commonQuery,
  })
  .strict();

const registerSchema = z
  .object({
    parent: parentParam,
    body: z
      .object({
        registration: registrationSchema.optional(),
        domainNotices: z.array(z.string()).optional(),
        contactNotices: z.array(z.string()).optional(),
        yearlyPrice: moneySchema.optional(),
        validateOnly: z.boolean().optional(),
      })
      .strict()
      .describe("RegisterDomainRequest"),
    ...commonQuery,
  })
  .strict();

const transferSchema = z
  .object({
    parent: parentParam,
    body: z
      .object({
        registration: registrationSchema.optional(),
        authorizationCode: z.object({ code: z.string().optional() }).strict().optional(),
        contactNotices: z.array(z.string()).optional(),
        yearlyPrice: moneySchema.optional(),
        validateOnly: z.boolean().optional(),
      })
      .strict()
      .describe("TransferDomainRequest"),
    ...commonQuery,
  })
  .strict();

const configureContactSchema = z
  .object({
    registration: registrationParam,
    body: z
      .object({
        contactSettings: jsonObject.optional(),
        updateMask: z.string().optional(),
        contactNotices: z.array(z.string()).optional(),
        validateOnly: z.boolean().optional(),
      })
      .strict(),
    ...commonQuery,
  })
  .strict();

const configureDnsSchema = z
  .object({
    registration: registrationParam,
    body: z
      .object({
        dnsSettings: jsonObject.optional(),
        updateMask: z.string().optional(),
        validateOnly: z.boolean().optional(),
      })
      .strict(),
    ...commonQuery,
  })
  .strict();

const configureManagementSchema = z
  .object({
    registration: registrationParam,
    body: z
      .object({
        managementSettings: jsonObject.optional(),
        updateMask: z.string().optional(),
      })
      .strict(),
    ...commonQuery,
  })
  .strict();

const registrationBodySchema = z
  .object({ registration: registrationParam, body: jsonObject.optional(), ...commonQuery })
  .strict();

const getIamPolicySchema = z
  .object({
    resource: resourceParam,
    "options.requestedPolicyVersion": z.number().int().optional(),
    ...commonQuery,
  })
  .strict();

const setIamPolicySchema = z
  .object({
    resource: resourceParam,
    body: z
      .object({
        policy: z
          .object({
            version: z.number().int().optional(),
            bindings: z.array(jsonObject).optional(),
            etag: z.string().optional(),
            auditConfigs: z.array(jsonObject).optional(),
          })
          .strict()
          .optional(),
        updateMask: z.string().optional(),
      })
      .strict(),
    ...commonQuery,
  })
  .strict();

const testIamPermissionsSchema = z
  .object({
    resource: resourceParam,
    body: z.object({ permissions: z.array(z.string()).optional() }).strict(),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

type Common = z.infer<z.ZodObject<typeof commonQuery>>;

function pickCommon(input: Common): Record<string, string | number | boolean | undefined> {
  const out: Record<string, string | number | boolean | undefined> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      out[key] = value as string | number | boolean;
    }
  }
  return out;
}

function omitKeys(input: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (!keys.includes(key) && value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "retrieve_importable_domains",
      description:
        "Lists domain names from Google Domains that can be imported to Cloud Domains (deprecated).",
      method: "GET",
      path: "/v1beta1/{location}/registrations:retrieveImportableDomains",
      operationId: "domains.projects.locations.registrations.retrieveImportableDomains",
      inputSchema: importableDomainsSchema,
      handler: (input) =>
        run(importableDomainsSchema, input, (p) =>
          client.retrieveImportableDomains(
            p.location,
            { pageSize: p.pageSize, pageToken: p.pageToken, ...pickCommon(p) },
          )
        ),
    },
    {
      name: "retrieve_register_parameters",
      description: "Gets parameters needed to register a new domain name, including price and availability.",
      method: "GET",
      path: "/v1beta1/{location}/registrations:retrieveRegisterParameters",
      operationId: "domains.projects.locations.registrations.retrieveRegisterParameters",
      inputSchema: retrieveRegisterParametersSchema,
      handler: (input) =>
        run(retrieveRegisterParametersSchema, input, (p) =>
          client.retrieveRegisterParameters(p.location, { domainName: p.domainName, ...pickCommon(p) })
        ),
    },
    {
      name: "retrieve_transfer_parameters",
      description: "Gets parameters needed to transfer a domain name from another registrar (deprecated).",
      method: "GET",
      path: "/v1beta1/{location}/registrations:retrieveTransferParameters",
      operationId: "domains.projects.locations.registrations.retrieveTransferParameters",
      inputSchema: retrieveTransferParametersSchema,
      handler: (input) =>
        run(retrieveTransferParametersSchema, input, (p) =>
          client.retrieveTransferParameters(p.location, { domainName: p.domainName, ...pickCommon(p) })
        ),
    },
    {
      name: "search_domains",
      description: "Searches for available domain names similar to the provided query.",
      method: "GET",
      path: "/v1beta1/{location}/registrations:searchDomains",
      operationId: "domains.projects.locations.registrations.searchDomains",
      inputSchema: searchDomainsSchema,
      handler: (input) =>
        run(searchDomainsSchema, input, (p) =>
          client.searchDomains(p.location, { query: p.query, ...pickCommon(p) })
        ),
    },
    {
      name: "delete_registration",
      description: "Deletes a Registration resource.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "domains.projects.locations.registrations.delete",
      inputSchema: nameOnlySchema,
      handler: (input) =>
        run(nameOnlySchema, input, (p) =>
          client.deleteRegistration(p.name, { signal: undefined })
        ),
    },
    {
      name: "get_registration",
      description: "Gets the details of a Registration resource.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "domains.projects.locations.registrations.get",
      inputSchema: nameOnlySchema,
      handler: (input) => run(nameOnlySchema, input, (p) => client.getRegistration(p.name)),
    },
    {
      name: "patch_registration",
      description: "Updates select fields of a Registration resource, notably labels.",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "domains.projects.locations.registrations.patch",
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, (p) =>
          client.patchRegistration(p.name, p.body, { updateMask: p.updateMask, ...pickCommon(p) })
        ),
    },
    {
      name: "list_locations",
      description: "Lists information about the supported locations for this service.",
      method: "GET",
      path: "/v1beta1/{name}/locations",
      operationId: "domains.projects.locations.list",
      inputSchema: listLocationsSchema,
      handler: (input) =>
        run(listLocationsSchema, input, (p) =>
          client.listLocations(p.name, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            ...pickCommon(p),
          })
        ),
    },
    {
      name: "list_operations",
      description: "Lists operations that match the specified filter in the request.",
      method: "GET",
      path: "/v1beta1/{name}/operations",
      operationId: "domains.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, (p) =>
          client.listOperations(p.name, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            ...pickCommon(p),
          })
        ),
    },
    {
      name: "export_registration",
      description: "Exports a Registration resource so it is no longer managed by Cloud Domains.",
      method: "POST",
      path: "/v1beta1/{name}:export",
      operationId: "domains.projects.locations.registrations.export",
      inputSchema: nameAndBodySchema,
      handler: (input) =>
        run(nameAndBodySchema, input, (p) => client.exportRegistration(p.name, p.body ?? {})),
    },
    {
      name: "list_registrations",
      description: "Lists the Registration resources in a project.",
      method: "GET",
      path: "/v1beta1/{parent}/registrations",
      operationId: "domains.projects.locations.registrations.list",
      inputSchema: listRegistrationsSchema,
      handler: (input) =>
        run(listRegistrationsSchema, input, (p) =>
          client.listRegistrations(p.parent, {
            filter: p.filter,
            pageSize: p.pageSize,
            pageToken: p.pageToken,
            ...pickCommon(p),
          })
        ),
    },
    {
      name: "import_registration",
      description: "Imports a domain name from Google Domains for use in Cloud Domains (deprecated).",
      method: "POST",
      path: "/v1beta1/{parent}/registrations:import",
      operationId: "domains.projects.locations.registrations.import",
      inputSchema: importSchema,
      handler: (input) => run(importSchema, input, (p) => client.importRegistration(p.parent, p.body)),
    },
    {
      name: "register_domain",
      description: "Registers a new domain name and creates a corresponding Registration resource.",
      method: "POST",
      path: "/v1beta1/{parent}/registrations:register",
      operationId: "domains.projects.locations.registrations.register",
      inputSchema: registerSchema,
      handler: (input) => run(registerSchema, input, (p) => client.registerDomain(p.parent, p.body)),
    },
    {
      name: "transfer_domain",
      description: "Transfers a domain name from another registrar to Cloud Domains (deprecated).",
      method: "POST",
      path: "/v1beta1/{parent}/registrations:transfer",
      operationId: "domains.projects.locations.registrations.transfer",
      inputSchema: transferSchema,
      handler: (input) => run(transferSchema, input, (p) => client.transferDomain(p.parent, p.body)),
    },
    {
      name: "configure_contact_settings",
      description: "Updates a Registration's contact settings.",
      method: "POST",
      path: "/v1beta1/{registration}:configureContactSettings",
      operationId: "domains.projects.locations.registrations.configureContactSettings",
      inputSchema: configureContactSchema,
      handler: (input) =>
        run(configureContactSchema, input, (p) => client.configureContactSettings(p.registration, p.body)),
    },
    {
      name: "configure_dns_settings",
      description: "Updates a Registration's DNS settings.",
      method: "POST",
      path: "/v1beta1/{registration}:configureDnsSettings",
      operationId: "domains.projects.locations.registrations.configureDnsSettings",
      inputSchema: configureDnsSchema,
      handler: (input) =>
        run(configureDnsSchema, input, (p) => client.configureDnsSettings(p.registration, p.body)),
    },
    {
      name: "configure_management_settings",
      description: "Updates a Registration's management settings.",
      method: "POST",
      path: "/v1beta1/{registration}:configureManagementSettings",
      operationId: "domains.projects.locations.registrations.configureManagementSettings",
      inputSchema: configureManagementSchema,
      handler: (input) =>
        run(configureManagementSchema, input, (p) =>
          client.configureManagementSettings(p.registration, p.body)
        ),
    },
    {
      name: "reset_authorization_code",
      description: "Resets the authorization code of the Registration to a new random string.",
      method: "POST",
      path: "/v1beta1/{registration}:resetAuthorizationCode",
      operationId: "domains.projects.locations.registrations.resetAuthorizationCode",
      inputSchema: registrationBodySchema,
      handler: (input) =>
        run(registrationBodySchema, input, (p) => client.resetAuthorizationCode(p.registration, p.body ?? {})),
    },
    {
      name: "retrieve_authorization_code",
      description: "Gets the authorization code of a Registration for transferring the domain.",
      method: "GET",
      path: "/v1beta1/{registration}:retrieveAuthorizationCode",
      operationId: "domains.projects.locations.registrations.retrieveAuthorizationCode",
      inputSchema: z.object({ registration: registrationParam, ...commonQuery }).strict(),
      handler: (input) =>
        run(z.object({ registration: registrationParam, ...commonQuery }).strict(), input, (p) =>
          client.retrieveAuthorizationCode(p.registration)
        ),
    },
    {
      name: "get_iam_policy",
      description: "Gets the access control policy for a resource.",
      method: "GET",
      path: "/v1beta1/{resource}:getIamPolicy",
      operationId: "domains.projects.locations.registrations.getIamPolicy",
      inputSchema: getIamPolicySchema,
      handler: (input) =>
        run(getIamPolicySchema, input, (p) =>
          client.getIamPolicy(p.resource, {
            "options.requestedPolicyVersion": p["options.requestedPolicyVersion"],
            ...pickCommon(omitKeys(p, ["resource", "options.requestedPolicyVersion"])),
          })
        ),
    },
    {
      name: "set_iam_policy",
      description: "Sets the access control policy on the specified resource.",
      method: "POST",
      path: "/v1beta1/{resource}:setIamPolicy",
      operationId: "domains.projects.locations.registrations.setIamPolicy",
      inputSchema: setIamPolicySchema,
      handler: (input) => run(setIamPolicySchema, input, (p) => client.setIamPolicy(p.resource, p.body)),
    },
    {
      name: "test_iam_permissions",
      description: "Returns permissions that a caller has on the specified resource.",
      method: "POST",
      path: "/v1beta1/{resource}:testIamPermissions",
      operationId: "domains.projects.locations.registrations.testIamPermissions",
      inputSchema: testIamPermissionsSchema,
      handler: (input) =>
        run(testIamPermissionsSchema, input, (p) => client.testIamPermissions(p.resource, p.body)),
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
