import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  type BlobLike,
  type ClientOptions,
  type CreateJobParams,
  type ImageParams,
  type ImageUrlBody,
  type JobContent,
  type ListBody,
  type ReviewInput,
  type TextParams,
  type TranscriptModerationEntry,
  type VideoFrameInput,
  type VideoReviewInput,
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

/** Semantic MCP server exposing every operation of Content Moderator. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger";
const SERVER_VERSION = "0.0.1";

/** Upper bound of any string accepted by a tool schema (oversized payload guard). */
export const MAX_INPUT_STRING = 8192;
/** Upper bound of any array accepted by a tool schema (oversized payload guard). */
export const MAX_INPUT_ARRAY = 256;
/** Upper bound of the nesting depth accepted by a tool schema (deep nesting guard). */
export const MAX_INPUT_DEPTH = 24;

const IMAGE_LISTS_PATH = "/contentmoderator/lists/v1.0/imagelists";
const IMAGE_LIST_PATH = "/contentmoderator/lists/v1.0/imagelists/{listId}";
const IMAGE_REFRESH_PATH = "/contentmoderator/lists/v1.0/imagelists/{listId}/RefreshIndex";
const IMAGES_PATH = "/contentmoderator/lists/v1.0/imagelists/{listId}/images";
const IMAGE_PATH = "/contentmoderator/lists/v1.0/imagelists/{listId}/images/{ImageId}";
const TERM_LISTS_PATH = "/contentmoderator/lists/v1.0/termlists";
const TERM_LIST_PATH = "/contentmoderator/lists/v1.0/termlists/{listId}";
const TERM_REFRESH_PATH = "/contentmoderator/lists/v1.0/termlists/{listId}/RefreshIndex";
const TERMS_PATH = "/contentmoderator/lists/v1.0/termlists/{listId}/terms";
const TERM_PATH = "/contentmoderator/lists/v1.0/termlists/{listId}/terms/{term}";
const EVALUATE_PATH = "/contentmoderator/moderate/v1.0/ProcessImage/Evaluate";
const FIND_FACES_PATH = "/contentmoderator/moderate/v1.0/ProcessImage/FindFaces";
const MATCH_PATH = "/contentmoderator/moderate/v1.0/ProcessImage/Match";
const OCR_PATH = "/contentmoderator/moderate/v1.0/ProcessImage/OCR";
const DETECT_LANGUAGE_PATH = "/contentmoderator/moderate/v1.0/ProcessText/DetectLanguage";
const SCREEN_PATH = "/contentmoderator/moderate/v1.0/ProcessText/Screen/";
const JOBS_PATH = "/contentmoderator/review/v1.0/teams/{teamName}/jobs";
const JOB_PATH = "/contentmoderator/review/v1.0/teams/{teamName}/jobs/{JobId}";
const REVIEWS_PATH = "/contentmoderator/review/v1.0/teams/{teamName}/reviews";
const REVIEW_PATH = "/contentmoderator/review/v1.0/teams/{teamName}/reviews/{reviewId}";
const FRAMES_PATH = "/contentmoderator/review/v1.0/teams/{teamName}/reviews/{reviewId}/frames";
const PUBLISH_PATH = "/contentmoderator/review/v1.0/teams/{teamName}/reviews/{reviewId}/publish";
const TRANSCRIPT_PATH = "/contentmoderator/review/v1.0/teams/{teamName}/reviews/{reviewId}/transcript";
const TRANSCRIPT_RESULT_PATH =
  "/contentmoderator/review/v1.0/teams/{teamName}/reviews/{reviewId}/transcriptmoderationresult";

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** NUL, vertical tab, form feed, escape and the remaining C0 controls (LF/TAB stay legal for transcripts). */
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
/** Any C0 control, used for path segments and header-bound values. */
const ALL_CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
/** Linear-time complement of the forbidden control characters (no backtracking). */
const SAFE_TEXT_PATTERN = /^[^\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]*$/;

/** Bounded text: rejects control characters and oversized payloads. */
const safeText = z
  .string()
  .max(MAX_INPUT_STRING)
  .regex(SAFE_TEXT_PATTERN, "control characters are not allowed");

