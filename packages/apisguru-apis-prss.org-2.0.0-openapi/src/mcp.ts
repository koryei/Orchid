import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ROWS } from "./endpoints";
import { MAX_STRING_LENGTH, assertSafePayload, redactSecrets, toJsonBody } from "./security";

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
const text = z.string().max(MAX_STRING_LENGTH);

const paging = {
  pageStart: z.number().int().min(0).optional().describe("Start page of results, first item indexed at 0."),
  pageSize: z.number().int().min(0).max(500).optional().describe("Number of items to return, 0-500."),
  orderById: z.enum(["asc", "desc"]).optional().describe("Sort order by ID."),
};

const empty = z.object({}).strict();
const id = z.object({ id: z.number().int().describe("Numeric resource ID.") }).strict();
const fileId = z.object({ fileId: z.number().int().describe("CD Drive file ID.") }).strict();
const folderId = z.object({ folderId: z.number().int().describe("CD Drive folder ID.") }).strict();
const batchId = z.object({ batchId: z.number().int().min(0) }).strict();
const pages = z.object({ ...paging }).strict();

const episodes = z
  .object({
    programId: z.number().int().describe("ID of the program that owns the episodes."),
    id: z.number().int().optional().describe("Filter by episode ID."),
    beginAirDateAfter: z.string().max(64).optional().describe("Inclusive lower bound on the episode air window start."),
    endAirDateBefore: z.string().max(64).optional().describe("Inclusive upper bound on the episode air window end."),
    ...paging,
  })
  .strict();

const upload = z
  .object({
    name: z.string().min(1).max(255).describe("File name including extension."),
    parentId: z.number().int().min(0).optional().describe("Parent folder ID, 0 for the root folder."),
    contentMd5: z.string().max(64).optional().describe("Optional MD5 of the content for an integrity check."),
    content: text.optional().describe("UTF-8 file content to upload."),
  })
  .strict();

const download = z
  .object({
    fileId: z.number().int(),
    range: z.string().max(128).optional().describe("Single byte range, e.g. bytes=0-1023."),
  })
  .strict();

const folderCreate = z
  .object({
    name: z.string().min(1).max(255).describe("Folder name."),
    parentId: z.number().int().min(0).optional().describe("Parent folder ID, 0 for the root folder."),
  })
  .strict();

const folderDelete = z
  .object({
    folderId: z.number().int(),
    recursive: z.boolean().optional().describe("Delete the folder with its contents when true."),
  })
  .strict();

const folderItems = z
  .object({
    folderId: z.number().int().describe("Folder ID; 0 is the uppermost CD Drive folder."),
    offset: z.number().int().min(0).optional().describe("Offset into the items to begin the response."),
    limit: z.number().int().min(1).max(100).optional().describe("Maximum number of items to return."),
  })
  .strict();

const batchCreate = z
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

const piecesList = z.object({ episodeId: z.number().int().describe("Episode that owns the pieces.") }).strict();

const pieceBody = z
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

const programSearch = z
  .object({
    keywords: text.optional().describe("Free text matched against program title or description."),
    ...paging,
  })
  .strict();

const segmentsList = z
  .object({
    episodeId: z.number().int().describe("Episode that owns the segments."),
    segmentNumber: z.number().int().optional(),
    ...paging,
  })
  .strict();

const segmentCreate = z
  .object({
    episodeId: z.number().int(),
    segmentNumber: z.number().int().min(1),
    cdDriveUri: z.string().min(1).max(2048).describe("CD Drive URI of the segment content."),
    inCue: z.string().max(128).optional(),
    outCue: z.string().max(128).optional(),
  })
  .strict();

const spotInsertionBody = z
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

const spotCreate = z
  .object({
    cdDriveUri: z.string().min(1).max(2048).describe("CD Drive URI of the spot audio."),
    name: z.string().min(1).max(255).describe("Unique spot name."),
    notes: z.string().min(1).max(1024).describe("Notes about the spot."),
  })
  .strict();

const programInformation = z
  .object({
    fqdn: z
      .string()
      .min(1)
      .max(253)
      .regex(/^[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/)
      .describe("FQDN of the environment where the service runs."),
    sid: z.string().min(1).max(64).regex(/^[A-Za-z0-9._-]+$/).describe("Service ID from the SI document, e.g. files."),
    date: z.string().max(8).regex(/^\d{8}$/).describe("Schedule date in yyyymmdd form."),
    apiKey: z.string().max(256).optional().describe("RadioDNS SPI API client ID, required for national PI documents."),
  })
  .strict();

type Input = Record<string, unknown>;

const num = (input: Input, key: string): number => Number(input[key]);
const str = (input: Input, key: string): string => String(input[key]);
const optNum = (input: Input, key: string): number | undefined => (input[key] === undefined ? undefined : Number(input[key]));
const optStr = (input: Input, key: string): string | undefined => (input[key] === undefined ? undefined : String(input[key]));

function jsonBody(value: Input): string {
  return toJsonBody(value);
}

function formBody(value: Input): URLSearchParams {
  const form = new URLSearchParams();
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) {
      form.set(key, String(entry));
    }
  }
  return form;
}

