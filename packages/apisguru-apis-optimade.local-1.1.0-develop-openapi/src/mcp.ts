import { z } from "zod";
import {
  OptimadeClient,
  type ClientOptions,
  type EntryInfoResource,
  type InfoResource,
  type LinksResource,
  type OptimadeResponse,
  type QueryParams,
  type ReferenceResource,
  type StructureResource,
} from "./client.js";

const EntryId = z
  .string()
  .min(1)
  .describe("The entry ID of a single resource, as returned in `data.id` of a listing response.");

const QueryShape = {
  filter: z
    .string()
    .optional()
    .describe(
      'A filter string in the OPTIMADE filter language, e.g. `elements HAS ALL "Si", "O"`.'
    ),
  response_format: z
    .string()
    .optional()
    .describe("The requested output format; defaults to `json` on the server."),
  email_address: z
    .string()
    .optional()
    .describe("Email address of the user making the request, used for politeness tracking."),
  response_fields: z
    .string()
    .optional()
    .describe("Comma-delimited set of fields to return in addition to the required fields."),
  sort: z
    .string()
    .optional()
    .describe("Comma-delimited sort fields, following the JSON API 1.0 sorting format."),
  page_limit: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Maximum number of entries to return in one page."),
  page_offset: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Offset-based pagination: number of entries to skip."),
  page_number: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Page-based pagination: 1-based page number to fetch."),
  page_cursor: z.number().int().min(0).optional().describe("Cursor-based pagination cursor value."),
  page_above: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Value-based pagination: fetch entries above this sort-field value."),
  page_below: z
    .number()
    .int()
    .min(0)
    .optional()
    .describe("Value-based pagination: fetch entries below this sort-field value."),
  include: z
    .string()
    .optional()
    .describe(
      "Comma-separated relationship paths to include as compound documents; defaults to `references`."
    ),
  api_hint: z
    .string()
    .optional()
    .describe("Optional API version hint in the form `vMAJOR` or `vMAJOR.MINOR`."),
};

export const QueryParamsSchema = z.object(QueryShape).strict();
export type QueryParamsInput = z.infer<typeof QueryParamsSchema>;

export const EntryInfoInput = z
  .object({ entry: z.string().min(1).describe("Entry type name, e.g. `structures`.") })
  .extend(QueryShape)
  .strict();
export type EntryInfoInput = z.infer<typeof EntryInfoInput>;

export const SingleEntryInput = z.object({ entry_id: EntryId }).extend(QueryShape).strict();
export type SingleEntryInput = z.infer<typeof SingleEntryInput>;

export const EmptyInput = z.object({}).strict();
export type EmptyInput = z.infer<typeof EmptyInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

/** Projects validated tool input onto the documented OPTIMADE query parameters. */
function toQuery(input: QueryParamsInput): QueryParams {
  const {
    filter,
    response_format,
    email_address,
    response_fields,
    sort,
    page_limit,
    page_offset,
    page_number,
    page_cursor,
    page_above,
    page_below,
    include,
    api_hint,
  } = input;
  const query: QueryParams = {
    filter,
    response_format,
    email_address,
    response_fields,
    sort,
    page_limit,
    page_offset,
    page_number,
    page_cursor,
    page_above,
    page_below,
    include,
    api_hint,
  };
  return query;
}

export function createGetInfoTool(
  options: ClientOptions = {}
): McpTool<EmptyInput, OptimadeResponse<InfoResource>> {
  return {
    name: "optimade_get_info",
    description:
      "Return OPTIMADE service metadata for the base URL: API version, available endpoints, entry types and supported formats.",
    method: "GET",
    path: "/info",
    operationId: "get_info_info_get",
    inputSchema: EmptyInput,
    handler: async (input: EmptyInput): Promise<OptimadeResponse<InfoResource>> => {
      EmptyInput.parse(input);
      return new OptimadeClient(options).getInfo();
    },
  };
}

export function createGetEntryInfoTool(
  options: ClientOptions = {}
): McpTool<EntryInfoInput, OptimadeResponse<EntryInfoResource>> {
  return {
    name: "optimade_get_entry_info",
    description:
      "Return the queryable properties, formats and output fields for a single entry type such as `structures` or `references`.",
    method: "GET",
    path: "/info/{entry}",
    operationId: "get_entry_info_info__entry__get",
    inputSchema: EntryInfoInput,
    handler: async (input: EntryInfoInput): Promise<OptimadeResponse<EntryInfoResource>> => {
      const { entry, ...rest } = EntryInfoInput.parse(input);
      return new OptimadeClient(options).getEntryInfo(entry, toQuery(rest));
    },
  };
}

export function createGetLinksTool(
  options: ClientOptions = {}
): McpTool<QueryParamsInput, OptimadeResponse<LinksResource[] | Record<string, unknown>[]>> {
  return {
    name: "optimade_get_links",
    description:
      "List the links resources of an OPTIMADE index meta-database, describing child, root, external or provider databases.",
    method: "GET",
    path: "/links",
    operationId: "get_links_links_get",
    inputSchema: QueryParamsSchema,
    handler: async (
      input: QueryParamsInput
    ): Promise<OptimadeResponse<LinksResource[] | Record<string, unknown>[]>> => {
      const parsed = QueryParamsSchema.parse(input);
      return new OptimadeClient(options).getLinks(toQuery(parsed));
    },
  };
}

