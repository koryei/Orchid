import type {
  ApiCollection,
  ApiContract,
  ApiExportResult,
  ApiReleaseCollection,
  ApiReleaseContract,
  ApiRevisionCollection,
  DiagnosticCollection,
  DiagnosticContract,
  IssueAttachmentCollection,
  IssueAttachmentContract,
  IssueCollection,
  IssueCommentCollection,
  IssueCommentContract,
  IssueContract,
  LoggerCollection,
  LoggerContract,
  OperationCollection,
  OperationContract,
  PolicyCollection,
  PolicyContract,
  ProductCollection,
  SchemaCollection,
  SchemaContract,
  TagResourceCollection,
} from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const API_ID = "echo-api";
export const OPERATION_ID = "get-echo";
export const DIAGNOSTIC_ID = "applicationinsights";
export const LOGGER_ID = "appinsights-logger";
export const ISSUE_ID = "issue-1";
export const ATTACHMENT_ID = "attachment-1";
export const COMMENT_ID = "comment-1";
export const RELEASE_ID = "release-1";
export const SCHEMA_ID = "schema-1";
export const POLICY_ID = "policy";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
export const APIS_TEMPLATE = `${SERVICE_TEMPLATE}/apis`;
export const API_TEMPLATE = `${APIS_TEMPLATE}/{apiId}`;
export const OPERATIONS_TEMPLATE = `${API_TEMPLATE}/operations`;
export const OPERATION_TEMPLATE = `${OPERATIONS_TEMPLATE}/{operationId}`;
export const OPERATION_POLICIES_TEMPLATE = `${OPERATION_TEMPLATE}/policies`;
export const OPERATION_POLICY_TEMPLATE = `${OPERATION_POLICIES_TEMPLATE}/{policyId}`;
export const API_POLICIES_TEMPLATE = `${API_TEMPLATE}/policies`;
export const API_POLICY_TEMPLATE = `${API_POLICIES_TEMPLATE}/{policyId}`;
export const API_DIAGNOSTICS_TEMPLATE = `${API_TEMPLATE}/diagnostics`;
export const API_DIAGNOSTIC_TEMPLATE = `${API_DIAGNOSTICS_TEMPLATE}/{diagnosticId}`;
export const API_DIAGNOSTIC_LOGGERS_TEMPLATE = `${API_DIAGNOSTIC_TEMPLATE}/loggers`;
export const API_DIAGNOSTIC_LOGGER_TEMPLATE = `${API_DIAGNOSTIC_LOGGERS_TEMPLATE}/{loggerid}`;
export const API_ISSUES_TEMPLATE = `${API_TEMPLATE}/issues`;
export const API_ISSUE_TEMPLATE = `${API_ISSUES_TEMPLATE}/{issueId}`;
export const API_ISSUE_ATTACHMENTS_TEMPLATE = `${API_ISSUE_TEMPLATE}/attachments`;
export const API_ISSUE_ATTACHMENT_TEMPLATE = `${API_ISSUE_ATTACHMENTS_TEMPLATE}/{attachmentId}`;
export const API_ISSUE_COMMENTS_TEMPLATE = `${API_ISSUE_TEMPLATE}/comments`;
export const API_ISSUE_COMMENT_TEMPLATE = `${API_ISSUE_COMMENTS_TEMPLATE}/{commentId}`;
export const API_RELEASES_TEMPLATE = `${API_TEMPLATE}/releases`;
export const API_RELEASE_TEMPLATE = `${API_RELEASES_TEMPLATE}/{releaseId}`;
export const API_REVISIONS_TEMPLATE = `${API_TEMPLATE}/revisions`;
export const API_SCHEMAS_TEMPLATE = `${API_TEMPLATE}/schemas`;
export const API_SCHEMA_TEMPLATE = `${API_SCHEMAS_TEMPLATE}/{schemaId}`;
export const API_PRODUCTS_TEMPLATE = `${API_TEMPLATE}/products`;
export const APIS_BY_TAGS_TEMPLATE = `${SERVICE_TEMPLATE}/apisByTags`;
export const API_EXPORT_TEMPLATE = `${API_TEMPLATE}?export=true`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;
export const API_PATH = `${SERVICE_PATH}/apis/${API_ID}`;
export const OPERATION_PATH = `${API_PATH}/operations/${OPERATION_ID}`;
export const DIAGNOSTIC_PATH = `${API_PATH}/diagnostics/${DIAGNOSTIC_ID}`;
export const LOGGER_PATH = `${DIAGNOSTIC_PATH}/loggers/${LOGGER_ID}`;
export const ISSUE_PATH = `${API_PATH}/issues/${ISSUE_ID}`;
export const ATTACHMENT_PATH = `${ISSUE_PATH}/attachments/${ATTACHMENT_ID}`;
export const COMMENT_PATH = `${ISSUE_PATH}/comments/${COMMENT_ID}`;
export const RELEASE_PATH = `${API_PATH}/releases/${RELEASE_ID}`;
export const SCHEMA_PATH = `${API_PATH}/schemas/${SCHEMA_ID}`;

export const SERVICE_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  serviceName: SERVICE_NAME,
} as const;

export const API_PARAMS = { ...SERVICE_PARAMS, apiId: API_ID } as const;
export const OPERATION_PARAMS = { ...API_PARAMS, operationId: OPERATION_ID } as const;
export const DIAGNOSTIC_PARAMS = { ...API_PARAMS, diagnosticId: DIAGNOSTIC_ID } as const;
export const LOGGER_PARAMS = { ...DIAGNOSTIC_PARAMS, loggerid: LOGGER_ID } as const;
export const ISSUE_PARAMS = { ...API_PARAMS, issueId: ISSUE_ID } as const;
export const ATTACHMENT_PARAMS = { ...ISSUE_PARAMS, attachmentId: ATTACHMENT_ID } as const;
export const COMMENT_PARAMS = { ...ISSUE_PARAMS, commentId: COMMENT_ID } as const;
export const RELEASE_PARAMS = { ...API_PARAMS, releaseId: RELEASE_ID } as const;
export const SCHEMA_PARAMS = { ...API_PARAMS, schemaId: SCHEMA_ID } as const;

