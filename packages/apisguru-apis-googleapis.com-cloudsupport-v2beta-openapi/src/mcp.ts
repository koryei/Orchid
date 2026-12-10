import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Attachment,
  type Case,
  type Comment,
  type ListAttachmentsResponse,
  type ListCasesResponse,
  type ListCommentsResponse,
  type Media,
  type SearchCaseClassificationsResponse,
  type SearchCasesResponse,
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

/** Semantic MCP server exposing every operation of the Cloud Support API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudsupport-v2beta-openapi";
const SERVER_VERSION = "0.0.1";

const productLineEnum = z.enum(["PRODUCT_LINE_UNSPECIFIED", "GOOGLE_CLOUD", "GOOGLE_MAPS"]);

const commonShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key."),
  oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary quota identity string."),
  upload_protocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol, e.g. media or multipart."),
};

const productLine = productLineEnum.optional().describe("The Product Line of the Product.");

const pagingShape = {
  pageSize: z.number().int().positive().optional().describe("Maximum number of entries per page."),
  pageToken: z.string().min(1).optional().describe("Token identifying the page of results to return."),
};

const nameField = z
  .string()
  .min(1)
  .describe("Full resource name, e.g. projects/demo/cases/123 or projects/demo/cases/123/attachments/456");

const searchClassificationsSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    "product.productLine": productLine,
    "product.productSubline": z.string().min(1).optional().describe("The Product Subline, such as Maps Billing."),
    query: z.string().optional().describe("Filter expression, e.g. display_name:\"*Compute Engine*\"."),
  })
  .strict();

const searchCasesSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    parent: z.string().min(1).optional().describe("The parent resource to search cases under."),
    query: z.string().optional().describe("Filter expression over organization, project, state, priority, creator.email."),
  })
  .strict();

const getCaseSchema = z.object({ ...commonShape, name: nameField }).strict();

const actorSchema = z
  .object({
    displayName: z.string().optional(),
    email: z.string().optional(),
    googleSupport: z.boolean().optional(),
    username: z.string().optional(),
  })
  .strict();

const classificationSchema = z
  .object({
    displayName: z.string().optional(),
    id: z.string().optional(),
    product: z
      .object({ productLine: productLineEnum.optional(), productSubline: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const caseBodySchema = z
  .object({
    classification: classificationSchema.optional(),
    contactEmail: z.string().optional(),
    creator: actorSchema.optional(),
    description: z.string().optional(),
    displayName: z.string().optional(),
    escalated: z.boolean().optional(),
    languageCode: z.string().optional(),
    name: z.string().optional(),
    priority: z.enum(["PRIORITY_UNSPECIFIED", "P0", "P1", "P2", "P3", "P4"]).optional(),
    severity: z.enum(["SEVERITY_UNSPECIFIED", "S0", "S1", "S2", "S3", "S4"]).optional(),
    subscriberEmailAddresses: z.array(z.string()).optional(),
    testCase: z.boolean().optional(),
    timeZone: z.string().optional(),
  })
  .strict();

const patchCaseSchema = z
  .object({
    ...commonShape,
    name: nameField,
    updateMask: z
      .string()
      .min(1)
      .optional()
      .describe("Comma separated fields to update: priority, display_name, subscriber_email_addresses."),
    case: caseBodySchema.optional().describe("Case fields to write."),
  })
  .strict();

const closeCaseSchema = z.object({ ...commonShape, name: nameField }).strict();

const downloadSchema = z
  .object({
    ...commonShape,
    name: z.string().min(1).describe("The name of the file attachment to download."),
  })
  .strict();

const escalateSchema = z
  .object({
    ...commonShape,
    name: nameField,
    reason: z
      .enum(["REASON_UNSPECIFIED", "RESOLUTION_TIME", "TECHNICAL_EXPERTISE", "BUSINESS_IMPACT"])
      .optional()
      .describe("The reason why the case is being escalated."),
    justification: z.string().optional().describe("Free text context accompanying the reason."),
  })
  .strict();

const parentField = z.string().min(1).describe("Parent resource name, e.g. projects/demo or projects/demo/cases/123");

const listAttachmentsSchema = z.object({ ...commonShape, ...pagingShape, parent: parentField }).strict();

const uploadAttachmentSchema = z
  .object({
    ...commonShape,
    parent: parentField,
    filename: z.string().min(1).describe("Filename of the attachment, e.g. graph.jpg."),
  })
  .strict();

const listCasesSchema = z
  .object({
    ...commonShape,
    ...pagingShape,
    parent: parentField,
    filter: z.string().optional().describe("Filter over state, priority and creator.email."),
    productLine,
  })
  .strict();

const createCaseSchema = z.object({ ...commonShape, parent: parentField, case: caseBodySchema.optional() }).strict();

const listCommentsSchema = z.object({ ...commonShape, ...pagingShape, parent: parentField }).strict();

const createCommentSchema = z
  .object({
    ...commonShape,
    parent: parentField,
    body: z.string().min(1).max(12800).describe("The full comment body (max 12800 characters)."),
  })
  .strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "search_case_classifications",
      description:
        "Retrieve valid hierarchical classifications to use when creating a support case (GET /v2beta/caseClassifications:search).",
      method: "GET",
      path: "/v2beta/caseClassifications:search",
      operationId: "cloudsupport.caseClassifications.search",
      inputSchema: searchClassificationsSchema,
      handler: (input) =>
        run(searchClassificationsSchema, input, async (p): Promise<SearchCaseClassificationsResponse> => {
          const { "product.productLine": line, "product.productSubline": subline, query, ...rest } = p;
          return client.searchCaseClassifications({
            ...rest,
            ...(line === undefined ? {} : { "product.productLine": line }),
            ...(subline === undefined ? {} : { "product.productSubline": subline }),
            ...(query === undefined ? {} : { query }),
          });
        }),
    },
    {
      name: "search_cases",
      description: "Search for support cases using a query expression (GET /v2beta/cases:search).",
      method: "GET",
      path: "/v2beta/cases:search",
      operationId: "cloudsupport.cases.search",
      inputSchema: searchCasesSchema,
      handler: (input) =>
        run(searchCasesSchema, input, async (p): Promise<SearchCasesResponse> => client.searchCases(p)),
    },
    {
      name: "get_case",
      description: "Retrieve a single support case by resource name (GET /v2beta/{name}).",
      method: "GET",
      path: "/v2beta/{name}",
      operationId: "cloudsupport.cases.get",
      inputSchema: getCaseSchema,
      handler: (input) => run(getCaseSchema, input, async (p): Promise<Case> => client.getCase(p)),
    },
    {
      name: "update_case",
      description:
        "Update supported fields of a case such as priority, display_name and subscriber_email_addresses (PATCH /v2beta/{name}).",
      method: "PATCH",
      path: "/v2beta/{name}",
      operationId: "cloudsupport.cases.patch",
      inputSchema: patchCaseSchema,
      handler: (input) =>
        run(patchCaseSchema, input, async (p): Promise<Case> => {
          const { case: caseBody, ...params } = p;
          return client.patchCase(params, caseBody);
        }),
    },
    {
      name: "close_case",
      description: "Close a support case (POST /v2beta/{name}:close).",
      method: "POST",
      path: "/v2beta/{name}:close",
      operationId: "cloudsupport.cases.close",
      inputSchema: closeCaseSchema,
      handler: (input) => run(closeCaseSchema, input, async (p): Promise<Case> => client.closeCase(p, {})),
    },
    {
      name: "download_attachment",
      description: "Download a file attached to a case, returning media metadata (GET /v2beta/{name}:download).",
      method: "GET",
      path: "/v2beta/{name}:download",
      operationId: "cloudsupport.media.download",
      inputSchema: downloadSchema,
      handler: (input) => run(downloadSchema, input, async (p): Promise<Media> => client.downloadMedia(p)),
    },
    {
      name: "escalate_case",
      description: "Escalate a case into the Cloud Support escalation management process (POST /v2beta/{name}:escalate).",
      method: "POST",
      path: "/v2beta/{name}:escalate",
      operationId: "cloudsupport.cases.escalate",
      inputSchema: escalateSchema,
      handler: (input) =>
        run(escalateSchema, input, async (p): Promise<Case> => {
          const { reason, justification, ...params } = p;
          const escalation =
            reason === undefined && justification === undefined
              ? undefined
              : {
                  ...(reason === undefined ? {} : { reason }),
                  ...(justification === undefined ? {} : { justification }),
                };
          return client.escalateCase(params, escalation === undefined ? undefined : { escalation });
        }),
    },
    {
      name: "list_attachments",
      description: "List all attachments associated with a support case (GET /v2beta/{parent}/attachments).",
      method: "GET",
      path: "/v2beta/{parent}/attachments",
      operationId: "cloudsupport.cases.attachments.list",
      inputSchema: listAttachmentsSchema,
      handler: (input) =>
        run(listAttachmentsSchema, input, async (p): Promise<ListAttachmentsResponse> => client.listAttachments(p)),
    },
    {
      name: "upload_attachment",
      description: "Create a file attachment on a case or Cloud resource (POST /v2beta/{parent}/attachments).",
      method: "POST",
      path: "/v2beta/{parent}/attachments",
      operationId: "cloudsupport.media.upload",
      inputSchema: uploadAttachmentSchema,
      handler: (input) =>
        run(uploadAttachmentSchema, input, async (p): Promise<Attachment> => {
          const { filename, ...params } = p;
          return client.uploadAttachment(params, { attachment: { filename } });
        }),
    },
    {
      name: "list_cases",
      description: "Retrieve all cases directly under a parent resource (GET /v2beta/{parent}/cases).",
      method: "GET",
      path: "/v2beta/{parent}/cases",
      operationId: "cloudsupport.cases.list",
      inputSchema: listCasesSchema,
      handler: (input) => run(listCasesSchema, input, async (p): Promise<ListCasesResponse> => client.listCases(p)),
    },
    {
      name: "create_case",
      description:
        "Create a case under a parent; requires display_name, description, classification and priority (POST /v2beta/{parent}/cases).",
      method: "POST",
      path: "/v2beta/{parent}/cases",
      operationId: "cloudsupport.cases.create",
      inputSchema: createCaseSchema,
      handler: (input) =>
        run(createCaseSchema, input, async (p): Promise<Case> => {
          const { case: caseBody, ...params } = p;
          return client.createCase(params, caseBody);
        }),
    },
    {
      name: "list_comments",
      description: "List all comments associated with a case (GET /v2beta/{parent}/comments).",
      method: "GET",
      path: "/v2beta/{parent}/comments",
      operationId: "cloudsupport.cases.comments.list",
      inputSchema: listCommentsSchema,
      handler: (input) =>
        run(listCommentsSchema, input, async (p): Promise<ListCommentsResponse> => client.listComments(p)),
    },
    {
      name: "create_comment",
      description: "Add a new comment to a case (POST /v2beta/{parent}/comments).",
      method: "POST",
      path: "/v2beta/{parent}/comments",
      operationId: "cloudsupport.cases.comments.create",
      inputSchema: createCommentSchema,
      handler: (input) =>
        run(createCommentSchema, input, async (p): Promise<Comment> => {
          const { body, ...params } = p;
          return client.createComment(params, { body });
        }),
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
