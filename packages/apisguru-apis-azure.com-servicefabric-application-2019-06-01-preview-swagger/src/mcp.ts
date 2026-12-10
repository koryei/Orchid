import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationResource,
  type ApplicationResourceList,
  type ApplicationResourceUpdate,
  type ApplicationTypeResource,
  type ApplicationTypeResourceList,
  type ApplicationTypeVersionResource,
  type ApplicationTypeVersionResourceList,
  type ClientOptions,
  type OperationListResult,
  type ServiceResource,
  type ServiceResourceList,
  type ServiceResourceUpdate,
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

/** Semantic MCP server exposing every operation of the Service Fabric API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-application-2019-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}";
const APP_TYPE_PATH = `${CLUSTER_PATH}/applicationTypes/{applicationTypeName}`;
const APP_TYPE_VERSION_PATH = `${APP_TYPE_PATH}/versions/{version}`;
const APPLICATION_PATH = `${CLUSTER_PATH}/applications/{applicationName}`;
const SERVICE_PATH = `${APPLICATION_PATH}/services/{serviceName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The customer subscription identifier.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The version of the Service Fabric resource provider API (defaults to 2019-06-01-preview).");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");
const clusterNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .describe("The name of the cluster resource.");
const applicationTypeNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .describe("The name of the application type name resource.");
const versionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .describe("The application type version.");
const applicationNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .describe("The name of the application resource.");
const serviceNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the service resource in the format of {applicationName}~{serviceName}.");

const clusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const applicationTypeSchema = clusterSchema.extend({ applicationTypeName: applicationTypeNameSchema }).strict();
const applicationTypeVersionSchema = applicationTypeSchema.extend({ version: versionSchema }).strict();
const applicationSchema = clusterSchema.extend({ applicationName: applicationNameSchema }).strict();
const serviceSchema = applicationSchema.extend({ serviceName: serviceNameSchema }).strict();

const tagsSchema = z.record(z.string()).describe("Azure resource tags.");
const propertiesSchema = z.record(z.unknown()).describe("Resource specific properties payload.");

const applicationTypeBodySchema = z
  .object({
    location: z.string().min(1).optional().describe("The GEO location of the resource."),
    tags: tagsSchema.optional(),
    properties: propertiesSchema.optional(),
  })
  .strict()
  .describe("The application type name resource payload.");

const applicationTypeVersionBodySchema = z
  .object({
    location: z.string().min(1).optional().describe("The GEO location of the resource."),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        appPackageUrl: z.string().min(1).describe("The URL to the application package."),
        defaultParameterList: z.record(z.string()).optional().describe("Default parameters of the application."),
      })
      .strict()
      .describe("The properties of the application type version resource."),
  })
  .strict()
  .describe("The application type version resource payload.");

const applicationBodySchema = z
  .object({
    location: z.string().min(1).optional().describe("The GEO location of the resource."),
    tags: tagsSchema.optional(),
    identity: z
      .object({
        type: z.enum(["SystemAssigned", "UserAssigned", "SystemAssigned, UserAssigned", "None"]).optional(),
      })
      .strict()
      .optional()
      .describe("Managed identity descriptor of the application."),
    properties: propertiesSchema.optional(),
  })
  .strict()
  .describe("The application resource payload.");

const serviceBodySchema = z
  .object({
    location: z.string().min(1).optional().describe("The GEO location of the resource."),
    tags: tagsSchema.optional(),
    properties: z
      .object({ serviceKind: z.enum(["Invalid", "Stateless", "Stateful"]) })
      .passthrough()
      .describe("The service resource properties, including the discriminator serviceKind."),
  })
  .strict()
  .describe("The service resource payload.");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly invoke: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

type ToolFactory = (client: OrchidClient) => McpTool;

function defineTool<Schema extends z.ZodTypeAny>(spec: ToolSpec<Schema>): ToolFactory {
  return (client) => ({
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: (input) => run(spec.inputSchema, input, (parsed) => spec.invoke(client, parsed)),
  });
}

const TOOL_DEFS: readonly ToolFactory[] = [
  defineTool({
    name: "operations_list",
    description: "Lists all of the available Service Fabric resource provider API operations.",
    method: "GET",
    path: "/providers/Microsoft.ServiceFabric/operations",
    operationId: "Operations_List",
    inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
    invoke: (client, parsed): Promise<OperationListResult> => client.operationsList({ apiVersion: parsed.apiVersion }),
  }),
  defineTool({
    name: "application_types_list",
    description: "Gets all application type name resources created in the Service Fabric cluster resource.",
    method: "GET",
    path: `${CLUSTER_PATH}/applicationTypes`,
    operationId: "ApplicationTypes_List",
    inputSchema: clusterSchema,
    invoke: (client, parsed): Promise<ApplicationTypeResourceList> =>
      client.applicationTypesList(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "application_types_get",
    description: "Gets a Service Fabric application type name resource.",
    method: "GET",
    path: APP_TYPE_PATH,
    operationId: "ApplicationTypes_Get",
    inputSchema: applicationTypeSchema,
    invoke: (client, parsed): Promise<ApplicationTypeResource> =>
      client.applicationTypesGet(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationTypeName: parsed.applicationTypeName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "application_types_create",
    description: "Creates or updates a Service Fabric application type name resource.",
    method: "PUT",
    path: APP_TYPE_PATH,
    operationId: "ApplicationTypes_Create",
    inputSchema: applicationTypeSchema.extend({ applicationType: applicationTypeBodySchema }).strict(),
    invoke: (client, parsed): Promise<ApplicationTypeResource> =>
      client.applicationTypesCreate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationTypeName: parsed.applicationTypeName,
        },
        parsed.applicationType,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "application_types_delete",
    description: "Deletes a Service Fabric application type name resource (long running operation).",
    method: "DELETE",
    path: APP_TYPE_PATH,
    operationId: "ApplicationTypes_Delete",
    inputSchema: applicationTypeSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.applicationTypesDelete(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationTypeName: parsed.applicationTypeName,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "application_type_versions_list",
    description: "Gets all application type version resources created in the application type name resource.",
    method: "GET",
    path: `${APP_TYPE_PATH}/versions`,
    operationId: "ApplicationTypeVersions_List",
    inputSchema: applicationTypeSchema,
    invoke: (client, parsed): Promise<ApplicationTypeVersionResourceList> =>
      client.applicationTypeVersionsList(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationTypeName: parsed.applicationTypeName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "application_type_versions_get",
    description: "Gets a Service Fabric application type version resource.",
    method: "GET",
    path: APP_TYPE_VERSION_PATH,
    operationId: "ApplicationTypeVersions_Get",
    inputSchema: applicationTypeVersionSchema,
    invoke: (client, parsed): Promise<ApplicationTypeVersionResource> =>
      client.applicationTypeVersionsGet(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationTypeName: parsed.applicationTypeName,
          version: parsed.version,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "application_type_versions_create",
    description: "Creates or updates an application type version resource (long running operation).",
    method: "PUT",
    path: APP_TYPE_VERSION_PATH,
    operationId: "ApplicationTypeVersions_Create",
    inputSchema: applicationTypeVersionSchema.extend({ applicationTypeVersion: applicationTypeVersionBodySchema }).strict(),
    invoke: (client, parsed): Promise<ApplicationTypeVersionResource> =>
      client.applicationTypeVersionsCreate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationTypeName: parsed.applicationTypeName,
          version: parsed.version,
        },
        parsed.applicationTypeVersion,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "application_type_versions_delete",
    description: "Deletes an application type version resource (long running operation).",
    method: "DELETE",
    path: APP_TYPE_VERSION_PATH,
    operationId: "ApplicationTypeVersions_Delete",
    inputSchema: applicationTypeVersionSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.applicationTypeVersionsDelete(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationTypeName: parsed.applicationTypeName,
          version: parsed.version,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "applications_list",
    description: "Gets all application resources created in the Service Fabric cluster resource.",
    method: "GET",
    path: `${CLUSTER_PATH}/applications`,
    operationId: "Applications_List",
    inputSchema: clusterSchema,
    invoke: (client, parsed): Promise<ApplicationResourceList> =>
      client.applicationsList(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "applications_get",
    description: "Gets a Service Fabric application resource.",
    method: "GET",
    path: APPLICATION_PATH,
    operationId: "Applications_Get",
    inputSchema: applicationSchema,
    invoke: (client, parsed): Promise<ApplicationResource> =>
      client.applicationsGet(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationName: parsed.applicationName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "applications_create",
    description: "Creates or updates a Service Fabric application resource (long running operation).",
    method: "PUT",
    path: APPLICATION_PATH,
    operationId: "Applications_Create",
    inputSchema: applicationSchema.extend({ application: applicationBodySchema }).strict(),
    invoke: (client, parsed): Promise<ApplicationResource> =>
      client.applicationsCreate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationName: parsed.applicationName,
        },
        parsed.application,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "applications_update",
    description: "Updates a Service Fabric application resource (long running operation).",
    method: "PATCH",
    path: APPLICATION_PATH,
    operationId: "Applications_Update",
    inputSchema: applicationSchema.extend({ application: applicationBodySchema }).strict(),
    invoke: (client, parsed): Promise<ApplicationResource> => {
      const body: ApplicationResourceUpdate = parsed.application;
      return client.applicationsUpdate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationName: parsed.applicationName,
        },
        body,
        { apiVersion: parsed.apiVersion }
      );
    },
  }),
  defineTool({
    name: "applications_delete",
    description: "Deletes a Service Fabric application resource (long running operation).",
    method: "DELETE",
    path: APPLICATION_PATH,
    operationId: "Applications_Delete",
    inputSchema: applicationSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.applicationsDelete(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationName: parsed.applicationName,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "services_list",
    description: "Gets all service resources created in the Service Fabric application resource.",
    method: "GET",
    path: `${APPLICATION_PATH}/services`,
    operationId: "Services_List",
    inputSchema: applicationSchema,
    invoke: (client, parsed): Promise<ServiceResourceList> =>
      client.servicesList(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationName: parsed.applicationName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "services_get",
    description: "Gets a Service Fabric service resource.",
    method: "GET",
    path: SERVICE_PATH,
    operationId: "Services_Get",
    inputSchema: serviceSchema,
    invoke: (client, parsed): Promise<ServiceResource> =>
      client.servicesGet(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationName: parsed.applicationName,
          serviceName: parsed.serviceName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "services_create",
    description: "Creates or updates a Service Fabric service resource (long running operation).",
    method: "PUT",
    path: SERVICE_PATH,
    operationId: "Services_Create",
    inputSchema: serviceSchema.extend({ service: serviceBodySchema }).strict(),
    invoke: (client, parsed): Promise<ServiceResource> =>
      client.servicesCreate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationName: parsed.applicationName,
          serviceName: parsed.serviceName,
        },
        parsed.service,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "services_update",
    description: "Updates a Service Fabric service resource (long running operation).",
    method: "PATCH",
    path: SERVICE_PATH,
    operationId: "Services_Update",
    inputSchema: serviceSchema.extend({ service: serviceBodySchema }).strict(),
    invoke: (client, parsed): Promise<ServiceResource> => {
      const body: ServiceResourceUpdate = parsed.service;
      return client.servicesUpdate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationName: parsed.applicationName,
          serviceName: parsed.serviceName,
        },
        body,
        { apiVersion: parsed.apiVersion }
      );
    },
  }),
  defineTool({
    name: "services_delete",
    description: "Deletes a Service Fabric service resource (long running operation).",
    method: "DELETE",
    path: SERVICE_PATH,
    operationId: "Services_Delete",
    inputSchema: serviceSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.servicesDelete(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          clusterName: parsed.clusterName,
          applicationName: parsed.applicationName,
          serviceName: parsed.serviceName,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFS.map((factory) => factory(client));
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