/** Per-operation behaviour bound to one row of the route table. */
interface RowSpec {
  readonly name: string;
  readonly description: string;
  readonly schema: z.ZodTypeAny;
  readonly invoke: (client: OrchidClient, input: Input) => Promise<unknown>;
}

const SPECS: Readonly<Record<string, RowSpec>> = {
  "GET /api/v2/broadcastservices": {
    name: "list_broadcast_services",
    description: "Gets broadcast services matching the given criteria.",
    schema: pages,
    invoke: (c, i) => c.call("GET", "/api/v2/broadcastservices", { query: { ...pagingOf(i) } }),
  },
  "GET /api/v2/broadcastservices/{id}": {
    name: "get_broadcast_service",
    description: "Returns the broadcast service matching the given ID.",
    schema: id,
    invoke: (c, i) => c.call("GET", "/api/v2/broadcastservices/{id}", { path: { id: num(i, "id") } }),
  },
  "POST /api/v2/cddrive/files/content": {
    name: "upload_cd_drive_file",
    description: "Uploads a file to the customer's private CD Drive.",
    schema: upload,
    invoke: (c, i) => {
      const form = new FormData();
      form.set("name", str(i, "name"));
      if (i.parentId !== undefined) {
        form.set("parent-id", String(i.parentId));
      }
      form.set("file", new Blob([optStr(i, "content") ?? ""]), str(i, "name"));
      const md5 = optStr(i, "contentMd5");
      return c.call("POST", "/api/v2/cddrive/files/content", {
        body: form,
        headers: md5 === undefined ? undefined : { "Content-MD5": md5 },
      });
    },
  },
  "DELETE /api/v2/cddrive/files/{file-id}": {
    name: "delete_cd_drive_file",
    description: "Deletes a file from the customer's private CD Drive.",
    schema: fileId,
    invoke: (c, i) => c.call("DELETE", "/api/v2/cddrive/files/{file-id}", { path: { "file-id": num(i, "fileId") } }),
  },
  "GET /api/v2/cddrive/files/{file-id}": {
    name: "get_cd_drive_file",
    description: "Gets information about a file in the CD Drive.",
    schema: fileId,
    invoke: (c, i) => c.call("GET", "/api/v2/cddrive/files/{file-id}", { path: { "file-id": num(i, "fileId") } }),
  },
  "GET /api/v2/cddrive/files/{file-id}/content": {
    name: "download_cd_drive_file",
    description: "Downloads a file from the CD Drive.",
    schema: download,
    invoke: (c, i) => {
      const range = optStr(i, "range");
      return c.call("GET", "/api/v2/cddrive/files/{file-id}/content", {
        path: { "file-id": num(i, "fileId") },
        headers: range === undefined ? undefined : { Range: range },
      });
    },
  },
  "POST /api/v2/cddrive/folders": {
    name: "create_cd_drive_folder",
    description: "Creates a new folder in the CD Drive.",
    schema: folderCreate,
    invoke: (c, i) =>
      c.call("POST", "/api/v2/cddrive/folders", {
        body: formBody({ name: str(i, "name"), "parent-id": optNum(i, "parentId") }),
      }),
  },
  "DELETE /api/v2/cddrive/folders/{folder-id}": {
    name: "delete_cd_drive_folder",
    description: "Deletes a folder from the CD Drive.",
    schema: folderDelete,
    invoke: (c, i) =>
      c.call("DELETE", "/api/v2/cddrive/folders/{folder-id}", {
        path: { "folder-id": num(i, "folderId") },
        query: { recursive: i.recursive as QueryFlag },
      }),
  },
  "GET /api/v2/cddrive/folders/{folder-id}": {
    name: "get_cd_drive_folder",
    description: "Gets information about a folder in the CD Drive.",
    schema: folderId,
    invoke: (c, i) => c.call("GET", "/api/v2/cddrive/folders/{folder-id}", { path: { "folder-id": num(i, "folderId") } }),
  },
  "GET /api/v2/cddrive/folders/{folder-id}/items": {
    name: "list_cd_drive_folder_items",
    description: "Gets the items in a CD Drive folder.",
    schema: folderItems,
    invoke: (c, i) =>
      c.call("GET", "/api/v2/cddrive/folders/{folder-id}/items", {
        path: { "folder-id": num(i, "folderId") },
        query: { offset: optNum(i, "offset"), limit: optNum(i, "limit") },
      }),
  },
  "GET /api/v2/episodes": {
    name: "list_episodes",
    description: "Gets episodes matching the given criteria.",
    schema: episodes,
    invoke: (c, i) =>
      c.call("GET", "/api/v2/episodes", {
        query: {
          id: optNum(i, "id"),
          beginAirDateAfter: optStr(i, "beginAirDateAfter"),
          endAirDateBefore: optStr(i, "endAirDateBefore"),
          programId: num(i, "programId"),
          ...pagingOf(i),
        },
      }),
  },
  "GET /api/v2/episodes/{id}": {
    name: "get_episode",
    description: "Returns the episode matching the given ID.",
    schema: id,
    invoke: (c, i) => c.call("GET", "/api/v2/episodes/{id}", { path: { id: num(i, "id") } }),
  },
  "POST /api/v2/metapub/program-information/batch": {
    name: "create_program_information_batch",
    description: "Creates an EPG batch operation over metadata staged in CD Drive.",
    schema: batchCreate,
    invoke: (c, i) => c.call("POST", "/api/v2/metapub/program-information/batch", { body: jsonBody(i) }),
  },
  "GET /api/v2/metapub/program-information/batch/{batch-id}": {
    name: "get_program_information_batch",
    description: "Gets an EPG batch operation.",
    schema: batchId,
    invoke: (c, i) =>
      c.call("GET", "/api/v2/metapub/program-information/batch/{batch-id}", {
        path: { "batch-id": num(i, "batchId") },
      }),
  },
  "GET /api/v2/pieces": {
    name: "list_pieces",
    description: "Returns the pieces matching the query parameters.",
    schema: piecesList,
    invoke: (c, i) => c.call("GET", "/api/v2/pieces", { query: { episodeId: num(i, "episodeId") } }),
  },
  "POST /api/v2/pieces": {
    name: "create_piece",
    description: "Creates a new piece.",
    schema: pieceBody,
    invoke: (c, i) => c.call("POST", "/api/v2/pieces", { body: jsonBody(i) }),
  },
  "DELETE /api/v2/pieces/{id}": {
    name: "delete_piece",
    description: "Deletes the piece with the given ID.",
    schema: id,
    invoke: (c, i) => c.call("DELETE", "/api/v2/pieces/{id}", { path: { id: num(i, "id") } }),
  },
  "GET /api/v2/pieces/{id}": {
    name: "get_piece",
    description: "Returns the piece matching the given ID.",
    schema: id,
    invoke: (c, i) => c.call("GET", "/api/v2/pieces/{id}", { path: { id: num(i, "id") } }),
  },
  "GET /api/v2/programs/search": {
    name: "search_programs",
    description: "Optimized free-text search for programs.",
    schema: programSearch,
    invoke: (c, i) =>
      c.call("GET", "/api/v2/programs/search", {
        query: { keywords: optStr(i, "keywords"), pageStart: optNum(i, "pageStart"), pageSize: optNum(i, "pageSize") },
      }),
  },
  "GET /api/v2/programs/{id}": {
    name: "get_program",
    description: "Returns the program matching the given ID.",
    schema: id,
    invoke: (c, i) => c.call("GET", "/api/v2/programs/{id}", { path: { id: num(i, "id") } }),
  },
  "GET /api/v2/segments": {
    name: "list_segments",
    description: "Returns the segments matching the query parameters.",
    schema: segmentsList,
    invoke: (c, i) =>
      c.call("GET", "/api/v2/segments", {
        query: { episodeId: num(i, "episodeId"), segmentNumber: optNum(i, "segmentNumber"), ...pagingOf(i) },
      }),
  },
  "POST /api/v2/segments": {
    name: "create_segment",
    description: "Creates a new segment.",
    schema: segmentCreate,
    invoke: (c, i) => c.call("POST", "/api/v2/segments", { body: formBody(i) }),
  },
  "DELETE /api/v2/segments/{id}": {
    name: "delete_segment",
    description: "Deletes the segment with the given ID.",
    schema: id,
    invoke: (c, i) => c.call("DELETE", "/api/v2/segments/{id}", { path: { id: num(i, "id") } }),
  },
  "GET /api/v2/segments/{id}": {
    name: "get_segment",
    description: "Returns the segment matching the given ID.",
    schema: id,
    invoke: (c, i) => c.call("GET", "/api/v2/segments/{id}", { path: { id: num(i, "id") } }),
  },
  "GET /api/v2/segments/{id}/content": {
    name: "get_segment_content",
    description: "Returns the audio content of the segment.",
    schema: id,
    invoke: (c, i) => c.call("GET", "/api/v2/segments/{id}/content", { path: { id: num(i, "id") } }),
  },
  "GET /api/v2/spotinsertions": {
    name: "list_spot_insertions",
    description: "Returns the spot insertions matching the query parameters.",
    schema: pages,
    invoke: (c, i) => c.call("GET", "/api/v2/spotinsertions", { query: { ...pagingOf(i) } }),
  },
  "POST /api/v2/spotinsertions": {
    name: "create_spot_insertion",
    description: "Creates a new spot insertion.",
    schema: spotInsertionBody,
    invoke: (c, i) => c.call("POST", "/api/v2/spotinsertions", { body: jsonBody(i) }),
  },
  "DELETE /api/v2/spotinsertions/{id}": {
    name: "delete_spot_insertion",
    description: "Deletes the spot insertion with the given ID.",
    schema: id,
    invoke: (c, i) => c.call("DELETE", "/api/v2/spotinsertions/{id}", { path: { id: num(i, "id") } }),
  },
  "GET /api/v2/spotinsertions/{id}": {
    name: "get_spot_insertion",
    description: "Returns the spot insertion matching the given ID.",
    schema: id,
    invoke: (c, i) => c.call("GET", "/api/v2/spotinsertions/{id}", { path: { id: num(i, "id") } }),
  },
  "GET /api/v2/spots": {
    name: "list_spots",
    description: "Returns the spots matching the query parameters.",
    schema: pages,
    invoke: (c, i) => c.call("GET", "/api/v2/spots", { query: { ...pagingOf(i) } }),
  },
  "POST /api/v2/spots": {
    name: "create_spot",
    description: "Creates a new spot.",
    schema: spotCreate,
    invoke: (c, i) => c.call("POST", "/api/v2/spots", { body: formBody(i) }),
  },
  "DELETE /api/v2/spots/{id}": {
    name: "delete_spot",
    description: "Deletes the spot with the given ID.",
    schema: id,
    invoke: (c, i) => c.call("DELETE", "/api/v2/spots/{id}", { path: { id: num(i, "id") } }),
  },
  "GET /api/v2/spots/{id}": {
    name: "get_spot",
    description: "Returns the spot matching the given ID.",
    schema: id,
    invoke: (c, i) => c.call("GET", "/api/v2/spots/{id}", { path: { id: num(i, "id") } }),
  },
  "GET /radiodns/spi/3.1/GI.xml": {
    name: "get_group_information",
    description: "Returns the RadioDNS group information (GI) document.",
    schema: empty,
    invoke: (c) => c.call("GET", "/radiodns/spi/3.1/GI.xml"),
  },
  "GET /radiodns/spi/3.1/SI.xml": {
    name: "get_service_information",
    description: "Returns the RadioDNS service information (SI) document.",
    schema: empty,
    invoke: (c) => c.call("GET", "/radiodns/spi/3.1/SI.xml"),
  },
  "GET /radiodns/spi/3.1/id/{fqdn}/{sid}/{date}_PI.xml": {
    name: "get_program_information",
    description: "Returns the RadioDNS program information (PI) document for a service and day.",
    schema: programInformation,
    invoke: (c, i) => {
      const key = optStr(i, "apiKey");
      return c.call("GET", "/radiodns/spi/3.1/id/{fqdn}/{sid}/{date}_PI.xml", {
        path: { fqdn: str(i, "fqdn"), sid: str(i, "sid"), date: str(i, "date") },
        headers: key === undefined ? undefined : { "x-radiodnsspi-api-key": key },
      });
    },
  },
};

/** Query flag value accepted by the SDK. */
type QueryFlag = string | number | boolean | null | undefined;

function pagingOf(input: Input): Record<string, QueryFlag> {
  return {
    pageStart: optNum(input, "pageStart"),
    pageSize: optNum(input, "pageSize"),
    orderById: optStr(input, "orderById"),
  };
}

function textResult(data: unknown): McpToolResult {
  const rendered = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: rendered }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }], isError: true };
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
  return ROWS.map((row) => {
    const spec = SPECS[`${row.method} ${row.path}`];
    if (spec === undefined) {
      throw new Error(`Missing MCP tool for ${row.method} ${row.path}`);
    }
    return {
      name: spec.name,
      description: spec.description,
      method: row.method,
      path: row.path,
      operationId: row.operationId,
      inputSchema: spec.schema,
      handler: (input) =>
        run(spec.schema, input, (parsed) => spec.invoke(client, parsed as Record<string, unknown>)),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
