import { z } from "zod";
import { ApiError, OrchidClient, type ListOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the API entity service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-apimanagement-apimapis-2017-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const SERVICE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const APIS_PATH = `${SERVICE_BASE}/apis`;
const API_PATH = `${APIS_PATH}/{apiId}`;
const OPERATIONS_PATH = `${API_PATH}/operations`;
const OPERATION_PATH = `${OPERATIONS_PATH}/{operationId}`;
const OPERATION_POLICIES_PATH = `${OPERATION_PATH}/policies`;
const OPERATION_POLICY_PATH = `${OPERATION_POLICIES_PATH}/{policyId}`;
const API_POLICIES_PATH = `${API_PATH}/policies`;
const API_POLICY_PATH = `${API_POLICIES_PATH}/{policyId}`;
const API_DIAGNOSTICS_PATH = `${API_PATH}/diagnostics`;
const API_DIAGNOSTIC_PATH = `${API_DIAGNOSTICS_PATH}/{diagnosticId}`;
const API_DIAGNOSTIC_LOGGERS_PATH = `${API_DIAGNOSTIC_PATH}/loggers`;
const API_DIAGNOSTIC_LOGGER_PATH = `${API_DIAGNOSTIC_LOGGERS_PATH}/{loggerid}`;
const API_ISSUES_PATH = `${API_PATH}/issues`;
const API_ISSUE_PATH = `${API_ISSUES_PATH}/{issueId}`;
const API_ISSUE_ATTACHMENTS_PATH = `${API_ISSUE_PATH}/attachments`;
const API_ISSUE_ATTACHMENT_PATH = `${API_ISSUE_ATTACHMENTS_PATH}/{attachmentId}`;
const API_ISSUE_COMMENTS_PATH = `${API_ISSUE_PATH}/comments`;
const API_ISSUE_COMMENT_PATH = `${API_ISSUE_COMMENTS_PATH}/{commentId}`;
const API_RELEASES_PATH = `${API_PATH}/releases`;
const API_RELEASE_PATH = `${API_RELEASES_PATH}/{releaseId}`;
const API_REVISIONS_PATH = `${API_PATH}/revisions`;
const API_SCHEMAS_PATH = `${API_PATH}/schemas`;
const API_SCHEMA_PATH = `${API_SCHEMAS_PATH}/{schemaId}`;
const API_PRODUCTS_PATH = `${API_PATH}/products`;
const APIS_BY_TAGS_PATH = `${SERVICE_BASE}/apisByTags`;

const entityId = (description: string): z.ZodString =>
  z.string().min(1).max(256).regex(/^[^*#&+:<>?]+$/).describe(description);

const subscriptionId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify a Microsoft Azure subscription");
const resourceGroupName = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group");
const serviceName = z
  .string()
  .min(1)
  .max(50)
  .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
  .describe("The name of the API Management service");
const apiId = entityId("API identifier or revision identifier (`;rev=n`). Unique in the service instance");
const operationId = entityId("Operation identifier within an API. Unique in the service instance");
const diagnosticId = entityId("Diagnostic identifier. Unique in the service instance");
const loggerid = entityId("Logger identifier. Unique in the service instance");
const issueId = entityId("Issue identifier. Unique in the service instance");
const attachmentId = entityId("Attachment identifier within an Issue");
const commentId = entityId("Comment identifier within an Issue");
const releaseId = entityId("Release identifier within an API");
const schemaId = entityId("Schema identifier within an API");
const policyId = z.enum(["policy"]).describe("The identifier of the Policy");
const ifMatch = z
  .string()
  .min(1)
  .describe("ETag of the entity; it must match the current state or be * for an unconditional operation");
const apiVersion = z.string().min(1).optional().describe("Client API version override (defaults to 2017-03-01)");
const filter = z.string().optional().describe("OData filter expression");
const top = z.number().int().min(1).optional().describe("Number of records to return");
const skip = z.number().int().min(0).optional().describe("Number of records to skip");

const baseFields = { subscriptionId, resourceGroupName, serviceName, apiVersion };
const apiFields = { ...baseFields, apiId };
const operationFields = { ...apiFields, operationId };
const operationPolicyFields = { ...operationFields, policyId };
const apiPolicyFields = { ...apiFields, policyId };
const diagnosticFields = { ...apiFields, diagnosticId };
const diagnosticLoggerFields = { ...diagnosticFields, loggerid };
const issueFields = { ...apiFields, issueId };
const attachmentFields = { ...issueFields, attachmentId };
const commentFields = { ...issueFields, commentId };
const releaseFields = { ...apiFields, releaseId };
const schemaFields = { ...apiFields, schemaId };
const listFields = { filter, top, skip };

const resourceFields = { id: z.string().optional(), name: z.string().optional(), type: z.string().optional() };

const parameterSchema = z
  .object({
    name: z.string(),
    type: z.string(),
    defaultValue: z.string().optional(),
    description: z.string().optional(),
    required: z.boolean().optional(),
    values: z.array(z.string()).optional(),
  })
  .strict();

const representationSchema = z
  .object({
    contentType: z.string(),
    sample: z.string().optional(),
    schemaId: z.string().optional(),
    typeName: z.string().optional(),
    formParameters: z.array(parameterSchema).optional(),
  })
  .strict();

const apiPropertiesSchema = z
  .object({
    apiRevision: z.string().min(1).max(100).optional(),
    apiVersion: z.string().max(100).optional(),
    apiVersionSetId: z.string().optional(),
    authenticationSettings: z
      .object({
        oAuth2: z
          .object({ authorizationServerId: z.string().optional(), scope: z.string().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    description: z.string().optional(),
    isCurrent: z.boolean().optional(),
    isOnline: z.boolean().optional(),
    subscriptionKeyParameterNames: z
      .object({ header: z.string().optional(), query: z.string().optional() })
      .strict()
      .optional(),
    type: z.enum(["http", "soap"]).optional(),
    apiVersionSet: z
      .object({
        properties: z
          .object({
            description: z.string().optional(),
            versionHeaderName: z.string().min(1).max(100).optional(),
            versionQueryName: z.string().min(1).max(100).optional(),
            displayName: z.string().min(1).max(100),
            versioningScheme: z.enum(["Segment", "Query", "Header"]),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    displayName: z.string().min(1).max(300).optional(),
    path: z.string().min(0).max(400).optional(),
    protocols: z.array(z.enum(["http", "https"])).optional(),
    serviceUrl: z.string().min(1).max(2000).optional(),
  })
  .strict();

const apiContractSchema = z
  .object({ ...resourceFields, properties: apiPropertiesSchema.optional() })
  .strict();

const apiCreateOrUpdateSchema = z
  .object({
    ...resourceFields,
    properties: apiPropertiesSchema
      .extend({
        contentFormat: z
          .enum(["wadl-xml", "wadl-link-json", "swagger-json", "swagger-link-json", "wsdl", "wsdl-link"])
          .optional(),
        contentValue: z.string().optional(),
        wsdlSelector: z
          .object({ wsdlEndpointName: z.string().optional(), wsdlServiceName: z.string().optional() })
          .strict()
          .optional(),
      })
      .optional(),
  })
  .strict();

const diagnosticContractSchema = z
  .object({ ...resourceFields, properties: z.object({ enabled: z.boolean() }).strict().optional() })
  .strict();

const issueContractSchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        apiId: z.string().optional(),
        createdDate: z.string().optional(),
        description: z.string(),
        state: z.enum(["proposed", "open", "removed", "resolved", "closed"]).optional(),
        title: z.string(),
        userId: z.string(),
      })
      .strict()
      .optional(),
  })
  .strict();

const attachmentContractSchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({ content: z.string(), contentFormat: z.string(), title: z.string() })
      .strict()
      .optional(),
  })
  .strict();

const commentContractSchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({ createdDate: z.string().optional(), text: z.string(), userId: z.string() })
      .strict()
      .optional(),
  })
  .strict();

const operationPropertiesSchema = z
  .object({
    description: z.string().max(1000).optional(),
    policies: z.string().optional(),
    request: z
      .object({
        description: z.string().optional(),
        headers: z.array(parameterSchema).optional(),
        queryParameters: z.array(parameterSchema).optional(),
        representations: z.array(representationSchema).optional(),
      })
      .strict()
      .optional(),
    responses: z
      .array(
        z
          .object({
            description: z.string().optional(),
            headers: z.array(parameterSchema).optional(),
            representations: z.array(representationSchema).optional(),
            statusCode: z.number().int().min(100).max(599),
          })
          .strict()
      )
      .optional(),
    templateParameters: z.array(parameterSchema).optional(),
    displayName: z.string().min(1).max(300).optional(),
    method: z.string().min(1).optional(),
    urlTemplate: z.string().min(1).max(1000).optional(),
  })
  .strict();

const operationContractSchema = z
  .object({ ...resourceFields, properties: operationPropertiesSchema.optional() })
  .strict();

const operationCreateContractSchema = z
  .object({
    ...resourceFields,
    properties: operationPropertiesSchema
      .extend({
        displayName: z.string().min(1).max(300),
        method: z.string().min(1),
        urlTemplate: z.string().min(1).max(1000),
      })
      .optional(),
  })
  .strict();

const releaseContractSchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        apiId: z.string().optional(),
        createdDateTime: z.string().optional(),
        notes: z.string().optional(),
        updatedDateTime: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const schemaContractSchema = z
  .object({
    ...resourceFields,
    properties: z
      .object({
        contentType: z.string(),
        document: z.object({ value: z.string().optional() }).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const policyContractSchema = z
  .object({ ...resourceFields, properties: z.object({ policyContent: z.string() }).strict().optional() })
  .strict();

const policyContentSchema = z
  .union([z.string().min(1), policyContractSchema])
  .describe("The policy document: raw XML text or a Policy Contract with `properties.policyContent`");

const acceptSchema = z
  .enum([
    "application/vnd.swagger.link+json",
    "application/vnd.sun.wadl.link+json",
    "application/vnd.ms.wsdl.link+xml",
  ])
  .describe("Format in which to export the API definition");

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (parsed: z.infer<Schema>, client: OrchidClient) => Promise<unknown>;
}

type ToolFactory = (client: OrchidClient) => McpTool;

function defineTool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): ToolFactory {
  return (client) => ({
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.schema,
    handler: (input) => run(definition.schema, input, (parsed) => definition.execute(parsed, client)),
  });
}

function listArgs(parsed: { filter?: string; top?: number; skip?: number }): ListOptions {
  return { filter: parsed.filter, top: parsed.top, skip: parsed.skip };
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

const serviceListSchema = z.object({ ...baseFields, ...listFields }).strict();
const apiReadSchema = z.object({ ...apiFields }).strict();
const apiWriteSchema = z.object({ ...apiFields, ifMatch }).strict();
const apiListSchema = z.object({ ...apiFields, ...listFields }).strict();
const operationReadSchema = z.object({ ...operationFields }).strict();
const operationWriteSchema = z.object({ ...operationFields, ifMatch }).strict();
const operationPolicyReadSchema = z.object({ ...operationPolicyFields }).strict();
const operationPolicyWriteSchema = z
  .object({ ...operationPolicyFields, ifMatch, policy: policyContentSchema })
  .strict();
const apiPolicyReadSchema = z.object({ ...apiPolicyFields }).strict();
const apiPolicyWriteSchema = z.object({ ...apiPolicyFields, ifMatch, policy: policyContentSchema }).strict();
const diagnosticReadSchema = z.object({ ...diagnosticFields }).strict();
const diagnosticWriteSchema = z.object({ ...diagnosticFields, ifMatch }).strict();
const diagnosticLoggerSchema = z.object({ ...diagnosticLoggerFields }).strict();
const issueReadSchema = z.object({ ...issueFields }).strict();
const issueWriteSchema = z.object({ ...issueFields, ifMatch }).strict();
const releaseReadSchema = z.object({ ...releaseFields }).strict();
const releaseWriteSchema = z.object({ ...releaseFields, ifMatch }).strict();
const schemaReadSchema = z.object({ ...schemaFields }).strict();
const schemaWriteSchema = z.object({ ...schemaFields, ifMatch }).strict();

const TOOL_FACTORIES: readonly ToolFactory[] = [
  defineTool({
    name: "api_list_by_service",
    description:
      "Lists all APIs of the API Management service instance: GET .../service/{serviceName}/apis with OData filter, top and skip.",
    method: "GET",
    path: APIS_PATH,
    operationId: "Api_ListByService",
    schema: serviceListSchema,
    execute: (p, c) => c.apiListByService(p, listArgs(p)),
  }),
  defineTool({
    name: "api_delete",
    description: "Deletes the specified API of the API Management service instance: DELETE .../apis/{apiId}.",
    method: "DELETE",
    path: API_PATH,
    operationId: "Api_Delete",
    schema: apiWriteSchema,
    execute: async (p, c) => {
      await c.apiDelete(p, p.ifMatch);
      return "204 No Content: API deleted";
    },
  }),
  defineTool({
    name: "api_get",
    description: "Gets the details of the API specified by its identifier: GET .../apis/{apiId}.",
    method: "GET",
    path: API_PATH,
    operationId: "Api_Get",
    schema: apiReadSchema,
    execute: (p, c) => c.apiGet(p),
  }),
  defineTool({
    name: "api_get_entity_tag",
    description:
      "Gets the entity state (Etag) version of the API: HEAD .../apis/{apiId}. Returns the ETag response header.",
    method: "HEAD",
    path: API_PATH,
    operationId: "Api_GetEntityTag",
    schema: apiReadSchema,
    execute: (p, c) => c.apiGetEntityTag(p),
  }),
  defineTool({
    name: "api_update",
    description: "Updates the specified API of the API Management service instance: PATCH .../apis/{apiId}.",
    method: "PATCH",
    path: API_PATH,
    operationId: "Api_Update",
    schema: z.object({ ...apiFields, ifMatch, body: apiContractSchema }).strict(),
    execute: async (p, c) => {
      await c.apiUpdate(p, p.body, p.ifMatch);
      return "204 No Content: API updated";
    },
  }),
  defineTool({
    name: "api_create_or_update",
    description:
      "Creates a new API or updates an existing one: PUT .../apis/{apiId}. Import a definition via contentFormat/contentValue.",
    method: "PUT",
    path: API_PATH,
    operationId: "Api_CreateOrUpdate",
    schema: z.object({ ...apiFields, ifMatch: ifMatch.optional(), body: apiCreateOrUpdateSchema }).strict(),
    execute: (p, c) => c.apiCreateOrUpdate(p, p.body, p.ifMatch),
  }),
  defineTool({
    name: "api_export_get",
    description:
      "Gets the API details in the requested format as a Storage Blob link valid for 5 minutes: GET .../apis/{apiId}?export=true.",
    method: "GET",
    path: `${API_PATH}?export=true`,
    operationId: "ApiExport_Get",
    schema: z.object({ ...apiFields, accept: acceptSchema }).strict(),
    execute: (p, c) => c.apiExportGet(p, p.accept),
  }),
  defineTool({
    name: "api_list_by_tags",
    description: "Lists a collection of APIs associated with tags: GET .../service/{serviceName}/apisByTags.",
    method: "GET",
    path: APIS_BY_TAGS_PATH,
    operationId: "Api_ListByTags",
    schema: serviceListSchema,
    execute: (p, c) => c.apiListByTags(p, listArgs(p)),
  }),
  defineTool({
    name: "api_diagnostic_list_by_service",
    description: "Lists all diagnostics of an API: GET .../apis/{apiId}/diagnostics.",
    method: "GET",
    path: API_DIAGNOSTICS_PATH,
    operationId: "ApiDiagnostic_ListByService",
    schema: apiListSchema,
    execute: (p, c) => c.apiDiagnosticListByService(p, listArgs(p)),
  }),
  defineTool({
    name: "api_diagnostic_delete",
    description: "Deletes the specified Diagnostic from an API: DELETE .../diagnostics/{diagnosticId}.",
    method: "DELETE",
    path: API_DIAGNOSTIC_PATH,
    operationId: "ApiDiagnostic_Delete",
    schema: diagnosticWriteSchema,
    execute: async (p, c) => {
      await c.apiDiagnosticDelete(p, p.ifMatch);
      return "204 No Content: diagnostic deleted";
    },
  }),
  defineTool({
    name: "api_diagnostic_get",
    description: "Gets the details of the Diagnostic for an API: GET .../diagnostics/{diagnosticId}.",
    method: "GET",
    path: API_DIAGNOSTIC_PATH,
    operationId: "ApiDiagnostic_Get",
    schema: diagnosticReadSchema,
    execute: (p, c) => c.apiDiagnosticGet(p),
  }),
  defineTool({
    name: "api_diagnostic_head",
    description: "Gets the entity state (Etag) version of the Diagnostic: HEAD .../diagnostics/{diagnosticId}.",
    method: "HEAD",
    path: API_DIAGNOSTIC_PATH,
    operationId: "ApiDiagnostic_Head",
    schema: diagnosticReadSchema,
    execute: (p, c) => c.apiDiagnosticHead(p),
  }),
  defineTool({
    name: "api_diagnostic_update",
    description: "Updates the details of the Diagnostic for an API: PATCH .../diagnostics/{diagnosticId}.",
    method: "PATCH",
    path: API_DIAGNOSTIC_PATH,
    operationId: "ApiDiagnostic_Update",
    schema: z.object({ ...diagnosticFields, ifMatch, body: diagnosticContractSchema }).strict(),
    execute: async (p, c) => {
      await c.apiDiagnosticUpdate(p, p.body, p.ifMatch);
      return "204 No Content: diagnostic updated";
    },
  }),
  defineTool({
    name: "api_diagnostic_create_or_update",
    description:
      "Creates a new Diagnostic for an API or updates an existing one: PUT .../diagnostics/{diagnosticId}.",
    method: "PUT",
    path: API_DIAGNOSTIC_PATH,
    operationId: "ApiDiagnostic_CreateOrUpdate",
    schema: z
      .object({ ...diagnosticFields, ifMatch: ifMatch.optional(), body: diagnosticContractSchema })
      .strict(),
    execute: (p, c) => c.apiDiagnosticCreateOrUpdate(p, p.body, p.ifMatch),
  }),
  defineTool({
    name: "api_diagnostic_logger_list_by_service",
    description:
      "Lists all loggers associated with the specified Diagnostic of an API: GET .../diagnostics/{diagnosticId}/loggers.",
    method: "GET",
    path: API_DIAGNOSTIC_LOGGERS_PATH,
    operationId: "ApiDiagnosticLogger_ListByService",
    schema: z.object({ ...diagnosticFields, ...listFields }).strict(),
    execute: (p, c) => c.apiDiagnosticLoggerListByService(p, listArgs(p)),
  }),
  defineTool({
    name: "api_diagnostic_logger_delete",
    description:
      "Deletes the specified Logger from a Diagnostic of an API: DELETE .../diagnostics/{diagnosticId}/loggers/{loggerid}.",
    method: "DELETE",
    path: API_DIAGNOSTIC_LOGGER_PATH,
    operationId: "ApiDiagnosticLogger_Delete",
    schema: diagnosticLoggerSchema,
    execute: async (p, c) => {
      await c.apiDiagnosticLoggerDelete(p);
      return "204 No Content: logger detached from diagnostic";
    },
  }),
  defineTool({
    name: "api_diagnostic_logger_check_entity_exists",
    description:
      "Checks that the logger entity specified by identifier is associated with the diagnostics entity: HEAD .../loggers/{loggerid}.",
    method: "HEAD",
    path: API_DIAGNOSTIC_LOGGER_PATH,
    operationId: "ApiDiagnosticLogger_CheckEntityExists",
    schema: diagnosticLoggerSchema,
    execute: (p, c) => c.apiDiagnosticLoggerCheckEntityExists(p),
  }),
  defineTool({
    name: "api_diagnostic_logger_create_or_update",
    description:
      "Attaches a logger to a diagnostic for an API: PUT .../diagnostics/{diagnosticId}/loggers/{loggerid}.",
    method: "PUT",
    path: API_DIAGNOSTIC_LOGGER_PATH,
    operationId: "ApiDiagnosticLogger_CreateOrUpdate",
    schema: diagnosticLoggerSchema,
    execute: (p, c) => c.apiDiagnosticLoggerCreateOrUpdate(p),
  }),
  defineTool({
    name: "api_issues_list_by_service",
    description: "Lists all issues associated with the specified API: GET .../apis/{apiId}/issues.",
    method: "GET",
    path: API_ISSUES_PATH,
    operationId: "ApiIssues_ListByService",
    schema: apiListSchema,
    execute: (p, c) => c.apiIssuesListByService(p, listArgs(p)),
  }),
  defineTool({
    name: "api_issue_delete",
    description: "Deletes the specified Issue from an API: DELETE .../issues/{issueId}.",
    method: "DELETE",
    path: API_ISSUE_PATH,
    operationId: "ApiIssue_Delete",
    schema: issueWriteSchema,
    execute: async (p, c) => {
      await c.apiIssueDelete(p, p.ifMatch);
      return "204 No Content: issue deleted";
    },
  }),
  defineTool({
    name: "api_issue_get",
    description: "Gets the details of the Issue for an API: GET .../issues/{issueId}.",
    method: "GET",
    path: API_ISSUE_PATH,
    operationId: "ApiIssue_Get",
    schema: issueReadSchema,
    execute: (p, c) => c.apiIssueGet(p),
  }),
  defineTool({
    name: "api_issue_head",
    description: "Gets the entity state (Etag) version of the Issue for an API: HEAD .../issues/{issueId}.",
    method: "HEAD",
    path: API_ISSUE_PATH,
    operationId: "ApiIssue_Head",
    schema: issueReadSchema,
    execute: (p, c) => c.apiIssueHead(p),
  }),
  defineTool({
    name: "api_issue_create_or_update",
    description: "Creates a new Issue for an API or updates an existing one: PUT .../issues/{issueId}.",
    method: "PUT",
    path: API_ISSUE_PATH,
    operationId: "ApiIssue_CreateOrUpdate",
    schema: z.object({ ...issueFields, ifMatch: ifMatch.optional(), body: issueContractSchema }).strict(),
    execute: (p, c) => c.apiIssueCreateOrUpdate(p, p.body, p.ifMatch),
  }),
  defineTool({
    name: "api_issue_attachments_list_by_service",
    description: "Lists all attachments for the Issue: GET .../issues/{issueId}/attachments.",
    method: "GET",
    path: API_ISSUE_ATTACHMENTS_PATH,
    operationId: "ApiIssueAttachments_ListByService",
    schema: z.object({ ...issueFields, ...listFields }).strict(),
    execute: (p, c) => c.apiIssueAttachmentsListByService(p, listArgs(p)),
  }),
  defineTool({
    name: "api_issue_attachment_delete",
    description: "Deletes the specified attachment from an Issue: DELETE .../attachments/{attachmentId}.",
    method: "DELETE",
    path: API_ISSUE_ATTACHMENT_PATH,
    operationId: "ApiIssueAttachment_Delete",
    schema: z.object({ ...attachmentFields, ifMatch }).strict(),
    execute: async (p, c) => {
      await c.apiIssueAttachmentDelete(p, p.ifMatch);
      return "204 No Content: attachment deleted";
    },
  }),
  defineTool({
    name: "api_issue_attachment_get",
    description: "Gets the details of the issue Attachment: GET .../attachments/{attachmentId}.",
    method: "GET",
    path: API_ISSUE_ATTACHMENT_PATH,
    operationId: "ApiIssueAttachment_Get",
    schema: z.object({ ...attachmentFields }).strict(),
    execute: (p, c) => c.apiIssueAttachmentGet(p),
  }),
  defineTool({
    name: "api_issu_attachment_head",
    description:
      "Gets the entity state (Etag) version of the issue Attachment: HEAD .../attachments/{attachmentId}.",
    method: "HEAD",
    path: API_ISSUE_ATTACHMENT_PATH,
    operationId: "ApiIssuAttachment_Head",
    schema: z.object({ ...attachmentFields }).strict(),
    execute: (p, c) => c.apiIssuAttachmentHead(p),
  }),
  defineTool({
    name: "api_issue_attachment_create_or_update",
    description:
      "Creates a new Attachment for the Issue in an API or updates an existing one: PUT .../attachments/{attachmentId}.",
    method: "PUT",
    path: API_ISSUE_ATTACHMENT_PATH,
    operationId: "ApiIssueAttachment_CreateOrUpdate",
    schema: z
      .object({ ...attachmentFields, ifMatch: ifMatch.optional(), body: attachmentContractSchema })
      .strict(),
    execute: (p, c) => c.apiIssueAttachmentCreateOrUpdate(p, p.body, p.ifMatch),
  }),
  defineTool({
    name: "api_issue_comments_list_by_service",
    description:
      "Lists all comments for the Issue associated with the specified API: GET .../issues/{issueId}/comments.",
    method: "GET",
    path: API_ISSUE_COMMENTS_PATH,
    operationId: "ApiIssueComments_ListByService",
    schema: z.object({ ...issueFields, ...listFields }).strict(),
    execute: (p, c) => c.apiIssueCommentsListByService(p, listArgs(p)),
  }),
  defineTool({
    name: "api_issue_comment_delete",
    description: "Deletes the specified comment from an Issue: DELETE .../comments/{commentId}.",
    method: "DELETE",
    path: API_ISSUE_COMMENT_PATH,
    operationId: "ApiIssueComment_Delete",
    schema: z.object({ ...commentFields, ifMatch }).strict(),
    execute: async (p, c) => {
      await c.apiIssueCommentDelete(p, p.ifMatch);
      return "204 No Content: comment deleted";
    },
  }),
  defineTool({
    name: "api_issue_comment_get",
    description: "Gets the details of the issue Comment: GET .../comments/{commentId}.",
    method: "GET",
    path: API_ISSUE_COMMENT_PATH,
    operationId: "ApiIssueComment_Get",
    schema: z.object({ ...commentFields }).strict(),
    execute: (p, c) => c.apiIssueCommentGet(p),
  }),
  defineTool({
    name: "api_issu_comment_head",
    description: "Gets the entity state (Etag) version of the issue Comment: HEAD .../comments/{commentId}.",
    method: "HEAD",
    path: API_ISSUE_COMMENT_PATH,
    operationId: "ApiIssuComment_Head",
    schema: z.object({ ...commentFields }).strict(),
    execute: (p, c) => c.apiIssuCommentHead(p),
  }),
  defineTool({
    name: "api_issue_comment_create_or_update",
    description:
      "Creates a new Comment for the Issue in an API or updates an existing one: PUT .../comments/{commentId}.",
    method: "PUT",
    path: API_ISSUE_COMMENT_PATH,
    operationId: "ApiIssueComment_CreateOrUpdate",
    schema: z.object({ ...commentFields, ifMatch: ifMatch.optional(), body: commentContractSchema }).strict(),
    execute: (p, c) => c.apiIssueCommentCreateOrUpdate(p, p.body, p.ifMatch),
  }),
  defineTool({
    name: "api_operation_list_by_api",
    description: "Lists a collection of the operations for the specified API: GET .../apis/{apiId}/operations.",
    method: "GET",
    path: OPERATIONS_PATH,
    operationId: "ApiOperation_ListByApi",
    schema: apiListSchema,
    execute: (p, c) => c.apiOperationListByApi(p, listArgs(p)),
  }),
  defineTool({
    name: "api_operation_delete",
    description: "Deletes the specified operation in the API: DELETE .../operations/{operationId}.",
    method: "DELETE",
    path: OPERATION_PATH,
    operationId: "ApiOperation_Delete",
    schema: operationWriteSchema,
    execute: async (p, c) => {
      await c.apiOperationDelete(p, p.ifMatch);
      return "204 No Content: operation deleted";
    },
  }),
  defineTool({
    name: "api_operation_get",
    description:
      "Gets the details of the API Operation specified by its identifier: GET .../operations/{operationId}.",
    method: "GET",
    path: OPERATION_PATH,
    operationId: "ApiOperation_Get",
    schema: operationReadSchema,
    execute: (p, c) => c.apiOperationGet(p),
  }),
  defineTool({
    name: "api_operation_get_entity_tag",
    description: "Gets the entity state (Etag) version of the API operation: HEAD .../operations/{operationId}.",
    method: "HEAD",
    path: OPERATION_PATH,
    operationId: "ApiOperation_GetEntityTag",
    schema: operationReadSchema,
    execute: (p, c) => c.apiOperationGetEntityTag(p),
  }),
  defineTool({
    name: "api_operation_update",
    description: "Updates the details of the operation in the API: PATCH .../operations/{operationId}.",
    method: "PATCH",
    path: OPERATION_PATH,
    operationId: "ApiOperation_Update",
    schema: z.object({ ...operationFields, ifMatch, body: operationContractSchema }).strict(),
    execute: async (p, c) => {
      await c.apiOperationUpdate(p, p.body, p.ifMatch);
      return "204 No Content: operation updated";
    },
  }),
  defineTool({
    name: "api_operation_create_or_update",
    description: "Creates a new operation in the API or updates an existing one: PUT .../operations/{operationId}.",
    method: "PUT",
    path: OPERATION_PATH,
    operationId: "ApiOperation_CreateOrUpdate",
    schema: z.object({ ...operationFields, body: operationCreateContractSchema }).strict(),
    execute: (p, c) => c.apiOperationCreateOrUpdate(p, p.body),
  }),
  defineTool({
    name: "api_operation_policy_list_by_operation",
    description:
      "Gets the list of policy configuration at the API Operation level: GET .../operations/{operationId}/policies.",
    method: "GET",
    path: OPERATION_POLICIES_PATH,
    operationId: "ApiOperationPolicy_ListByOperation",
    schema: z.object({ ...operationFields }).strict(),
    execute: (p, c) => c.apiOperationPolicyListByOperation(p),
  }),
  defineTool({
    name: "api_operation_policy_delete",
    description:
      "Deletes the policy configuration at the API Operation: DELETE .../operations/{operationId}/policies/{policyId}.",
    method: "DELETE",
    path: OPERATION_POLICY_PATH,
    operationId: "ApiOperationPolicy_Delete",
    schema: z.object({ ...operationPolicyFields, ifMatch }).strict(),
    execute: async (p, c) => {
      await c.apiOperationPolicyDelete(p, p.ifMatch);
      return "204 No Content: operation policy deleted";
    },
  }),
  defineTool({
    name: "api_operation_policy_get",
    description:
      "Gets the policy configuration at the API Operation level: GET .../operations/{operationId}/policies/{policyId}.",
    method: "GET",
    path: OPERATION_POLICY_PATH,
    operationId: "ApiOperationPolicy_Get",
    schema: operationPolicyReadSchema,
    execute: (p, c) => c.apiOperationPolicyGet(p),
  }),
  defineTool({
    name: "api_operation_policy_get_entity_tag",
    description:
      "Gets the entity state (Etag) version of the API operation policy: HEAD .../operations/{operationId}/policies/{policyId}.",
    method: "HEAD",
    path: OPERATION_POLICY_PATH,
    operationId: "ApiOperationPolicy_GetEntityTag",
    schema: operationPolicyReadSchema,
    execute: (p, c) => c.apiOperationPolicyGetEntityTag(p),
  }),
  defineTool({
    name: "api_operation_policy_create_or_update",
    description:
      "Creates or updates policy configuration for the API Operation level: PUT .../operations/{operationId}/policies/{policyId}.",
    method: "PUT",
    path: OPERATION_POLICY_PATH,
    operationId: "ApiOperationPolicy_CreateOrUpdate",
    schema: operationPolicyWriteSchema,
    execute: (p, c) => c.apiOperationPolicyCreateOrUpdate(p, p.policy, p.ifMatch),
  }),
  defineTool({
    name: "api_policy_list_by_api",
    description: "Gets the policy configuration at the API level: GET .../apis/{apiId}/policies.",
    method: "GET",
    path: API_POLICIES_PATH,
    operationId: "ApiPolicy_ListByApi",
    schema: apiReadSchema,
    execute: (p, c) => c.apiPolicyListByApi(p),
  }),
  defineTool({
    name: "api_policy_delete",
    description: "Deletes the policy configuration at the Api: DELETE .../apis/{apiId}/policies/{policyId}.",
    method: "DELETE",
    path: API_POLICY_PATH,
    operationId: "ApiPolicy_Delete",
    schema: z.object({ ...apiPolicyFields, ifMatch }).strict(),
    execute: async (p, c) => {
      await c.apiPolicyDelete(p, p.ifMatch);
      return "204 No Content: API policy deleted";
    },
  }),
  defineTool({
    name: "api_policy_get",
    description: "Gets the policy configuration at the API level: GET .../apis/{apiId}/policies/{policyId}.",
    method: "GET",
    path: API_POLICY_PATH,
    operationId: "ApiPolicy_Get",
    schema: apiPolicyReadSchema,
    execute: (p, c) => c.apiPolicyGet(p),
  }),
  defineTool({
    name: "api_policy_get_entity_tag",
    description: "Gets the entity state (Etag) version of the API policy: HEAD .../apis/{apiId}/policies/{policyId}.",
    method: "HEAD",
    path: API_POLICY_PATH,
    operationId: "ApiPolicy_GetEntityTag",
    schema: apiPolicyReadSchema,
    execute: (p, c) => c.apiPolicyGetEntityTag(p),
  }),
  defineTool({
    name: "api_policy_create_or_update",
    description: "Creates or updates policy configuration for the API: PUT .../apis/{apiId}/policies/{policyId}.",
    method: "PUT",
    path: API_POLICY_PATH,
    operationId: "ApiPolicy_CreateOrUpdate",
    schema: apiPolicyWriteSchema,
    execute: (p, c) => c.apiPolicyCreateOrUpdate(p, p.policy, p.ifMatch),
  }),
  defineTool({
    name: "api_product_list_by_apis",
    description: "Lists all Products, which the API is part of: GET .../apis/{apiId}/products.",
    method: "GET",
    path: API_PRODUCTS_PATH,
    operationId: "ApiProduct_ListByApis",
    schema: apiListSchema,
    execute: (p, c) => c.apiProductListByApis(p, listArgs(p)),
  }),
  defineTool({
    name: "api_release_list",
    description: "Lists all releases of an API: GET .../apis/{apiId}/releases.",
    method: "GET",
    path: API_RELEASES_PATH,
    operationId: "ApiRelease_List",
    schema: apiListSchema,
    execute: (p, c) => c.apiReleaseList(p, listArgs(p)),
  }),
  defineTool({
    name: "api_release_delete",
    description: "Deletes the specified release in the API: DELETE .../releases/{releaseId}.",
    method: "DELETE",
    path: API_RELEASE_PATH,
    operationId: "ApiRelease_Delete",
    schema: releaseWriteSchema,
    execute: async (p, c) => {
      await c.apiReleaseDelete(p, p.ifMatch);
      return "204 No Content: release deleted";
    },
  }),
  defineTool({
    name: "api_release_get",
    description: "Returns the details of an API release: GET .../releases/{releaseId}.",
    method: "GET",
    path: API_RELEASE_PATH,
    operationId: "ApiRelease_Get",
    schema: releaseReadSchema,
    execute: (p, c) => c.apiReleaseGet(p),
  }),
  defineTool({
    name: "api_release_update",
    description: "Updates the details of the release of the API: PATCH .../releases/{releaseId}.",
    method: "PATCH",
    path: API_RELEASE_PATH,
    operationId: "ApiRelease_Update",
    schema: z.object({ ...releaseFields, ifMatch, body: releaseContractSchema }).strict(),
    execute: async (p, c) => {
      await c.apiReleaseUpdate(p, p.body, p.ifMatch);
      return "204 No Content: release updated";
    },
  }),
  defineTool({
    name: "api_release_create",
    description: "Creates a new Release for the API: PUT .../releases/{releaseId}.",
    method: "PUT",
    path: API_RELEASE_PATH,
    operationId: "ApiRelease_Create",
    schema: z.object({ ...releaseFields, body: releaseContractSchema }).strict(),
    execute: (p, c) => c.apiReleaseCreate(p, p.body),
  }),
  defineTool({
    name: "api_revisions_list",
    description: "Lists all revisions of an API: GET .../apis/{apiId}/revisions.",
    method: "GET",
    path: API_REVISIONS_PATH,
    operationId: "ApiRevisions_List",
    schema: apiListSchema,
    execute: (p, c) => c.apiRevisionsList(p, listArgs(p)),
  }),
  defineTool({
    name: "api_schema_list_by_api",
    description: "Gets the schema configuration at the API level: GET .../apis/{apiId}/schemas.",
    method: "GET",
    path: API_SCHEMAS_PATH,
    operationId: "ApiSchema_ListByApi",
    schema: apiReadSchema,
    execute: (p, c) => c.apiSchemaListByApi(p),
  }),
  defineTool({
    name: "api_schema_delete",
    description: "Deletes the schema configuration at the Api: DELETE .../schemas/{schemaId}.",
    method: "DELETE",
    path: API_SCHEMA_PATH,
    operationId: "ApiSchema_Delete",
    schema: schemaWriteSchema,
    execute: async (p, c) => {
      await c.apiSchemaDelete(p, p.ifMatch);
      return "204 No Content: schema deleted";
    },
  }),
  defineTool({
    name: "api_schema_get",
    description: "Gets the schema configuration at the API level: GET .../schemas/{schemaId}.",
    method: "GET",
    path: API_SCHEMA_PATH,
    operationId: "ApiSchema_Get",
    schema: schemaReadSchema,
    execute: (p, c) => c.apiSchemaGet(p),
  }),
  defineTool({
    name: "api_schema_get_entity_tag",
    description: "Gets the entity state (Etag) version of the schema: HEAD .../schemas/{schemaId}.",
    method: "HEAD",
    path: API_SCHEMA_PATH,
    operationId: "ApiSchema_GetEntityTag",
    schema: schemaReadSchema,
    execute: (p, c) => c.apiSchemaGetEntityTag(p),
  }),
  defineTool({
    name: "api_schema_create_or_update",
    description: "Creates or updates schema configuration for the API: PUT .../schemas/{schemaId}.",
    method: "PUT",
    path: API_SCHEMA_PATH,
    operationId: "ApiSchema_CreateOrUpdate",
    schema: z.object({ ...schemaFields, ifMatch: ifMatch.optional(), body: schemaContractSchema }).strict(),
    execute: (p, c) => c.apiSchemaCreateOrUpdate(p, p.body, p.ifMatch),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_FACTORIES.map((factory) => factory(client));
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
