import { z } from "zod";
import {
  SpinitronClient,
  type ClientOptions,
  type IndexResponse,
  type Persona,
  type Playlist,
  type Show,
  type Spin,
} from "./client.js";

const listFields = {
  count: z.number().int().min(1).max(200).optional().describe("Amount of items to return (default 20, max 200)."),
  page: z.number().int().min(1).optional().describe("Offset page number, used together with count."),
  fields: z.array(z.string().min(1)).optional().describe("Select only the needed response fields."),
  expand: z.array(z.string().min(1)).optional().describe("Select extra fields to expand."),
};

const fieldsOnly = {
  fields: listFields.fields,
  expand: listFields.expand,
};

const dateRange = {
  start: z.string().min(1).optional().describe("ISO-8601 datetime the returned items must start from."),
  end: z.string().min(1).optional().describe("ISO-8601 ending datetime for the filter range."),
};

const idField = z.number().int().positive().describe("Numeric identifier of the resource.");

export const GetPersonasInput = z
  .object({
    name: z.string().min(1).optional().describe("Filter by Persona name."),
    ...listFields,
  })
  .strict();
export type GetPersonasInput = z.infer<typeof GetPersonasInput>;

export const GetPersonaInput = z.object({ id: idField, ...fieldsOnly }).strict();
export type GetPersonaInput = z.infer<typeof GetPersonaInput>;

export const GetPlaylistsInput = z
  .object({
    ...dateRange,
    show_id: z.number().int().positive().optional().describe("Filter by show."),
    persona_id: z.number().int().positive().optional().describe("Filter by persona."),
    ...listFields,
  })
  .strict();
export type GetPlaylistsInput = z.infer<typeof GetPlaylistsInput>;

export const GetPlaylistInput = z.object({ id: idField, ...fieldsOnly }).strict();
export type GetPlaylistInput = z.infer<typeof GetPlaylistInput>;

export const GetShowsInput = z.object({ ...dateRange, ...listFields }).strict();
export type GetShowsInput = z.infer<typeof GetShowsInput>;

export const GetShowInput = z.object({ id: idField, ...fieldsOnly }).strict();
export type GetShowInput = z.infer<typeof GetShowInput>;

export const GetSpinsInput = z
  .object({
    ...dateRange,
    playlist_id: z.number().int().positive().optional().describe("Filter by playlist."),
    show_id: z.number().int().positive().optional().describe("Filter by show."),
    ...listFields,
  })
  .strict();
export type GetSpinsInput = z.infer<typeof GetSpinsInput>;

export const CreateSpinInput = z
  .object({
    artist: z.string().min(1).describe("Artist of the track being logged."),
    song: z.string().min(1).describe("Title of the song or track."),
    composer: z.string().min(1).optional().describe("Composer of the track."),
    duration: z.number().int().min(0).optional().describe("Duration in seconds."),
    genre: z.string().min(1).optional().describe("Genre of the track."),
    isrc: z.string().min(1).optional().describe("ISRC code of the recording."),
    label: z.string().min(1).optional().describe("Record label."),
    live: z.boolean().optional().describe("Enable live assist mode for automation systems."),
    release: z.string().min(1).optional().describe("Release title."),
    start: z.string().min(1).optional().describe("ISO-8601 datetime when the spin started."),
  })
  .strict();
export type CreateSpinInput = z.infer<typeof CreateSpinInput>;

export const GetSpinInput = z.object({ id: idField, ...fieldsOnly }).strict();
export type GetSpinInput = z.infer<typeof GetSpinInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function makeTool<TInput, TOutput>(
  spec: Omit<McpTool<TInput, TOutput>, "handler">,
  run: (client: SpinitronClient, input: TInput) => Promise<TOutput>,
  options: ClientOptions
): McpTool<TInput, TOutput> {
  return {
    ...spec,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = spec.inputSchema.parse(input);
      return run(new SpinitronClient(options), parsed);
    },
  };
}

export function createGetPersonasTool(
  options: ClientOptions = {}
): McpTool<GetPersonasInput, IndexResponse<Persona>> {
  return makeTool<GetPersonasInput, IndexResponse<Persona>>(
    {
      name: "get_personas",
      description: "List radio DJ/host personas, optionally filtered by name.",
      method: "GET",
      path: "/personas",
      operationId: "getPersonas",
      inputSchema: GetPersonasInput,
    },
    (client, input) => client.getPersonas(input),
    options
  );
}

