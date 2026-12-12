/**
 * Zod schemas of the Content Moderator MCP surface, built from the bounded
 * primitives of the shared MCP kit.
 */
import { z } from "zod";
import { bytesSource, correlationId, safeKey, safeSegment, safeText } from "./mcp-kit";

const listId = safeSegment.describe("List Id of the image or term list");
const language = safeSegment.describe("Language of the terms or text, e.g. eng");
const teamName = safeSegment.describe("Your Content Moderator team name");
const reviewId = safeSegment.describe("Id of the review");

/** Body of the image / term list create and update operations. */
export const listBody = z
  .object({
    Description: safeText.optional().describe("Description of the list"),
    Metadata: z.record(safeKey, safeText).optional().describe("Metadata of the list"),
    Name: safeText.optional().describe("Name of the list"),
  })
  .strict()
  .describe("Schema of the list body");

/** Body of the url overloads. */
export const imageUrlBody = z
  .object({
    DataRepresentation: safeText.optional().describe("Representation of the data, defaults to URL"),
    Value: safeText.optional().describe("The image url"),
  })
  .strict()
  .describe("The image url body");

/** Query parameters shared by the image moderation operations. */
export const imageParamsObject = z
  .object({
    language: safeText.optional().describe("Language of the image text"),
    CacheImage: z.boolean().optional().describe("Whether to retain the submitted image for future use"),
    enhanced: z.boolean().optional().describe("Run additional processing for extra OCR candidates"),
    listId: safeText.optional().describe("The list Id used by match operations"),
    correlationId,
  })
  .strict();

/** Parameters of the text moderation operations. */
export const textParams = z
  .object({
    language: safeText.optional().describe("Language of the text"),
    autocorrect: z.boolean().optional().describe("Autocorrect text"),
    PII: z.boolean().optional().describe("Detect personal identifiable information"),
    listId: safeText.optional().describe("The list Id"),
    classify: z.boolean().optional().describe("Classify input"),
    correlationId,
  })
  .strict();

/** Path parameters of the list scoped operations. */
export const listParams = z.object({ listId, correlationId }).strict();

/** Path parameters of the term operations, which also need a language. */
export const termParams = z.object({ listId, language, correlationId }).strict();

/** Path parameters of the review scoped operations. */
export const reviewParams = z.object({ teamName, reviewId, correlationId }).strict();

/** Path parameters of the job details operation. */
export const jobParams = z.object({ teamName, JobId: safeSegment, correlationId }).strict();

/** Image file plus query parameters. */
export const imageBinarySchema = z
  .object({ image: bytesSource.describe("The image file"), params: imageParamsObject })
  .strict();

/** Image url plus query parameters. */
export const imageUrlSchema = z.object({ body: imageUrlBody, params: imageParamsObject }).strict();

const addImageParamsShape = {
  listId,
  tag: z.number().int().optional().describe("Tag for the image"),
  label: safeText.optional().describe("The image label"),
  correlationId,
};

/** Add-image operation with tag and label query parameters. */
export const addImageSchema = z.object(addImageParamsShape).strict();

/** Add-image file operation. */
export const addImageBinarySchema = z
  .object({ ...addImageParamsShape, image: bytesSource.describe("The image file") })
  .strict();

/** Add-image url operation. */
export const addImageUrlSchema = z.object({ ...addImageParamsShape, body: imageUrlBody }).strict();

/** Pagination of the term listing operation. */
export const termQuerySchema = z
  .object({
    listId,
    language,
    offset: z.number().int().min(0).optional().describe("The pagination start index"),
    limit: z.number().int().min(0).max(1000).optional().describe("The max limit"),
    correlationId,
  })
  .strict();

/** Single term operation. */
export const singleTermSchema = z.object({ listId, term: safeSegment, language, correlationId }).strict();

/** Detect-language operation. */
export const detectLanguageSchema = z
  .object({
    text: safeText.describe("Content to detect the language of"),
    contentType: z
      .enum(["text/plain", "text/html", "text/xml", "text/markdown"])
      .optional()
      .describe("The content type header"),
    correlationId,
  })
  .strict();

/** Screen-text operation. */
export const screenTextSchema = z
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
  .strict();
