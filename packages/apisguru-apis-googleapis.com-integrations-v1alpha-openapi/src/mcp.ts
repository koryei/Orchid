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

/** Semantic MCP server exposing every operation of the Application Integration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-integrations-v1alpha-openapi";
const SERVER_VERSION = "0.0.1";

const common = {
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback name"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Quota user identifier"),
  uploadProtocol: z.string().optional().describe("Upload protocol for media"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
};

const commonSchema = z.object(common).strict();
type CommonInput = z.infer<typeof commonSchema>;

function commonArgs(input: CommonInput): CommonInput {
  return {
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
    xgafv: input.xgafv,
  };
}

const nameParam = { name: z.string().min(1).describe("Resource name") };
const parentParam = { parent: z.string().min(1).describe("Parent resource name") };
const bodyParam = { body: z.record(z.unknown()).optional().describe("JSON request body") };
const pageParams = {
  pageSize: z.number().int().optional().describe("Maximum number of entries to return"),
  pageToken: z.string().optional().describe("Token to retrieve a specific page"),
};

const generateTokenSchema = z
  .object({
    code: z.string().optional().describe("The auth code for the given request"),
    gcpProjectId: z.string().optional().describe("The gcp project id of the request"),
    product: z.enum(["UNSPECIFIED_PRODUCT", "IP", "APIGEE", "SECURITY"]).optional().describe("Which product sends the request"),
    redirectUri: z.string().optional().describe("Redirect uri of the auth code request"),
    state: z.string().optional().describe("The auth config id for the given request"),
    ...common,
  })
  .strict();

const connectorRegionsSchema = z.object({ ...common }).strict();

const takeoverEditLockSchema = z
  .object({
    integrationVersion: z
      .string()
      .min(1)
      .describe("Required. The version to take over edit lock. Format: projects/{project}/locations/{location}/integrations/{integration}/versions/{version}"),
    ...bodyParam,
  })
  .strict();

const sfdcChannelDeleteSchema = z.object({ ...nameParam, ...common }).strict();
const sfdcChannelGetSchema = z.object({ ...nameParam, ...common }).strict();

const sfdcChannelPatchSchema = z
  .object({
    ...nameParam,
    ...bodyParam,
    updateMask: z.string().optional().describe("Field mask specifying the fields that have been modified"),
    clientCertificatePassphrase: z.string().optional().describe("Passphrase protecting the private key"),
    clientCertificateSslCertificate: z.string().optional().describe("SSL certificate encoded in PEM format"),
    ...common,
  })
  .strict();

const cancelExecutionSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Required. The execution resource name. Format: projects/{gcp_project_id}/locations/{location}/products/{product}/integrations/{integration_id}/executions/{execution_id}"),
    ...bodyParam,
  })
  .strict();

const downloadVersionSchema = z
  .object({
    ...nameParam,
    fileFormat: z.enum(["FILE_FORMAT_UNSPECIFIED", "JSON", "YAML"]).optional().describe("File format for download request"),
    ...common,
  })
  .strict();

const executeIntegrationSchema = z
  .object({
    name: z.string().min(1).describe("Required. The integration resource name"),
    ...bodyParam,
  })
  .strict();

const executeEventSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Required. The integration resource name. Format: projects/{gcp_project_id}/locations/{location}/integrations/{integration_id}"),
    ...bodyParam,
  })
  .strict();

const liftSuspensionSchema = z
  .object({
    name: z.string().min(1).describe("Required. The resource that the suspension belongs to"),
    ...bodyParam,
  })
  .strict();

const publishVersionSchema = z
  .object({
    name: z.string().min(1).describe("Required. The version to publish"),
    ...bodyParam,
  })
  .strict();

const resolveSuspensionSchema = z
  .object({
    name: z.string().min(1).describe("Required. The suspension resource name"),
    ...bodyParam,
  })
  .strict();

const scheduleIntegrationSchema = z
  .object({
    name: z.string().min(1).describe("The integration resource name"),
    ...bodyParam,
  })
  .strict();

const unpublishVersionSchema = z
  .object({
    name: z.string().min(1).describe("Required. The version to deactivate"),
    ...bodyParam,
  })
  .strict();

const appsScriptCreateSchema = z.object({ ...parentParam, ...bodyParam }).strict();
const appsScriptLinkSchema = z.object({ ...parentParam, ...bodyParam }).strict();

const authConfigListSchema = z
  .object({
    ...parentParam,
    ...pageParams,
    filter: z.string().optional().describe("Filtering expression"),
    readMask: z.string().optional().describe("Mask specifying fields to return"),
    ...common,
  })
  .strict();

const authConfigCreateSchema = z
  .object({
    ...parentParam,
    ...bodyParam,
    clientCertificateEncryptedPrivateKey: z.string().optional().describe("Encrypted private key"),
    clientCertificatePassphrase: z.string().optional().describe("Passphrase protecting the private key"),
    clientCertificateSslCertificate: z.string().optional().describe("SSL certificate encoded in PEM format"),
    ...common,
  })
  .strict();

const certificateListSchema = z
  .object({
    ...parentParam,
    ...pageParams,
    filter: z.string().optional().describe("Filtering expression"),
    readMask: z.string().optional().describe("Mask specifying fields to return"),
    ...common,
  })
  .strict();

const certificateCreateSchema = z.object({ ...parentParam, ...bodyParam }).strict();

const connectionListSchema = z
  .object({
    ...parentParam,
    ...pageParams,
    filter: z.string().optional().describe("Filter expression"),
    orderBy: z.string().optional().describe("Order by parameters"),
    ...common,
  })
  .strict();

const executionListSchema = z
  .object({
    ...parentParam,
    ...pageParams,
    filter: z.string().optional().describe("Standard filter field"),
    filterParamsCustomFilter: z.string().optional().describe("Optional user-provided custom filter"),
    filterParamsEndTime: z.string().optional().describe("End timestamp"),
    filterParamsEventStatuses: z.array(z.string()).optional().describe("List of possible event statuses"),
    filterParamsExecutionId: z.string().optional().describe("Execution id"),
    filterParamsParameterKey: z.string().optional().describe("Param key (deprecated)"),
    filterParamsParameterPairKey: z.string().optional().describe("Param key in the key value pair filter"),
    filterParamsParameterPairValue: z.string().optional().describe("Param value in the key value pair filter"),
    filterParamsParameterType: z.string().optional().describe("Param type"),
    filterParamsParameterValue: z.string().optional().describe("Param value (deprecated)"),
    filterParamsStartTime: z.string().optional().describe("Start timestamp"),
    filterParamsTaskStatuses: z.array(z.string()).optional().describe("List of possible task statuses"),
    filterParamsWorkflowName: z.string().optional().describe("Workflow name"),
    orderBy: z.string().optional().describe("Result ordering"),
    readMask: z.string().optional().describe("View mask for the response data"),
    refreshAcl: z.boolean().optional().describe("Use the most recent acl information"),
    truncateParams: z.boolean().optional().describe("Truncate params to the first 1000 characters"),
    ...common,
  })
  .strict();

const integrationListSchema = z
  .object({
    ...parentParam,
    ...pageParams,
    filter: z.string().optional().describe("Filter on fields of IntegrationVersion"),
    orderBy: z.string().optional().describe("Result ordering"),
    ...common,
  })
  .strict();

const runtimeActionSchemaListSchema = z
  .object({
    ...parentParam,
    ...pageParams,
    filter: z.string().optional().describe("Only the action field with literal equality is supported"),
    ...common,
  })
  .strict();

const runtimeEntitySchemaListSchema = z
  .object({
    ...parentParam,
    ...pageParams,
    filter: z.string().optional().describe("Only the entity field with literal equality is supported"),
    ...common,
  })
  .strict();

const sfdcChannelListSchema = z
  .object({
    ...parentParam,
    ...pageParams,
    filter: z.string().optional().describe("Filtering expression"),
    readMask: z.string().optional().describe("Mask specifying fields to return"),
    ...common,
  })
  .strict();

const sfdcChannelCreateSchema = z.object({ ...parentParam, ...bodyParam }).strict();

const sfdcInstanceListSchema = z
  .object({
    ...parentParam,
    ...pageParams,
    filter: z.string().optional().describe("Filtering expression"),
    readMask: z.string().optional().describe("Mask specifying fields to return"),
    ...common,
  })
  .strict();

const sfdcInstanceCreateSchema = z.object({ ...parentParam, ...bodyParam }).strict();

const suspensionListSchema = z
  .object({
    ...parentParam,
    ...pageParams,
    filter: z.string().optional().describe("Standard filter field"),
    orderBy: z.string().optional().describe("Field name to order by"),
    ...common,
  })
  .strict();

const templateVersionListSchema = z
  .object({
    ...parentParam,
    ...pageParams,
    filter: z.string().optional().describe("Filter syntax defined in the EBNF grammar"),
    ...common,
  })
  .strict();

const templateVersionCreateSchema = z
  .object({
    ...parentParam,
    ...bodyParam,
    newIntegration: z.boolean().optional().describe("Whether a draft version is created for a brand new integration"),
    ...common,
  })
  .strict();

const uploadVersionSchema = z.object({ ...parentParam, ...bodyParam }).strict();

interface ToolDef<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: S;
  readonly call: (client: OrchidClient, input: z.infer<S>) => Promise<unknown>;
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

function tool<S extends z.ZodTypeAny>(client: OrchidClient, def: ToolDef<S>): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = def.inputSchema.safeParse(input);
      if (!parsed.success) {
        const issues = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
          .join("; ");
        return errorResult(new Error(`Invalid input: ${issues}`));
      }
      try {
        return textResult(await def.call(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(client, {
      name: "integrations_callback_generateToken",
      description:
        "Receives the auth code and auth config id to combine that with the client id and secret to retrieve access tokens from the token endpoint.",
      method: "GET",
      path: "/v1alpha/callback:generateToken",
      operationId: "integrations.callback.generateToken",
      inputSchema: generateTokenSchema,
      call: (c, i) =>
        c.integrationsCallbackGenerateToken({
          ...commonArgs(i),
          code: i.code,
          gcpProjectId: i.gcpProjectId,
          product: i.product,
          redirectUri: i.redirectUri,
          state: i.state,
        }),
    }),
    tool(client, {
      name: "integrations_connectorPlatformRegions_enumerate",
      description: "Enumerates the regions for which Connector Platform is provisioned.",
      method: "GET",
      path: "/v1alpha/connectorPlatformRegions:enumerate",
      operationId: "integrations.connectorPlatformRegions.enumerate",
      inputSchema: connectorRegionsSchema,
      call: (c, i) => c.integrationsConnectorPlatformRegionsEnumerate({ ...commonArgs(i) }),
    }),
    tool(client, {
      name: "integrations_versions_takeoverEditLock",
      description:
        "Clears the locked_by and locked_at_timestamp in the DRAFT version of this integration and creates a new DRAFT locked by the caller.",
      method: "POST",
      path: "/v1alpha/{integrationVersion}:takeoverEditLock",
      operationId: "integrations.projects.locations.products.integrations.versions.takeoverEditLock",
      inputSchema: takeoverEditLockSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsIntegrationsVersionsTakeoverEditLock({
          integrationVersion: i.integrationVersion,
          body: i.body,
        }),
    }),
    tool(client, {
      name: "integrations_sfdcChannels_delete",
      description: "Deletes an sfdc channel.",
      method: "DELETE",
      path: "/v1alpha/{name}",
      operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.delete",
      inputSchema: sfdcChannelDeleteSchema,
      call: (c, i) => c.integrationsProjectsLocationsSfdcInstancesSfdcChannelsDelete({ ...commonArgs(i), name: i.name }),
    }),
    tool(client, {
      name: "integrations_sfdcChannels_get",
      description: "Gets an sfdc channel. If the channel doesn't exist, Code.NOT_FOUND exception will be thrown.",
      method: "GET",
      path: "/v1alpha/{name}",
      operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.get",
      inputSchema: sfdcChannelGetSchema,
      call: (c, i) => c.integrationsProjectsLocationsSfdcInstancesSfdcChannelsGet({ ...commonArgs(i), name: i.name }),
    }),
    tool(client, {
      name: "integrations_sfdcChannels_patch",
      description: "Updates an sfdc channel and returns the updated sfdc channel.",
      method: "PATCH",
      path: "/v1alpha/{name}",
      operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.patch",
      inputSchema: sfdcChannelPatchSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsSfdcInstancesSfdcChannelsPatch({
          ...commonArgs(i),
          name: i.name,
          body: i.body,
          updateMask: i.updateMask,
          clientCertificatePassphrase: i.clientCertificatePassphrase,
          clientCertificateSslCertificate: i.clientCertificateSslCertificate,
        }),
    }),
    tool(client, {
      name: "integrations_executions_cancel",
      description: "Cancellation of an execution.",
      method: "POST",
      path: "/v1alpha/{name}:cancel",
      operationId: "integrations.projects.locations.products.integrations.executions.cancel",
      inputSchema: cancelExecutionSchema,
      call: (c, i) => c.integrationsProjectsLocationsProductsIntegrationsExecutionsCancel({ name: i.name, body: i.body }),
    }),
    tool(client, {
      name: "integrations_versions_download",
      description: "Downloads an integration and returns the IntegrationVersion as a string.",
      method: "GET",
      path: "/v1alpha/{name}:download",
      operationId: "integrations.projects.locations.products.integrations.versions.download",
      inputSchema: downloadVersionSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsIntegrationsVersionsDownload({
          ...commonArgs(i),
          name: i.name,
          fileFormat: i.fileFormat,
        }),
    }),
    tool(client, {
      name: "integrations_execute",
      description: "Executes integrations synchronously by passing the trigger id in the request body.",
      method: "POST",
      path: "/v1alpha/{name}:execute",
      operationId: "integrations.projects.locations.products.integrations.execute",
      inputSchema: executeIntegrationSchema,
      call: (c, i) => c.integrationsProjectsLocationsProductsIntegrationsExecute({ name: i.name, body: i.body }),
    }),
    tool(client, {
      name: "integrations_executeEvent",
      description:
        "Executes an integration on receiving events from Integration Connector triggers, Eventarc or CPS Trigger.",
      method: "POST",
      path: "/v1alpha/{name}:executeEvent",
      operationId: "integrations.projects.locations.integrations.executeEvent",
      inputSchema: executeEventSchema,
      call: (c, i) => c.integrationsProjectsLocationsIntegrationsExecuteEvent({ name: i.name, body: i.body }),
    }),
    tool(client, {
      name: "integrations_suspensions_lift",
      description: "Lifts suspension for the advanced suspension task by resolving the suspension.",
      method: "POST",
      path: "/v1alpha/{name}:lift",
      operationId: "integrations.projects.locations.products.integrations.executions.suspensions.lift",
      inputSchema: liftSuspensionSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsIntegrationsExecutionsSuspensionsLift({ name: i.name, body: i.body }),
    }),
    tool(client, {
      name: "integrations_versions_publish",
      description: "Publishes an integration version and releases any existing lock.",
      method: "POST",
      path: "/v1alpha/{name}:publish",
      operationId: "integrations.projects.locations.products.integrations.versions.publish",
      inputSchema: publishVersionSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsIntegrationsVersionsPublish({ name: i.name, body: i.body }),
    }),
    tool(client, {
      name: "integrations_suspensions_resolve",
      description: "Resolves (lifts or rejects) any number of suspensions.",
      method: "POST",
      path: "/v1alpha/{name}:resolve",
      operationId: "integrations.projects.locations.products.integrations.executions.suspensions.resolve",
      inputSchema: resolveSuspensionSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsIntegrationsExecutionsSuspensionsResolve({ name: i.name, body: i.body }),
    }),
    tool(client, {
      name: "integrations_schedule",
      description: "Schedules an integration for execution by passing the trigger id and scheduled time.",
      method: "POST",
      path: "/v1alpha/{name}:schedule",
      operationId: "integrations.projects.locations.products.integrations.schedule",
      inputSchema: scheduleIntegrationSchema,
      call: (c, i) => c.integrationsProjectsLocationsProductsIntegrationsSchedule({ name: i.name, body: i.body }),
    }),
    tool(client, {
      name: "integrations_versions_unpublish",
      description: "Sets the status of the ACTIVE integration to SNAPSHOT with a new tag after validating it.",
      method: "POST",
      path: "/v1alpha/{name}:unpublish",
      operationId: "integrations.projects.locations.products.integrations.versions.unpublish",
      inputSchema: unpublishVersionSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsIntegrationsVersionsUnpublish({ name: i.name, body: i.body }),
    }),
    tool(client, {
      name: "integrations_appsScriptProjects_create",
      description: "Creates an Apps Script project.",
      method: "POST",
      path: "/v1alpha/{parent}/appsScriptProjects",
      operationId: "integrations.projects.locations.appsScriptProjects.create",
      inputSchema: appsScriptCreateSchema,
      call: (c, i) => c.integrationsProjectsLocationsAppsScriptProjectsCreate({ parent: i.parent, body: i.body }),
    }),
    tool(client, {
      name: "integrations_appsScriptProjects_link",
      description: "Links an existing Apps Script project.",
      method: "POST",
      path: "/v1alpha/{parent}/appsScriptProjects:link",
      operationId: "integrations.projects.locations.appsScriptProjects.link",
      inputSchema: appsScriptLinkSchema,
      call: (c, i) => c.integrationsProjectsLocationsAppsScriptProjectsLink({ parent: i.parent, body: i.body }),
    }),
    tool(client, {
      name: "integrations_authConfigs_list",
      description: "Lists all auth configs that match the filter, restricted to the current client.",
      method: "GET",
      path: "/v1alpha/{parent}/authConfigs",
      operationId: "integrations.projects.locations.products.authConfigs.list",
      inputSchema: authConfigListSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsAuthConfigsList({
          ...commonArgs(i),
          parent: i.parent,
          filter: i.filter,
          pageSize: i.pageSize,
          pageToken: i.pageToken,
          readMask: i.readMask,
        }),
    }),
    tool(client, {
      name: "integrations_authConfigs_create",
      description: "Creates an auth config record with credentials encrypted by Cloud KMS.",
      method: "POST",
      path: "/v1alpha/{parent}/authConfigs",
      operationId: "integrations.projects.locations.products.authConfigs.create",
      inputSchema: authConfigCreateSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsAuthConfigsCreate({
          ...commonArgs(i),
          parent: i.parent,
          body: i.body,
          clientCertificateEncryptedPrivateKey: i.clientCertificateEncryptedPrivateKey,
          clientCertificatePassphrase: i.clientCertificatePassphrase,
          clientCertificateSslCertificate: i.clientCertificateSslCertificate,
        }),
    }),
    tool(client, {
      name: "integrations_certificates_list",
      description: "Lists all the certificates that match the filter, restricted to the current client.",
      method: "GET",
      path: "/v1alpha/{parent}/certificates",
      operationId: "integrations.projects.locations.products.certificates.list",
      inputSchema: certificateListSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsCertificatesList({
          ...commonArgs(i),
          parent: i.parent,
          filter: i.filter,
          pageSize: i.pageSize,
          pageToken: i.pageToken,
          readMask: i.readMask,
        }),
    }),
    tool(client, {
      name: "integrations_certificates_create",
      description: "Creates a new certificate registered to the trawler service and encrypted using Cloud KMS.",
      method: "POST",
      path: "/v1alpha/{parent}/certificates",
      operationId: "integrations.projects.locations.products.certificates.create",
      inputSchema: certificateCreateSchema,
      call: (c, i) => c.integrationsProjectsLocationsProductsCertificatesCreate({ parent: i.parent, body: i.body }),
    }),
    tool(client, {
      name: "integrations_connections_list",
      description: "Lists Connections in a given project and location.",
      method: "GET",
      path: "/v1alpha/{parent}/connections",
      operationId: "integrations.projects.locations.connections.list",
      inputSchema: connectionListSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsConnectionsList({
          ...commonArgs(i),
          parent: i.parent,
          filter: i.filter,
          orderBy: i.orderBy,
          pageSize: i.pageSize,
          pageToken: i.pageToken,
        }),
    }),
    tool(client, {
      name: "integrations_executions_list",
      description: "Lists the results of all the integration executions.",
      method: "GET",
      path: "/v1alpha/{parent}/executions",
      operationId: "integrations.projects.locations.products.integrations.executions.list",
      inputSchema: executionListSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsIntegrationsExecutionsList({
          ...commonArgs(i),
          parent: i.parent,
          filter: i.filter,
          filterParamsCustomFilter: i.filterParamsCustomFilter,
          filterParamsEndTime: i.filterParamsEndTime,
          filterParamsEventStatuses: i.filterParamsEventStatuses,
          filterParamsExecutionId: i.filterParamsExecutionId,
          filterParamsParameterKey: i.filterParamsParameterKey,
          filterParamsParameterPairKey: i.filterParamsParameterPairKey,
          filterParamsParameterPairValue: i.filterParamsParameterPairValue,
          filterParamsParameterType: i.filterParamsParameterType,
          filterParamsParameterValue: i.filterParamsParameterValue,
          filterParamsStartTime: i.filterParamsStartTime,
          filterParamsTaskStatuses: i.filterParamsTaskStatuses,
          filterParamsWorkflowName: i.filterParamsWorkflowName,
          orderBy: i.orderBy,
          pageSize: i.pageSize,
          pageToken: i.pageToken,
          readMask: i.readMask,
          refreshAcl: i.refreshAcl,
          truncateParams: i.truncateParams,
        }),
    }),
    tool(client, {
      name: "integrations_list",
      description: "Returns the list of all integrations in the specified project.",
      method: "GET",
      path: "/v1alpha/{parent}/integrations",
      operationId: "integrations.projects.locations.products.integrations.list",
      inputSchema: integrationListSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsIntegrationsList({
          ...commonArgs(i),
          parent: i.parent,
          filter: i.filter,
          orderBy: i.orderBy,
          pageSize: i.pageSize,
          pageToken: i.pageToken,
        }),
    }),
    tool(client, {
      name: "integrations_runtimeActionSchemas_list",
      description: "Lists the JSON schemas for the inputs and outputs of actions, filtered by action name.",
      method: "GET",
      path: "/v1alpha/{parent}/runtimeActionSchemas",
      operationId: "integrations.projects.locations.connections.runtimeActionSchemas.list",
      inputSchema: runtimeActionSchemaListSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsConnectionsRuntimeActionSchemasList({
          ...commonArgs(i),
          parent: i.parent,
          filter: i.filter,
          pageSize: i.pageSize,
          pageToken: i.pageToken,
        }),
    }),
    tool(client, {
      name: "integrations_runtimeEntitySchemas_list",
      description: "Lists the JSON schemas for the properties of runtime entities, filtered by entity name.",
      method: "GET",
      path: "/v1alpha/{parent}/runtimeEntitySchemas",
      operationId: "integrations.projects.locations.connections.runtimeEntitySchemas.list",
      inputSchema: runtimeEntitySchemaListSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsConnectionsRuntimeEntitySchemasList({
          ...commonArgs(i),
          parent: i.parent,
          filter: i.filter,
          pageSize: i.pageSize,
          pageToken: i.pageToken,
        }),
    }),
    tool(client, {
      name: "integrations_sfdcChannels_list",
      description: "Lists all sfdc channels that match the filter for the current client.",
      method: "GET",
      path: "/v1alpha/{parent}/sfdcChannels",
      operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.list",
      inputSchema: sfdcChannelListSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsSfdcInstancesSfdcChannelsList({
          ...commonArgs(i),
          parent: i.parent,
          filter: i.filter,
          pageSize: i.pageSize,
          pageToken: i.pageToken,
          readMask: i.readMask,
        }),
    }),
    tool(client, {
      name: "integrations_sfdcChannels_create",
      description: "Creates an sfdc channel record and stores it in Spanner.",
      method: "POST",
      path: "/v1alpha/{parent}/sfdcChannels",
      operationId: "integrations.projects.locations.sfdcInstances.sfdcChannels.create",
      inputSchema: sfdcChannelCreateSchema,
      call: (c, i) => c.integrationsProjectsLocationsSfdcInstancesSfdcChannelsCreate({ parent: i.parent, body: i.body }),
    }),
    tool(client, {
      name: "integrations_sfdcInstances_list",
      description: "Lists all sfdc instances that match the filter for the current client.",
      method: "GET",
      path: "/v1alpha/{parent}/sfdcInstances",
      operationId: "integrations.projects.locations.sfdcInstances.list",
      inputSchema: sfdcInstanceListSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsSfdcInstancesList({
          ...commonArgs(i),
          parent: i.parent,
          filter: i.filter,
          pageSize: i.pageSize,
          pageToken: i.pageToken,
          readMask: i.readMask,
        }),
    }),
    tool(client, {
      name: "integrations_sfdcInstances_create",
      description: "Creates an sfdc instance record and stores it in Spanner.",
      method: "POST",
      path: "/v1alpha/{parent}/sfdcInstances",
      operationId: "integrations.projects.locations.sfdcInstances.create",
      inputSchema: sfdcInstanceCreateSchema,
      call: (c, i) => c.integrationsProjectsLocationsSfdcInstancesCreate({ parent: i.parent, body: i.body }),
    }),
    tool(client, {
      name: "integrations_suspensions_list",
      description: "Lists suspensions associated with a specific execution that the caller may resolve.",
      method: "GET",
      path: "/v1alpha/{parent}/suspensions",
      operationId: "integrations.projects.locations.products.integrations.executions.suspensions.list",
      inputSchema: suspensionListSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsIntegrationsExecutionsSuspensionsList({
          ...commonArgs(i),
          parent: i.parent,
          filter: i.filter,
          orderBy: i.orderBy,
          pageSize: i.pageSize,
          pageToken: i.pageToken,
        }),
    }),
    tool(client, {
      name: "integrations_templateVersions_list",
      description: "Returns the list of all IntegrationTemplateVersions in the specified project.",
      method: "GET",
      path: "/v1alpha/{parent}/versions",
      operationId: "integrations.projects.locations.products.integrationtemplates.versions.list",
      inputSchema: templateVersionListSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsIntegrationtemplatesVersionsList({
          ...commonArgs(i),
          parent: i.parent,
          filter: i.filter,
          pageSize: i.pageSize,
          pageToken: i.pageToken,
        }),
    }),
    tool(client, {
      name: "integrations_templateVersions_create",
      description: "Creates an IntegrationTemplateVersion.",
      method: "POST",
      path: "/v1alpha/{parent}/versions",
      operationId: "integrations.projects.locations.products.integrationtemplates.versions.create",
      inputSchema: templateVersionCreateSchema,
      call: (c, i) =>
        c.integrationsProjectsLocationsProductsIntegrationtemplatesVersionsCreate({
          ...commonArgs(i),
          parent: i.parent,
          body: i.body,
          newIntegration: i.newIntegration,
        }),
    }),
    tool(client, {
      name: "integrations_versions_upload",
      description: "Uploads an integration from a previously downloaded integration representation.",
      method: "POST",
      path: "/v1alpha/{parent}/versions:upload",
      operationId: "integrations.projects.locations.products.integrations.versions.upload",
      inputSchema: uploadVersionSchema,
      call: (c, i) => c.integrationsProjectsLocationsProductsIntegrationsVersionsUpload({ parent: i.parent, body: i.body }),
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
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
