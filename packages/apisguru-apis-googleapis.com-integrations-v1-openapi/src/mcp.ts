/**
 * Semantic MCP (Model Context Protocol) server surface for the Google
 * Application Integration API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link IntegrationsClient}.
 */
import { z } from "zod";
import { IntegrationsClient } from "./client";

/** A single MCP tool exposing one Application Integration operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: IntegrationsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: IntegrationsClient) => Promise<unknown>;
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
    handler: (args: unknown, client: IntegrationsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Fully qualified Google Cloud resource name, e.g. projects/{project}/locations/{location}/...");

const parentPath = z
  .string()
  .min(1)
  .max(1024)
  .describe("Parent resource name, e.g. projects/{project}/locations/{location}");

const jsonBody = z.record(z.string(), z.unknown()).describe("JSON request body forwarded to the API");

const pageSize = z.number().int().positive().max(1000).optional().describe("Maximum number of entries to return");
const pageToken = z.string().min(1).optional().describe("Token returned by a previous list call");
const filter = z.string().optional().describe("Server-side filter expression");
const orderBy = z.string().optional().describe("Server-side sort order");
const readMask = z.string().optional().describe("Field mask applied to the response");

const listQuery = z
  .object({ filter, pageSize, pageToken, readMask })
  .strict()
  .describe("Pagination and filtering options");

const uploadParams = z
  .object({
    "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format"),
    access_token: z.string().optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
    callback: z.string().optional().describe("JSONP callback name"),
    fields: z.string().optional().describe("Partial response field selector"),
    key: z.string().optional().describe("API key"),
    oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
    quotaUser: z.string().max(40).optional().describe("Opaque quota identifier"),
    upload_protocol: z.string().optional().describe("Upload protocol"),
    uploadType: z.string().optional().describe("Legacy upload protocol"),
  })
  .strict();

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "callback_generate_token",
    description: "Combines an auth code with the client id/secret to retrieve access tokens from the token endpoint.",
    method: "GET",
    path: "/v1/callback:generateToken",
    inputSchema: z
      .object({
        code: z.string().optional().describe("The auth code for the given request"),
        gcpProjectId: z.string().optional().describe("The GCP project id of the request"),
        product: z.enum(["UNSPECIFIED_PRODUCT", "IP", "APIGEE", "SECURITY"]).optional().describe("Which product sends the request"),
        redirectUri: z.string().optional().describe("Redirect uri of the auth code request"),
        state: z.string().optional().describe("The auth config id for the given request"),
      })
      .strict(),
    handler: (input, client) => client.callbackGenerateToken(input),
  }),
  defineTool({
    name: "connector_platform_regions_enumerate",
    description: "Enumerates the regions for which Connector Platform is provisioned.",
    method: "GET",
    path: "/v1/connectorPlatformRegions:enumerate",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.connectorPlatformRegionsEnumerate(),
  }),
  defineTool({
    name: "takeover_edit_lock",
    description: "Clears the draft lock and creates a new draft version locked by the caller.",
    method: "POST",
    path: "/v1/{integrationVersion}:takeoverEditLock",
    inputSchema: z
      .object({
        integrationVersion: z.string().min(1).describe("The version resource name to take over"),
        body: jsonBody.optional(),
      })
      .strict(),
    handler: (input, client) => client.takeoverEditLock(input.integrationVersion, input.body),
  }),
  defineTool({
    name: "delete_sfdc_channel",
    description: "Deletes an SFDC channel.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.deleteSfdcChannel(input.name),
  }),
  defineTool({
    name: "get_sfdc_channel",
    description: "Gets an SFDC channel, failing with NOT_FOUND when it does not exist.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.getSfdcChannel(input.name),
  }),
  defineTool({
    name: "patch_sfdc_channel",
    description: "Updates an SFDC channel and returns the updated channel.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        body: jsonBody.optional(),
        updateMask: z.string().optional().describe("Fields that have been modified"),
        clientCertificatePassphrase: z.string().optional().describe("Passphrase protecting the private key"),
        clientCertificateSslCertificate: z.string().optional().describe("PEM encoded SSL certificate"),
      })
      .strict(),
    handler: (input, client) =>
      client.patchSfdcChannel(input.name, input.body, {
        updateMask: input.updateMask,
        clientCertificatePassphrase: input.clientCertificatePassphrase,
        clientCertificateSslCertificate: input.clientCertificateSslCertificate,
      }),
  }),
  defineTool({
    name: "cancel_execution",
    description: "Cancels a running integration execution.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z.object({ name: resourceName, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.cancelExecution(input.name, input.body),
  }),
  defineTool({
    name: "download_integration_version",
    description: "Downloads an integration version as JSON or YAML content.",
    method: "GET",
    path: "/v1/{name}:download",
    inputSchema: z
      .object({
        name: resourceName,
        fileFormat: z.enum(["FILE_FORMAT_UNSPECIFIED", "JSON", "YAML"]).optional().describe("File format for download"),
      })
      .strict(),
    handler: (input, client) => client.downloadIntegrationVersion(input.name, input.fileFormat),
  }),
  defineTool({
    name: "execute_integration",
    description: "Executes an integration synchronously by trigger id.",
    method: "POST",
    path: "/v1/{name}:execute",
    inputSchema: z.object({ name: resourceName, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.executeIntegration(input.name, input.body),
  }),
  defineTool({
    name: "lift_suspension",
    description: "Lifts a suspension and stores its resolution on the suspension task.",
    method: "POST",
    path: "/v1/{name}:lift",
    inputSchema: z.object({ name: resourceName, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.liftSuspension(input.name, input.body),
  }),
  defineTool({
    name: "publish_integration_version",
    description: "Publishes an integration version, releasing any existing edit lock.",
    method: "POST",
    path: "/v1/{name}:publish",
    inputSchema: z.object({ name: resourceName, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.publishIntegrationVersion(input.name, input.body),
  }),
  defineTool({
    name: "resolve_suspension",
    description: "Resolves (lifts or rejects) one or more suspensions of an execution.",
    method: "POST",
    path: "/v1/{name}:resolve",
    inputSchema: z.object({ name: resourceName, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.resolveSuspension(input.name, input.body),
  }),
  defineTool({
    name: "schedule_integration",
    description: "Schedules an integration execution at a given time using a trigger id.",
    method: "POST",
    path: "/v1/{name}:schedule",
    inputSchema: z.object({ name: resourceName, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.scheduleIntegration(input.name, input.body),
  }),
  defineTool({
    name: "test_integration",
    description: "Executes a draft integration version for testing.",
    method: "POST",
    path: "/v1/{name}:test",
    inputSchema: z.object({ name: resourceName, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.testIntegration(input.name, input.body),
  }),
  defineTool({
    name: "unpublish_integration_version",
    description: "Snapshots an ACTIVE integration version back to a non-active state.",
    method: "POST",
    path: "/v1/{name}:unpublish",
    inputSchema: z.object({ name: resourceName, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.unpublishIntegrationVersion(input.name, input.body),
  }),
  defineTool({
    name: "create_apps_script_project",
    description: "Creates an Apps Script project for a location.",
    method: "POST",
    path: "/v1/{parent}/appsScriptProjects",
    inputSchema: z.object({ parent: parentPath, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.createAppsScriptProject(input.parent, input.body),
  }),
  defineTool({
    name: "link_apps_script_project",
    description: "Links an existing Apps Script project to a location.",
    method: "POST",
    path: "/v1/{parent}/appsScriptProjects:link",
    inputSchema: z.object({ parent: parentPath, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.linkAppsScriptProject(input.parent, input.body),
  }),
  defineTool({
    name: "list_auth_configs",
    description: "Lists auth configs owned by the current client.",
    method: "GET",
    path: "/v1/{parent}/authConfigs",
    inputSchema: z.object({ parent: parentPath, query: listQuery.optional() }).strict(),
    handler: (input, client) => client.listAuthConfigs(input.parent, input.query ?? {}),
  }),
  defineTool({
    name: "create_auth_config",
    description: "Creates an auth config, encrypting credentials with Cloud KMS.",
    method: "POST",
    path: "/v1/{parent}/authConfigs",
    inputSchema: z
      .object({
        parent: parentPath,
        body: jsonBody.optional(),
        clientCertificateEncryptedPrivateKey: z.string().optional(),
        clientCertificatePassphrase: z.string().optional(),
        clientCertificateSslCertificate: z.string().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.createAuthConfig(input.parent, input.body, {
        clientCertificateEncryptedPrivateKey: input.clientCertificateEncryptedPrivateKey,
        clientCertificatePassphrase: input.clientCertificatePassphrase,
        clientCertificateSslCertificate: input.clientCertificateSslCertificate,
      }),
  }),
  defineTool({
    name: "list_certificates",
    description: "Lists certificates belonging to the current client.",
    method: "GET",
    path: "/v1/{parent}/certificates",
    inputSchema: z.object({ parent: parentPath, query: listQuery.optional() }).strict(),
    handler: (input, client) => client.listCertificates(input.parent, input.query ?? {}),
  }),
  defineTool({
    name: "create_certificate",
    description: "Registers a new certificate with the trawler service and returns it.",
    method: "POST",
    path: "/v1/{parent}/certificates",
    inputSchema: z.object({ parent: parentPath, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.createCertificate(input.parent, input.body),
  }),
  defineTool({
    name: "get_client_metadata",
    description: "Gets the metadata info for the requested client project.",
    method: "GET",
    path: "/v1/{parent}/clientmetadata",
    inputSchema: z.object({ parent: parentPath }).strict(),
    handler: (input, client) => client.getClientMetadata(input.parent),
  }),
  defineTool({
    name: "get_client",
    description: "Gets the client configuration for a project and location.",
    method: "GET",
    path: "/v1/{parent}/clients",
    inputSchema: z.object({ parent: parentPath }).strict(),
    handler: (input, client) => client.getClient(input.parent),
  }),
  defineTool({
    name: "deprovision_client",
    description: "Disables a GCP project for Application Integration and purges its data.",
    method: "POST",
    path: "/v1/{parent}/clients:deprovision",
    inputSchema: z.object({ parent: parentPath, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.deprovisionClient(input.parent, input.body),
  }),
  defineTool({
    name: "provision_client",
    description: "Provisions a GCP project to use Application Integration.",
    method: "POST",
    path: "/v1/{parent}/clients:provision",
    inputSchema: z.object({ parent: parentPath, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.provisionClient(input.parent, input.body),
  }),
  defineTool({
    name: "switch_client_encryption",
    description: "Updates the client encryption from GMEK to CMEK.",
    method: "POST",
    path: "/v1/{parent}/clients:switch",
    inputSchema: z.object({ parent: parentPath, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.switchClientEncryption(input.parent, input.body),
  }),
  defineTool({
    name: "create_cloud_function",
    description: "Creates a Cloud Function project used by an integration.",
    method: "POST",
    path: "/v1/{parent}/cloudFunctions",
    inputSchema: z.object({ parent: parentPath, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.createCloudFunction(input.parent, input.body),
  }),
  defineTool({
    name: "list_connections",
    description: "Lists Connections in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/connections",
    inputSchema: z
      .object({
        parent: parentPath,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: pageSize,
        pageToken: pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.listConnections(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_executions",
    description: "Lists the results of all integration executions with filtering and ordering.",
    method: "GET",
    path: "/v1/{parent}/executions",
    inputSchema: z
      .object({
        parent: parentPath,
        filter: z.string().optional(),
        customFilter: z.string().optional(),
        endTime: z.string().optional(),
        eventStatuses: z.array(z.string()).optional(),
        executionId: z.string().optional(),
        parameterKey: z.string().optional(),
        parameterPairKey: z.string().optional(),
        parameterPairValue: z.string().optional(),
        parameterType: z.string().optional(),
        parameterValue: z.string().optional(),
        startTime: z.string().optional(),
        taskStatuses: z.array(z.string()).optional(),
        workflowName: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: pageSize,
        pageToken: pageToken,
        readMask: readMask,
        refreshAcl: z.boolean().optional(),
        truncateParams: z.boolean().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listExecutions(input.parent, {
        filter: input.filter,
        "filterParams.customFilter": input.customFilter,
        "filterParams.endTime": input.endTime,
        "filterParams.eventStatuses": input.eventStatuses,
        "filterParams.executionId": input.executionId,
        "filterParams.parameterKey": input.parameterKey,
        "filterParams.parameterPairKey": input.parameterPairKey,
        "filterParams.parameterPairValue": input.parameterPairValue,
        "filterParams.parameterType": input.parameterType,
        "filterParams.parameterValue": input.parameterValue,
        "filterParams.startTime": input.startTime,
        "filterParams.taskStatuses": input.taskStatuses,
        "filterParams.workflowName": input.workflowName,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        readMask: input.readMask,
        refreshAcl: input.refreshAcl,
        truncateParams: input.truncateParams,
      }),
  }),
  defineTool({
    name: "list_integrations",
    description: "Returns the list of all integrations in the specified project.",
    method: "GET",
    path: "/v1/{parent}/integrations",
    inputSchema: z
      .object({
        parent: parentPath,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: pageSize,
        pageToken: pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.listIntegrations(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_runtime_action_schemas",
    description: "Lists the JSON schemas for the inputs and outputs of actions.",
    method: "GET",
    path: "/v1/{parent}/runtimeActionSchemas",
    inputSchema: z
      .object({ parent: parentPath, filter: z.string().optional(), pageSize: pageSize, pageToken: pageToken })
      .strict(),
    handler: (input, client) =>
      client.listRuntimeActionSchemas(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_runtime_entity_schemas",
    description: "Lists the JSON schemas for the properties of runtime entities.",
    method: "GET",
    path: "/v1/{parent}/runtimeEntitySchemas",
    inputSchema: z
      .object({ parent: parentPath, filter: z.string().optional(), pageSize: pageSize, pageToken: pageToken })
      .strict(),
    handler: (input, client) =>
      client.listRuntimeEntitySchemas(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_sfdc_channels",
    description: "Lists all SFDC channels that match the filter for the current client.",
    method: "GET",
    path: "/v1/{parent}/sfdcChannels",
    inputSchema: z.object({ parent: parentPath, query: listQuery.optional() }).strict(),
    handler: (input, client) => client.listSfdcChannels(input.parent, input.query ?? {}),
  }),
  defineTool({
    name: "create_sfdc_channel",
    description: "Creates an SFDC channel record and returns the stored channel.",
    method: "POST",
    path: "/v1/{parent}/sfdcChannels",
    inputSchema: z.object({ parent: parentPath, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.createSfdcChannel(input.parent, input.body),
  }),
  defineTool({
    name: "list_sfdc_instances",
    description: "Lists all SFDC instances that match the filter for the current client.",
    method: "GET",
    path: "/v1/{parent}/sfdcInstances",
    inputSchema: z.object({ parent: parentPath, query: listQuery.optional() }).strict(),
    handler: (input, client) => client.listSfdcInstances(input.parent, input.query ?? {}),
  }),
  defineTool({
    name: "create_sfdc_instance",
    description: "Creates an SFDC instance record and returns the stored instance.",
    method: "POST",
    path: "/v1/{parent}/sfdcInstances",
    inputSchema: z.object({ parent: parentPath, body: jsonBody.optional() }).strict(),
    handler: (input, client) => client.createSfdcInstance(input.parent, input.body),
  }),
  defineTool({
    name: "list_suspensions",
    description: "Lists suspensions associated with a specific execution.",
    method: "GET",
    path: "/v1/{parent}/suspensions",
    inputSchema: z
      .object({
        parent: parentPath,
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: pageSize,
        pageToken: pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.listSuspensions(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_integration_versions",
    description: "Returns the list of all integration versions in the specified project.",
    method: "GET",
    path: "/v1/{parent}/versions",
    inputSchema: z
      .object({
        parent: parentPath,
        fieldMask: z.string().optional(),
        filter: z.string().optional(),
        orderBy: z.string().optional(),
        pageSize: pageSize,
        pageToken: pageToken,
      })
      .strict(),
    handler: (input, client) =>
      client.listIntegrationVersions(input.parent, {
        fieldMask: input.fieldMask,
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_integration_version",
    description: "Creates an integration with a draft version in the specified project.",
    method: "POST",
    path: "/v1/{parent}/versions",
    inputSchema: z
      .object({
        parent: parentPath,
        body: jsonBody.optional(),
        createSampleIntegrations: z.boolean().optional(),
        newIntegration: z.boolean().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.createIntegrationVersion(input.parent, input.body, {
        createSampleIntegrations: input.createSampleIntegrations,
        newIntegration: input.newIntegration,
      }),
  }),
  defineTool({
    name: "upload_integration_version",
    description: "Uploads an integration version from its string representation.",
    method: "POST",
    path: "/v1/{parent}/versions:upload",
    inputSchema: z.object({ parent: parentPath, body: jsonBody.optional(), uploadParams: uploadParams.optional() }).strict(),
    handler: (input, client) => client.uploadIntegrationVersion(input.parent, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: IntegrationsClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
