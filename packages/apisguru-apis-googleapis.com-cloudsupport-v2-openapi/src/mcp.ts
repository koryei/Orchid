import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Case,
  type CloseCaseRequest,
  type Comment,
  type CommonParams,
  type CreateAttachmentRequest,
  type EscalateCaseRequest,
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

/** Semantic MCP server exposing every operation of the Google Cloud Support API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudsupport-v2-openapi";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format selector ($.xgafv)"),
  accessToken: z.string().min(1).optional().describe("OAuth access token sent as access_token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key overriding the client key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier, max 40 characters"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media, e.g. raw"),
  uploadType: z.string().min(1).describe("Legacy upload protocol for media, e.g. media").optional(),
};

const pageSize = z.number().int().positive().optional().describe("Maximum number of resources per page");
const pageToken = z.string().min(1).optional().describe("Token identifying the page of results to return");

const actorSchema = z
  .object({
    displayName: z.string().optional(),
    email: z.string().optional(),
    googleSupport: z.boolean().optional(),
    username: z.string().optional(),
  })
  .strict()
  .describe("An entity that performed an action");

const classificationSchema = z
  .object({
    displayName: z.string().optional().describe("Human readable classification name"),
    id: z.string().optional().describe("Unique classification identifier required at case creation"),
  })
  .strict()
  .describe("Topic a case is about");

const caseSchema = z
  .object({
    classification: classificationSchema.optional(),
    contactEmail: z.string().optional(),
    createTime: z.string().optional(),
    creator: actorSchema.optional(),
    description: z.string().optional(),
    displayName: z.string().optional(),
    escalated: z.boolean().optional(),
    languageCode: z.string().optional(),
    name: z.string().optional(),
    priority: z.enum(["PRIORITY_UNSPECIFIED", "P0", "P1", "P2", "P3", "P4"]).optional(),
    state: z
      .enum(["STATE_UNSPECIFIED", "NEW", "IN_PROGRESS_GOOGLE_SUPPORT", "ACTION_REQUIRED", "SOLUTION_PROVIDED", "CLOSED"])
      .optional(),
    subscriberEmailAddresses: z.array(z.string()).optional(),
    testCase: z.boolean().optional(),
    timeZone: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict()
  .describe("A Google Cloud support case");

const commentSchema = z
  .object({
    body: z.string().optional().describe("Full comment body, at most 12800 characters"),
    createTime: z.string().optional(),
    creator: actorSchema.optional(),
    name: z.string().optional(),
    plainTextBody: z.string().optional(),
  })
  .strict()
  .describe("A comment on a support case");

const attachmentSchema = z
  .object({
    createTime: z.string().optional(),
    creator: actorSchema.optional(),
    filename: z.string().optional().describe("Filename of the attachment, e.g. graph.jpg"),
    mimeType: z.string().optional(),
    name: z.string().optional(),
    sizeBytes: z.string().optional(),
  })
  .strict()
  .describe("Attachment metadata uploaded to a case");

const escalationSchema = z
  .object({
    justification: z.string().describe("Free text context explaining the escalation"),
    reason: z.enum(["REASON_UNSPECIFIED", "RESOLUTION_TIME", "TECHNICAL_EXPERTISE", "BUSINESS_IMPACT"]),
  })
  .strict();

function commonOf(input: CommonParams): CommonParams {
  return {
    xgafv: input.xgafv,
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const searchClassificationsSchema = z
    .object({ ...commonShape, pageSize, pageToken, query: z.string().optional().describe("Filter expression") })
    .strict();
  const getCaseSchema = z.object({ ...commonShape, name: z.string().min(1).describe("Full case name") }).strict();
  const patchCaseSchema = z
    .object({
      ...commonShape,
      name: z.string().min(1),
      updateMask: z.string().optional().describe("Comma separated fields to update"),
      body: caseSchema,
    })
    .strict();
  const closeCaseSchema = z
    .object({ ...commonShape, name: z.string().min(1), body: z.record(z.string(), z.unknown()).optional() })
    .strict();
  const downloadSchema = z.object({ ...commonShape, name: z.string().min(1).describe("Attachment name") }).strict();
  const escalateSchema = z
    .object({ ...commonShape, name: z.string().min(1), escalation: escalationSchema })
    .strict();
  const listAttachmentsSchema = z.object({ ...commonShape, parent: z.string().min(1), pageSize, pageToken }).strict();
  const uploadSchema = z
    .object({
      ...commonShape,
      parent: z.string().min(1).describe("Case or Cloud resource receiving the attachment"),
      filename: z.string().min(1).optional().describe("Attachment filename query parameter"),
      mimeType: z.string().min(1).optional(),
      content: z.string().optional().describe("Raw attachment bytes as text"),
      attachment: attachmentSchema.optional(),
    })
    .strict();
  const listCasesSchema = z
    .object({ ...commonShape, parent: z.string().min(1), filter: z.string().optional(), pageSize, pageToken })
    .strict();
  const createCaseSchema = z.object({ ...commonShape, parent: z.string().min(1), body: caseSchema }).strict();
  const searchCasesSchema = z
    .object({ ...commonShape, parent: z.string().min(1), pageSize, pageToken, query: z.string().optional() })
    .strict();
  const listCommentsSchema = z.object({ ...commonShape, parent: z.string().min(1), pageSize, pageToken }).strict();
  const createCommentSchema = z.object({ ...commonShape, parent: z.string().min(1), body: commentSchema }).strict();

  return [
    {
      name: "case_classifications_search",
      description: "Retrieve valid hierarchical classifications to use when creating a support case.",
      method: "GET",
      path: "/v2/caseClassifications:search",
      operationId: "cloudsupport.caseClassifications.search",
      inputSchema: searchClassificationsSchema,
      handler: (input) =>
        run(searchClassificationsSchema, input, async (parsed) =>
          client.searchCaseClassifications(
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken, query: parsed.query },
            { common: commonOf(parsed) }
          )
        ),
    },
    {
      name: "cases_get",
      description: "Retrieve one support case by its full resource name.",
      method: "GET",
      path: "/v2/{name}",
      operationId: "cloudsupport.cases.get",
      inputSchema: getCaseSchema,
      handler: (input) =>
        run(getCaseSchema, input, async (parsed) => client.getCase(parsed.name, { common: commonOf(parsed) })),
    },
    {
      name: "cases_patch",
      description: "Update the supported fields (priority, display_name, subscriber_email_addresses) of a case.",
      method: "PATCH",
      path: "/v2/{name}",
      operationId: "cloudsupport.cases.patch",
      inputSchema: patchCaseSchema,
      handler: (input) =>
        run(patchCaseSchema, input, async (parsed) =>
          client.patchCase(parsed.name, parsed.body as Case, { updateMask: parsed.updateMask }, { common: commonOf(parsed) })
        ),
    },
    {
      name: "cases_close",
      description: "Close an open support case.",
      method: "POST",
      path: "/v2/{name}:close",
      operationId: "cloudsupport.cases.close",
      inputSchema: closeCaseSchema,
      handler: (input) =>
        run(closeCaseSchema, input, async (parsed) =>
          client.closeCase(parsed.name, (parsed.body ?? {}) as CloseCaseRequest, { common: commonOf(parsed) })
        ),
    },
    {
      name: "media_download",
      description: "Download the file attached to a case, returning the raw media bytes as text.",
      method: "GET",
      path: "/v2/{name}:download",
      operationId: "cloudsupport.media.download",
      inputSchema: downloadSchema,
      handler: (input) =>
        run(downloadSchema, input, async (parsed) => client.downloadMedia(parsed.name, { common: commonOf(parsed) })),
    },
    {
      name: "cases_escalate",
      description: "Escalate a case, starting the Google Cloud Support escalation management process.",
      method: "POST",
      path: "/v2/{name}:escalate",
      operationId: "cloudsupport.cases.escalate",
      inputSchema: escalateSchema,
      handler: (input) =>
        run(escalateSchema, input, async (parsed) => {
          const body: EscalateCaseRequest = { escalation: parsed.escalation };
          return client.escalateCase(parsed.name, body, { common: commonOf(parsed) });
        }),
    },
    {
      name: "cases_attachments_list",
      description: "List every attachment associated with a support case.",
      method: "GET",
      path: "/v2/{parent}/attachments",
      operationId: "cloudsupport.cases.attachments.list",
      inputSchema: listAttachmentsSchema,
      handler: (input) =>
        run(listAttachmentsSchema, input, async (parsed) =>
          client.listAttachments(
            parsed.parent,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            { common: commonOf(parsed) }
          )
        ),
    },
    {
      name: "media_upload",
      description: "Create a file attachment on a case or Cloud resource; the filename field is required.",
      method: "POST",
      path: "/v2/{parent}/attachments",
      operationId: "cloudsupport.media.upload",
      inputSchema: uploadSchema,
      handler: (input) =>
        run(uploadSchema, input, async (parsed) => {
          const body: CreateAttachmentRequest | string =
            parsed.content !== undefined ? parsed.content : { attachment: parsed.attachment };
          return client.uploadAttachment(
            parsed.parent,
            body,
            { filename: parsed.filename, mimeType: parsed.mimeType },
            { common: commonOf(parsed) }
          );
        }),
    },
    {
      name: "cases_list",
      description: "Retrieve all cases directly under a parent organization or project, without children.",
      method: "GET",
      path: "/v2/{parent}/cases",
      operationId: "cloudsupport.cases.list",
      inputSchema: listCasesSchema,
      handler: (input) =>
        run(listCasesSchema, input, async (parsed) =>
          client.listCases(
            parsed.parent,
            { filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            { common: commonOf(parsed) }
          )
        ),
    },
    {
      name: "cases_create",
      description: "Create a new case under a parent; display_name, description, classification and priority required.",
      method: "POST",
      path: "/v2/{parent}/cases",
      operationId: "cloudsupport.cases.create",
      inputSchema: createCaseSchema,
      handler: (input) =>
        run(createCaseSchema, input, async (parsed) =>
          client.createCase(parsed.parent, parsed.body as Case, { common: commonOf(parsed) })
        ),
    },
    {
      name: "cases_search",
      description: "Search for cases under a parent using a structured query expression.",
      method: "GET",
      path: "/v2/{parent}/cases:search",
      operationId: "cloudsupport.cases.search",
      inputSchema: searchCasesSchema,
      handler: (input) =>
        run(searchCasesSchema, input, async (parsed) =>
          client.searchCases(
            parsed.parent,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken, query: parsed.query },
            { common: commonOf(parsed) }
          )
        ),
    },
    {
      name: "cases_comments_list",
      description: "List all comments associated with a support case.",
      method: "GET",
      path: "/v2/{parent}/comments",
      operationId: "cloudsupport.cases.comments.list",
      inputSchema: listCommentsSchema,
      handler: (input) =>
        run(listCommentsSchema, input, async (parsed) =>
          client.listComments(
            parsed.parent,
            { pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            { common: commonOf(parsed) }
          )
        ),
    },
    {
      name: "cases_comments_create",
      description: "Add a new comment to a case; the body field is required.",
      method: "POST",
      path: "/v2/{parent}/comments",
      operationId: "cloudsupport.cases.comments.create",
      inputSchema: createCommentSchema,
      handler: (input) =>
        run(createCommentSchema, input, async (parsed) =>
          client.createComment(parsed.parent, parsed.body as Comment, { common: commonOf(parsed) })
        ),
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
