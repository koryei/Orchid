import { z } from "zod";
import { ShinobiClient, type ClientOptions } from "./client.js";
import { FORBIDDEN_KEYS, MAX_PATH_SEGMENT_LENGTH } from "./guard.js";

/**
 * Semantic MCP server for the Shinobi media metadata API.
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<Record<string, unknown>>;
  readonly handler: (input: Record<string, unknown>) => Promise<unknown>;
}

interface ToolParam {
  readonly name: string;
  readonly kind: "string" | "boolean" | "number";
  readonly description: string;
  readonly optional?: boolean;
}

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly params: readonly ToolParam[];
  readonly invoke: (client: ShinobiClient, args: Record<string, unknown>) => Promise<unknown>;
}

function p(name: string, description: string, optional?: boolean): ToolParam {
  return optional
    ? { name, kind: "string", description, optional: true }
    : { name, kind: "string", description };
}

function pb(name: string, description: string): ToolParam {
  return { name, kind: "boolean", description, optional: true };
}

function str(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  if (typeof value !== "string") {
    throw new Error(`Missing string argument "${key}"`);
  }
  return value;
}

function bool(args: Record<string, unknown>, key: string): boolean | undefined {
  const value = args[key];
  return typeof value === "boolean" ? value : undefined;
}

export const ActorPostInput = z
  .object({
    AccessToken: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("API access token"),
    Bio: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Biography of the actor or actress"),
    BirthYear: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Year of birth"),
    DeathYear: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Year of death, when applicable"),
    Gender: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Gender of the person"),
    Name: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Full name"),
    PopularityIndex: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Popularity index used for ordering"),
    ProfileImage: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("URL of a profile image"),
  })
  .strict();

export const TVInformationPostInput = z
  .object({
    AccessToken: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("API access token"),
    EpisodeCount: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Number of episodes"),
    EpisodeRuntime: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Typical episode runtime"),
    Genres: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Comma separated genres"),
    ImdbID: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("IMDB identifier of the show"),
    PremierYear: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Year the show premiered"),
    Seasons: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Number of seasons"),
    ShowImage: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("URL of a show image"),
    ShowStatus: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Current show status"),
    Synopsis: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Short synopsis of the show"),
    Title: z.string().max(MAX_PATH_SEGMENT_LENGTH).optional().describe("Title of the show"),
  })
  .strict();

function collectUnsafeKeys(value: unknown, found: string[], depth = 0): void {
  if (depth > 24 || found.length > 0) return;
  if (Array.isArray(value)) {
    for (const item of value) collectUnsafeKeys(item, found, depth + 1);
    return;
  }
  if (value === null || typeof value !== "object") return;
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.has(key)) {
      found.push(key);
      return;
    }
    collectUnsafeKeys(record[key], found, depth + 1);
  }
}

function buildSchema(shape: z.ZodRawShape): z.ZodType<Record<string, unknown>> {
  const schema = z
    .object(shape)
    .strict()
    .superRefine((value, ctx) => {
      const found: string[] = [];
      collectUnsafeKeys(value, found);
      if (found.length > 0) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Input contains a forbidden key" });
      }
    });
  return schema as z.ZodType<Record<string, unknown>>;
}

function buildShape(def: ToolDefinition): z.ZodRawShape {
  const shape: z.ZodRawShape = {};
  for (const param of def.params) {
    const base =
      param.kind === "boolean"
        ? z.boolean()
        : param.kind === "number"
          ? z.number()
          : z.string().min(1).max(MAX_PATH_SEGMENT_LENGTH);
    shape[param.name] = param.optional ? base.optional().describe(param.description) : base.describe(param.description);
  }
  if (def.name === "add_actor") shape.body = ActorPostInput.describe("Actor record to add");
  if (def.name === "add_tv_show") shape.body = TVInformationPostInput.describe("TV show record to add");
  return shape;
}

function makeTool(def: ToolDefinition, options: ClientOptions): McpTool {
  const inputSchema = buildSchema(buildShape(def));
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema,
    handler: async (input: Record<string, unknown>): Promise<unknown> => {
      const parsed = inputSchema.parse(input);
      return def.invoke(new ShinobiClient(options), parsed);
    },
  };
}

const TOKEN = p("AccessToken", "API access token issued by hillbillysoftware.com");

const DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "actor_search",
    description: "Returns data on a queried actor or actress. The result set is limited to 5 records.",
    method: "GET",
    path: "/Actors/Search/{accesstoken}/{Query}",
    operationId: "Actor_Get",
    params: [p("accesstoken", "API access token"), p("Query", "Name (or part of the name) of the actor or actress")],
    invoke: (c, a) => c.searchActors(str(a, "accesstoken"), str(a, "Query")),
  },
  {
    name: "add_actor",
    description: "Adds a new actor or actress to the Shinobi database.",
    method: "POST",
    path: "/AddActor",
    operationId: "AddActor_Post",
    params: [],
    invoke: (c, a) => c.addActor(ActorPostInput.parse(a.body)),
  },
  {
    name: "add_tv_show",
    description: "Adds a new television show to the Shinobi database.",
    method: "POST",
    path: "/AddTVShow",
    operationId: "AddTVShow_Post",
    params: [],
    invoke: (c, a) => c.addTVShow(TVInformationPostInput.parse(a.body)),
  },
  {
    name: "aliases_by_id",
    description: "Returns known aliases for a movie or television show from a passed IMDB id.",
    method: "GET",
    path: "/Aliases/ByID/{AccessToken}/{imdbID}",
    operationId: "AliasesByID_Get",
    params: [TOKEN, p("imdbID", "IMDB identifier of the movie or show")],
    invoke: (c, a) => c.aliasesByID(str(a, "AccessToken"), str(a, "imdbID")),
  },
  {
    name: "aliases_by_name",
    description: "Returns known aliases for a movie or television show by title.",
    method: "GET",
    path: "/Aliases/ByName/{AccessToken}/{Title}",
    operationId: "Aliases_Get",
    params: [TOKEN, p("Title", "Title of the movie or television show")],
    invoke: (c, a) => c.aliasesByName(str(a, "AccessToken"), str(a, "Title")),
  },
  {
    name: "awards_by_winner",
    description: "Gets all awards won by a nominee.",
    method: "GET",
    path: "/Awards/ByWinner/{AccessToken}/{Nominee}",
    operationId: "AwardsbyWinner_Get",
    params: [TOKEN, p("Nominee", "Name of the nominee")],
    invoke: (c, a) => c.awardsByWinner(str(a, "AccessToken"), str(a, "Nominee")),
  },
  {
    name: "awards_by_year",
    description: "Gets all awards for a requested year.",
    method: "GET",
    path: "/Awards/ByYear/{Year}",
    operationId: "awards_Get",
    params: [p("Year", "Award year, for example 2023")],
    invoke: (c, a) => c.awardsByYear(str(a, "Year")),
  },
  {
    name: "calendar_by_date",
    description: "Gets the TV schedule for a selected date and country.",
    method: "GET",
    path: "/Calendar/ByDate/{AccessToken}/{Date}/{Country}",
    operationId: "ScheduleByDate_Get",
    params: [
      TOKEN,
      p("Date", "Date in year-month-day format"),
      p("Country", "US / CA / NL / BE / DE / GB or FR"),
    ],
    invoke: (c, a) => c.scheduleByDate(str(a, "AccessToken"), str(a, "Date"), str(a, "Country")),
  },
  {
    name: "calendar_countries",
    description: "Returns the list of countries available in the calendar database.",
    method: "GET",
    path: "/Calendar/Countries/{AccessToken}",
    operationId: "CalendarCountries_Get",
    params: [TOKEN],
    invoke: (c, a) => c.calendarCountries(str(a, "AccessToken")),
  },
  {
    name: "calendar_networks",
    description: "Gets a list of available networks.",
    method: "GET",
    path: "/Calendar/Networks/{AccessToken}",
    operationId: "CalendarNetworks_Get",
    params: [TOKEN],
    invoke: (c, a) => c.calendarNetworks(str(a, "AccessToken")),
  },
  {
    name: "calendar_show_seasons",
    description: "Returns the list of seasons available in the calendar for a show.",
    method: "GET",
    path: "/Calendar/Seasons/{AccessToken}/{Name}",
    operationId: "CalendarShowSeasons_Get",
    params: [TOKEN, p("Name", "Name of the show")],
    invoke: (c, a) => c.calendarShowSeasons(str(a, "AccessToken"), str(a, "Name")),
  },
  {
    name: "calendar_by_show_season",
    description: "Gets calendar entries by show name and season.",
    method: "GET",
    path: "/Calendar/Show/Season/{AccessToken}/{Name}/{Season}",
    operationId: "CalendarbyShownameSeason_Get",
    params: [TOKEN, p("Name", "Name of the show"), p("Season", "Season number")],
    invoke: (c, a) => c.calendarByShowNameSeason(str(a, "AccessToken"), str(a, "Name"), str(a, "Season")),
  },
  {
    name: "calendar_by_show_year",
    description: "Returns the show schedule for a queried show name and year.",
    method: "GET",
    path: "/Calendar/Show/{AccessToken}/{Name}/{Year}",
    operationId: "CalendarByShowName_Get",
    params: [TOKEN, p("Name", "Name of the show"), p("Year", "Year of the schedule")],
    invoke: (c, a) => c.calendarByShowName(str(a, "AccessToken"), str(a, "Name"), str(a, "Year")),
  },
  {
    name: "calendar_today",
    description: "Returns today's show schedule for all countries in the database.",
    method: "GET",
    path: "/Calendar/Today/{AccessToken}",
    operationId: "CalendarToday_Get",
    params: [TOKEN],
    invoke: (c, a) => c.calendarToday(str(a, "AccessToken")),
  },
  {
    name: "cast_actor_by_search",
    description: "Returns all shows a queried actor or actress is or has been in.",
    method: "GET",
    path: "/Cast/ActorBySearch/{AccessToken}/{Actor}",
    operationId: "ActorInShows_Get",
    params: [TOKEN, p("Actor", "Part of, or full name of the actor")],
    invoke: (c, a) => c.actorShowsBySearch(str(a, "AccessToken"), str(a, "Actor")),
  },
  {
    name: "cast_by_actor",
    description: "Returns the list of shows an actor is appearing in.",
    method: "GET",
    path: "/Cast/ByActor/{AccessToken}/{Actor}",
    operationId: "CastByActor_Get",
    params: [TOKEN, p("Actor", "Full name of the actor")],
    invoke: (c, a) => c.castByActor(str(a, "AccessToken"), str(a, "Actor")),
  },
  {
    name: "cast_by_tv_show",
    description: "Returns all actors in a queried television show.",
    method: "GET",
    path: "/Cast/ByTVShow/{accesstoken}/{ShowName}",
    operationId: "ActorsInTVShow_Get",
    params: [p("accesstoken", "API access token"), p("ShowName", "Name of the television show")],
    invoke: (c, a) => c.actorsInTVShow(str(a, "accesstoken"), str(a, "ShowName")),
  },
  {
    name: "crew_by_id",
    description: "Gets the crew list by ID.",
    method: "GET",
    path: "/Crew/ByID/{AccessToken}/{ID}",
    operationId: "CrewByID_Get",
    params: [TOKEN, p("ID", "IMDBID, TVmazeID or TVDBID")],
    invoke: (c, a) => c.crewByID(str(a, "AccessToken"), str(a, "ID")),
  },
  {
    name: "crew_by_person",
    description: "Gets the list of productions a searched person is or was involved in.",
    method: "GET",
    path: "/Crew/ByPerson/{AccessToken}/{PersonName}",
    operationId: "CrewByPerson_Get",
    params: [TOKEN, p("PersonName", "Name of the person")],
    invoke: (c, a) => c.crewByPerson(str(a, "AccessToken"), str(a, "PersonName")),
  },
  {
    name: "crew_by_show_name",
    description: "Gets the crew list by show name.",
    method: "GET",
    path: "/Crew/ByShowName/{AccessToken}/{ShowName}",
    operationId: "CrewbyShowname_Get",
    params: [TOKEN, p("ShowName", "Full exact show name")],
    invoke: (c, a) => c.crewByShowName(str(a, "AccessToken"), str(a, "ShowName")),
  },
  {
    name: "crew_search",
    description: "Returns the crew for a queried show phrase.",
    method: "GET",
    path: "/Crew/Search/{AccessToken}/{Phrase}",
    operationId: "Crew_Get",
    params: [TOKEN, p("Phrase", "Part of, or full show name to search for")],
    invoke: (c, a) => c.searchCrew(str(a, "AccessToken"), str(a, "Phrase")),
  },
  {
    name: "episodes_by_id",
    description: "Gets all episodes for a selected ID.",
    method: "GET",
    path: "/Episodes/ByID/{AccessToken}/{ID}",
    operationId: "EpisodesByID_Get",
    params: [TOKEN, p("ID", "IMDB id of the show")],
    invoke: (c, a) => c.episodesByID(str(a, "AccessToken"), str(a, "ID")),
  },
  {
    name: "episodes_by_season",
    description: "Gets the list of episodes for a specified IMDB id and season number.",
    method: "GET",
    path: "/Episodes/BySeason/{AccessToken}/{ID}/{Season}",
    operationId: "EpisodesBySeason_Get",
    params: [TOKEN, p("ID", "IMDB id of the show"), p("Season", "Season number")],
    invoke: (c, a) => c.episodesBySeason(str(a, "AccessToken"), str(a, "ID"), str(a, "Season")),
  },
  {
    name: "episodes_by_show_name",
    description: "Gets all episodes for a selected show.",
    method: "GET",
    path: "/Episodes/ByShowName/{AccessToken}/{Showname}",
    operationId: "Episodes_Get",
    params: [TOKEN, p("Showname", "Name of the show")],
    invoke: (c, a) => c.episodesByShowName(str(a, "AccessToken"), str(a, "Showname")),
  },
  {
    name: "episodes_latest_season_by_show_name",
    description: "Gets the latest season number based on the show name.",
    method: "GET",
    path: "/Episodes/LatestSeason/Show/{AccessToken}/{Name}",
    operationId: "EpisodesLastAvailableSeasonbyName_Get",
    params: [TOKEN, p("Name", "Name of the show")],
    invoke: (c, a) => c.latestSeasonByShowName(str(a, "AccessToken"), str(a, "Name")),
  },
  {
    name: "episodes_latest_season_by_id",
    description: "Returns the last available season number in the database for a passed IMDB id.",
    method: "GET",
    path: "/Episodes/LatestSeason/{AccessToken}/{ID}",
    operationId: "EpisodesLastAvailableSeason_Get",
    params: [TOKEN, p("ID", "IMDB id of the show")],
    invoke: (c, a) => c.latestSeasonByID(str(a, "AccessToken"), str(a, "ID")),
  },
  {
    name: "episodes_season_count",
    description: "Returns the number of available seasons and episodes.",
    method: "GET",
    path: "/Episodes/SeasonCount/{AccessToken}/{ID}",
    operationId: "EpisodesSeasonCount_Get",
    params: [TOKEN, p("ID", "IMDB id of the show")],
    invoke: (c, a) => c.seasonCount(str(a, "AccessToken"), str(a, "ID")),
  },
  {
    name: "imdb_id_by_query",
    description:
      "Gets the list of available IMDB ids from the movie and TV show databases, usable with the other ID based endpoints.",
    method: "GET",
    path: "/GetIMDBid/ByID/{AccessToken}/{Query}",
    operationId: "GetIMDBid_GetAsync",
    params: [TOKEN, p("Query", "Title or partial title to resolve")],
    invoke: (c, a) => c.imdbIDByQuery(str(a, "AccessToken"), str(a, "Query")),
  },
  {
    name: "images_by_id",
    description: "Gets the images available for a movie or TV show with the passed IMDB id.",
    method: "GET",
    path: "/Images/ByID/{AccessToken}/{imdbID}",
    operationId: "Images_Get",
    params: [TOKEN, p("imdbID", "IMDB identifier of the movie or show")],
    invoke: (c, a) => c.imagesByID(str(a, "AccessToken"), str(a, "imdbID")),
  },
  {
    name: "images_search",
    description: "Gets the images available for a movie or TV show with the passed query.",
    method: "GET",
    path: "/Images/Search/{Accesstoken}/{Query}",
    operationId: "ImageSearch_Get",
    params: [
      p("Accesstoken", "API access token"),
      p("Query", "Name or part of the name of the movie or show"),
      pb("Strictmatch", "When true only exact title matches are returned"),
    ],
    invoke: (c, a) => c.searchImages(str(a, "Accesstoken"), str(a, "Query"), bool(a, "Strictmatch")),
  },
  {
    name: "magnets_by_date",
    description: "Gets the available magnet hashes on a passed date (yyyy-mm-dd).",
    method: "GET",
    path: "/Magnets/ByDate/{AccessToken}/{Date}",
    operationId: "MagnetsByDate_GetAsync",
    params: [TOKEN, p("Date", "Date in yyyy-mm-dd format")],
    invoke: (c, a) => c.magnetsByDate(str(a, "AccessToken"), str(a, "Date")),
  },
  {
    name: "magnets_by_imdb",
    description: "Returns the list of magnet hashes for a passed IMDB id.",
    method: "GET",
    path: "/Magnets/ByIMDB/{AccessToken}/{imdbID}",
    operationId: "MagnetsByimdbID_GetAsync",
    params: [TOKEN, p("imdbID", "ID with or without the tt prefix")],
    invoke: (c, a) => c.magnetsByIMDB(str(a, "AccessToken"), str(a, "imdbID")),
  },
  {
    name: "magnets_search",
    description: "Tries to find magnet links for a queried movie.",
    method: "GET",
    path: "/Magnets/Search/{AccessToken}/{Query}",
    operationId: "magnetsMovieByID_GetAsync",
    params: [TOKEN, p("Query", "Name or part of the name of the movie or TV show")],
    invoke: (c, a) => c.searchMagnets(str(a, "AccessToken"), str(a, "Query")),
  },
  {
    name: "magnets_tv_show",
    description: "Returns magnet results for a queried television show.",
    method: "GET",
    path: "/Magnets/TVShow/{AccessToken}/{TVShow}",
    operationId: "TVShowsearch_Get",
    params: [TOKEN, p("TVShow", "Name of the television show")],
    invoke: (c, a) => c.magnetsByTVShow(str(a, "AccessToken"), str(a, "TVShow")),
  },
  {
    name: "movie_by_id",
    description: "Returns movie information for a passed IMDB id.",
    method: "GET",
    path: "/Movie/ByID/{accesstoken}/{imdbID}",
    operationId: "MovieID_Get",
    params: [p("accesstoken", "API access token"), p("imdbID", "IMDB identifier of the movie")],
    invoke: (c, a) => c.movieByID(str(a, "accesstoken"), str(a, "imdbID")),
  },
  {
    name: "movie_search",
    description: "Searches for movies. The result set is limited to 5 records.",
    method: "GET",
    path: "/Movie/Search/{AccessToken}/{Query}",
    operationId: "MovieSearch_GetAsync",
    params: [TOKEN, p("Query", "Movie title or part of it")],
    invoke: (c, a) => c.searchMovies(str(a, "AccessToken"), str(a, "Query")),
  },
  {
    name: "music_album_art",
    description: "Returns the album art for a passed AlbumID.",
    method: "GET",
    path: "/Music/Albums/Art/{AccessToken}/{AlbumID}",
    operationId: "musicAlbumArt_Get",
    params: [TOKEN, p("AlbumID", "Album identifier")],
    invoke: (c, a) => c.albumArt(str(a, "AccessToken"), str(a, "AlbumID")),
  },
  {
    name: "music_cd_cover_art",
    description: "Gets the CD cover art for a passed MusicBrainz id.",
    method: "GET",
    path: "/Music/Albums/CoverArt/{AccessToken}/{MBID}",
    operationId: "musicCDCovers_Get",
    params: [TOKEN, p("MBID", "MusicBrainz identifier")],
    invoke: (c, a) => c.cdCoverArt(str(a, "AccessToken"), str(a, "MBID")),
  },
  {
    name: "music_by_musicbrainz_id",
    description: "Gets artist or band information for a MusicBrainz id.",
    method: "GET",
    path: "/Music/Albums/MusicBrainzID/{AccessToken}/{MBID}",
    operationId: "MusicByMusicBrainz_Get",
    params: [TOKEN, p("MBID", "MusicBrainz identifier")],
    invoke: (c, a) => c.musicByMusicBrainzID(str(a, "AccessToken"), str(a, "MBID")),
  },
  {
    name: "music_artist_albums",
    description: "Gets the albums for a passed ArtistID.",
    method: "GET",
    path: "/Music/Albums/{AccessToken}/{ArtistID}",
    operationId: "musicAlbums_Get",
    params: [TOKEN, p("ArtistID", "Identifier of the artist or band")],
    invoke: (c, a) => c.artistAlbums(str(a, "AccessToken"), str(a, "ArtistID")),
  },
  {
    name: "music_artist_art_by_id",
    description: "Retrieves the artist or band banner and logo based on ArtistID.",
    method: "GET",
    path: "/Music/Artist/Art/ID/{AccessToken}/{ArtistID}",
    operationId: "musicCoverArt_Get",
    params: [TOKEN, p("ArtistID", "Identifier of the artist or band")],
    invoke: (c, a) => c.artistArtByID(str(a, "AccessToken"), str(a, "ArtistID")),
  },
  {
    name: "music_artist_art_by_name",
    description: "Retrieves the artist or band banner and logo based on the artist or band name.",
    method: "GET",
    path: "/Music/Artist/Art/Name/{AccessToken}/{Name}",
    operationId: "musicCoverArtByName_Get",
    params: [TOKEN, p("Name", "Name of the artist or band")],
    invoke: (c, a) => c.artistArtByName(str(a, "AccessToken"), str(a, "Name")),
  },
  {
    name: "music_artist_extended",
    description:
      "Provides extended information, including all known albums and music videos of an artist or band.",
    method: "GET",
    path: "/Music/Artist/Extended/{AccessToken}/{Name}",
    operationId: "musicArtistExtended_Get",
    params: [TOKEN, p("Name", "Name of the artist or band")],
    invoke: (c, a) => c.artistExtended(str(a, "AccessToken"), str(a, "Name")),
  },
  {
    name: "music_artist",
    description: "Gets information about a passed band or artist name.",
    method: "GET",
    path: "/Music/Artist/{AccessToken}/{Name}",
    operationId: "Music_Get",
    params: [TOKEN, p("Name", "Name (or part) of the band or artist")],
    invoke: (c, a) => c.artist(str(a, "AccessToken"), str(a, "Name")),
  },
  {
    name: "music_lyrics_by_album_id",
    description: "Returns all lyrics for a requested AlbumID.",
    method: "GET",
    path: "/Music/Lyrics/AlbumID/{AccessToken}/{AlbumID}",
    operationId: "musicLyricsbyAlbumID_Get",
    params: [TOKEN, p("AlbumID", "Album identifier")],
    invoke: (c, a) => c.lyricsByAlbumID(str(a, "AccessToken"), str(a, "AlbumID")),
  },
  {
    name: "music_lyrics_by_name",
    description: "Gets lyrics for a band or artist. The record set is limited to 25.",
    method: "GET",
    path: "/Music/Lyrics/ByName/{AccessToken}/{Name}",
    operationId: "musicLyrics_Get",
    params: [TOKEN, p("Name", "Name (or partial name) of the band or artist")],
    invoke: (c, a) => c.lyricsByArtist(str(a, "AccessToken"), str(a, "Name")),
  },
  {
    name: "music_lyrics_by_song",
    description: "Gets lyrics by song title.",
    method: "GET",
    path: "/Music/Lyrics/BySong/{AccessToken}/{Song}",
    operationId: "musicLyricsBySong_Get",
    params: [TOKEN, p("Song", "Name or part of the song name")],
    invoke: (c, a) => c.lyricsBySong(str(a, "AccessToken"), str(a, "Song")),
  },
  {
    name: "music_album_tracks",
    description: "Gets all tracks from a requested album.",
    method: "GET",
    path: "/Music/Tracks/{AccessToken}/{AlbumID}",
    operationId: "musicTracks_Get",
    params: [TOKEN, p("AlbumID", "Album identifier, retrievable via the album endpoint")],
    invoke: (c, a) => c.albumTracks(str(a, "AccessToken"), str(a, "AlbumID")),
  },
  {
    name: "music_artist_videos",
    description: "Lists all videos available for an artist or band.",
    method: "GET",
    path: "/Music/Videos/{AccessToken}/{ArtistID}",
    operationId: "MusiVideos_Get",
    params: [TOKEN, p("ArtistID", "Identifier of the artist or band")],
    invoke: (c, a) => c.artistVideos(str(a, "AccessToken"), str(a, "ArtistID")),
  },
  {
    name: "rating_by_id",
    description:
      "Returns ratings from various resources (IMDB, Rotten Tomatoes, MetaCritics, TVMaze and more) for a passed IMDB id.",
    method: "GET",
    path: "/Rating/ByID/{AccessToken}/{imdbID}",
    operationId: "Rating_Get",
    params: [TOKEN, p("imdbID", "IMDB identifier of the movie or show")],
    invoke: (c, a) => c.ratingByID(str(a, "AccessToken"), str(a, "imdbID")),
  },
  {
    name: "rating_by_name",
    description: "Returns ratings from various resources by name.",
    method: "GET",
    path: "/Rating/ByName/{AccessToken}/{Name}",
    operationId: "RatingByName_Get",
    params: [TOKEN, p("Name", "Title of the movie or show")],
    invoke: (c, a) => c.ratingByName(str(a, "AccessToken"), str(a, "Name")),
  },
  {
    name: "show_status",
    description: "Returns the status of a queried show. The query can be an IMDB id, TVDB id or show name.",
    method: "GET",
    path: "/Status/{AccessToken}/{Query}",
    operationId: "ShowStatus_Get",
    params: [TOKEN, p("Query", "IMDB id, TVDB id or show name")],
    invoke: (c, a) => c.showStatus(str(a, "AccessToken"), str(a, "Query")),
  },
  {
    name: "tv_show_by_id",
    description: "Returns television show information based on an IMDB id.",
    method: "GET",
    path: "/TV/ByID/{accesstoken}/{imdbID}",
    operationId: "TVShowID_Get",
    params: [p("accesstoken", "API access token"), p("imdbID", "IMDB id of the show you want information on")],
    invoke: (c, a) => c.tvShowByID(str(a, "accesstoken"), str(a, "imdbID")),
  },
  {
    name: "tv_show_by_name",
    description: "Returns television show results based on a query. The result set is limited to 5 records.",
    method: "GET",
    path: "/TV/ByName/{AccessToken}/{Query}",
    operationId: "TVShowByName_Get",
    params: [TOKEN, p("Query", "Show title or part of it")],
    invoke: (c, a) => c.tvShowByName(str(a, "AccessToken"), str(a, "Query")),
  },
  {
    name: "trailers_by_id",
    description: "Gets trailers for a passed IMDB id.",
    method: "GET",
    path: "/Trailers/ByID/{AccessToken}/{imdbID}",
    operationId: "TrailersbyID_Get",
    params: [TOKEN, p("imdbID", "IMDB identifier of the movie or show")],
    invoke: (c, a) => c.trailersByID(str(a, "AccessToken"), str(a, "imdbID")),
  },
  {
    name: "trailer_count_by_id",
    description: "Gets the trailer count for a passed IMDB id.",
    method: "GET",
    path: "/Trailers/CountByID/{AccessToken}/{imdbID}",
    operationId: "TrailerCountByID_Get",
    params: [TOKEN, p("imdbID", "IMDB identifier of the movie or show")],
    invoke: (c, a) => c.trailerCountByID(str(a, "AccessToken"), str(a, "imdbID")),
  },
  {
    name: "trailer_count_by_name",
    description: "Gets the trailer count for a passed name (movie title or TV show name).",
    method: "GET",
    path: "/Trailers/CountByName/{AccessToken}/{Name}",
    operationId: "TrailerCountByName_Get",
    params: [TOKEN, p("Name", "Movie title or TV show name")],
    invoke: (c, a) => c.trailerCountByName(str(a, "AccessToken"), str(a, "Name")),
  },
  {
    name: "trailer_search",
    description: "Gets trailers by search phrase. The result set is limited to 10 records.",
    method: "GET",
    path: "/Trailers/Search/{AccessToken}/{Phrase}",
    operationId: "TrailerSearch_Get",
    params: [TOKEN, p("Phrase", "Trailer phrase you like to search for")],
    invoke: (c, a) => c.searchTrailers(str(a, "AccessToken"), str(a, "Phrase")),
  },
];

export function createTools(options: ClientOptions = {}): McpTool[] {
  return DEFINITIONS.map((def) => makeTool(def, options));
}

export const MCP_TOOLS: readonly McpTool[] = createTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