export function createGetReferencesTool(
  options: ClientOptions = {}
): McpTool<QueryParamsInput, OptimadeResponse<ReferenceResource[] | Record<string, unknown>[]>> {
  return {
    name: "optimade_get_references",
    description:
      "List bibliographic reference entries, supporting OPTIMADE filtering, sorting, field selection and pagination.",
    method: "GET",
    path: "/references",
    operationId: "get_references_references_get",
    inputSchema: QueryParamsSchema,
    handler: async (
      input: QueryParamsInput
    ): Promise<OptimadeResponse<ReferenceResource[] | Record<string, unknown>[]>> => {
      const parsed = QueryParamsSchema.parse(input);
      return new OptimadeClient(options).getReferences(toQuery(parsed));
    },
  };
}

export function createGetReferenceTool(
  options: ClientOptions = {}
): McpTool<SingleEntryInput, OptimadeResponse<ReferenceResource | Record<string, unknown>>> {
  return {
    name: "optimade_get_reference",
    description: "Fetch a single reference entry by its entry ID from the references endpoint.",
    method: "GET",
    path: "/references/{entry_id}",
    operationId: "get_single_reference_references__entry_id__get",
    inputSchema: SingleEntryInput,
    handler: async (
      input: SingleEntryInput
    ): Promise<OptimadeResponse<ReferenceResource | Record<string, unknown>>> => {
      const { entry_id, ...rest } = SingleEntryInput.parse(input);
      return new OptimadeClient(options).getReference(entry_id, toQuery(rest));
    },
  };
}

export function createGetStructuresTool(
  options: ClientOptions = {}
): McpTool<QueryParamsInput, OptimadeResponse<StructureResource[] | Record<string, unknown>[]>> {
  return {
    name: "optimade_get_structures",
    description:
      "List structure entries (crystal structures, molecules, and other atomistic models) with filtering, sorting and pagination.",
    method: "GET",
    path: "/structures",
    operationId: "get_structures_structures_get",
    inputSchema: QueryParamsSchema,
    handler: async (
      input: QueryParamsInput
    ): Promise<OptimadeResponse<StructureResource[] | Record<string, unknown>[]>> => {
      const parsed = QueryParamsSchema.parse(input);
      return new OptimadeClient(options).getStructures(toQuery(parsed));
    },
  };
}

export function createGetStructureTool(
  options: ClientOptions = {}
): McpTool<SingleEntryInput, OptimadeResponse<StructureResource | Record<string, unknown>>> {
  return {
    name: "optimade_get_structure",
    description: "Fetch a single structure entry by its entry ID from the structures endpoint.",
    method: "GET",
    path: "/structures/{entry_id}",
    operationId: "get_single_structure_structures__entry_id__get",
    inputSchema: SingleEntryInput,
    handler: async (
      input: SingleEntryInput
    ): Promise<OptimadeResponse<StructureResource | Record<string, unknown>>> => {
      const { entry_id, ...rest } = SingleEntryInput.parse(input);
      return new OptimadeClient(options).getStructure(entry_id, toQuery(rest));
    },
  };
}

export function createGetVersionsTool(options: ClientOptions = {}): McpTool<EmptyInput, string> {
  return {
    name: "optimade_get_versions",
    description: "Return the list of API versions served by this deployment as CSV text.",
    method: "GET",
    path: "/versions",
    operationId: "get_versions_versions_get",
    inputSchema: EmptyInput,
    handler: async (input: EmptyInput): Promise<string> => {
      EmptyInput.parse(input);
      return new OptimadeClient(options).getVersions();
    },
  };
}

export type OptimadeMcpTool =
  | McpTool<EmptyInput, OptimadeResponse<InfoResource>>
  | McpTool<EntryInfoInput, OptimadeResponse<EntryInfoResource>>
  | McpTool<QueryParamsInput, OptimadeResponse<LinksResource[] | Record<string, unknown>[]>>
  | McpTool<QueryParamsInput, OptimadeResponse<ReferenceResource[] | Record<string, unknown>[]>>
  | McpTool<SingleEntryInput, OptimadeResponse<ReferenceResource | Record<string, unknown>>>
  | McpTool<QueryParamsInput, OptimadeResponse<StructureResource[] | Record<string, unknown>[]>>
  | McpTool<SingleEntryInput, OptimadeResponse<StructureResource | Record<string, unknown>>>
  | McpTool<EmptyInput, string>;

export const MCP_TOOLS: readonly OptimadeMcpTool[] = [
  createGetInfoTool(),
  createGetEntryInfoTool(),
  createGetLinksTool(),
  createGetReferencesTool(),
  createGetReferenceTool(),
  createGetStructuresTool(),
  createGetStructureTool(),
  createGetVersionsTool(),
];

export function findTool(name: string): OptimadeMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