/** Bounded object key: rejects prototype polluting names. */
const safeKey = z
  .string()
  .max(256)
  .refine((value) => !FORBIDDEN_KEYS.has(value), "prototype polluting keys are not allowed");

/** Path segment: no separators, no traversal sequences, no control characters. */
const safeSegment = safeText
  .min(1)
  .refine((value) => !value.includes("/") && !value.includes("\\"), "path separators are not allowed")
  .refine((value) => !value.includes(".."), "path traversal sequences are not allowed")
  .refine((value) => !ALL_CONTROL_CHARS.test(value), "control characters are not allowed");

const listId = safeSegment.describe("List Id of the image or term list");
const language = safeSegment.describe("Language of the terms or text, e.g. eng");
const teamName = safeSegment.describe("Your Content Moderator team name");
const reviewId = safeSegment.describe("Id of the review");
const correlationId = safeSegment.optional().describe("Optional correlation id header");

const listBody = z
  .object({
    Description: safeText.optional().describe("Description of the list"),
    Metadata: z.record(safeKey, safeText).optional().describe("Metadata of the list"),
    Name: safeText.optional().describe("Name of the list"),
  })
  .strict()
  .describe("Schema of the list body");

const imageUrlBody = z
  .object({
    DataRepresentation: safeText.optional().describe("Representation of the data, defaults to URL"),
    Value: safeText.optional().describe("The image url"),
  })
  .strict()
  .describe("The image url body");

const imageParamsShape = {
  language: safeText.optional().describe("Language of the image text"),
  CacheImage: z.boolean().optional().describe("Whether to retain the submitted image for future use"),
  enhanced: z.boolean().optional().describe("Run additional processing for extra OCR candidates"),
  listId: safeText.optional().describe("The list Id used by match operations"),
  correlationId,
};

const imageParamsObject = z.object(imageParamsShape).strict();

const textParams = z
  .object({
    language: safeText.optional().describe("Language of the text"),
    autocorrect: z.boolean().optional().describe("Autocorrect text"),
    PII: z.boolean().optional().describe("Detect personal identifiable information"),
    listId: safeText.optional().describe("The list Id"),
    classify: z.boolean().optional().describe("Classify input"),
    correlationId,
  })
  .strict();

const listParams = z.object({ listId, correlationId }).strict();
const termParams = z.object({ listId, language, correlationId }).strict();
const reviewParams = z.object({ teamName, reviewId, correlationId }).strict();
const jobParams = z.object({ teamName, JobId: safeSegment, correlationId }).strict();

const bytesSource = z
  .object({
    data: z.union([safeText, z.instanceof(ArrayBuffer)]).describe("Raw bytes or text of the file"),
    type: z.string().max(256).optional().describe("MIME type of the file"),
    encoding: z.enum(["base64", "utf8"]).optional().describe("How string data is encoded"),
  })
  .strict();

const imageBinarySchema = z
  .object({ image: bytesSource.describe("The image file"), params: imageParamsObject })
  .strict();

const imageUrlSchema = z.object({ body: imageUrlBody, params: imageParamsObject }).strict();

const addImageParamsShape = {
  listId,
  tag: z.number().int().optional().describe("Tag for the image"),
  label: safeText.optional().describe("The image label"),
  correlationId,
};

const addImageSchema = z.object(addImageParamsShape).strict();
const addImageBinarySchema = z
  .object({ ...addImageParamsShape, image: bytesSource.describe("The image file") })
  .strict();
const addImageUrlSchema = z.object({ ...addImageParamsShape, body: imageUrlBody }).strict();

const tagPair = z.object({ Key: safeKey, Value: safeText }).strict();

/**
 * Pre-parse guard: rejects prototype polluting keys, excessive nesting and
 * oversized payloads before any Zod schema work happens.
 */
