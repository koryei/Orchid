import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CDDriveFile,
  type CDDriveFolder,
  type CDDriveItemsPage,
  type ClientOptions,
  type Episode,
  type Piece,
  type Program,
  type ProgramInformationBatch,
  type Segment,
  type Spot,
  type SpotInsertion,
  type BroadcastService,
} from "./client";
import { MAX_STRING_LENGTH, assertSafePayload, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the ContentDepot API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-prss.org-2.0.0-openapi";
const SERVER_VERSION = "0.0.1";

/** Bounded free-text string shared by every schema (DoS guard). */
const safeText = z.string().max(MAX_STRING_LENGTH);

const pagingShape = {
  pageStart: z.number().int().min(0).optional().describe("Start page of results, first item indexed at 0."),
  pageSize: z.number().int().min(0).max(500).optional().describe("Number of items to return, 0-500."),
  orderById: z.enum(["asc", "desc"]).optional().describe("Sort order by ID."),
};

const emptySchema = z.object({}).strict();

const idSchema = z.object({ id: z.number().int().describe("Numeric resource ID.") }).strict();

const fileIdSchema = z.object({ fileId: z.number().int().describe("CD Drive file ID.") }).strict();

const folderIdSchema = z.object({ folderId: z.number().int().describe("CD Drive folder ID.") }).strict();

const broadcastServicesSchema = z.object({ ...pagingShape }).strict();

const episodesSchema = z
  .object({
    programId: z.number().int().describe("ID of the program that owns the episodes."),
    id: z.number().int().optional().describe("Filter by episode ID."),
    beginAirDateAfter: z.string().max(64).optional().describe("Inclusive lower bound on the episode air window start."),
    endAirDateBefore: z.string().max(64).optional().describe("Inclusive upper bound on the episode air window end."),
    ...pagingShape,
  })
  .strict();

const uploadFileSchema = z
  .object({
    name: z.string().min(1).max(255).describe("File name including extension."),
    parentId: z.number().int().min(0).optional().describe("Parent folder ID, 0 for the root folder."),
    contentMd5: z.string().max(64).optional().describe("Optional MD5 of the content for an integrity check."),
    content: safeText.optional().describe("UTF-8 file content to upload."),
  })
  .strict();

const downloadFileSchema = z
  .object({
    fileId: z.number().int(),
    range: z.string().max(128).optional().describe("Single byte range, e.g. bytes=0-1023."),
  })
  .strict();

const createFolderSchema = z
  .object({
    name: z.string().min(1).max(255).describe("Folder name."),
    parentId: z.number().int().min(0).optional().describe("Parent folder ID, 0 for the root folder."),
  })
  .strict();

const deleteFolderSchema = z
  .object({
    folderId: z.number().int(),
    recursive: z.boolean().optional().describe("Delete the folder with its contents when true."),
  })
  .strict();

const folderItemsSchema = z
  .object({
    folderId: z.number().int().describe("Folder ID; 0 is the uppermost CD Drive folder."),
    offset: z.number().int().min(0).optional().describe("Offset into the items to begin the response."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum number of items to return."),
  })
  .strict();

const batchCreateSchema = z
  .object({
    uri: z.string().min(1).max(2048).describe("CD Drive URI of the metadata file, e.g. cddrive:///show/metadata.xml."),
    format: z.literal("radiodns").describe("Metadata format."),
    name: z.string().max(255).optional().describe("Human readable batch name."),
    program: z
      .object({
        title: z.string().min(1).max(255),
        airDate: z.string().min(1).max(64).describe("Air date in ISO 8601 form."),
      })
      .strict()
      .optional(),
  })
  .strict();

const batchIdSchema = z.object({ batchId: z.number().int().min(0) }).strict();

const piecesListSchema = z.object({ episodeId: z.number().int().describe("Episode that owns the pieces.") }).strict();

const pieceBodySchema = z
  .object({
    episodeId: z.number().int(),
    title: z.string().max(37).optional(),
    description: z.string().max(180).optional(),
    fullDescription: z.string().max(1200).optional(),
    contributor: z.string().max(26).optional(),
    relativeStartTime: z.number().int(),
    relativeEndTime: z.number().int(),
    segmentNumber: z.number().int().min(1).optional(),
    imageCdDriveUri: z.string().max(2048).optional(),
    imageOriginalFileName: z.string().max(255).optional(),
  })
  .strict();

const programSearchSchema = z
  .object({
    keywords: safeText.optional().describe("Free text matched against program title or description."),
    ...pagingShape,
  })
  .strict();

const segmentsListSchema = z
  .object({
    episodeId: z.number().int().describe("Episode that owns the segments."),
    segmentNumber: z.number().int().optional(),
    ...pagingShape,
  })
  .strict();

const segmentCreateSchema = z
  .object({
    episodeId: z.number().int(),
    segmentNumber: z.number().int().min(1),
    cdDriveUri: z.string().min(1).max(2048).describe("CD Drive URI of the segment content."),
    inCue: z.string().max(128).optional(),
    outCue: z.string().max(128).optional(),
  })
  .strict();

const spotInsertionsSchema = z.object({ ...pagingShape }).strict();

const spotInsertionBodySchema = z
  .object({
    programId: z.number().int().min(0),
    broadcastServiceId: z.number().int().min(0),
    cue: z
      .string()
      .max(64)
      .regex(/^S:[A-F0-9]{3,4}_[A-Za-z0-9_-]*$/)
      .describe("Cue that triggers the insertion, e.g. S:000_SPOT."),
    duration: z.number().int(),
    spots: z.array(z.number().int()).min(1).max(200).describe("Ordered spot IDs to play."),
    startDate: z.string().max(64).describe("Start date (yyyy-MM-dd)."),
    endDate: z.string().max(64).describe("End date (yyyy-MM-dd)."),
  })
  .strict();

const spotsSchema = z.object({ ...pagingShape }).strict();

const spotCreateSchema = z
  .object({
    cdDriveUri: z.string().min(1).max(2048).describe("CD Drive URI of the spot audio."),
    name: z.string().min(1).max(255).describe("Unique spot name."),
    notes: z.string().min(1).max(1024).describe("Notes about the spot."),
  })
  .strict();

const programInformationSchema = z
  .object({
    fqdn: z
      .string()
      .min(1)
      .max(253)
      .regex(/^[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/)
      .describe("FQDN of the environment where the service runs."),
    sid: z.string().min(1).max(64).regex(/^[A-Za-z0-9._-]+$/).describe("Service ID from the SI document, e.g. files or streams."),
    date: z.string().max(8).regex(/^\d{8}$/).describe("Schedule date in yyyymmdd form."),
    apiKey: z.string().max(256).optional().describe("RadioDNS SPI API client ID, required for national PI documents."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  try {
    assertSafePayload(input, "tool input");
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return errorResult(
        new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; "))
      );
    }
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_broadcast_services",
      description: "Gets broadcast services matching the given criteria from GET /api/v2/broadcastservices.",
      method: "GET",
      path: "/api/v2/broadcastservices",
      operationId: "get_broadcastservices",
      inputSchema: broadcastServicesSchema,
      handler: (input) =>
        run(broadcastServicesSchema, input, (p): Promise<BroadcastService[]> => client.listBroadcastServices(p)),
    },
    {
      name: "get_broadcast_service",
      description: "Returns the broadcast service matching the given ID from GET /api/v2/broadcastservices/{id}.",
      method: "GET",
      path: "/api/v2/broadcastservices/{id}",
      operationId: "get_broadcastservices_id",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<BroadcastService> => client.getBroadcastService(p.id)),
    },
    {
      name: "upload_cd_drive_file",
      description: "Uploads a file to the customer's private CD Drive via POST /api/v2/cddrive/files/content.",
      method: "POST",
      path: "/api/v2/cddrive/files/content",
      operationId: "post_cddrive_files_content",
      inputSchema: uploadFileSchema,
      handler: (input) =>
        run(uploadFileSchema, input, (p): Promise<CDDriveFile> => {
          const form = new FormData();
          form.set("name", p.name);
          if (p.parentId !== undefined) {
            form.set("parent-id", String(p.parentId));
          }
          form.set("file", new Blob([p.content ?? ""]), p.name);
          return client.uploadFile(form, { contentMd5: p.contentMd5 });
        }),
    },
    {
      name: "delete_cd_drive_file",
      description: "Deletes a file from the customer's private CD Drive via DELETE /api/v2/cddrive/files/{file-id}.",
      method: "DELETE",
      path: "/api/v2/cddrive/files/{file-id}",
      operationId: "delete_cddrive_files_fileId",
      inputSchema: fileIdSchema,
      handler: (input) => run(fileIdSchema, input, (p): Promise<void> => client.deleteFile(p.fileId)),
    },
    {
      name: "get_cd_drive_file",
      description: "Gets information about a file in the CD Drive via GET /api/v2/cddrive/files/{file-id}.",
      method: "GET",
      path: "/api/v2/cddrive/files/{file-id}",
      operationId: "get_cddrive_files_fileId",
      inputSchema: fileIdSchema,
      handler: (input) => run(fileIdSchema, input, (p): Promise<CDDriveFile> => client.getFile(p.fileId)),
    },
    {
      name: "download_cd_drive_file",
      description: "Downloads a file from the CD Drive via GET /api/v2/cddrive/files/{file-id}/content.",
      method: "GET",
      path: "/api/v2/cddrive/files/{file-id}/content",
      operationId: "get_cddrive_files_fileId_content",
      inputSchema: downloadFileSchema,
      handler: (input) =>
        run(downloadFileSchema, input, (p): Promise<string> => client.downloadFile(p.fileId, { range: p.range })),
    },
    {
      name: "create_cd_drive_folder",
      description: "Creates a new folder in the CD Drive via POST /api/v2/cddrive/folders.",
      method: "POST",
      path: "/api/v2/cddrive/folders",
      operationId: "post_cddrive_folders",
      inputSchema: createFolderSchema,
      handler: (input) => run(createFolderSchema, input, (p): Promise<CDDriveFolder> => client.createFolder(p)),
    },
    {
      name: "delete_cd_drive_folder",
      description: "Deletes a folder from the CD Drive via DELETE /api/v2/cddrive/folders/{folder-id}.",
      method: "DELETE",
      path: "/api/v2/cddrive/folders/{folder-id}",
      operationId: "delete_cddrive_folders_folderId",
      inputSchema: deleteFolderSchema,
      handler: (input) =>
        run(deleteFolderSchema, input, (p): Promise<void> => client.deleteFolder(p.folderId, { recursive: p.recursive })),
    },
    {
      name: "get_cd_drive_folder",
      description: "Gets information about a folder in the CD Drive via GET /api/v2/cddrive/folders/{folder-id}.",
      method: "GET",
      path: "/api/v2/cddrive/folders/{folder-id}",
      operationId: "get_cddrive_folders_folderId",
      inputSchema: folderIdSchema,
      handler: (input) => run(folderIdSchema, input, (p): Promise<CDDriveFolder> => client.getFolder(p.folderId)),
    },
    {
      name: "list_cd_drive_folder_items",
      description: "Gets the items in a CD Drive folder via GET /api/v2/cddrive/folders/{folder-id}/items.",
      method: "GET",
      path: "/api/v2/cddrive/folders/{folder-id}/items",
      operationId: "get_cddrive_folders_folderId_items",
      inputSchema: folderItemsSchema,
      handler: (input) =>
        run(folderItemsSchema, input, (p): Promise<CDDriveItemsPage> =>
          client.listFolderItems(p.folderId, { offset: p.offset, limit: p.limit })
        ),
    },
    {
      name: "list_episodes",
      description: "Gets episodes matching the given criteria from GET /api/v2/episodes.",
      method: "GET",
      path: "/api/v2/episodes",
      operationId: "get_episodes",
      inputSchema: episodesSchema,
      handler: (input) => run(episodesSchema, input, (p): Promise<Episode[]> => client.listEpisodes(p)),
    },
    {
      name: "get_episode",
      description: "Returns the episode matching the given ID from GET /api/v2/episodes/{id}.",
      method: "GET",
      path: "/api/v2/episodes/{id}",
      operationId: "get_episodes_id",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<Episode> => client.getEpisode(p.id)),
    },
    {
      name: "create_program_information_batch",
      description:
        "Creates an EPG batch operation over metadata staged in CD Drive via POST /api/v2/metapub/program-information/batch.",
      method: "POST",
      path: "/api/v2/metapub/program-information/batch",
      operationId: "post_metapub_programInformation_batch",
      inputSchema: batchCreateSchema,
      handler: (input) =>
        run(batchCreateSchema, input, (p): Promise<ProgramInformationBatch> => client.createProgramInformationBatch(p)),
    },
    {
      name: "get_program_information_batch",
      description: "Gets an EPG batch operation via GET /api/v2/metapub/program-information/batch/{batch-id}.",
      method: "GET",
      path: "/api/v2/metapub/program-information/batch/{batch-id}",
      operationId: "get_metapub_programInformation_batch_batchId",
      inputSchema: batchIdSchema,
      handler: (input) =>
        run(batchIdSchema, input, (p): Promise<ProgramInformationBatch> => client.getProgramInformationBatch(p.batchId)),
    },
    {
      name: "list_pieces",
      description: "Returns the pieces matching the query parameters from GET /api/v2/pieces.",
      method: "GET",
      path: "/api/v2/pieces",
      operationId: "get_pieces",
      inputSchema: piecesListSchema,
      handler: (input) => run(piecesListSchema, input, (p): Promise<Piece[]> => client.listPieces(p)),
    },
    {
      name: "create_piece",
      description: "Creates a new piece via POST /api/v2/pieces.",
      method: "POST",
      path: "/api/v2/pieces",
      operationId: "post_pieces",
      inputSchema: pieceBodySchema,
      handler: (input) => run(pieceBodySchema, input, (p): Promise<Piece> => client.createPiece(p)),
    },
    {
      name: "delete_piece",
      description: "Deletes the piece with the given ID via DELETE /api/v2/pieces/{id}.",
      method: "DELETE",
      path: "/api/v2/pieces/{id}",
      operationId: "delete_pieces_id",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<void> => client.deletePiece(p.id)),
    },
    {
      name: "get_piece",
      description: "Returns the piece matching the given ID from GET /api/v2/pieces/{id}.",
      method: "GET",
      path: "/api/v2/pieces/{id}",
      operationId: "get_pieces_id",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<Piece> => client.getPiece(p.id)),
    },
    {
      name: "search_programs",
      description: "Optimized free-text search for programs via GET /api/v2/programs/search.",
      method: "GET",
      path: "/api/v2/programs/search",
      operationId: "get_programs_search",
      inputSchema: programSearchSchema,
      handler: (input) => run(programSearchSchema, input, (p): Promise<Program[]> => client.searchPrograms(p)),
    },
    {
      name: "get_program",
      description: "Returns the program matching the given ID from GET /api/v2/programs/{id}.",
      method: "GET",
      path: "/api/v2/programs/{id}",
      operationId: "get_programs_id",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<Program> => client.getProgram(p.id)),
    },
    {
      name: "list_segments",
      description: "Returns the segments matching the query parameters from GET /api/v2/segments.",
      method: "GET",
      path: "/api/v2/segments",
      operationId: "get_segments",
      inputSchema: segmentsListSchema,
      handler: (input) => run(segmentsListSchema, input, (p): Promise<Segment[]> => client.listSegments(p)),
    },
    {
      name: "create_segment",
      description: "Creates a new segment via POST /api/v2/segments.",
      method: "POST",
      path: "/api/v2/segments",
      operationId: "post_segments",
      inputSchema: segmentCreateSchema,
      handler: (input) => run(segmentCreateSchema, input, (p): Promise<Segment> => client.createSegment(p)),
    },
    {
      name: "delete_segment",
      description: "Deletes the segment with the given ID via DELETE /api/v2/segments/{id}.",
      method: "DELETE",
      path: "/api/v2/segments/{id}",
      operationId: "delete_segments_id",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<void> => client.deleteSegment(p.id)),
    },
    {
      name: "get_segment",
      description: "Returns the segment matching the given ID from GET /api/v2/segments/{id}.",
      method: "GET",
      path: "/api/v2/segments/{id}",
      operationId: "get_segments_id",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<Segment> => client.getSegment(p.id)),
    },
    {
      name: "get_segment_content",
      description: "Returns the audio content of the segment via GET /api/v2/segments/{id}/content.",
      method: "GET",
      path: "/api/v2/segments/{id}/content",
      operationId: "get_segments_id_content",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<string> => client.getSegmentContent(p.id)),
    },
    {
      name: "list_spot_insertions",
      description: "Returns the spot insertions matching the query parameters from GET /api/v2/spotinsertions.",
      method: "GET",
      path: "/api/v2/spotinsertions",
      operationId: "get_spotinsertions",
      inputSchema: spotInsertionsSchema,
      handler: (input) => run(spotInsertionsSchema, input, (p): Promise<SpotInsertion[]> => client.listSpotInsertions(p)),
    },
    {
      name: "create_spot_insertion",
      description: "Creates a new spot insertion via POST /api/v2/spotinsertions.",
      method: "POST",
      path: "/api/v2/spotinsertions",
      operationId: "post_spotinsertions",
      inputSchema: spotInsertionBodySchema,
      handler: (input) =>
        run(spotInsertionBodySchema, input, (p): Promise<SpotInsertion> => client.createSpotInsertion(p)),
    },
    {
      name: "delete_spot_insertion",
      description: "Deletes the spot insertion with the given ID via DELETE /api/v2/spotinsertions/{id}.",
      method: "DELETE",
      path: "/api/v2/spotinsertions/{id}",
      operationId: "delete_spotinsertions_id",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<void> => client.deleteSpotInsertion(p.id)),
    },
    {
      name: "get_spot_insertion",
      description: "Returns the spot insertion matching the given ID from GET /api/v2/spotinsertions/{id}.",
      method: "GET",
      path: "/api/v2/spotinsertions/{id}",
      operationId: "get_spotinsertions_id",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<SpotInsertion> => client.getSpotInsertion(p.id)),
    },
    {
      name: "list_spots",
      description: "Returns the spots matching the query parameters from GET /api/v2/spots.",
      method: "GET",
      path: "/api/v2/spots",
      operationId: "get_spots",
      inputSchema: spotsSchema,
      handler: (input) => run(spotsSchema, input, (p): Promise<Spot[]> => client.listSpots(p)),
    },
    {
      name: "create_spot",
      description: "Creates a new spot via POST /api/v2/spots.",
      method: "POST",
      path: "/api/v2/spots",
      operationId: "post_spots",
      inputSchema: spotCreateSchema,
      handler: (input) => run(spotCreateSchema, input, (p): Promise<Spot> => client.createSpot(p)),
    },
    {
      name: "delete_spot",
      description: "Deletes the spot with the given ID via DELETE /api/v2/spots/{id}.",
      method: "DELETE",
      path: "/api/v2/spots/{id}",
      operationId: "delete_spots_id",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<void> => client.deleteSpot(p.id)),
    },
    {
      name: "get_spot",
      description: "Returns the spot matching the given ID from GET /api/v2/spots/{id}.",
      method: "GET",
      path: "/api/v2/spots/{id}",
      operationId: "get_spots_id",
      inputSchema: idSchema,
      handler: (input) => run(idSchema, input, (p): Promise<Spot> => client.getSpot(p.id)),
    },
    {
      name: "get_group_information",
      description: "Returns the RadioDNS group information (GI) document from GET /radiodns/spi/3.1/GI.xml.",
      method: "GET",
      path: "/radiodns/spi/3.1/GI.xml",
      operationId: "get_radiodns_spi_31_GI_xml",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, (): Promise<string> => client.getGroupInformation()),
    },
    {
      name: "get_service_information",
      description: "Returns the RadioDNS service information (SI) document from GET /radiodns/spi/3.1/SI.xml.",
      method: "GET",
      path: "/radiodns/spi/3.1/SI.xml",
      operationId: "get_radiodns_spi_31_SI_xml",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, (): Promise<string> => client.getServiceInformation()),
    },
    {
      name: "get_program_information",
      description:
        "Returns the RadioDNS program information (PI) document for a service and day from GET /radiodns/spi/3.1/id/{fqdn}/{sid}/{date}_PI.xml.",
      method: "GET",
      path: "/radiodns/spi/3.1/id/{fqdn}/{sid}/{date}_PI.xml",
      operationId: "get_radiodns_spi_31_id_fqdn_sid_date_PI_xml",
      inputSchema: programInformationSchema,
      handler: (input) =>
        run(programInformationSchema, input, (p): Promise<string> => client.getProgramInformation(p)),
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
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