export function createGetPersonaTool(options: ClientOptions = {}): McpTool<GetPersonaInput, Persona> {
  return makeTool<GetPersonaInput, Persona>(
    {
      name: "get_persona",
      description: "Fetch a single DJ/host persona by id.",
      method: "GET",
      path: "/personas/{id}",
      operationId: "getPersona",
      inputSchema: GetPersonaInput,
    },
    (client, input) => client.getPersona(input),
    options
  );
}

export function createGetPlaylistsTool(
  options: ClientOptions = {}
): McpTool<GetPlaylistsInput, IndexResponse<Playlist>> {
  return makeTool<GetPlaylistsInput, IndexResponse<Playlist>>(
    {
      name: "get_playlists",
      description: "List past playlists, optionally filtered by datetime range, show or persona.",
      method: "GET",
      path: "/playlists",
      operationId: "getPlaylists",
      inputSchema: GetPlaylistsInput,
    },
    (client, input) => client.getPlaylists(input),
    options
  );
}

export function createGetPlaylistTool(options: ClientOptions = {}): McpTool<GetPlaylistInput, Playlist> {
  return makeTool<GetPlaylistInput, Playlist>(
    {
      name: "get_playlist",
      description: "Fetch a single playlist by id.",
      method: "GET",
      path: "/playlists/{id}",
      operationId: "getPlaylist",
      inputSchema: GetPlaylistInput,
    },
    (client, input) => client.getPlaylist(input),
    options
  );
}

export function createGetShowsTool(options: ClientOptions = {}): McpTool<GetShowsInput, IndexResponse<Show>> {
  return makeTool<GetShowsInput, IndexResponse<Show>>(
    {
      name: "get_shows",
      description: "List scheduled show occurrences, optionally filtered by datetime range.",
      method: "GET",
      path: "/shows",
      operationId: "getShows",
      inputSchema: GetShowsInput,
    },
    (client, input) => client.getShows(input),
    options
  );
}

export function createGetShowTool(options: ClientOptions = {}): McpTool<GetShowInput, Show> {
  return makeTool<GetShowInput, Show>(
    {
      name: "get_show",
      description: "Fetch the next occurrence of a show by id.",
      method: "GET",
      path: "/shows/{id}",
      operationId: "getShow",
      inputSchema: GetShowInput,
    },
    (client, input) => client.getShow(input),
    options
  );
}

export function createGetSpinsTool(options: ClientOptions = {}): McpTool<GetSpinsInput, IndexResponse<Spin>> {
  return makeTool<GetSpinsInput, IndexResponse<Spin>>(
    {
      name: "get_spins",
      description: "List past spins, optionally filtered by datetime range, playlist or show.",
      method: "GET",
      path: "/spins",
      operationId: "getSpins",
      inputSchema: GetSpinsInput,
    },
    (client, input) => client.getSpins(input),
    options
  );
}

export function createCreateSpinTool(options: ClientOptions = {}): McpTool<CreateSpinInput, Spin> {
  return makeTool<CreateSpinInput, Spin>(
    {
      name: "create_spin",
      description: "Log a spin into the spin table, as radio station automation systems do.",
      method: "POST",
      path: "/spins",
      operationId: "createSpin",
      inputSchema: CreateSpinInput,
    },
    (client, input) => client.createSpin(input),
    options
  );
}

export function createGetSpinTool(options: ClientOptions = {}): McpTool<GetSpinInput, Spin> {
  return makeTool<GetSpinInput, Spin>(
    {
      name: "get_spin",
      description: "Fetch a single spin by id.",
      method: "GET",
      path: "/spins/{id}",
      operationId: "getSpin",
      inputSchema: GetSpinInput,
    },
    (client, input) => client.getSpin(input),
    options
  );
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = [
  createGetPersonasTool() as McpTool<unknown, unknown>,
  createGetPersonaTool() as McpTool<unknown, unknown>,
  createGetPlaylistsTool() as McpTool<unknown, unknown>,
  createGetPlaylistTool() as McpTool<unknown, unknown>,
  createGetShowsTool() as McpTool<unknown, unknown>,
  createGetShowTool() as McpTool<unknown, unknown>,
  createGetSpinsTool() as McpTool<unknown, unknown>,
  createCreateSpinTool() as McpTool<unknown, unknown>,
  createGetSpinTool() as McpTool<unknown, unknown>,
];

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
