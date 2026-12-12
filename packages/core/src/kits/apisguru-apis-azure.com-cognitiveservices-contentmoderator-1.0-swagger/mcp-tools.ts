/**
 * Content Moderator MCP tool catalogue, part 1: list management, term
 * management and the image moderation operations with their overloads.
 */
import { z } from "zod";
import type { OrchidClient } from "./client";
import { PATHS } from "./routes";
import { correlationId, makeTool, safeSegment, toBlobLike, type McpTool } from "./mcp-kit";
import {
  addImageBinarySchema,
  addImageSchema,
  addImageUrlSchema,
  imageBinarySchema,
  imageParamsObject,
  imageUrlSchema,
  listBody,
  listParams,
  singleTermSchema,
  termParams,
  termQuerySchema,
} from "./mcp-schemas";
import type { ImageParams } from "./params";
import type { ImageUrlBody, ListBody } from "./types";

/** One image moderation operation and the SDK calls it dispatches to. */
interface ImageOp {
  readonly key: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly run: (client: OrchidClient, p: ImageParams) => Promise<unknown>;
  readonly runFile: (client: OrchidClient, image: Parameters<typeof toBlobLike>[0], p: ImageParams) => Promise<unknown>;
  readonly runUrl: (client: OrchidClient, body: ImageUrlBody, p: ImageParams) => Promise<unknown>;
}

const IMAGE_OPS: readonly ImageOp[] = [
  {
    key: "evaluate",
    description: "Returns probabilities of the image containing racy or adult content.",
    path: PATHS.evaluate,
    operationId: "ImageModeration_Evaluate",
    run: (c, p) => c.imageModerationEvaluate(p),
    runFile: (c, image, p) => c.imageModerationEvaluateFileInput(toBlobLike(image), p),
    runUrl: (c, body, p) => c.imageModerationEvaluateUrlInput(body, p),
  },
  {
    key: "find_faces",
    description: "Returns the list of faces found.",
    path: PATHS.findFaces,
    operationId: "ImageModeration_FindFaces",
    run: (c, p) => c.imageModerationFindFaces(p),
    runFile: (c, image, p) => c.imageModerationFindFacesFileInput(toBlobLike(image), p),
    runUrl: (c, body, p) => c.imageModerationFindFacesUrlInput(body, p),
  },
  {
    key: "match",
    description: "Fuzzily match an image against one of your custom Image Lists.",
    path: PATHS.match,
    operationId: "ImageModeration_Match",
    run: (c, p) => c.imageModerationMatch(p),
    runFile: (c, image, p) => c.imageModerationMatchFileInput(toBlobLike(image), p),
    runUrl: (c, body, p) => c.imageModerationMatchUrlInput(body, p),
  },
  {
    key: "ocr",
    description: "Returns any text found in the image for the language specified.",
    path: PATHS.ocr,
    operationId: "ImageModeration_OCR",
    run: (c, p) => c.imageModerationOCR(p),
    runFile: (c, image, p) => c.imageModerationOCRFileInput(toBlobLike(image), p),
    runUrl: (c, body, p) => c.imageModerationOCRUrlInput(body, p),
  },
];

/** The raw, stream and url overloads of one image moderation operation. */
function imageTools(client: OrchidClient, op: ImageOp): readonly McpTool[] {
  return [
    makeTool(
      {
        name: `image_moderation_${op.key}`,
        description: op.description,
        method: "POST",
        path: op.path,
        operationId: op.operationId,
      },
      imageParamsObject,
      (parsed) => op.run(client, parsed as ImageParams)
    ),
    makeTool(
      {
        name: `image_moderation_${op.key}_file_input`,
        description: `${op.description} Uploaded image file.`,
        method: "POST",
        path: `${op.path}?overload=stream`,
        operationId: `${op.operationId}FileInput`,
      },
      imageBinarySchema,
      (parsed) => op.runFile(client, parsed.image, parsed.params)
    ),
    makeTool(
      {
        name: `image_moderation_${op.key}_url_input`,
        description: `${op.description} Image url.`,
        method: "POST",
        path: `${op.path}?overload=url`,
        operationId: `${op.operationId}UrlInput`,
      },
      imageUrlSchema,
      (parsed) => op.runUrl(client, parsed.body as ImageUrlBody, parsed.params)
    ),
  ];
}

/** List management, term management and image moderation tools. */
export function createSurfaceTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool(
      {
        name: "list_management_image_lists_get_all",
        description: "Gets all the Image Lists.",
        method: "GET",
        path: PATHS.imageLists,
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
        path: PATHS.imageLists,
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
        path: PATHS.imageList,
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
        path: PATHS.imageList,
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
        path: PATHS.imageList,
        operationId: "ListManagementImageLists_Update",
      },
      listParams.merge(z.object({ body: listBody })),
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
        path: `${PATHS.imageList}/RefreshIndex`,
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
        path: PATHS.images,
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
        path: PATHS.images,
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
        path: PATHS.images,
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
        path: `${PATHS.images}?overload=stream`,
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
        path: `${PATHS.images}?overload=url`,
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
        path: PATHS.image,
        operationId: "ListManagementImage_DeleteImage",
      },
      z.object({ listId: safeSegment, ImageId: safeSegment, correlationId }).strict(),
      (parsed) => client.listManagementImageDeleteImage(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_lists_get_all_term_lists",
        description: "Gets all the Term Lists.",
        method: "GET",
        path: PATHS.termLists,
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
        path: PATHS.termLists,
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
        path: PATHS.termList,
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
        path: PATHS.termList,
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
        path: PATHS.termList,
        operationId: "ListManagementTermLists_Update",
      },
      listParams.merge(z.object({ body: listBody })),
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
        path: `${PATHS.termList}/RefreshIndex`,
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
        path: PATHS.terms,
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
        path: PATHS.terms,
        operationId: "ListManagementTerm_GetAllTerms",
      },
      termQuerySchema,
      (parsed) => client.listManagementTermGetAllTerms(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_delete_term",
        description: "Deletes a term from the list with list Id equal to the list Id passed.",
        method: "DELETE",
        path: PATHS.term,
        operationId: "ListManagementTerm_DeleteTerm",
      },
      singleTermSchema,
      (parsed) => client.listManagementTermDeleteTerm(parsed, { correlationId: parsed.correlationId })
    ),
    makeTool(
      {
        name: "list_management_term_add_term",
        description: "Add a term to the term list with list Id equal to list Id passed.",
        method: "POST",
        path: PATHS.term,
        operationId: "ListManagementTerm_AddTerm",
      },
      singleTermSchema,
      (parsed) => client.listManagementTermAddTerm(parsed, { correlationId: parsed.correlationId })
    ),
    ...IMAGE_OPS.flatMap((op) => imageTools(client, op)),
  ];
}
