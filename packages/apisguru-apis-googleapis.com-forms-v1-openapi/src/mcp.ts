import { z } from "zod";
import {
  ApiError,
  FormsClient,
  type BatchUpdateFormRequest,
  type BatchUpdateFormResponse,
  type CommonParams,
  type CreateWatchRequest,
  type Empty,
  type Form,
  type FormResponse,
  type ListFormResponsesResponse,
  type ListWatchesResponse,
  type Watch,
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

/** Semantic MCP server exposing every operation of the Google Forms API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-forms-v1-openapi";
const SERVER_VERSION = "1.0.0";

const commonShape = {
  fields: z
    .string()
    .min(1)
    .optional()
    .describe("Selector specifying which fields to include in a partial response"),
  key: z.string().min(1).optional().describe("API key identifying the calling project"),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
  quotaUser: z.string().max(40).optional().describe("Opaque string used for quota accounting"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
};

const formIdSchema = z.string().min(1).describe("Required. The form ID");
const responseIdSchema = z.string().min(1).describe("Required. The response ID within the form");
const watchIdSchema = z.string().min(1).describe("Required. The watch ID");

const mediaPropertiesSchema = z
  .object({
    alignment: z.enum(["ALIGNMENT_UNSPECIFIED", "LEFT", "RIGHT", "CENTER"]).optional(),
    width: z.number().int().min(0).max(740).optional(),
  })
  .strict();

const imageSchema = z
  .object({
    altText: z.string().optional(),
    contentUri: z.string().optional(),
    properties: mediaPropertiesSchema.optional(),
    sourceUri: z.string().optional(),
  })
  .strict();

const videoSchema = z
  .object({ properties: mediaPropertiesSchema.optional(), youtubeUri: z.string().optional() })
  .strict();

const optionSchema = z
  .object({
    value: z.string().optional(),
    image: imageSchema.optional(),
    isOther: z.boolean().optional(),
    goToAction: z
      .enum(["GO_TO_ACTION_UNSPECIFIED", "NEXT_SECTION", "RESTART_FORM", "SUBMIT_FORM"])
      .optional(),
    goToSectionId: z.string().optional(),
  })
  .strict();

const choiceQuestionSchema = z
  .object({
    type: z.enum(["CHOICE_TYPE_UNSPECIFIED", "RADIO", "CHECKBOX", "DROP_DOWN"]).optional(),
    options: z.array(optionSchema).optional(),
    shuffle: z.boolean().optional(),
  })
  .strict();

const textLinkSchema = z
  .object({ displayText: z.string().optional(), uri: z.string().optional() })
  .strict();

const videoLinkSchema = z
  .object({ displayText: z.string().optional(), youtubeUri: z.string().optional() })
  .strict();

const extraMaterialSchema = z
  .object({ link: textLinkSchema.optional(), video: videoLinkSchema.optional() })
  .strict();

const feedbackSchema = z
  .object({ text: z.string().optional(), material: z.array(extraMaterialSchema).optional() })
  .strict();

const correctAnswersSchema = z
  .object({ answers: z.array(z.object({ value: z.string().optional() }).strict()).optional() })
  .strict();

const gradingSchema = z
  .object({
    pointValue: z.number().int().min(0).optional(),
    correctAnswers: correctAnswersSchema.optional(),
    whenRight: feedbackSchema.optional(),
    whenWrong: feedbackSchema.optional(),
    generalFeedback: feedbackSchema.optional(),
  })
  .strict();

const questionSchema = z
  .object({
    questionId: z.string().optional(),
    required: z.boolean().optional(),
    grading: gradingSchema.optional(),
    choiceQuestion: choiceQuestionSchema.optional(),
    textQuestion: z.object({ paragraph: z.boolean().optional() }).strict().optional(),
    scaleQuestion: z
      .object({
        low: z.number().int().optional(),
        high: z.number().int().optional(),
        lowLabel: z.string().optional(),
        highLabel: z.string().optional(),
      })
      .strict()
      .optional(),
    dateQuestion: z
      .object({ includeTime: z.boolean().optional(), includeYear: z.boolean().optional() })
      .strict()
      .optional(),
    timeQuestion: z.object({ duration: z.boolean().optional() }).strict().optional(),
    fileUploadQuestion: z
      .object({
        folderId: z.string().optional(),
        maxFiles: z.number().int().optional(),
        maxFileSize: z.string().optional(),
        types: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
    rowQuestion: z.object({ title: z.string().optional() }).strict().optional(),
  })
  .strict();

const itemSchema = z
  .object({
    itemId: z.string().optional(),
    title: z.string().optional(),
    description: z.string().optional(),
    questionItem: z
      .object({ question: questionSchema.optional(), image: imageSchema.optional() })
      .strict()
      .optional(),
    questionGroupItem: z
      .object({
        grid: z
          .object({
            columns: choiceQuestionSchema.optional(),
            shuffleQuestions: z.boolean().optional(),
          })
          .strict()
          .optional(),
        image: imageSchema.optional(),
        questions: z.array(questionSchema).optional(),
      })
      .strict()
      .optional(),
    imageItem: z.object({ image: imageSchema.optional() }).strict().optional(),
    videoItem: z
      .object({ caption: z.string().optional(), video: videoSchema.optional() })
      .strict()
      .optional(),
    pageBreakItem: z.object({}).strict().optional(),
    textItem: z.object({}).strict().optional(),
  })
  .strict();

const infoSchema = z
  .object({
    title: z.string().optional(),
    description: z.string().optional(),
    documentTitle: z.string().optional(),
  })
  .strict();

const formSettingsSchema = z
  .object({ quizSettings: z.object({ isQuiz: z.boolean().optional() }).strict().optional() })
  .strict();

const formSchema = z
  .object({
    formId: z.string().optional(),
    info: infoSchema.optional(),
    items: z.array(itemSchema).optional(),
    linkedSheetId: z.string().optional(),
    responderUri: z.string().optional(),
    revisionId: z.string().optional(),
    settings: formSettingsSchema.optional(),
  })
  .strict();

const locationSchema = z.object({ index: z.number().int().min(0).optional() }).strict();

const writeControlSchema = z
  .object({ requiredRevisionId: z.string().optional(), targetRevisionId: z.string().optional() })
  .strict();

const requestSchema = z
  .object({
    createItem: z
      .object({ item: itemSchema.optional(), location: locationSchema.optional() })
      .strict()
      .optional(),
    updateItem: z
      .object({
        item: itemSchema.optional(),
        location: locationSchema.optional(),
        updateMask: z.string().optional(),
      })
      .strict()
      .optional(),
    moveItem: z
      .object({
        originalLocation: locationSchema.optional(),
        newLocation: locationSchema.optional(),
      })
      .strict()
      .optional(),
    deleteItem: z.object({ location: locationSchema.optional() }).strict().optional(),
    updateFormInfo: z
      .object({ info: infoSchema.optional(), updateMask: z.string().optional() })
      .strict()
      .optional(),
    updateSettings: z
      .object({ settings: formSettingsSchema.optional(), updateMask: z.string().optional() })
      .strict()
      .optional(),
  })
  .strict();

const batchUpdateRequestSchema = z
  .object({
    requests: z.array(requestSchema).optional(),
    includeFormInResponse: z.boolean().optional(),
    writeControl: writeControlSchema.optional(),
  })
  .strict();

const watchTargetSchema = z
  .object({ topic: z.object({ topicName: z.string().optional() }).strict().optional() })
  .strict();

const watchSchema = z
  .object({
    id: z.string().optional(),
    target: watchTargetSchema.optional(),
    eventType: z.enum(["EVENT_TYPE_UNSPECIFIED", "SCHEMA", "RESPONSES"]).optional(),
    createTime: z.string().optional(),
    expireTime: z.string().optional(),
    state: z.enum(["STATE_UNSPECIFIED", "ACTIVE", "SUSPENDED"]).optional(),
    errorType: z
      .enum(["ERROR_TYPE_UNSPECIFIED", "PROJECT_NOT_AUTHORIZED", "NO_USER_ACCESS", "OTHER_ERRORS"])
      .optional(),
  })
  .strict();

const createFormSchema = z.object({ body: formSchema, ...commonShape }).strict();

const getFormSchema = z.object({ formId: formIdSchema, ...commonShape }).strict();

const batchUpdateSchema = z
  .object({ formId: formIdSchema, body: batchUpdateRequestSchema, ...commonShape })
  .strict();

const listResponsesSchema = z
  .object({
    formId: formIdSchema,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("Only return responses matching this filter, e.g. timestamp > 2020-01-01T00:00:00Z"),
    pageSize: z.number().int().min(1).max(5000).optional().describe("Maximum responses to return"),
    pageToken: z.string().min(1).optional().describe("Token from a previous list response"),
    ...commonShape,
  })
  .strict();

const getResponseSchema = z
  .object({ formId: formIdSchema, responseId: responseIdSchema, ...commonShape })
  .strict();

const listWatchesSchema = z.object({ formId: formIdSchema, ...commonShape }).strict();

const createWatchSchema = z
  .object({
    formId: formIdSchema,
    body: z
      .object({ watch: watchSchema.optional(), watchId: z.string().min(4).max(63).optional() })
      .strict(),
    ...commonShape,
  })
  .strict();

const deleteWatchSchema = z
  .object({ formId: formIdSchema, watchId: watchIdSchema, ...commonShape })
  .strict();

const renewWatchSchema = z
  .object({ formId: formIdSchema, watchId: watchIdSchema, ...commonShape })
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

function commonOf(parsed: CommonParams): CommonParams {
  return {
    fields: parsed.fields,
    key: parsed.key,
    prettyPrint: parsed.prettyPrint,
    quotaUser: parsed.quotaUser,
    alt: parsed.alt,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FormsClient): readonly McpTool[] {
  return [
    {
      name: "forms_create",
      description:
        "Create a new form from a title (and optional document title). Only info.title and info.documentTitle are copied (POST /v1/forms).",
      method: "POST",
      path: "/v1/forms",
      operationId: "forms.forms.create",
      inputSchema: createFormSchema,
      handler: (input) =>
        run(createFormSchema, input, async (parsed): Promise<Form> =>
          client.createForm(parsed.body as Form, commonOf(parsed))
        ),
    },
    {
      name: "forms_get",
      description: "Get a form by ID (GET /v1/forms/{formId}).",
      method: "GET",
      path: "/v1/forms/{formId}",
      operationId: "forms.forms.get",
      inputSchema: getFormSchema,
      handler: (input) =>
        run(getFormSchema, input, async (parsed): Promise<Form> =>
          client.getForm(parsed.formId, commonOf(parsed))
        ),
    },
    {
      name: "forms_batch_update",
      description:
        "Change a form with a batch of updates: create, update, move, delete items plus info and settings updates (POST /v1/forms/{formId}:batchUpdate).",
      method: "POST",
      path: "/v1/forms/{formId}:batchUpdate",
      operationId: "forms.forms.batchUpdate",
      inputSchema: batchUpdateSchema,
      handler: (input) =>
        run(batchUpdateSchema, input, async (parsed): Promise<BatchUpdateFormResponse> =>
          client.batchUpdate(parsed.formId, parsed.body as BatchUpdateFormRequest, commonOf(parsed))
        ),
    },
    {
      name: "forms_responses_list",
      description:
        "List a form's responses with an optional timestamp filter and pagination (GET /v1/forms/{formId}/responses).",
      method: "GET",
      path: "/v1/forms/{formId}/responses",
      operationId: "forms.forms.responses.list",
      inputSchema: listResponsesSchema,
      handler: (input) =>
        run(listResponsesSchema, input, async (parsed): Promise<ListFormResponsesResponse> =>
          client.listResponses(parsed.formId, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...commonOf(parsed),
          })
        ),
    },
    {
      name: "forms_responses_get",
      description: "Get one response from a form (GET /v1/forms/{formId}/responses/{responseId}).",
      method: "GET",
      path: "/v1/forms/{formId}/responses/{responseId}",
      operationId: "forms.forms.responses.get",
      inputSchema: getResponseSchema,
      handler: (input) =>
        run(getResponseSchema, input, async (parsed): Promise<FormResponse> =>
          client.getResponse(parsed.formId, parsed.responseId, commonOf(parsed))
        ),
    },
    {
      name: "forms_watches_list",
      description:
        "Return the watches owned by the invoking project for a form (GET /v1/forms/{formId}/watches).",
      method: "GET",
      path: "/v1/forms/{formId}/watches",
      operationId: "forms.forms.watches.list",
      inputSchema: listWatchesSchema,
      handler: (input) =>
        run(listWatchesSchema, input, async (parsed): Promise<ListWatchesResponse> =>
          client.listWatches(parsed.formId, commonOf(parsed))
        ),
    },
    {
      name: "forms_watches_create",
      description:
        "Create a new Pub/Sub watch for a form's schema or response events (POST /v1/forms/{formId}/watches).",
      method: "POST",
      path: "/v1/forms/{formId}/watches",
      operationId: "forms.forms.watches.create",
      inputSchema: createWatchSchema,
      handler: (input) =>
        run(createWatchSchema, input, async (parsed): Promise<Watch> =>
          client.createWatch(parsed.formId, parsed.body as CreateWatchRequest, commonOf(parsed))
        ),
    },
    {
      name: "forms_watches_delete",
      description: "Delete a watch (DELETE /v1/forms/{formId}/watches/{watchId}).",
      method: "DELETE",
      path: "/v1/forms/{formId}/watches/{watchId}",
      operationId: "forms.forms.watches.delete",
      inputSchema: deleteWatchSchema,
      handler: (input) =>
        run(deleteWatchSchema, input, async (parsed): Promise<Empty> =>
          client.deleteWatch(parsed.formId, parsed.watchId, commonOf(parsed))
        ),
    },
    {
      name: "forms_watches_renew",
      description:
        "Renew an existing watch for seven days, clearing any error state (POST /v1/forms/{formId}/watches/{watchId}:renew).",
      method: "POST",
      path: "/v1/forms/{formId}/watches/{watchId}:renew",
      operationId: "forms.forms.watches.renew",
      inputSchema: renewWatchSchema,
      handler: (input) =>
        run(renewWatchSchema, input, async (parsed): Promise<Watch> =>
          client.renewWatch(parsed.formId, parsed.watchId, {}, commonOf(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FormsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FormsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FormsClient());
