/**
 * Query parameter vocabulary of the College Football Data SDK: the typed
 * filter interfaces, the typed method surface and the per-endpoint parameter
 * spec table that the MCP tool schemas are generated from.
 */
import type { ParamSpec, ParamSpecs } from "./mcp";
import type {
  Coach,
  Conference,
  ConferenceSPRating,
  DraftPick,
  DraftPosition,
  DraftTeam,
  Drive,
  Game,
  GameLines,
  GameMedia,
  GamePPA,
  GameWeather,
  JsonObject,
  Play,
  Player,
  PlayerGamePPA,
  PlayerSearchResult,
  PlayerSeasonPPA,
  PlayerSeasonStat,
  PlayerUsage,
  PlayStat,
  PlayStatType,
  PlayType,
  PlayWP,
  PortalPlayer,
  PositionGroupRecruitingRating,
  PredictedPoints,
  PregameWP,
  RankingWeek,
  Recruit,
  ReturningProduction,
  Team,
  TeamEloRating,
  TeamMatchup,
  TeamPPA,
  TeamRecord,
  TeamRecruitingRank,
  TeamSPRating,
  TeamSRSRating,
  TeamSeasonStat,
  TeamTalent,
  Venue,
  Week,
} from "./models";
import type { RequestOptions } from "./http";

/** Filters accepted by `GET /calendar`. */
export interface CalendarParams {
  year: number;
}

/** Filters accepted by `GET /coaches`. */
export interface CoachesParams {
  firstName?: string;
  lastName?: string;
  team?: string;
  year?: number;
  minYear?: number;
  maxYear?: number;
}

/** Filters accepted by `GET /draft/picks`. */
export interface DraftPicksParams {
  year?: number;
  nflTeam?: string;
  college?: string;
  conference?: string;
  position?: string;
}

/** Filters accepted by `GET /drives`. */
export interface DrivesParams {
  seasonType?: string;
  year: number;
  week?: number;
  team?: string;
  offense?: string;
  defense?: string;
  conference?: string;
  offenseConference?: string;
  defenseConference?: string;
  classification?: string;
}

/** Filters accepted by `GET /games`. */
export interface GamesParams {
  year: number;
  week?: number;
  seasonType?: string;
  team?: string;
  home?: string;
  away?: string;
  conference?: string;
  division?: string;
  id?: number;
}

/** Filters accepted by `GET /games/media`. */
export interface GameMediaParams {
  year: number;
  week?: number;
  seasonType?: string;
  team?: string;
  conference?: string;
  mediaType?: string;
  classification?: string;
}

/** Filters accepted by `GET /games/players`. */
export interface PlayerGameStatsParams {
  year: number;
  week?: number;
  seasonType?: string;
  team?: string;
  conference?: string;
  category?: string;
  gameId?: number;
}

/** Filters accepted by `GET /games/teams`. */
export interface TeamGameStatsParams {
  year: number;
  week?: number;
  seasonType?: string;
  team?: string;
  conference?: string;
  gameId?: number;
  classification?: string;
}

/** Filters accepted by `GET /games/weather`. */
export interface GameWeatherParams {
  gameId?: number;
  year?: number;
  week?: number;
  seasonType?: string;
  team?: string;
  conference?: string;
  classification?: string;
}

/** Filters accepted by `GET /lines`. */
export interface LinesParams {
  gameId?: number;
  year?: number;
  week?: number;
  seasonType?: string;
  team?: string;
  home?: string;
  away?: string;
  conference?: string;
}

/** Filters accepted by `GET /metrics/wp/pregame`. */
export interface PregameWinProbabilitiesParams {
  year?: number;
  week?: number;
  team?: string;
  seasonType?: string;
}

/** Filters accepted by `GET /play/stats`. */
export interface PlayStatsParams {
  year?: number;
  week?: number;
  team?: string;
  gameId?: number;
  athleteId?: number;
  statTypeId?: number;
  seasonType?: string;
  conference?: string;
}

/** Filters accepted by `GET /player/returning`. */
export interface ReturningProductionParams {
  year?: number;
  team?: string;
  conference?: string;
}

/** Filters accepted by `GET /player/search`. */
export interface PlayerSearchParams {
  searchTerm: string;
  position?: string;
  team?: string;
  year?: number;
}

/** Filters accepted by `GET /player/usage`. */
export interface PlayerUsageParams {
  year: number;
  team?: string;
  conference?: string;
  position?: string;
  playerId?: number;
  excludeGarbageTime?: boolean;
}

/** Filters accepted by `GET /plays`. */
export interface PlaysParams {
  seasonType?: string;
  year: number;
  week: number;
  team?: string;
  offense?: string;
  defense?: string;
  conference?: string;
  offenseConference?: string;
  defenseConference?: string;
  playType?: number;
  classification?: string;
}

/** Filters accepted by `GET /ppa/games`. */
export interface GamePPAParams {
  year: number;
  week?: number;
  team?: string;
  conference?: string;
  excludeGarbageTime?: boolean;
  seasonType?: string;
}

