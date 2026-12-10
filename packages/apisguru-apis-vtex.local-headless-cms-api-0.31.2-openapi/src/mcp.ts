import { z } from "zod";
import {
  HeadlessCmsClient,
  type ClientOptions,
  type CmsPage,
  type ContentTypesResponse,
  type PagesResponse,
} from "./client.js";

const BuilderId = z
  .string()
  .min(1)
  .describe("Builder ID configured in the settings of the VTEX Headless CMS app, e.g. faststore.");

const ContentTypeId = z
  .string()
  .min(1)
  .describe("Content Type identifier defined in the FastStore project, e.g. plp or home.");

const GenerationId = z
  .string()
  .min(1)
  .optional()
  .describe("Version or release identifier presented in the URL path of a CMS preview.");

export const GetAllContentTypesInput = z
  .object({
    builderId: BuilderId,
  })
  .strict();

export const GetPagesByContentTypeInput = z
  .object({
    builderId: BuilderId,
    contentType: ContentTypeId,
    versionId: GenerationId,
    releaseId: GenerationId,
    filters: z
      .record(z.string())
      .optional()
      .describe(
        "Filter results by a page property (e.g. status) or a nested parameter path (e.g. parameters.collection.sort)."
      ),
  })
  .strict();

export const GetCmsPageInput = z
  .object({
    builderId: BuilderId,
    contentType: ContentTypeId,
    documentId: z
      .string()
      .min(1)
      .describe("Document ID presented in the URL path of a CMS preview."),
    versionId: GenerationId,
    releaseId: GenerationId,
  })
  .strict();

export type GetAllContentTypesInput = z.infer<typeof GetAllContentTypesInput>;
export type GetPagesByContentTypeInput = z.infer<typeof GetPagesByContentTypeInput>;
export type GetCmsPageInput = z.infer<typeof GetCmsPageInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetAllContentTypesTool(
  options: ClientOptions = {}
): McpTool<GetAllContentTypesInput, ContentTypesResponse> {
  return {
    name: "get_all_content_types",
    description:
      "List every Content Type available for a builder together with its configuration schema sets.",
    method: "GET",
    path: "/_v/cms/api/{builderId}/",
    operationId: "GetAllContentTypes",
    inputSchema: GetAllContentTypesInput,
    handler: async (input: GetAllContentTypesInput): Promise<ContentTypesResponse> => {
      const parsed = GetAllContentTypesInput.parse(input);
      return new HeadlessCmsClient(options).getAllContentTypes(parsed.builderId);
    },
  };
}

export function createGetPagesByContentTypeTool(
  options: ClientOptions = {}
): McpTool<GetPagesByContentTypeInput, PagesResponse> {
  return {
    name: "get_pages_by_content_type",
    description:
      "List all CMS pages of a Content Type, optionally scoped to a preview version or release and filtered by page fields.",
    method: "GET",
    path: "/_v/cms/api/{builderId}/{content-type}",
    operationId: "GetPagesbyContentType",
    inputSchema: GetPagesByContentTypeInput,
    handler: async (input: GetPagesByContentTypeInput): Promise<PagesResponse> => {
      const parsed = GetPagesByContentTypeInput.parse(input);
      return new HeadlessCmsClient(options).getPagesByContentType(parsed);
    },
  };
}

export function createGetCmsPageTool(
  options: ClientOptions = {}
): McpTool<GetCmsPageInput, CmsPage> {
  return {
    name: "get_cms_page",
    description:
      "Fetch a single CMS page document with its sections, status and version metadata.",
    method: "GET",
    path: "/_v/cms/api/{builderId}/{content-type}/{document-id}/",
    operationId: "GetCMSpage",
    inputSchema: GetCmsPageInput,
    handler: async (input: GetCmsPageInput): Promise<CmsPage> => {
      const parsed = GetCmsPageInput.parse(input);
      return new HeadlessCmsClient(options).getCmsPage(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createGetAllContentTypesTool() as McpTool<unknown, unknown>,
  createGetPagesByContentTypeTool() as McpTool<unknown, unknown>,
  createGetCmsPageTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