export function assertSafeInput(input: unknown, depth = 0): string | null {
  if (depth > MAX_INPUT_DEPTH) {
    return "Input exceeds the maximum nesting depth";
  }
  if (typeof input === "string") {
    return input.length > MAX_INPUT_STRING ? "Input string is too long" : null;
  }
  if (input === null || typeof input !== "object") {
    return null;
  }
  if (Array.isArray(input)) {
    if (input.length > MAX_INPUT_ARRAY) {
      return "Input array is too long";
    }
    for (const item of input) {
      const problem = assertSafeInput(item, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  const prototype = Object.getPrototypeOf(input);
  if (prototype !== Object.prototype && prototype !== null) {
    return "Input contains an unexpected prototype";
  }
  const entries = Object.entries(input as Record<string, unknown>);
  if (entries.length > MAX_INPUT_ARRAY) {
    return "Input object has too many keys";
  }
  for (const [key, value] of entries) {
    if (FORBIDDEN_KEYS.has(key)) {
      return `Forbidden input key: ${key}`;
    }
    if (key.length > 256) {
      return "Input key is too long";
    }
    const problem = assertSafeInput(value, depth + 1);
    if (problem !== null) {
      return problem;
    }
  }
  return null;
}

/** Redacts bearer tokens and subscription keys from any message. */
export function redactMessage(message: string): string {
  const tokens: string[] = [];
  for (const match of message.matchAll(/Bearer\s+([^\s,;]+)/gi)) {
    if (match[1] !== undefined) {
      tokens.push(match[1]);
    }
  }
  for (const match of message.matchAll(/Ocp-Apim-Subscription-Key["':=\s]+([^\s,;"]+)/gi)) {
    if (match[1] !== undefined) {
      tokens.push(match[1]);
    }
  }
  const redacted = redactSecrets(message, tokens);
  return redacted.replace(/Bearer\s+[^\s,;]+/gi, "Bearer [redacted]");
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: redactMessage(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = redactMessage(error instanceof Error ? error.message : "Unknown error");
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
  const problem = assertSafeInput(input);
  if (problem !== null) {
    return { content: [{ type: "text", text: `Invalid input: ${problem}` }], isError: true };
  }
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

function toBlobLike(source: z.infer<typeof bytesSource>): BlobLike {
  if (source.encoding === "base64" && typeof source.data === "string") {
    return { data: source.data, type: source.type, encoding: "base64" };
  }
  return { data: source.data, type: source.type };
}

function makeTool<Schema extends z.ZodTypeAny, Out>(
  meta: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
  },
  schema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    ...meta,
    inputSchema: schema,
    handler: (input) => run(schema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(
      {
        name: "list_management_image_lists_get_all",
        description: "Gets all the Image Lists.",
        method: "GET",
        path: IMAGE_LISTS_PATH,
        operationId: "ListManagementImageLists_GetAllImageLists",
      },
      z.object({ correlationId }).strict(),
      (parsed) => client.listManagementImageListsGetAll({ correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_image_lists_create",
        description: "Creates an image list.",
        method: "POST",
        path: IMAGE_LISTS_PATH,
        operationId: "ListManagementImageLists_Create",
      },
      z.object({ body: listBody, correlationId }).strict(),
      (parsed) => client.listManagementImageListsCreate(parsed.body as ListBody, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_image_lists_delete",
        description: "Deletes image list with the list Id equal to list Id passed.",
        method: "DELETE",
        path: IMAGE_LIST_PATH,
        operationId: "ListManagementImageLists_Delete",
      },
      listParams,
      (parsed) => client.listManagementImageListsDelete(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_image_lists_get_details",
        description: "Returns the details of the image list with list Id equal to list Id passed.",
        method: "GET",
        path: IMAGE_LIST_PATH,
        operationId: "ListManagementImageLists_GetDetails",
      },
      listParams,
      (parsed) => client.listManagementImageListsGetDetails(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_image_lists_update",
        description: "Updates an image list with list Id equal to list Id passed.",
        method: "PUT",
        path: IMAGE_LIST_PATH,
        operationId: "ListManagementImageLists_Update",
      },
      z.object({ listId, body: listBody, correlationId }).strict(),
      (parsed) =>
        client.listManagementImageListsUpdate({ listId: parsed.listId }, parsed.body as ListBody, {
          correlationId: parsed.correlationId,
        })
    ),
    makeTool(
      {
        name: "list_management_image_lists_refresh_index",
        description: "Refreshes the index of the image list with list Id equal to list Id passed.",
        method: "POST",
        path: IMAGE_REFRESH_PATH,
        operationId: "ListManagementImageLists_RefreshIndex",
      },
      listParams,
      (parsed) => client.listManagementImageListsRefreshIndex(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_image_delete_all_images",
        description: "Deletes all images from the list with list Id equal to list Id passed.",
        method: "DELETE",
        path: IMAGES_PATH,
        operationId: "ListManagementImage_DeleteAllImages",
      },
      listParams,
      (parsed) => client.listManagementImageDeleteAllImages(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_image_get_all_image_ids",
        description: "Gets all image Ids from the list with list Id equal to list Id passed.",
        method: "GET",
        path: IMAGES_PATH,
        operationId: "ListManagementImage_GetAllImageIds",
      },
      listParams,
      (parsed) => client.listManagementImageGetAllImageIds(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_image_add_image",
        description: "Add an image to the list with list Id equal to list Id passed.",
        method: "POST",
        path: IMAGES_PATH,
        operationId: "ListManagementImage_AddImage",
      },
      addImageSchema,
      (parsed) => client.listManagementImageAddImage(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_image_add_image_file_input",
        description: "Add an image file to the list with list Id equal to list Id passed.",
        method: "POST",
        path: `${IMAGES_PATH}?overload=stream`,
        operationId: "ListManagementImage_AddImageFileInput",
      },
      addImageBinarySchema,
      (parsed) =>
        client.listManagementImageAddImageFileInput(parsed, toBlobLike(parsed.image), {
          correlationId: parsed.correlationId,
        })
    ),
    makeTool(
      {
        name: "list_management_image_add_image_url_input",
        description: "Add an image url to the list with list Id equal to list Id passed.",
        method: "POST",
        path: `${IMAGES_PATH}?overload=url`,
        operationId: "ListManagementImage_AddImageUrlInput",
      },
      addImageUrlSchema,
      (parsed) =>
        client.listManagementImageAddImageUrlInput(parsed, parsed.body as ImageUrlBody, {
          correlationId: parsed.correlationId,
        })
    ),
    makeTool(
      {
        name: "list_management_image_delete_image",
        description: "Deletes an image from the list with list Id and image Id passed.",
        method: "DELETE",
        path: IMAGE_PATH,
        operationId: "ListManagementImage_DeleteImage",
      },
      z.object({ listId, ImageId: safeSegment, correlationId }).strict(),
      (parsed) => client.listManagementImageDeleteImage(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_lists_get_all_term_lists",
        description: "Gets all the Term Lists.",
        method: "GET",
        path: TERM_LISTS_PATH,
        operationId: "ListManagementTermLists_GetAllTermLists",
      },
      z.object({ correlationId }).strict(),
      (parsed) => client.listManagementTermListsGetAll({ correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_lists_create",
        description: "Creates a Term List.",
        method: "POST",
        path: TERM_LISTS_PATH,
        operationId: "ListManagementTermLists_Create",
      },
      z.object({ body: listBody, correlationId }).strict(),
      (parsed) => client.listManagementTermListsCreate(parsed.body as ListBody, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_lists_delete",
        description: "Deletes term list with the list Id equal to list Id passed.",
        method: "DELETE",
        path: TERM_LIST_PATH,
        operationId: "ListManagementTermLists_Delete",
      },
      listParams,
      (parsed) => client.listManagementTermListsDelete(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_lists_get_details",
        description: "Returns list Id details of the term list with list Id equal to list Id passed.",
        method: "GET",
        path: TERM_LIST_PATH,
        operationId: "ListManagementTermLists_GetDetails",
      },
      listParams,
      (parsed) => client.listManagementTermListsGetDetails(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_lists_update",
        description: "Updates a Term List.",
        method: "PUT",
        path: TERM_LIST_PATH,
        operationId: "ListManagementTermLists_Update",
      },
      z.object({ listId, body: listBody, correlationId }).strict(),
      (parsed) =>
        client.listManagementTermListsUpdate({ listId: parsed.listId }, parsed.body as ListBody, {
          correlationId: parsed.correlationId,
        })
    ),
    makeTool(
      {
        name: "list_management_term_lists_refresh_index",
        description: "Refreshes the index of the term list with list Id equal to list Id passed.",
        method: "POST",
        path: TERM_REFRESH_PATH,
        operationId: "ListManagementTermLists_RefreshIndex",
      },
      termParams,
      (parsed) => client.listManagementTermListsRefreshIndex(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_delete_all_terms",
        description: "Deletes all terms from the list with list Id equal to the list Id passed.",
        method: "DELETE",
        path: TERMS_PATH,
        operationId: "ListManagementTerm_DeleteAllTerms",
      },
      termParams,
      (parsed) => client.listManagementTermDeleteAllTerms(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_get_all_terms",
        description: "Gets all terms from the list with list Id equal to the list Id passed.",
        method: "GET",
        path: TERMS_PATH,
        operationId: "ListManagementTerm_GetAllTerms",
      },
      z
        .object({
          listId,
          language,
          offset: z.number().int().min(0).optional().describe("The pagination start index"),
          limit: z.number().int().min(0).max(1000).optional().describe("The max limit"),
          correlationId,
        })
        .strict(),
      (parsed) => client.listManagementTermGetAllTerms(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_delete_term",
        description: "Deletes a term from the list with list Id equal to the list Id passed.",
        method: "DELETE",
        path: TERM_PATH,
        operationId: "ListManagementTerm_DeleteTerm",
      },
      z.object({ listId, term: safeSegment, language, correlationId }).strict(),
      (parsed) => client.listManagementTermDeleteTerm(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_add_term",
        description: "Add a term to the term list with list Id equal to list Id passed.",
        method: "POST",
        path: TERM_PATH,
        operationId: "ListManagementTerm_AddTerm",
      },
      z.object({ listId, term: safeSegment, language, correlationId }).strict(),
      (parsed) => client.listManagementTermAddTerm(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "image_moderation_evaluate",
        description: "Returns probabilities of the image containing racy or adult content.",
        method: "POST",
        path: EVALUATE_PATH,
        operationId: "ImageModeration_Evaluate",
      },
      imageParamsObject,
      (parsed) => client.imageModerationEvaluate(parsed as ImageParams, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "image_moderation_evaluate_file_input",
        description: "Returns probabilities of the uploaded image file containing racy or adult content.",
        method: "POST",
        path: `${EVALUATE_PATH}?overload=stream`,
        operationId: "ImageModeration_EvaluateFileInput",
      },
      imageBinarySchema,
      (parsed) =>
        client.imageModerationEvaluateFileInput(toBlobLike(parsed.image), parsed.params, {
          correlationId: parsed.params.correlationId,
        })
    ),
    makeTool(
      {
        name: "image_moderation_evaluate_url_input",
        description: "Returns probabilities of the image url containing racy or adult content.",
        method: "POST",
        path: `${EVALUATE_PATH}?overload=url`,
        operationId: "ImageModeration_EvaluateUrlInput",
      },
      imageUrlSchema,
      (parsed) =>
        client.imageModerationEvaluateUrlInput(parsed.body as ImageUrlBody, parsed.params, {
          correlationId: parsed.params.correlationId,
        })
    ),
    makeTool(
      {
        name: "image_moderation_find_faces",
        description: "Returns the list of faces found.",
        method: "POST",
        path: FIND_FACES_PATH,
        operationId: "ImageModeration_FindFaces",
      },
      imageParamsObject,
      (parsed) => client.imageModerationFindFaces(parsed as ImageParams, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "image_moderation_find_faces_file_input",
        description: "Returns the list of faces found in the uploaded image file.",
        method: "POST",
        path: `${FIND_FACES_PATH}?overload=stream`,
        operationId: "ImageModeration_FindFacesFileInput",
      },
      imageBinarySchema,
      (parsed) =>
        client.imageModerationFindFacesFileInput(toBlobLike(parsed.image), parsed.params, {
          correlationId: parsed.params.correlationId,
        })
    ),
    makeTool(
      {
        name: "image_moderation_find_faces_url_input",
        description: "Returns the list of faces found in the image url.",
        method: "POST",
        path: `${FIND_FACES_PATH}?overload=url`,
        operationId: "ImageModeration_FindFacesUrlInput",
      },
      imageUrlSchema,
      (parsed) =>
        client.imageModerationFindFacesUrlInput(parsed.body as ImageUrlBody, parsed.params, {
          correlationId: parsed.params.correlationId,
        })
    ),
    makeTool(
      {
        name: "image_moderation_match",
        description: "Fuzzily match an image against one of your custom Image Lists.",
        method: "POST",
        path: MATCH_PATH,
        operationId: "ImageModeration_Match",
      },
      imageParamsObject,
      (parsed) => client.imageModerationMatch(parsed as ImageParams, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "image_moderation_match_file_input",
        description: "Fuzzily match an uploaded image file against one of your custom Image Lists.",
        method: "POST",
        path: `${MATCH_PATH}?overload=stream`,
        operationId: "ImageModeration_MatchFileInput",
      },
      imageBinarySchema,
      (parsed) =>
        client.imageModerationMatchFileInput(toBlobLike(parsed.image), parsed.params, {
          correlationId: parsed.params.correlationId,
        })
    ),
    makeTool(
      {
        name: "image_moderation_match_url_input",
        description: "Fuzzily match an image url against one of your custom Image Lists.",
        method: "POST",
        path: `${MATCH_PATH}?overload=url`,
        operationId: "ImageModeration_MatchUrlInput",
      },
      imageUrlSchema,
      (parsed) =>
        client.imageModerationMatchUrlInput(parsed.body as ImageUrlBody, parsed.params, {
          correlationId: parsed.params.correlationId,
        })
    ),
    makeTool(
      {
        name: "image_moderation_ocr",
        description: "Returns any text found in the image for the language specified.",
        method: "POST",
        path: OCR_PATH,
        operationId: "ImageModeration_OCR",
      },
      imageParamsObject,
      (parsed) => client.imageModerationOCR(parsed as ImageParams, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "image_moderation_ocr_file_input",
        description: "Returns any text found in the uploaded image file for the language specified.",
        method: "POST",
        path: `${OCR_PATH}?overload=stream`,
        operationId: "ImageModeration_OCRFileInput",
      },
      imageBinarySchema,
      (parsed) =>
        client.imageModerationOCRFileInput(toBlobLike(parsed.image), parsed.params, {
          correlationId: parsed.params.correlationId,
        })
    ),
    makeTool(
      {
        name: "image_moderation_ocr_url_input",
        description: "Returns any text found in the image url for the language specified.",
        method: "POST",
        path: `${OCR_PATH}?overload=url`,
        operationId: "ImageModeration_OCRUrlInput",
      },
      imageUrlSchema,
      (parsed) =>
        client.imageModerationOCRUrlInput(parsed.body as ImageUrlBody, parsed.params, {
          correlationId: parsed.params.correlationId,
        })
    ),
    makeTool(
      {
        name: "text_moderation_detect_language",
        description: "Detects the language of the given input content and returns its ISO 639-3 code.",
        method: "POST",
        path: DETECT_LANGUAGE_PATH,
        operationId: "TextModeration_DetectLanguage",
      },
      z
        .object({
          text: safeText.describe("Content to detect the language of"),
          contentType: z
            .enum(["text/plain", "text/html", "text/xml", "text/markdown"])
            .optional()
            .describe("The content type header"),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.textModerationDetectLanguage(parsed.text, {
          correlationId: parsed.correlationId,
          contentType: parsed.contentType,
        })
    ),
    makeTool(
      {
        name: "text_moderation_screen_text",
        description: "Detects profanity in more than 100 languages and matches custom and shared blacklists.",
        method: "POST",
        path: SCREEN_PATH,
        operationId: "TextModeration_ScreenText",
      },
      z
        .object({
          language: safeText.optional().describe("Language of the text"),
          autocorrect: z.boolean().optional().describe("Autocorrect text"),
          PII: z.boolean().optional().describe("Detect personal identifiable information"),
          listId: safeText.optional().describe("The list Id"),
          classify: z.boolean().optional().describe("Classify input"),
          text: safeText.describe("Content to screen"),
          contentType: z
            .enum(["text/plain", "text/html", "text/xml", "text/markdown"])
            .optional()
            .describe("The content type header"),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.textModerationScreenText(parsed as TextParams, parsed.text, {
          correlationId: parsed.correlationId,
          contentType: parsed.contentType,
        })
    ),
    makeTool(
      {
        name: "reviews_create_job",
        description: "Creates a review job for the content posted on this endpoint.",
        method: "POST",
        path: JOBS_PATH,
        operationId: "Reviews_CreateJob",
      },
      z
        .object({
          teamName,
          ContentType: z.enum(["Image", "Text", "Video"]).describe("Image, Text or Video"),
          ContentId: safeSegment.describe("Id/Name to identify the content submitted"),
          WorkflowName: safeSegment.describe("Workflow Name that you want to invoke"),
          CallBackEndpoint: safeText.optional().describe("Callback endpoint for posting the create job result"),
          body: z.object({ ContentValue: safeText.describe("Content to evaluate for a job") }).strict(),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.reviewsCreateJob(parsed as CreateJobParams, parsed.body as JobContent, {
          correlationId: parsed.correlationId,
        })
    ),
    makeTool(
      {
        name: "reviews_get_job_details",
        description: "Get the Job Details for a Job Id.",
        method: "GET",
        path: JOB_PATH,
        operationId: "Reviews_GetJobDetails",
      },
      jobParams,
      (parsed) => client.reviewsGetJobDetails(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_create_reviews",
        description: "Creates image or text reviews that show up for Reviewers on your team.",
        method: "POST",
        path: REVIEWS_PATH,
        operationId: "Reviews_CreateReviews",
      },
      z
        .object({
          teamName,
          subTeam: safeText.optional().describe("SubTeam you want to assign the created review to"),
          body: z
            .array(
              z
                .object({
                  Content: safeText.min(1),
                  ContentId: safeSegment,
                  Type: z.enum(["Image", "Text"]),
                  CallbackEndpoint: safeText.optional(),
                  Metadata: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
                })
                .strict()
            )
            .max(MAX_INPUT_ARRAY),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.reviewsCreateReviews(parsed, parsed.body as readonly ReviewInput[], {
          correlationId: parsed.correlationId,
        })
    ),
    makeTool(
      {
        name: "reviews_create_video_reviews",
        description: "Creates video reviews that show up for Reviewers on your team.",
        method: "POST",
        path: `${REVIEWS_PATH}?overload=video`,
        operationId: "Reviews_CreateVideoReviews",
      },
      z
        .object({
          teamName,
          subTeam: safeText.optional().describe("SubTeam you want to assign the created review to"),
          body: z
            .array(
              z
                .object({
                  Content: safeText.min(1),
                  ContentId: safeSegment,
                  Type: z.literal("Video"),
                  Status: z.enum(["Complete", "Unpublished", "Pending"]),
                  CallbackEndpoint: safeText.optional(),
                  Metadata: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
                  Timescale: z.number().int().optional(),
                  VideoFrames: z
                    .array(
                      z
                        .object({
                          Id: safeSegment,
                          Timestamp: z.number().int(),
                          FrameImage: safeText.min(1),
                          Metadata: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
                          ReviewerResultTags: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
                        })
                        .strict()
                    )
                    .max(MAX_INPUT_ARRAY)
                    .optional(),
                })
                .strict()
            )
            .max(MAX_INPUT_ARRAY),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.reviewsCreateVideoReviews(parsed, parsed.body as readonly VideoReviewInput[], {
          correlationId: parsed.correlationId,
        })
    ),
    makeTool(
      {
        name: "reviews_get_review",
        description: "Returns review details for the review Id passed.",
        method: "GET",
        path: REVIEW_PATH,
        operationId: "Reviews_GetReview",
      },
      reviewParams,
      (parsed) => client.reviewsGetReview(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_get_video_frames",
        description: "Returns the frames of a video review.",
        method: "GET",
        path: FRAMES_PATH,
        operationId: "Reviews_GetVideoFrames",
      },
      z
        .object({
          teamName,
          reviewId,
          startSeed: z.number().int().optional().describe("Timestamp of the frame to start fetching from"),
          noOfRecords: z.number().int().min(0).max(1000).optional().describe("Number of frames to fetch"),
          filter: safeText.optional().describe("Get frames filtered by tags"),
          correlationId,
        })
        .strict(),
      (parsed) => client.reviewsGetVideoFrames(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_add_video_frame",
        description: "Adds a frame to a video review.",
        method: "POST",
        path: FRAMES_PATH,
        operationId: "Reviews_AddVideoFrame",
      },
      z
        .object({
          teamName,
          reviewId,
          timescale: z.number().int().optional().describe("Timescale of the video"),
          frames: z
            .array(
              z
                .object({
                  Timestamp: safeText.min(1),
                  FrameImage: safeText.min(1),
                  Metadata: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
                  ReviewerResultTags: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
                })
                .strict()
            )
            .max(MAX_INPUT_ARRAY)
            .optional(),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.reviewsAddVideoFrame(parsed, {
          correlationId: parsed.correlationId,
          body: parsed.frames,
        })
    ),
    makeTool(
      {
        name: "reviews_add_video_frame_stream",
        description: "Adds frames for a video review by uploading a zip of frame images.",
        method: "POST",
        path: `${FRAMES_PATH}?overload=stream`,
        operationId: "Reviews_AddVideoFrameStream",
      },
      z
        .object({
          teamName,
          reviewId,
          timescale: z.number().int().optional().describe("Timescale of the video"),
          frameImageZip: bytesSource.describe("Zip file containing frame images"),
          frameMetadata: safeText.describe("Metadata of the frame"),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.reviewsAddVideoFrameStream(parsed, toBlobLike(parsed.frameImageZip), parsed.frameMetadata, {
          correlationId: parsed.correlationId,
        })
    ),
    makeTool(
      {
        name: "reviews_add_video_frame_url",
        description: "Adds frames for a video review using frame image urls.",
        method: "POST",
        path: `${FRAMES_PATH}?overload=url`,
        operationId: "Reviews_AddVideoFrameUrl",
      },
      z
        .object({
          teamName,
          reviewId,
          timescale: z.number().int().optional().describe("Timescale of the video"),
          body: z
            .array(
              z
                .object({
                  Timestamp: safeText.min(1),
                  FrameImage: safeText.min(1),
                  Metadata: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
                  ReviewerResultTags: z.array(tagPair).max(MAX_INPUT_ARRAY).optional(),
                })
                .strict()
            )
            .max(MAX_INPUT_ARRAY),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.reviewsAddVideoFrameUrl(parsed, parsed.body as readonly VideoFrameInput[], {
          correlationId: parsed.correlationId,
        })
    ),
    makeTool(
      {
        name: "reviews_publish_video_review",
        description: "Publish video review to make it available for review.",
        method: "POST",
        path: PUBLISH_PATH,
        operationId: "Reviews_PublishVideoReview",
      },
      reviewParams,
      (parsed) => client.reviewsPublishVideoReview(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "reviews_add_video_transcript",
        description: "Adds a WebVTT transcript file to a video review.",
        method: "PUT",
        path: TRANSCRIPT_PATH,
        operationId: "Reviews_AddVideoTranscript",
      },
      z
        .object({
          teamName,
          reviewId,
          transcript: safeText.describe("WebVTT transcript of the video"),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.reviewsAddVideoTranscript(parsed, parsed.transcript, {
          correlationId: parsed.correlationId,
        })
    ),
    makeTool(
      {
        name: "reviews_add_video_transcript_moderation_result",
        description: "Adds a transcript screen text result file for a video review.",
        method: "PUT",
        path: TRANSCRIPT_RESULT_PATH,
        operationId: "Reviews_AddVideoTranscriptModerationResult",
      },
      z
        .object({
          teamName,
          reviewId,
          body: z
            .array(
              z
                .object({
                  Timestamp: safeText.min(1),
                  Terms: z
                    .array(
                      z
                        .object({
                          Index: z.number().int().describe("Index of the word"),
                          Term: safeText.describe("Detected word"),
                        })
                        .strict()
                    )
                    .max(MAX_INPUT_ARRAY),
                })
                .strict()
            )
            .max(MAX_INPUT_ARRAY),
          correlationId,
        })
        .strict(),
      (parsed) =>
        client.reviewsAddVideoTranscriptModerationResult(parsed, parsed.body as readonly TranscriptModerationEntry[], {
          correlationId: parsed.correlationId,
        })
    ),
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactMessage(name)}` }], isError: true };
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