/** Filters accepted by `GET /ppa/players/games`. */
export interface PlayerGamePPAParams {
  year?: number;
  week?: number;
  team?: string;
  position?: string;
  playerId?: number;
  threshold?: string;
  excludeGarbageTime?: boolean;
  seasonType?: string;
}

/** Filters accepted by `GET /ppa/players/season`. */
export interface PlayerSeasonPPAParams {
  year?: number;
  team?: string;
  conference?: string;
  position?: string;
  playerId?: number;
  threshold?: string;
  excludeGarbageTime?: boolean;
}

/** Filters accepted by `GET /ppa/predicted`. */
export interface PredictedPointsParams {
  down: number;
  distance: number;
}

/** Filters accepted by `GET /ppa/teams`. */
export interface TeamPPAParams {
  year?: number;
  team?: string;
  conference?: string;
  excludeGarbageTime?: boolean;
}

/** Filters accepted by `GET /rankings`. */
export interface RankingsParams {
  year: number;
  week?: number;
  seasonType?: string;
}

/** Filters accepted by `GET /ratings/elo`. */
export interface EloRatingsParams {
  year?: number;
  week?: number;
  team?: string;
  conference?: string;
}

/** Filters accepted by `GET /ratings/sp`. */
export interface SPRatingsParams {
  year?: number;
  team?: string;
}

/** Filters accepted by `GET /ratings/sp/conferences`. */
export interface ConferenceSPRatingsParams {
  year?: number;
  conference?: string;
}

/** Filters accepted by `GET /ratings/srs`. */
export interface SRSRatingsParams {
  year?: number;
  team?: string;
  conference?: string;
}

/** Filters accepted by `GET /records`. */
export interface TeamRecordsParams {
  year?: number;
  team?: string;
  conference?: string;
}

/** Filters accepted by `GET /recruiting/groups`. */
export interface RecruitingGroupsParams {
  startYear?: number;
  endYear?: number;
  team?: string;
  conference?: string;
}

/** Filters accepted by `GET /recruiting/players`. */
export interface RecruitingPlayersParams {
  year?: number;
  classification?: string;
  position?: string;
  state?: string;
  team?: string;
}

/** Filters accepted by `GET /recruiting/teams`. */
export interface RecruitingTeamsParams {
  year?: number;
  team?: string;
}

/** Filters accepted by `GET /roster`. */
export interface RosterParams {
  team?: string;
  year?: number;
}

/** Filters accepted by `GET /scoreboard`. */
export interface ScoreboardParams {
  classification?: string;
  conference?: string;
}

/** Filters accepted by `GET /stats/game/advanced`. */
export interface AdvancedTeamGameStatsParams {
  year?: number;
  week?: number;
  team?: string;
  opponent?: string;
  excludeGarbageTime?: boolean;
  seasonType?: string;
}

/** Filters accepted by `GET /stats/player/season`. */
export interface PlayerSeasonStatsParams {
  year: number;
  team?: string;
  conference?: string;
  startWeek?: number;
  endWeek?: number;
  seasonType?: string;
  category?: string;
}

/** Filters accepted by `GET /stats/season`. */
export interface TeamSeasonStatsParams {
  year?: number;
  team?: string;
  conference?: string;
  startWeek?: number;
  endWeek?: number;
}

/** Filters accepted by `GET /stats/season/advanced`. */
export interface AdvancedTeamSeasonStatsParams {
  year?: number;
  team?: string;
  excludeGarbageTime?: boolean;
  startWeek?: number;
  endWeek?: number;
}

/** Filters accepted by `GET /talent`. */
export interface TalentParams {
  year?: number;
}

/** Filters accepted by `GET /teams`. */
export interface TeamsParams {
  conference?: string;
}

/** Filters accepted by `GET /teams/fbs`. */
export interface FbsTeamsParams {
  year?: number;
}

/** Filters accepted by `GET /teams/matchup`. */
export interface TeamMatchupParams {
  team1: string;
  team2: string;
  minYear?: number;
  maxYear?: number;
}

