import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type GlobalParams } from "./client";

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

/** Semantic MCP server exposing every operation of the App Engine Admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-appengine-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Query parameters shared by every App Engine operation. */
interface GlobalInput {
  dollarXgafv?: string;
  accessToken?: string;
  alt?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

const globalShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentations"),
  quotaUser: z.string().min(1).optional().describe("Quota user identifier"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol (media, multipart)"),
};

const bodySchema = z.record(z.unknown()).optional().describe("JSON request body");
const pageSizeSchema = z.number().int().min(0).optional().describe("Maximum results per page");
const pageTokenSchema = z.string().min(1).optional().describe("Continuation token for the next page");
const updateMaskSchema = z.string().min(1).optional().describe("Standard field mask of fields to update");

const appsIdSchema = z.string().min(1).describe("Part of `name`: the App Engine application id, e.g. myapp");
const servicesIdSchema = z.string().min(1).describe("Part of `name`: the service id, e.g. default");
const versionsIdSchema = z.string().min(1).describe("Part of `name`: the version id, e.g. v1");
const instancesIdSchema = z.string().min(1).describe("Part of `name`: the instance id, e.g. instance-1");

function toGlobal(input: GlobalInput): GlobalParams {
  return {
    dollarXgafv: input.dollarXgafv,
    accessToken: input.accessToken,
    alt: input.alt,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauthToken: input.oauthToken,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    uploadProtocol: input.uploadProtocol,
    uploadType: input.uploadType,
  };
}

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

function defineTool<S extends z.ZodObject<z.ZodRawShape>>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: S;
  execute: (input: z.infer<S>) => Promise<unknown>;
}): McpTool {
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool({
      name: "appengine_apps_create",
      description: "Creates an App Engine application for a Google Cloud project (POST /v1/apps).",
      method: "POST",
      path: "/v1/apps",
      operationId: "appengine.apps.create",
      inputSchema: z.object({ ...globalShape, body: bodySchema }).strict(),
      execute: (input) => client.appsCreate(input.body, toGlobal(input)),
    }),
    defineTool({
      name: "appengine_apps_get",
      description: "Gets information about an application (GET /v1/apps/{appsId}).",
      method: "GET",
      path: "/v1/apps/{appsId}",
      operationId: "appengine.apps.get",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          includeExtraData: z
            .enum(["INCLUDE_EXTRA_DATA_UNSPECIFIED", "INCLUDE_EXTRA_DATA_NONE", "INCLUDE_GOOGLE_GENERATED_METADATA"])
            .optional()
            .describe("Options to include extra data"),
        })
        .strict(),
      execute: (input) => client.appsGet(input),
    }),
    defineTool({
      name: "appengine_apps_patch",
      description: "Updates the specified Application resource (PATCH /v1/apps/{appsId}).",
      method: "PATCH",
      path: "/v1/apps/{appsId}",
      operationId: "appengine.apps.patch",
      inputSchema: z
        .object({ ...globalShape, appsId: appsIdSchema, updateMask: updateMaskSchema, body: bodySchema })
        .strict(),
      execute: (input) => client.appsPatch(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_authorizedCertificates_list",
      description: "Lists all SSL certificates the user is authorized to administer.",
      method: "GET",
      path: "/v1/apps/{appsId}/authorizedCertificates",
      operationId: "appengine.apps.authorizedCertificates.list",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          pageSize: pageSizeSchema,
          pageToken: pageTokenSchema,
          view: z.enum(["BASIC_CERTIFICATE", "FULL_CERTIFICATE"]).optional().describe("Fields returned in the list"),
        })
        .strict(),
      execute: (input) => client.authorizedCertificatesList(input),
    }),
    defineTool({
      name: "appengine_apps_authorizedCertificates_create",
      description: "Uploads the specified SSL certificate (POST /v1/apps/{appsId}/authorizedCertificates).",
      method: "POST",
      path: "/v1/apps/{appsId}/authorizedCertificates",
      operationId: "appengine.apps.authorizedCertificates.create",
      inputSchema: z.object({ ...globalShape, appsId: appsIdSchema, body: bodySchema }).strict(),
      execute: (input) => client.authorizedCertificatesCreate(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_authorizedCertificates_delete",
      description: "Deletes the specified SSL certificate.",
      method: "DELETE",
      path: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
      operationId: "appengine.apps.authorizedCertificates.delete",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          authorizedCertificatesId: z.string().min(1).describe("Part of `name`: the certificate id, e.g. 12345"),
        })
        .strict(),
      execute: (input) => client.authorizedCertificatesDelete(input),
    }),
    defineTool({
      name: "appengine_apps_authorizedCertificates_get",
      description: "Gets the specified SSL certificate.",
      method: "GET",
      path: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
      operationId: "appengine.apps.authorizedCertificates.get",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          authorizedCertificatesId: z.string().min(1).describe("Part of `name`: the certificate id"),
          view: z.enum(["BASIC_CERTIFICATE", "FULL_CERTIFICATE"]).optional().describe("Fields returned in the get"),
        })
        .strict(),
      execute: (input) => client.authorizedCertificatesGet(input),
    }),
    defineTool({
      name: "appengine_apps_authorizedCertificates_patch",
      description: "Updates the specified SSL certificate.",
      method: "PATCH",
      path: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
      operationId: "appengine.apps.authorizedCertificates.patch",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          authorizedCertificatesId: z.string().min(1).describe("Part of `name`: the certificate id"),
          updateMask: updateMaskSchema,
          body: bodySchema,
        })
        .strict(),
      execute: (input) => client.authorizedCertificatesPatch(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_authorizedDomains_list",
      description: "Lists all domains the user is authorized to administer.",
      method: "GET",
      path: "/v1/apps/{appsId}/authorizedDomains",
      operationId: "appengine.apps.authorizedDomains.list",
      inputSchema: z
        .object({ ...globalShape, appsId: appsIdSchema, pageSize: pageSizeSchema, pageToken: pageTokenSchema })
        .strict(),
      execute: (input) => client.authorizedDomainsList(input),
    }),
    defineTool({
      name: "appengine_apps_domainMappings_list",
      description: "Lists the domain mappings on an application.",
      method: "GET",
      path: "/v1/apps/{appsId}/domainMappings",
      operationId: "appengine.apps.domainMappings.list",
      inputSchema: z
        .object({ ...globalShape, appsId: appsIdSchema, pageSize: pageSizeSchema, pageToken: pageTokenSchema })
        .strict(),
      execute: (input) => client.domainMappingsList(input),
    }),
    defineTool({
      name: "appengine_apps_domainMappings_create",
      description: "Maps a domain to an application.",
      method: "POST",
      path: "/v1/apps/{appsId}/domainMappings",
      operationId: "appengine.apps.domainMappings.create",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          overrideStrategy: z
            .enum(["UNSPECIFIED_DOMAIN_OVERRIDE_STRATEGY", "STRICT", "OVERRIDE"])
            .optional()
            .describe("Whether existing mappings for the domain are overridden"),
          body: bodySchema,
        })
        .strict(),
      execute: (input) => client.domainMappingsCreate(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_domainMappings_delete",
      description: "Deletes the specified domain mapping.",
      method: "DELETE",
      path: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
      operationId: "appengine.apps.domainMappings.delete",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          domainMappingsId: z.string().min(1).describe("Part of `name`: the domain, e.g. example.com"),
        })
        .strict(),
      execute: (input) => client.domainMappingsDelete(input),
    }),
    defineTool({
      name: "appengine_apps_domainMappings_get",
      description: "Gets the specified domain mapping.",
      method: "GET",
      path: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
      operationId: "appengine.apps.domainMappings.get",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          domainMappingsId: z.string().min(1).describe("Part of `name`: the domain, e.g. example.com"),
        })
        .strict(),
      execute: (input) => client.domainMappingsGet(input),
    }),
    defineTool({
      name: "appengine_apps_domainMappings_patch",
      description: "Updates the specified domain mapping.",
      method: "PATCH",
      path: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
      operationId: "appengine.apps.domainMappings.patch",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          domainMappingsId: z.string().min(1).describe("Part of `name`: the domain, e.g. example.com"),
          updateMask: updateMaskSchema,
          body: bodySchema,
        })
        .strict(),
      execute: (input) => client.domainMappingsPatch(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_firewall_ingressRules_list",
      description: "Lists the firewall rules of an application.",
      method: "GET",
      path: "/v1/apps/{appsId}/firewall/ingressRules",
      operationId: "appengine.apps.firewall.ingressRules.list",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          matchingAddress: z.string().min(1).optional().describe("Only rules matching this IP address are returned"),
          pageSize: pageSizeSchema,
          pageToken: pageTokenSchema,
        })
        .strict(),
      execute: (input) => client.ingressRulesList(input),
    }),
    defineTool({
      name: "appengine_apps_firewall_ingressRules_create",
      description: "Creates a firewall rule for the application.",
      method: "POST",
      path: "/v1/apps/{appsId}/firewall/ingressRules",
      operationId: "appengine.apps.firewall.ingressRules.create",
      inputSchema: z.object({ ...globalShape, appsId: appsIdSchema, body: bodySchema }).strict(),
      execute: (input) => client.ingressRulesCreate(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_firewall_ingressRules_delete",
      description: "Deletes the specified firewall rule.",
      method: "DELETE",
      path: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
      operationId: "appengine.apps.firewall.ingressRules.delete",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          ingressRulesId: z.string().min(1).describe("Part of `name`: the firewall rule id, e.g. 100"),
        })
        .strict(),
      execute: (input) => client.ingressRulesDelete(input),
    }),
    defineTool({
      name: "appengine_apps_firewall_ingressRules_get",
      description: "Gets the specified firewall rule.",
      method: "GET",
      path: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
      operationId: "appengine.apps.firewall.ingressRules.get",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          ingressRulesId: z.string().min(1).describe("Part of `name`: the firewall rule id"),
        })
        .strict(),
      execute: (input) => client.ingressRulesGet(input),
    }),
    defineTool({
      name: "appengine_apps_firewall_ingressRules_patch",
      description: "Updates the specified firewall rule.",
      method: "PATCH",
      path: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
      operationId: "appengine.apps.firewall.ingressRules.patch",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          ingressRulesId: z.string().min(1).describe("Part of `name`: the firewall rule id"),
          updateMask: updateMaskSchema,
          body: bodySchema,
        })
        .strict(),
      execute: (input) => client.ingressRulesPatch(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_firewall_ingressRules_batchUpdate",
      description: "Replaces the entire firewall ruleset in one bulk operation.",
      method: "POST",
      path: "/v1/apps/{appsId}/firewall/ingressRules:batchUpdate",
      operationId: "appengine.apps.firewall.ingressRules.batchUpdate",
      inputSchema: z.object({ ...globalShape, appsId: appsIdSchema, body: bodySchema }).strict(),
      execute: (input) => client.ingressRulesBatchUpdate(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_locations_list",
      description: "Lists information about the supported locations for this service.",
      method: "GET",
      path: "/v1/apps/{appsId}/locations",
      operationId: "appengine.apps.locations.list",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          filter: z.string().min(1).optional().describe("Filter narrowing the results, e.g. displayName=tokyo"),
          pageSize: pageSizeSchema,
          pageToken: pageTokenSchema,
        })
        .strict(),
      execute: (input) => client.locationsList(input),
    }),
    defineTool({
      name: "appengine_apps_locations_get",
      description: "Gets information about a location.",
      method: "GET",
      path: "/v1/apps/{appsId}/locations/{locationsId}",
      operationId: "appengine.apps.locations.get",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          locationsId: z.string().min(1).describe("Part of `name`: the location id, e.g. us-central"),
        })
        .strict(),
      execute: (input) => client.locationsGet(input),
    }),
    defineTool({
      name: "appengine_apps_operations_list",
      description: "Lists operations that match the specified filter in the request.",
      method: "GET",
      path: "/v1/apps/{appsId}/operations",
      operationId: "appengine.apps.operations.list",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          filter: z.string().min(1).optional().describe("The standard list filter"),
          pageSize: pageSizeSchema,
          pageToken: pageTokenSchema,
        })
        .strict(),
      execute: (input) => client.operationsList(input),
    }),
    defineTool({
      name: "appengine_apps_operations_get",
      description: "Gets the latest state of a long-running operation.",
      method: "GET",
      path: "/v1/apps/{appsId}/operations/{operationsId}",
      operationId: "appengine.apps.operations.get",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          operationsId: z.string().min(1).describe("Part of `name`: the operation id"),
        })
        .strict(),
      execute: (input) => client.operationsGet(input),
    }),
    defineTool({
      name: "appengine_apps_services_list",
      description: "Lists all the services in the application.",
      method: "GET",
      path: "/v1/apps/{appsId}/services",
      operationId: "appengine.apps.services.list",
      inputSchema: z
        .object({ ...globalShape, appsId: appsIdSchema, pageSize: pageSizeSchema, pageToken: pageTokenSchema })
        .strict(),
      execute: (input) => client.servicesList(input),
    }),
    defineTool({
      name: "appengine_apps_services_delete",
      description: "Deletes the specified service and all enclosed versions.",
      method: "DELETE",
      path: "/v1/apps/{appsId}/services/{servicesId}",
      operationId: "appengine.apps.services.delete",
      inputSchema: z.object({ ...globalShape, appsId: appsIdSchema, servicesId: servicesIdSchema }).strict(),
      execute: (input) => client.servicesDelete(input),
    }),
    defineTool({
      name: "appengine_apps_services_get",
      description: "Gets the current configuration of the specified service.",
      method: "GET",
      path: "/v1/apps/{appsId}/services/{servicesId}",
      operationId: "appengine.apps.services.get",
      inputSchema: z.object({ ...globalShape, appsId: appsIdSchema, servicesId: servicesIdSchema }).strict(),
      execute: (input) => client.servicesGet(input),
    }),
    defineTool({
      name: "appengine_apps_services_patch",
      description: "Updates the configuration of the specified service.",
      method: "PATCH",
      path: "/v1/apps/{appsId}/services/{servicesId}",
      operationId: "appengine.apps.services.patch",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          servicesId: servicesIdSchema,
          migrateTraffic: z.boolean().optional().describe("Gradually shift traffic to the target versions"),
          updateMask: updateMaskSchema,
          body: bodySchema,
        })
        .strict(),
      execute: (input) => client.servicesPatch(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_services_versions_list",
      description: "Lists the versions of a service.",
      method: "GET",
      path: "/v1/apps/{appsId}/services/{servicesId}/versions",
      operationId: "appengine.apps.services.versions.list",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          servicesId: servicesIdSchema,
          pageSize: pageSizeSchema,
          pageToken: pageTokenSchema,
          view: z.enum(["BASIC", "FULL"]).optional().describe("Fields returned in the list"),
        })
        .strict(),
      execute: (input) => client.versionsList(input),
    }),
    defineTool({
      name: "appengine_apps_services_versions_create",
      description: "Deploys code and resource files to a new version.",
      method: "POST",
      path: "/v1/apps/{appsId}/services/{servicesId}/versions",
      operationId: "appengine.apps.services.versions.create",
      inputSchema: z
        .object({ ...globalShape, appsId: appsIdSchema, servicesId: servicesIdSchema, body: bodySchema })
        .strict(),
      execute: (input) => client.versionsCreate(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_services_versions_delete",
      description: "Deletes an existing Version resource.",
      method: "DELETE",
      path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
      operationId: "appengine.apps.services.versions.delete",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          servicesId: servicesIdSchema,
          versionsId: versionsIdSchema,
        })
        .strict(),
      execute: (input) => client.versionsDelete(input),
    }),
    defineTool({
      name: "appengine_apps_services_versions_get",
      description: "Gets the specified Version resource.",
      method: "GET",
      path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
      operationId: "appengine.apps.services.versions.get",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          servicesId: servicesIdSchema,
          versionsId: versionsIdSchema,
          view: z.enum(["BASIC", "FULL"]).optional().describe("Fields returned in the get"),
        })
        .strict(),
      execute: (input) => client.versionsGet(input),
    }),
    defineTool({
      name: "appengine_apps_services_versions_patch",
      description: "Updates the specified Version resource.",
      method: "PATCH",
      path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
      operationId: "appengine.apps.services.versions.patch",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          servicesId: servicesIdSchema,
          versionsId: versionsIdSchema,
          updateMask: updateMaskSchema,
          body: bodySchema,
        })
        .strict(),
      execute: (input) => client.versionsPatch(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_services_versions_instances_list",
      description: "Lists the instances of a version.",
      method: "GET",
      path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances",
      operationId: "appengine.apps.services.versions.instances.list",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          servicesId: servicesIdSchema,
          versionsId: versionsIdSchema,
          pageSize: pageSizeSchema,
          pageToken: pageTokenSchema,
        })
        .strict(),
      execute: (input) => client.instancesList(input),
    }),
    defineTool({
      name: "appengine_apps_services_versions_instances_delete",
      description: "Stops a running instance.",
      method: "DELETE",
      path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}",
      operationId: "appengine.apps.services.versions.instances.delete",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          servicesId: servicesIdSchema,
          versionsId: versionsIdSchema,
          instancesId: instancesIdSchema,
        })
        .strict(),
      execute: (input) => client.instancesDelete(input),
    }),
    defineTool({
      name: "appengine_apps_services_versions_instances_get",
      description: "Gets instance information.",
      method: "GET",
      path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}",
      operationId: "appengine.apps.services.versions.instances.get",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          servicesId: servicesIdSchema,
          versionsId: versionsIdSchema,
          instancesId: instancesIdSchema,
        })
        .strict(),
      execute: (input) => client.instancesGet(input),
    }),
    defineTool({
      name: "appengine_apps_services_versions_instances_debug",
      description: "Enables debugging on a VM instance.",
      method: "POST",
      path: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}:debug",
      operationId: "appengine.apps.services.versions.instances.debug",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          servicesId: servicesIdSchema,
          versionsId: versionsIdSchema,
          instancesId: instancesIdSchema,
          body: bodySchema,
        })
        .strict(),
      execute: (input) => client.instancesDebug(input, input.body),
    }),
    defineTool({
      name: "appengine_apps_listRuntimes",
      description: "Lists all the available runtimes for the application.",
      method: "GET",
      path: "/v1/apps/{appsId}:listRuntimes",
      operationId: "appengine.apps.listRuntimes",
      inputSchema: z
        .object({
          ...globalShape,
          appsId: appsIdSchema,
          environment: z
            .enum(["ENVIRONMENT_UNSPECIFIED", "STANDARD", "FLEXIBLE"])
            .optional()
            .describe("The environment of the Application"),
        })
        .strict(),
      execute: (input) => client.appsListRuntimes(input),
    }),
    defineTool({
      name: "appengine_apps_repair",
      description: "Recreates the required App Engine features for the application.",
      method: "POST",
      path: "/v1/apps/{appsId}:repair",
      operationId: "appengine.apps.repair",
      inputSchema: z.object({ ...globalShape, appsId: appsIdSchema, body: bodySchema }).strict(),
      execute: (input) => client.appsRepair(input, input.body),
    }),
    defineTool({
      name: "appengine_projects_locations_applications_authorizedDomains_list",
      description: "Lists all domains the user is authorized to administer for a project location.",
      method: "GET",
      path: "/v1/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains",
      operationId: "appengine.projects.locations.applications.authorizedDomains.list",
      inputSchema: z
        .object({
          ...globalShape,
          projectsId: z.string().min(1).describe("Part of `parent`: the project id"),
          locationsId: z.string().min(1).describe("Part of `parent`: the location id"),
          applicationsId: z.string().min(1).describe("Part of `parent`: the application id"),
          pageSize: pageSizeSchema,
          pageToken: pageTokenSchema,
        })
        .strict(),
      execute: (input) => client.projectsLocationsApplicationsAuthorizedDomainsList(input),
    }),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
