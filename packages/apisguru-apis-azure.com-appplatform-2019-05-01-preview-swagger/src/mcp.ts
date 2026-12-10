import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AppResource,
  type AppResourceCollection,
  type AvailableOperations,
  type BindingResource,
  type BindingResourceCollection,
  type ClientOptions,
  type DeploymentResource,
  type DeploymentResourceCollection,
  type LogFileUrlResponse,
  type NameAvailability,
  type NameAvailabilityParameters,
  type RegenerateTestKeyRequestPayload,
  type ResourceUploadDefinition,
  type ServiceResource,
  type ServiceResourceList,
  type TestKeys,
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

/** Semantic MCP server exposing every operation of the Azure Spring Cloud API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-appplatform-2019-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const PROVIDER_PATH = `${SUBSCRIPTION_PATH}/providers/Microsoft.AppPlatform`;
const RESOURCE_GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppPlatform`;
const SERVICE_PATH = `${RESOURCE_GROUP_PATH}/Spring/{serviceName}`;
const APP_PATH = `${SERVICE_PATH}/apps/{appName}`;
const DEPLOYMENT_PATH = `${APP_PATH}/deployments/{deploymentName}`;
const BINDING_PATH = `${APP_PATH}/bindings/{bindingName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Gets subscription ID which uniquely identify the Microsoft Azure subscription");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version override (defaults to 2019-05-01-preview)");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group that contains the resource");
const serviceNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .describe("The name of the Service resource");
const appNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .describe("The name of the App resource");
const deploymentNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .describe("The name of the Deployment resource");
const bindingNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9._-]+$/)
  .describe("The name of the Binding resource");
const locationSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("the region name");

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();
const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const appSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    appName: appNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const deploymentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    appName: appNameSchema,
    deploymentName: deploymentNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const bindingSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    appName: appNameSchema,
    bindingName: bindingNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceWriteSchema = z
  .object({
    location: z.string().min(1).optional().describe("The GEO location of the resource"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z.record(z.unknown()).optional().describe("Resource specific properties payload"),
  })
  .strict();

const nameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    name: z.string().min(1).describe("Name to be checked"),
    type: z.string().min(1).describe("Type of the resource to check name availability"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const regenerateTestKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serviceName: serviceNameSchema,
    keyType: z.enum(["Primary", "Secondary"]).describe("Type of the test key"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const versionQuerySchema = z
  .array(z.string())
  .optional()
  .describe("Version of the deployments to be listed");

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
    description: "Lists all of the available REST API operations of the Microsoft.AppPlatform provider.",
    method: "GET",
    path: "/providers/Microsoft.AppPlatform/operations",
    operationId: "Operations_List",
    inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
    invoke: (client, parsed): Promise<AvailableOperations> => client.operationsList({ apiVersion: parsed.apiVersion }),
  }),
  defineTool({
    name: "services_list_by_subscription",
    description: "Handles requests to list all resources in a subscription.",
    method: "GET",
    path: `${SUBSCRIPTION_PATH}/providers/Microsoft.AppPlatform/Spring`,
    operationId: "Services_ListBySubscription",
    inputSchema: subscriptionSchema,
    invoke: (client, parsed): Promise<ServiceResourceList> =>
      client.servicesListBySubscription({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion }),
  }),
  defineTool({
    name: "services_check_name_availability",
    description: "Checks that the resource name is valid and is not already in use.",
    method: "POST",
    path: `${PROVIDER_PATH}/locations/{location}/checkNameAvailability`,
    operationId: "Services_CheckNameAvailability",
    inputSchema: nameAvailabilitySchema,
    invoke: (client, parsed): Promise<NameAvailability> => {
      const body: NameAvailabilityParameters = { name: parsed.name, type: parsed.type };
      return client.servicesCheckNameAvailability(
        { subscriptionId: parsed.subscriptionId, location: parsed.location },
        body,
        { apiVersion: parsed.apiVersion }
      );
    },
  }),
  defineTool({
    name: "services_list",
    description: "Handles requests to list all resources in a resource group.",
    method: "GET",
    path: `${RESOURCE_GROUP_PATH}/Spring`,
    operationId: "Services_List",
    inputSchema: resourceGroupSchema,
    invoke: (client, parsed): Promise<ServiceResourceList> =>
      client.servicesList(
        { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "services_get",
    description: "Get a Service and its properties.",
    method: "GET",
    path: SERVICE_PATH,
    operationId: "Services_Get",
    inputSchema: serviceSchema,
    invoke: (client, parsed): Promise<ServiceResource> =>
      client.servicesGet(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "services_create_or_update",
    description: "Create a new Service or update an exiting Service (long running operation).",
    method: "PUT",
    path: SERVICE_PATH,
    operationId: "Services_CreateOrUpdate",
    inputSchema: serviceSchema.extend({ service: resourceWriteSchema }).strict(),
    invoke: (client, parsed): Promise<ServiceResource> =>
      client.servicesCreateOrUpdate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
        },
        parsed.service,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "services_update",
    description: "Operation to update an exiting Service (long running operation).",
    method: "PATCH",
    path: SERVICE_PATH,
    operationId: "Services_Update",
    inputSchema: serviceSchema.extend({ service: resourceWriteSchema }).strict(),
    invoke: (client, parsed): Promise<ServiceResource> =>
      client.servicesUpdate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
        },
        parsed.service,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "services_delete",
    description: "Operation to delete a Service (long running operation).",
    method: "DELETE",
    path: SERVICE_PATH,
    operationId: "Services_Delete",
    inputSchema: serviceSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.servicesDelete(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "services_list_test_keys",
    description: "List test keys for a Service.",
    method: "POST",
    path: `${SERVICE_PATH}/listTestKeys`,
    operationId: "Services_ListTestKeys",
    inputSchema: serviceSchema,
    invoke: (client, parsed): Promise<TestKeys> =>
      client.servicesListTestKeys(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "services_enable_test_endpoint",
    description: "Enable the test endpoint for a Service and return its test keys.",
    method: "POST",
    path: `${SERVICE_PATH}/enableTestEndpoint`,
    operationId: "Services_EnableTestEndpoint",
    inputSchema: serviceSchema,
    invoke: (client, parsed): Promise<TestKeys> =>
      client.servicesEnableTestEndpoint(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "services_disable_test_endpoint",
    description: "Disable the test endpoint of a Service.",
    method: "POST",
    path: `${SERVICE_PATH}/disableTestEndpoint`,
    operationId: "Services_DisableTestEndpoint",
    inputSchema: serviceSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.servicesDisableTestEndpoint(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "services_regenerate_test_key",
    description: "Regenerate a test key for a Service.",
    method: "POST",
    path: `${SERVICE_PATH}/regenerateTestKey`,
    operationId: "Services_RegenerateTestKey",
    inputSchema: regenerateTestKeySchema,
    invoke: (client, parsed): Promise<TestKeys> => {
      const body: RegenerateTestKeyRequestPayload = { keyType: parsed.keyType };
      return client.servicesRegenerateTestKey(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
        },
        body,
        { apiVersion: parsed.apiVersion }
      );
    },
  }),
  defineTool({
    name: "apps_list",
    description: "Handles requests to list all resources in a Service.",
    method: "GET",
    path: `${SERVICE_PATH}/apps`,
    operationId: "Apps_List",
    inputSchema: serviceSchema,
    invoke: (client, parsed): Promise<AppResourceCollection> =>
      client.appsList(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "apps_get",
    description: "Get an App and its properties.",
    method: "GET",
    path: APP_PATH,
    operationId: "Apps_Get",
    inputSchema: appSchema.extend({ syncStatus: z.string().optional() }).strict(),
    invoke: (client, parsed): Promise<AppResource> =>
      client.appsGet(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
        },
        { syncStatus: parsed.syncStatus },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "apps_create_or_update",
    description: "Create a new App or update an exiting App (long running operation).",
    method: "PUT",
    path: APP_PATH,
    operationId: "Apps_CreateOrUpdate",
    inputSchema: appSchema.extend({ app: resourceWriteSchema }).strict(),
    invoke: (client, parsed): Promise<AppResource> =>
      client.appsCreateOrUpdate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
        },
        parsed.app,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "apps_update",
    description: "Operation to update an exiting App (long running operation).",
    method: "PATCH",
    path: APP_PATH,
    operationId: "Apps_Update",
    inputSchema: appSchema.extend({ app: resourceWriteSchema }).strict(),
    invoke: (client, parsed): Promise<AppResource> =>
      client.appsUpdate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
        },
        parsed.app,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "apps_delete",
    description: "Operation to delete an App.",
    method: "DELETE",
    path: APP_PATH,
    operationId: "Apps_Delete",
    inputSchema: appSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.appsDelete(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "apps_get_resource_upload_url",
    description: "Get a resource upload URL for an App, which may be artifacts or source archive.",
    method: "POST",
    path: `${APP_PATH}/getResourceUploadUrl`,
    operationId: "Apps_GetResourceUploadUrl",
    inputSchema: appSchema,
    invoke: (client, parsed): Promise<ResourceUploadDefinition> =>
      client.appsGetResourceUploadUrl(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "bindings_list",
    description: "Handles requests to list all Bindings in an App.",
    method: "GET",
    path: `${APP_PATH}/bindings`,
    operationId: "Bindings_List",
    inputSchema: appSchema,
    invoke: (client, parsed): Promise<BindingResourceCollection> =>
      client.bindingsList(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "bindings_get",
    description: "Get a Binding and its properties.",
    method: "GET",
    path: BINDING_PATH,
    operationId: "Bindings_Get",
    inputSchema: bindingSchema,
    invoke: (client, parsed): Promise<BindingResource> =>
      client.bindingsGet(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          bindingName: parsed.bindingName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "bindings_create_or_update",
    description: "Create a new Binding or update an exiting Binding.",
    method: "PUT",
    path: BINDING_PATH,
    operationId: "Bindings_CreateOrUpdate",
    inputSchema: bindingSchema.extend({ binding: resourceWriteSchema }).strict(),
    invoke: (client, parsed): Promise<BindingResource> =>
      client.bindingsCreateOrUpdate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          bindingName: parsed.bindingName,
        },
        parsed.binding,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "bindings_update",
    description: "Operation to update an exiting Binding.",
    method: "PATCH",
    path: BINDING_PATH,
    operationId: "Bindings_Update",
    inputSchema: bindingSchema.extend({ binding: resourceWriteSchema }).strict(),
    invoke: (client, parsed): Promise<BindingResource> =>
      client.bindingsUpdate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          bindingName: parsed.bindingName,
        },
        parsed.binding,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "bindings_delete",
    description: "Operation to delete a Binding.",
    method: "DELETE",
    path: BINDING_PATH,
    operationId: "Bindings_Delete",
    inputSchema: bindingSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.bindingsDelete(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          bindingName: parsed.bindingName,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "deployments_list",
    description: "Handles requests to list all Deployments in an App.",
    method: "GET",
    path: `${APP_PATH}/deployments`,
    operationId: "Deployments_List",
    inputSchema: appSchema.extend({ version: versionQuerySchema }).strict(),
    invoke: (client, parsed): Promise<DeploymentResourceCollection> =>
      client.deploymentsList(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
        },
        { version: parsed.version },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "deployments_get",
    description: "Get a Deployment and its properties.",
    method: "GET",
    path: DEPLOYMENT_PATH,
    operationId: "Deployments_Get",
    inputSchema: deploymentSchema,
    invoke: (client, parsed): Promise<DeploymentResource> =>
      client.deploymentsGet(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          deploymentName: parsed.deploymentName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "deployments_create_or_update",
    description: "Create a new Deployment or update an exiting Deployment (long running operation).",
    method: "PUT",
    path: DEPLOYMENT_PATH,
    operationId: "Deployments_CreateOrUpdate",
    inputSchema: deploymentSchema.extend({ deployment: resourceWriteSchema }).strict(),
    invoke: (client, parsed): Promise<DeploymentResource> =>
      client.deploymentsCreateOrUpdate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          deploymentName: parsed.deploymentName,
        },
        parsed.deployment,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "deployments_update",
    description: "Operation to update an exiting Deployment (long running operation).",
    method: "PATCH",
    path: DEPLOYMENT_PATH,
    operationId: "Deployments_Update",
    inputSchema: deploymentSchema.extend({ deployment: resourceWriteSchema }).strict(),
    invoke: (client, parsed): Promise<DeploymentResource> =>
      client.deploymentsUpdate(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          deploymentName: parsed.deploymentName,
        },
        parsed.deployment,
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "deployments_delete",
    description: "Operation to delete a Deployment.",
    method: "DELETE",
    path: DEPLOYMENT_PATH,
    operationId: "Deployments_Delete",
    inputSchema: deploymentSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.deploymentsDelete(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          deploymentName: parsed.deploymentName,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "deployments_get_log_file_url",
    description: "Get deployment log file URL.",
    method: "POST",
    path: `${DEPLOYMENT_PATH}/getLogFileUrl`,
    operationId: "Deployments_GetLogFileUrl",
    inputSchema: deploymentSchema,
    invoke: (client, parsed): Promise<LogFileUrlResponse> =>
      client.deploymentsGetLogFileUrl(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          deploymentName: parsed.deploymentName,
        },
        { apiVersion: parsed.apiVersion }
      ),
  }),
  defineTool({
    name: "deployments_restart",
    description: "Restart the deployment (long running operation).",
    method: "POST",
    path: `${DEPLOYMENT_PATH}/restart`,
    operationId: "Deployments_Restart",
    inputSchema: deploymentSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.deploymentsRestart(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          deploymentName: parsed.deploymentName,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "deployments_start",
    description: "Start the deployment (long running operation).",
    method: "POST",
    path: `${DEPLOYMENT_PATH}/start`,
    operationId: "Deployments_Start",
    inputSchema: deploymentSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.deploymentsStart(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          deploymentName: parsed.deploymentName,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "deployments_stop",
    description: "Stop the deployment (long running operation).",
    method: "POST",
    path: `${DEPLOYMENT_PATH}/stop`,
    operationId: "Deployments_Stop",
    inputSchema: deploymentSchema,
    invoke: async (client, parsed): Promise<null> => {
      await client.deploymentsStop(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
          appName: parsed.appName,
          deploymentName: parsed.deploymentName,
        },
        { apiVersion: parsed.apiVersion }
      );
      return null;
    },
  }),
  defineTool({
    name: "deployments_list_cluster_all_deployments",
    description: "List deployments for a certain service.",
    method: "GET",
    path: `${SERVICE_PATH}/deployments`,
    operationId: "Deployments_ListClusterAllDeployments",
    inputSchema: serviceSchema.extend({ version: versionQuerySchema }).strict(),
    invoke: (client, parsed): Promise<DeploymentResourceCollection> =>
      client.deploymentsListClusterAllDeployments(
        {
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          serviceName: parsed.serviceName,
        },
        { version: parsed.version },
        { apiVersion: parsed.apiVersion }
      ),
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