export const API_CONTRACT: ApiContract = {
  id: `/apis/${API_ID}`,
  name: API_ID,
  type: "Microsoft.ApiManagement/service/apis",
  properties: {
    displayName: "Echo API",
    path: "echo",
    serviceUrl: "https://echo.example.test",
    protocols: ["https"],
    description: "A simple echo API",
    type: "http",
    apiRevision: "1",
    isCurrent: true,
  },
};

export const API_COLLECTION: ApiCollection = { count: 1, nextLink: "", value: [API_CONTRACT] };

export const OPERATION_CONTRACT: OperationContract = {
  id: `/apis/${API_ID}/operations/${OPERATION_ID}`,
  name: OPERATION_ID,
  type: "Microsoft.ApiManagement/service/apis/operations",
  properties: {
    displayName: "Retrieve resource",
    method: "GET",
    urlTemplate: "/resource",
    description: "Returns the resource",
    templateParameters: [{ name: "id", type: "string", required: true }],
    responses: [{ statusCode: 200, description: "OK" }],
  },
};

export const OPERATION_COLLECTION: OperationCollection = { count: 1, value: [OPERATION_CONTRACT] };

export const DIAGNOSTIC_CONTRACT: DiagnosticContract = {
  id: `/apis/${API_ID}/diagnostics/${DIAGNOSTIC_ID}`,
  name: DIAGNOSTIC_ID,
  properties: { enabled: true },
};

export const DIAGNOSTIC_COLLECTION: DiagnosticCollection = { value: [DIAGNOSTIC_CONTRACT] };

export const LOGGER_CONTRACT: LoggerContract = {
  id: `/loggers/${LOGGER_ID}`,
  name: LOGGER_ID,
  properties: { loggerType: "applicationInsights", credentials: { instrumentationKey: "key" } },
};

export const LOGGER_COLLECTION: LoggerCollection = { value: [LOGGER_CONTRACT] };

export const ISSUE_CONTRACT: IssueContract = {
  id: `/apis/${API_ID}/issues/${ISSUE_ID}`,
  name: ISSUE_ID,
  properties: {
    title: "Issue",
    description: "Something is wrong",
    userId: "/users/1",
    state: "open",
    createdDate: "2024-01-01T00:00:00Z",
  },
};

export const ISSUE_COLLECTION: IssueCollection = { value: [ISSUE_CONTRACT] };

export const ATTACHMENT_CONTRACT: IssueAttachmentContract = {
  id: `/attachments/${ATTACHMENT_ID}`,
  name: ATTACHMENT_ID,
  properties: { title: "log.txt", contentFormat: "link", content: "https://example.test/log.txt" },
};

export const ATTACHMENT_COLLECTION: IssueAttachmentCollection = { value: [ATTACHMENT_CONTRACT] };

export const COMMENT_CONTRACT: IssueCommentContract = {
  id: `/comments/${COMMENT_ID}`,
  name: COMMENT_ID,
  properties: { text: "Looking into it", userId: "/users/1" },
};

export const COMMENT_COLLECTION: IssueCommentCollection = { value: [COMMENT_CONTRACT] };

export const POLICY_CONTRACT: PolicyContract = {
  id: `/policies/${POLICY_ID}`,
  name: POLICY_ID,
  properties: { policyContent: "<policies><inbound><base /></inbound></policies>" },
};

export const POLICY_COLLECTION: PolicyCollection = { value: [POLICY_CONTRACT] };

export const PRODUCT_COLLECTION: ProductCollection = {
  value: [
    {
      id: "/products/starter",
      name: "starter",
      properties: { displayName: "Starter", state: "published", approvalRequired: false },
    },
  ],
};

export const RELEASE_CONTRACT: ApiReleaseContract = {
  id: `/releases/${RELEASE_ID}`,
  name: RELEASE_ID,
  properties: { apiId: `/apis/${API_ID}`, notes: "first release" },
};

export const RELEASE_COLLECTION: ApiReleaseCollection = { value: [RELEASE_CONTRACT] };

export const REVISION_COLLECTION: ApiRevisionCollection = {
  value: [
    {
      id: "/revisions/1",
      name: "1",
      properties: { apiRevision: "1", isCurrent: true, apiId: `/apis/${API_ID};rev=1` },
    },
  ],
};

export const SCHEMA_CONTRACT: SchemaContract = {
  id: `/schemas/${SCHEMA_ID}`,
  name: SCHEMA_ID,
  properties: { contentType: "application/vnd.ms-azure-apim.xsd+xml", document: { value: "<s:schema />" } },
};

export const SCHEMA_COLLECTION: SchemaCollection = { value: [SCHEMA_CONTRACT] };

export const TAG_RESOURCE_COLLECTION: TagResourceCollection = {
  value: [
    {
      properties: {
        api: API_CONTRACT,
        tag: { id: "/tags/t1", name: "t1", properties: { displayName: "tag1" } },
      },
    },
  ],
};

export const EXPORT_RESULT: ApiExportResult = {
  link: "https://storage.example.test/export/echo.json?sig=abc",
};

export const POLICY_XML =
  '<policies><inbound><base /><rate-limit calls="5" renewal-period="60" /></inbound><backend><base /></backend><outbound><base /></outbound></policies>';