/** Typed method surface, dispatched from the compact endpoint table. */
export interface ApiMethods {
  getCalendar(p: CalendarParams, o?: RequestOptions): Promise<Week[]>;
  getCoaches(p?: CoachesParams, o?: RequestOptions): Promise<Coach[]>;
  getConferences(o?: RequestOptions): Promise<Conference[]>;
  getDraftPicks(p?: DraftPicksParams, o?: RequestOptions): Promise<DraftPick[]>;
  getNFLPositions(o?: RequestOptions): Promise<DraftPosition[]>;
  getNFLTeams(o?: RequestOptions): Promise<DraftTeam[]>;
  getDrives(p: DrivesParams, o?: RequestOptions): Promise<Drive[]>;
  getAdvancedBoxScore(p: { gameId: number }, o?: RequestOptions): Promise<JsonObject>;
  getGames(p: GamesParams, o?: RequestOptions): Promise<Game[]>;
  getGameMedia(p: GameMediaParams, o?: RequestOptions): Promise<GameMedia[]>;
  getPlayerGameStats(p: PlayerGameStatsParams, o?: RequestOptions): Promise<JsonObject[]>;
  getTeamGameStats(p: TeamGameStatsParams, o?: RequestOptions): Promise<JsonObject[]>;
  getGameWeather(p?: GameWeatherParams, o?: RequestOptions): Promise<GameWeather[]>;
  getLines(p?: LinesParams, o?: RequestOptions): Promise<GameLines[]>;
  getLivePlays(p: { id: number }, o?: RequestOptions): Promise<JsonObject>;
  getWinProbabilityData(p: { gameId: number }, o?: RequestOptions): Promise<PlayWP[]>;
  getPregameWinProbabilities(p?: PregameWinProbabilitiesParams, o?: RequestOptions): Promise<PregameWP[]>;
  getPlayStatTypes(o?: RequestOptions): Promise<PlayStatType[]>;
  getPlayStats(p?: PlayStatsParams, o?: RequestOptions): Promise<PlayStat[]>;
  getPlayTypes(o?: RequestOptions): Promise<PlayType[]>;
  getTransferPortal(p: { year: number }, o?: RequestOptions): Promise<PortalPlayer[]>;
  getReturningProduction(p?: ReturningProductionParams, o?: RequestOptions): Promise<ReturningProduction[]>;
  playerSearch(p: PlayerSearchParams, o?: RequestOptions): Promise<PlayerSearchResult[]>;
  getPlayerUsage(p: PlayerUsageParams, o?: RequestOptions): Promise<PlayerUsage[]>;
  getPlays(p: PlaysParams, o?: RequestOptions): Promise<Play[]>;
  getGamePPA(p: GamePPAParams, o?: RequestOptions): Promise<GamePPA[]>;
  getPlayerGamePPA(p?: PlayerGamePPAParams, o?: RequestOptions): Promise<PlayerGamePPA[]>;
  getPlayerSeasonPPA(p?: PlayerSeasonPPAParams, o?: RequestOptions): Promise<PlayerSeasonPPA[]>;
  getPredictedPoints(p: PredictedPointsParams, o?: RequestOptions): Promise<PredictedPoints[]>;
  getTeamPPA(p?: TeamPPAParams, o?: RequestOptions): Promise<TeamPPA[]>;
  getRankings(p: RankingsParams, o?: RequestOptions): Promise<RankingWeek[]>;
  getEloRatings(p?: EloRatingsParams, o?: RequestOptions): Promise<TeamEloRating[]>;
  getSPRatings(p?: SPRatingsParams, o?: RequestOptions): Promise<TeamSPRating[]>;
  getConferenceSPRatings(p?: ConferenceSPRatingsParams, o?: RequestOptions): Promise<ConferenceSPRating[]>;
  getSRSRatings(p?: SRSRatingsParams, o?: RequestOptions): Promise<TeamSRSRating[]>;
  getTeamRecords(p?: TeamRecordsParams, o?: RequestOptions): Promise<TeamRecord[]>;
  getRecruitingGroups(p?: RecruitingGroupsParams, o?: RequestOptions): Promise<PositionGroupRecruitingRating[]>;
  getRecruitingPlayers(p?: RecruitingPlayersParams, o?: RequestOptions): Promise<Recruit[]>;
  getRecruitingTeams(p?: RecruitingTeamsParams, o?: RequestOptions): Promise<TeamRecruitingRank[]>;
  getRoster(p?: RosterParams, o?: RequestOptions): Promise<Player[]>;
  getScoreboard(p?: ScoreboardParams, o?: RequestOptions): Promise<JsonObject[]>;
  getStatCategories(o?: RequestOptions): Promise<string[]>;
  getAdvancedTeamGameStats(p?: AdvancedTeamGameStatsParams, o?: RequestOptions): Promise<JsonObject[]>;
  getPlayerSeasonStats(p: PlayerSeasonStatsParams, o?: RequestOptions): Promise<PlayerSeasonStat[]>;
  getTeamSeasonStats(p?: TeamSeasonStatsParams, o?: RequestOptions): Promise<TeamSeasonStat[]>;
  getAdvancedTeamSeasonStats(p?: AdvancedTeamSeasonStatsParams, o?: RequestOptions): Promise<JsonObject[]>;
  getTalent(p?: TalentParams, o?: RequestOptions): Promise<TeamTalent[]>;
  getTeams(p?: TeamsParams, o?: RequestOptions): Promise<Team[]>;
  getFbsTeams(p?: FbsTeamsParams, o?: RequestOptions): Promise<Team[]>;
  getTeamMatchup(p: TeamMatchupParams, o?: RequestOptions): Promise<TeamMatchup>;
  getVenues(o?: RequestOptions): Promise<Venue[]>;
}
