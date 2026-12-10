import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type RequestOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-appengine-v1alpha-openapi";
const SERVER_VERSION = "0.0.1";

const commonFields: z.ZodRawShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key identifying your project."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().optional().describe("Arbitrary string for quota purposes (max 40 chars)."),
  upload_protocol: z.string().optional().describe("Upload protocol for media (raw, multipart)."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media (media, multipart)."),
};

const certificateView = z
  .enum(["BASIC_CERTIFICATE", "FULL_CERTIFICATE"])
  .optional()
  .describe("Controls the set of fields returned in the response.");

const pagingFields: z.ZodRawShape = {
  pageSize: z.number().int().min(0).optional().describe("Maximum results to return per page."),
  pageToken: z.string().optional().describe("Continuation token for fetching the next page of results."),
};

function pathParam(name: string, description: string): z.ZodString {
  return z.string().min(1).describe(`${description} Path parameter \`${name}\`.`);
}

function jsonBody(description: string): z.ZodTypeAny {
  return z.record(z.unknown()).describe(description);
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly fields: z.ZodRawShape;
  readonly body?: z.ZodTypeAny;
}

function buildSpecs(): readonly ToolSpec[] {
  return [
    {
      name: "apps_authorized_certificates_list",
      description: "Lists all SSL certificates the user is authorized to administer for an application.",
      method: "GET",
      path: "/v1alpha/apps/{appsId}/authorizedCertificates",
      operationId: "appengine.apps.authorizedCertificates.list",
      fields: {
        appsId: pathParam("appsId", "Name of the parent Application resource, e.g. apps/myapp."),
        view: certificateView,
        ...pagingFields,
      },
    },
    {
      name: "apps_authorized_certificates_create",
      description: "Uploads the specified SSL certificate to an application.",
      method: "POST",
      path: "/v1alpha/apps/{appsId}/authorizedCertificates",
      operationId: "appengine.apps.authorizedCertificates.create",
      fields: {
        appsId: pathParam("appsId", "Name of the parent Application resource, e.g. apps/myapp."),
      },
      body: jsonBody("AuthorizedCertificate resource payload."),
    },
    {
      name: "apps_authorized_certificates_delete",
      description: "Deletes the specified SSL certificate.",
      method: "DELETE",
      path: "/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
      operationId: "appengine.apps.authorizedCertificates.delete",
      fields: {
        appsId: pathParam("appsId", "Name of the resource to delete, e.g. apps/myapp."),
        authorizedCertificatesId: pathParam("authorizedCertificatesId", "Relative name of the certificate, e.g. 12345."),
      },
    },
    {
      name: "apps_authorized_certificates_get",
      description: "Gets the specified SSL certificate.",
      method: "GET",
      path: "/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
      operationId: "appengine.apps.authorizedCertificates.get",
      fields: {
        appsId: pathParam("appsId", "Name of the resource requested, e.g. apps/myapp."),
        authorizedCertificatesId: pathParam("authorizedCertificatesId", "Relative name of the certificate, e.g. 12345."),
        view: certificateView,
      },
    },
    {
      name: "apps_authorized_certificates_patch",
      description: "Updates the specified SSL certificate, including renewal and display name changes.",
      method: "PATCH",
      path: "/v1alpha/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
      operationId: "appengine.apps.authorizedCertificates.patch",
      fields: {
        appsId: pathParam("appsId", "Name of the resource to update, e.g. apps/myapp."),
        authorizedCertificatesId: pathParam("authorizedCertificatesId", "Relative name of the certificate, e.g. 12345."),
        updateMask: z
          .string()
          .optional()
          .describe("Field mask for the set of fields to be updated (certificate_raw_data, display_name)."),
      },
      body: jsonBody("AuthorizedCertificate resource payload."),
    },
    {
      name: "apps_authorized_domains_list",
      description: "Lists all domains the user is authorized to administer for an application.",
      method: "GET",
      path: "/v1alpha/apps/{appsId}/authorizedDomains",
      operationId: "appengine.apps.authorizedDomains.list",
      fields: {
        appsId: pathParam("appsId", "Name of the parent Application resource, e.g. apps/myapp."),
        ...pagingFields,
      },
    },
    {
      name: "apps_domain_mappings_list",
      description: "Lists the domain mappings on an application.",
      method: "GET",
      path: "/v1alpha/apps/{appsId}/domainMappings",
      operationId: "appengine.apps.domainMappings.list",
      fields: {
        appsId: pathParam("appsId", "Name of the parent Application resource, e.g. apps/myapp."),
        ...pagingFields,
      },
    },
    {
      name: "apps_domain_mappings_create",
      description: "Maps a domain to an application; the user must be authorized to administer the domain.",
      method: "POST",
      path: "/v1alpha/apps/{appsId}/domainMappings",
      operationId: "appengine.apps.domainMappings.create",
      fields: {
        appsId: pathParam("appsId", "Name of the parent Application resource, e.g. apps/myapp."),
        noManagedCertificate: z
          .boolean()
          .optional()
          .describe("Whether a managed certificate should be provided by App Engine."),
        overrideStrategy: z
          .enum(["UNSPECIFIED_DOMAIN_OVERRIDE_STRATEGY", "STRICT", "OVERRIDE"])
          .optional()
          .describe("Whether domain creation should override existing mappings."),
      },
      body: jsonBody("DomainMapping resource payload."),
    },
    {
      name: "apps_domain_mappings_delete",
      description: "Deletes the specified domain mapping for an authorized domain.",
      method: "DELETE",
      path: "/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}",
      operationId: "appengine.apps.domainMappings.delete",
      fields: {
        appsId: pathParam("appsId", "Name of the resource to delete, e.g. apps/myapp."),
        domainMappingsId: pathParam("domainMappingsId", "Relative name of the mapping, e.g. example.com."),
      },
    },
    {
      name: "apps_domain_mappings_get",
      description: "Gets the specified domain mapping.",
      method: "GET",
      path: "/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}",
      operationId: "appengine.apps.domainMappings.get",
      fields: {
        appsId: pathParam("appsId", "Name of the resource requested, e.g. apps/myapp."),
        domainMappingsId: pathParam("domainMappingsId", "Relative name of the mapping, e.g. example.com."),
      },
    },
    {
      name: "apps_domain_mappings_patch",
      description: "Updates the specified domain mapping, including SSL certificate assignment.",
      method: "PATCH",
      path: "/v1alpha/apps/{appsId}/domainMappings/{domainMappingsId}",
      operationId: "appengine.apps.domainMappings.patch",
      fields: {
        appsId: pathParam("appsId", "Name of the resource to update, e.g. apps/myapp."),
        domainMappingsId: pathParam("domainMappingsId", "Relative name of the mapping, e.g. example.com."),
        noManagedCertificate: z
          .boolean()
          .optional()
          .describe("Whether a managed certificate should be provided by App Engine."),
        updateMask: z.string().min(1).describe("Required standard field mask for the set of fields to be updated."),
      },
      body: jsonBody("DomainMapping resource payload."),
    },
    {
      name: "apps_locations_list",
      description: "Lists information about the supported locations for this service.",
      method: "GET",
      path: "/v1alpha/apps/{appsId}/locations",
      operationId: "appengine.apps.locations.list",
      fields: {
        appsId: pathParam("appsId", "The resource that owns the locations collection."),
        filter: z.string().optional().describe("Filter narrowing results to a preferred subset."),
        ...pagingFields,
      },
    },
    {
      name: "apps_locations_get",
      description: "Gets information about a location.",
      method: "GET",
      path: "/v1alpha/apps/{appsId}/locations/{locationsId}",
      operationId: "appengine.apps.locations.get",
      fields: {
        appsId: pathParam("appsId", "Resource name for the location."),
        locationsId: pathParam("locationsId", "Canonical id of the location, e.g. us-east1."),
      },
    },
    {
      name: "apps_operations_list",
      description: "Lists operations that match the specified filter in the request.",
      method: "GET",
      path: "/v1alpha/apps/{appsId}/operations",
      operationId: "appengine.apps.operations.list",
      fields: {
        appsId: pathParam("appsId", "Name of the operation's parent resource."),
        filter: z.string().optional().describe("The standard list filter."),
        ...pagingFields,
      },
    },
    {
      name: "apps_operations_get",
      description: "Gets the latest state of a long-running operation for polling.",
      method: "GET",
      path: "/v1alpha/apps/{appsId}/operations/{operationsId}",
      operationId: "appengine.apps.operations.get",
      fields: {
        appsId: pathParam("appsId", "Name of the operation resource."),
        operationsId: pathParam("operationsId", "Server-assigned operation identifier."),
      },
    },
    {
      name: "projects_locations_list",
      description: "Lists information about the supported locations for a project.",
      method: "GET",
      path: "/v1alpha/projects/{projectsId}/locations",
      operationId: "appengine.projects.locations.list",
      fields: {
        projectsId: pathParam("projectsId", "The resource that owns the locations collection."),
        filter: z.string().optional().describe("Filter narrowing results to a preferred subset."),
        ...pagingFields,
      },
    },
    {
      name: "projects_locations_get",
      description: "Gets information about a project location.",
      method: "GET",
      path: "/v1alpha/projects/{projectsId}/locations/{locationsId}",
      operationId: "appengine.projects.locations.get",
      fields: {
        projectsId: pathParam("projectsId", "Resource name for the location."),
        locationsId: pathParam("locationsId", "Canonical id of the location, e.g. us-east1."),
      },
    },
    {
      name: "projects_locations_applications_authorized_domains_list",
      description: "Lists all domains the user is authorized to administer for an application resource.",
      method: "GET",
      path: "/v1alpha/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains",
      operationId: "appengine.projects.locations.applications.authorizedDomains.list",
      fields: {
        projectsId: pathParam("projectsId", "Parent project resource name."),
        locationsId: pathParam("locationsId", "Parent location resource name."),
        applicationsId: pathParam("applicationsId", "Parent application resource name."),
        ...pagingFields,
      },
    },
    {
      name: "projects_locations_operations_list",
      description: "Lists operations that match the specified filter for a project location.",
      method: "GET",
      path: "/v1alpha/projects/{projectsId}/locations/{locationsId}/operations",
      operationId: "appengine.projects.locations.operations.list",
      fields: {
        projectsId: pathParam("projectsId", "Name of the operation's parent project resource."),
        locationsId: pathParam("locationsId", "Name of the operation's parent location resource."),
        filter: z.string().optional().describe("The standard list filter."),
        ...pagingFields,
      },
    },
    {
      name: "projects_locations_operations_get",
      description: "Gets the latest state of a project location long-running operation.",
      method: "GET",
      path: "/v1alpha/projects/{projectsId}/locations/{locationsId}/operations/{operationsId}",
      operationId: "appengine.projects.locations.operations.get",
      fields: {
        projectsId: pathParam("projectsId", "Name of the operation's parent project resource."),
        locationsId: pathParam("locationsId", "Name of the operation's parent location resource."),
        operationsId: pathParam("operationsId", "Server-assigned operation identifier."),
      },
    },
  ];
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

function buildTool(client: OrchidClient, spec: ToolSpec): McpTool {
  const shape: z.ZodRawShape = { ...spec.fields, ...commonFields };
  if (spec.body) {
    shape["body"] = spec.body;
  }
  const schema = z.object(shape).strict();

  const handler = async (input: unknown): Promise<McpToolResult> => {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return errorResult(parsed.error);
    }
    const values = parsed.data as Record<string, unknown>;
    const params: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(values)) {
      if (key !== "body" && value !== undefined) {
        params[key] = value;
      }
    }
    const options: RequestOptions = { body: values["body"] };
    try {
      return textResult(await client.request(spec.method, spec.path, params, options));
    } catch (error) {
      return errorResult(error);
    }
  };

  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return buildSpecs().map((spec) => buildTool(client, spec));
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
