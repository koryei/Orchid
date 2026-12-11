/**
 * Zero-dependency TypeScript SDK for the LoL v3 Stats API
 * (`apisguru-apis-sportsdata.io-lol-v3-stats-1.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/{format}/ActiveMemberships", operationId: "MembershipsActive" },
  { method: "GET", path: "/{format}/Areas", operationId: "AreasCountries" },
  { method: "GET", path: "/{format}/BoxScore/{gameid}", operationId: "BoxScore" },
  { method: "GET", path: "/{format}/BoxScores/{date}", operationId: "BoxScoresByDate" },
  { method: "GET", path: "/{format}/Champions", operationId: "Champions" },
  { method: "GET", path: "/{format}/CompetitionDetails/{competitionid}", operationId: "CompetitionFixturesLeagueDetails" },
  { method: "GET", path: "/{format}/Competitions", operationId: "CompetitionsLeagues" },
  { method: "GET", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { method: "GET", path: "/{format}/HistoricalMemberships", operationId: "MembershipsHistorical" },
  { method: "GET", path: "/{format}/HistoricalMembershipsByTeam/{teamid}", operationId: "MembershipsByTeamHistorical" },
  { method: "GET", path: "/{format}/Items", operationId: "Items" },
  { method: "GET", path: "/{format}/MembershipsByTeam/{teamid}", operationId: "MembershipsByTeamActive" },
  { method: "GET", path: "/{format}/Player/{playerid}", operationId: "Player" },
  { method: "GET", path: "/{format}/Players", operationId: "Players" },
  { method: "GET", path: "/{format}/PlayersByTeam/{teamid}", operationId: "PlayersByTeam" },
  { method: "GET", path: "/{format}/Schedule/{roundid}", operationId: "Schedule" },
  { method: "GET", path: "/{format}/SeasonTeams/{seasonid}", operationId: "SeasonTeams" },
  { method: "GET", path: "/{format}/Spells", operationId: "Spells" },
  { method: "GET", path: "/{format}/Standings/{roundid}", operationId: "Standings" },
  { method: "GET", path: "/{format}/Teams", operationId: "Teams" },
  { method: "GET", path: "/{format}/Venues", operationId: "Venues" },
];

/** Response format accepted by every operation. */
export type Format = "json" | "xml";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription key sent as the `Ocp-Apim-Subscription-Key` header. */
  apiKey?: string;
  /** Subscription key sent as the `key` query parameter. */
  queryKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Path parameters shared by every operation (the `format` segment). */
export interface FormatParams {
  format?: Format;
}

export interface GameIdParams extends FormatParams {
  gameid: string;
}

export interface DateParams extends FormatParams {
  date: string;
}

export interface CompetitionIdParams extends FormatParams {
  competitionid: string;
}

export interface TeamIdParams extends FormatParams {
  teamid: string;
}

export interface PlayerIdParams extends FormatParams {
  playerid: string;
}

export interface RoundIdParams extends FormatParams {
  roundid: string;
}

export interface SeasonIdParams extends FormatParams {
  seasonid: string;
}

export interface Area {
  AreaId?: number;
  CountryCode?: string | null;
  Name?: string | null;
}

export interface ChampionInfo {
  ChampionId?: number;
  Name?: string | null;
  Title?: string | null;
}

export interface Champion {
  Armor?: number;
  ArmorPerLevel?: number;
  Attack?: number;
  AttackDamage?: number;
  AttackDamagePerLevel?: number;
  AttackRange?: number;
  AttackSpeedOffset?: number;
  ChampionId?: number;
  Defense?: number;
  Difficulty?: number;
  Hp?: number;
  HpRegen?: number;
  HpRegenPerLevel?: number;
  HpUpPerLevel?: number;
  Magic?: number;
  MoveSpeed?: number;
  Mp?: number;
  MpRegen?: number;
  MpRegenPerLevel?: number;
  MpUpPerLevel?: number;
  Name?: string | null;
  SpellBlock?: number;
  SpellBlockPerLevel?: number;
  Title?: string | null;
}

export interface Item {
  GoldBase?: number;
  GoldSell?: number;
  GoldTotal?: number;
  ItemId?: number;
  Name?: string | null;
}

export interface Spell {
  Name?: string | null;
  SpellId?: number;
}

export interface Round {
  CurrentRound?: boolean;
  CurrentWeek?: number | null;
  EndDate?: string | null;
  Name?: string | null;
  RoundId?: number;
  Season?: number;
  SeasonId?: number;
  SeasonType?: number;
  StartDate?: string | null;
  Type?: string | null;
}

export interface Season {
  CompetitionId?: number;
  CompetitionName?: string | null;
  CurrentSeason?: boolean;
  EndDate?: string | null;
  Name?: string | null;
  Rounds?: Round[];
  Season?: number;
  SeasonId?: number;
  StartDate?: string | null;
}

export interface Game {
  BestOf?: string | null;
  DateTime?: string | null;
  Day?: string | null;
  DrawMoneyLine?: number | null;
  GameId?: number;
  Group?: string | null;
  IsClosed?: boolean | null;
  PointSpread?: number | null;
  RoundId?: number;
  Season?: number;
  SeasonType?: number;
  Status?: string | null;
  TeamAId?: number | null;
  TeamAKey?: string | null;
  TeamAMoneyLine?: number | null;
  TeamAName?: string | null;
  TeamAPointSpreadPayout?: number | null;
  TeamAScore?: number | null;
  TeamBId?: number | null;
  TeamBKey?: string | null;
  TeamBMoneyLine?: number | null;
  TeamBName?: string | null;
  TeamBPointSpreadPayout?: number | null;
  TeamBScore?: number | null;
  Updated?: string | null;
  UpdatedUtc?: string | null;
  VenueId?: number | null;
  VenueType?: string | null;
  Week?: number | null;
  Winner?: string | null;
}

export interface MatchBan {
  Champion?: ChampionInfo;
  ChampionId?: number | null;
  MatchId?: number;
  TeamId?: number;
}

export interface PlayerMatch {
  Assists?: number | null;
  Champion?: ChampionInfo;
  ChampionId?: number | null;
  ChampionLevel?: number | null;
  CombatPlayerScore?: number | null;
  DateTime?: string | null;
  Day?: string | null;
  Deaths?: number | null;
  DoubleKills?: number | null;
  FantasyPoints?: number | null;
  GameId?: number;
  Games?: number;
  GoldEarned?: number | null;
  GoldSpent?: number | null;
  InhibitorKills?: number | null;
  IsClosed?: boolean;
  Items?: Item[];
  KillingSpree?: number | null;
  Kills?: number | null;
  Lane?: string | null;
  LargestCriticalStrike?: number | null;
  LargestKillingSpree?: number | null;
  LargestMultiKill?: number | null;
  LongestTimeSpentLiving?: number | null;
  MagicDamageDealt?: number | null;
  MagicDamageDealtToChampions?: number | null;
  MagicDamageTaken?: number | null;
  MatchId?: number;
  MatchName?: string | null;
  Matches?: number;
  Name?: string | null;
  NeutralMinionsKIlled?: number | null;
  NeutralMinionsKIlledTeamJungle?: number | null;
  NeutralMinionsKilledEnemyJungle?: number | null;
  ObjectivePlayerScore?: number | null;
  Opponent?: string | null;
  OpponentId?: number;
  PentaKills?: number | null;
  PhysicalDamageDealt?: number | null;
  PhysicalDamageDealtToChampions?: number | null;
  PhysicalDamageTaken?: number | null;
  PlayerId?: number;
  Position?: string | null;
  QuadraKills?: number | null;
  Role?: string | null;
  SightWardsBoughtInGame?: number | null;
  Spells?: Spell[];
  Team?: string | null;
  TeamId?: number | null;
  TenKillsOrAssists?: number | null;
  TotalDamageDealt?: number | null;
  TotalDamageDealtToChampions?: number | null;
  TotalDamageTaken?: number | null;
  TotalHeal?: number | null;
  TotalMinionsKilled?: number | null;
  TotalPlayerScore?: number | null;
  TotalTimeCrowdControlDealt?: number | null;
  TotalUnitsHealed?: number | null;
  TripleKills?: number | null;
  TrueDamageDealt?: number | null;
  TrueDamageDealtToChampions?: number | null;
  TrueDamageTaken?: number | null;
  TurretKills?: number | null;
  UnrealKills?: number | null;
  Updated?: string | null;
  VisionWardsBoughtInGame?: number | null;
  WardsKilled?: number | null;
  WardsPlaced?: number | null;
}

export interface TeamMatch {
  Assists?: number | null;
  CombatPlayerScore?: number | null;
  DateTime?: string | null;
  Day?: string | null;
  Deaths?: number | null;
  DoubleKills?: number | null;
  FantasyPoints?: number | null;
  FirstBaron?: number | null;
  FirstBlood?: number | null;
  FirstDragon?: number | null;
  FirstInhibitor?: number | null;
  FirstRiftHerald?: number | null;
  FirstTower?: number | null;
  GameId?: number;
  Games?: number;
  GoldEarned?: number | null;
  GoldSpent?: number | null;
  InhibitorKills?: number | null;
  IsClosed?: boolean;
  KillingSpree?: number | null;
  Kills?: number | null;
  LargestCriticalStrike?: number | null;
  LargestKillingSpree?: number | null;
  LargestMultiKill?: number | null;
  LongestTimeSpentLiving?: number | null;
  MagicDamageDealt?: number | null;
  MagicDamageDealtToChampions?: number | null;
  MagicDamageTaken?: number | null;
  MatchName?: string | null;
  Matches?: number;
  Name?: string | null;
  NeutralMinionsKIlled?: number | null;
  NeutralMinionsKIlledTeamJungle?: number | null;
  NeutralMinionsKilledEnemyJungle?: number | null;
  ObjectivePlayerScore?: number | null;
  Opponent?: string | null;
  OpponentId?: number;
  PentaKills?: number | null;
  PhysicalDamageDealt?: number | null;
  PhysicalDamageDealtToChampions?: number | null;
  PhysicalDamageTaken?: number | null;
  PlayerId?: number;
  Position?: string | null;
  QuadraKills?: number | null;
  SightWardsBoughtInGame?: number | null;
  Team?: string | null;
  TeamId?: number | null;
  TenKillsOrAssists?: number | null;
  TotalDamageDealt?: number | null;
  TotalDamageDealtToChampions?: number | null;
  TotalDamageTaken?: number | null;
  TotalHeal?: number | null;
  TotalMinionsKilled?: number | null;
  TotalPlayerScore?: number | null;
  TotalTimeCrowdControlDealt?: number | null;
  TotalUnitsHealed?: number | null;
  TripleKills?: number | null;
  TrueDamageDealt?: number | null;
  TrueDamageDealtToChampions?: number | null;
  TrueDamageTaken?: number | null;
  TurretKills?: number | null;
  UnrealKills?: number | null;
  Updated?: string | null;
  VisionWardsBoughtInGame?: number | null;
  WardsKilled?: number | null;
  WardsPlaced?: number | null;
}

export interface PlayerGame {
  Assists?: number | null;
  CombatPlayerScore?: number | null;
  DateTime?: string | null;
  Day?: string | null;
  Deaths?: number | null;
  DoubleKills?: number | null;
  FantasyPoints?: number | null;
  GameId?: number;
  Games?: number;
  GoldEarned?: number | null;
  GoldSpent?: number | null;
  InhibitorKills?: number | null;
  IsClosed?: boolean;
  KillingSpree?: number | null;
  Kills?: number | null;
  LargestCriticalStrike?: number | null;
  LargestKillingSpree?: number | null;
  LargestMultiKill?: number | null;
  LongestTimeSpentLiving?: number | null;
  MagicDamageDealt?: number | null;
  MagicDamageDealtToChampions?: number | null;
  MagicDamageTaken?: number | null;
  MatchName?: string | null;
  Matches?: number;
  Name?: string | null;
  NeutralMinionsKIlled?: number | null;
  NeutralMinionsKIlledTeamJungle?: number | null;
  NeutralMinionsKilledEnemyJungle?: number | null;
  ObjectivePlayerScore?: number | null;
  Opponent?: string | null;
  OpponentId?: number;
  PentaKills?: number | null;
  PhysicalDamageDealt?: number | null;
  PhysicalDamageDealtToChampions?: number | null;
  PhysicalDamageTaken?: number | null;
  PlayerId?: number;
  Position?: string | null;
  QuadraKills?: number | null;
  SightWardsBoughtInGame?: number | null;
  Team?: string | null;
  TeamId?: number | null;
  TenKillsOrAssists?: number | null;
  TotalDamageDealt?: number | null;
  TotalDamageDealtToChampions?: number | null;
  TotalDamageTaken?: number | null;
  TotalHeal?: number | null;
  TotalMinionsKilled?: number | null;
  TotalPlayerScore?: number | null;
  TotalTimeCrowdControlDealt?: number | null;
  TotalUnitsHealed?: number | null;
  TripleKills?: number | null;
  TrueDamageDealt?: number | null;
  TrueDamageDealtToChampions?: number | null;
  TrueDamageTaken?: number | null;
  TurretKills?: number | null;
  UnrealKills?: number | null;
  Updated?: string | null;
  VisionWardsBoughtInGame?: number | null;
  WardsKilled?: number | null;
  WardsPlaced?: number | null;
}

export interface TeamGame {
  Assists?: number | null;
  CombatPlayerScore?: number | null;
  DateTime?: string | null;
  Day?: string | null;
  Deaths?: number | null;
  DoubleKills?: number | null;
  FantasyPoints?: number | null;
  FirstBaron?: number | null;
  FirstBlood?: number | null;
  FirstDragon?: number | null;
  FirstInhibitor?: number | null;
  FirstRiftHerald?: number | null;
  FirstTower?: number | null;
  GameId?: number;
  Games?: number;
  GoldEarned?: number | null;
  GoldSpent?: number | null;
  InhibitorKills?: number | null;
  IsClosed?: boolean;
  KillingSpree?: number | null;
  Kills?: number | null;
  LargestCriticalStrike?: number | null;
  LargestKillingSpree?: number | null;
  LargestMultiKill?: number | null;
  LongestTimeSpentLiving?: number | null;
  MagicDamageDealt?: number | null;
  MagicDamageDealtToChampions?: number | null;
  MagicDamageTaken?: number | null;
  MatchName?: string | null;
  Matches?: number;
  Name?: string | null;
  NeutralMinionsKIlled?: number | null;
  NeutralMinionsKIlledTeamJungle?: number | null;
  NeutralMinionsKilledEnemyJungle?: number | null;
  ObjectivePlayerScore?: number | null;
  Opponent?: string | null;
  OpponentId?: number;
  PentaKills?: number | null;
  PhysicalDamageDealt?: number | null;
  PhysicalDamageDealtToChampions?: number | null;
  PhysicalDamageTaken?: number | null;
  PlayerId?: number;
  Position?: string | null;
  QuadraKills?: number | null;
  SightWardsBoughtInGame?: number | null;
  Team?: string | null;
  TeamId?: number | null;
  TenKillsOrAssists?: number | null;
  TotalDamageDealt?: number | null;
  TotalDamageDealtToChampions?: number | null;
  TotalDamageTaken?: number | null;
  TotalHeal?: number | null;
  TotalMinionsKilled?: number | null;
  TotalPlayerScore?: number | null;
  TotalTimeCrowdControlDealt?: number | null;
  TotalUnitsHealed?: number | null;
  TripleKills?: number | null;
  TrueDamageDealt?: number | null;
  TrueDamageDealtToChampions?: number | null;
  TrueDamageTaken?: number | null;
  TurretKills?: number | null;
  UnrealKills?: number | null;
  Updated?: string | null;
  VisionWardsBoughtInGame?: number | null;
  WardsKilled?: number | null;
  WardsPlaced?: number | null;
}

export interface Match {
  GameId?: number;
  GameVersion?: string | null;
  MapName?: string | null;
  MatchBans?: MatchBan[];
  Number?: number;
  PlayerMatches?: PlayerMatch[];
  TeamMatches?: TeamMatch[];
  WinningTeamId?: number | null;
}

export interface BoxScore {
  Game?: Game;
  Matches?: Match[];
  PlayerGames?: PlayerGame[];
  TeamGames?: TeamGame[];
}

export interface Membership {
  Active?: boolean;
  EndDate?: string | null;
  MembershipId?: number;
  PlayerId?: number;
  PlayerName?: string | null;
  StartDate?: string | null;
  TeamArea?: string | null;
  TeamId?: number;
  TeamName?: string | null;
  Updated?: string | null;
}

export interface Player {
  BirthCity?: string | null;
  BirthCountry?: string | null;
  BirthDate?: string | null;
  CommonName?: string | null;
  FirstName?: string | null;
  Gender?: string | null;
  LastName?: string | null;
  MatchName?: string | null;
  Nationality?: string | null;
  PlayerId?: number;
  Position?: string | null;
  Updated?: string | null;
}

export interface Competition {
  AreaId?: number;
  AreaName?: string | null;
  CompetitionId?: number;
  Format?: string | null;
  Gender?: string | null;
  Name?: string | null;
  PlayerStatsCoverage?: boolean | null;
  Seasons?: Season[];
  Type?: string | null;
}

export interface Team {
  Active?: boolean;
  AreaId?: number | null;
  AreaName?: string | null;
  Email?: string | null;
  Facebook?: string | null;
  Founded?: number | null;
  Gender?: string | null;
  Instagram?: string | null;
  Key?: string | null;
  Name?: string | null;
  PrimaryColor?: string | null;
  QuaternaryColor?: string | null;
  SecondaryColor?: string | null;
  ShortName?: string | null;
  TeamId?: number;
  TertiaryColor?: string | null;
  Twitter?: string | null;
  Type?: string | null;
  Website?: string | null;
  YouTube?: string | null;
}

export interface TeamDetail {
  Active?: boolean;
  AreaId?: number | null;
  AreaName?: string | null;
  Email?: string | null;
  Facebook?: string | null;
  Founded?: number | null;
  Gender?: string | null;
  Instagram?: string | null;
  Key?: string | null;
  Name?: string | null;
  Players?: Player[];
  PrimaryColor?: string | null;
  QuaternaryColor?: string | null;
  SecondaryColor?: string | null;
  ShortName?: string | null;
  TeamId?: number;
  TertiaryColor?: string | null;
  Twitter?: string | null;
  Type?: string | null;
  Website?: string | null;
  YouTube?: string | null;
}

export interface CompetitionDetail {
  AreaId?: number;
  AreaName?: string | null;
  CompetitionId?: number;
  CurrentSeason?: Season;
  Format?: string | null;
  Games?: Game[];
  Gender?: string | null;
  Name?: string | null;
  PlayerStatsCoverage?: boolean | null;
  Seasons?: Season[];
  Teams?: TeamDetail[];
  Type?: string | null;
}

export interface SeasonTeam {
  Active?: boolean;
  Gender?: string | null;
  SeasonId?: number;
  SeasonTeamId?: number;
  Team?: Team;
  TeamId?: number;
  TeamName?: string | null;
  Type?: string | null;
}

export interface Standing {
  Games?: number;
  Group?: string | null;
  Losses?: number;
  Name?: string | null;
  Order?: number | null;
  Points?: number;
  RoundId?: number;
  ScoreAgainst?: number;
  ScoreDifference?: number;
  ScoreFor?: number;
  StandingId?: number;
  TeamId?: number;
  Wins?: number;
}

export interface Venue {
  Address?: string | null;
  Capacity?: number;
  City?: string | null;
  Country?: string | null;
  GeoLat?: number;
  GeoLong?: number;
  Name?: string | null;
  Nickname1?: string | null;
  Nickname2?: string | null;
  Open?: boolean;
  Opened?: number | null;
  VenueId?: number;
  Zip?: string | null;
}

const DEFAULT_BASE_URL = "https://azure-api.sportsdata.io/v3/lol/stats";
const API_KEY_HEADER = "Ocp-Apim-Subscription-Key";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 256;
/** Maximum accepted length of a single query value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;
/** Maximum accepted length of a header value. */
export const MAX_HEADER_VALUE_LENGTH = 4096;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Reject CRLF, NUL and other control characters inside a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (typeof value !== "string") {
    throw new Error("Invalid header value type");
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Validate a header name and reject prototype-polluting names. */
export function sanitizeHeaderName(name: string): string {
  if (isForbiddenKey(name) || !HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/**
 * Validate and percent-encode a path parameter.
 *
 * The value is always `encodeURIComponent`-encoded so `../`, `%2e%2e` and
 * encoded slashes can never escape the documented endpoint path. Values that
 * cannot be represented safely (control characters, absolute URLs, oversized
 * payloads) are rejected instead.
 */
export function sanitizePathParam(name: string, value: string | number): string {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new Error(`Invalid type for path parameter: ${name}`);
  }
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  let decoded = raw;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error(`Malformed percent-encoding in path parameter: ${name}`);
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("://") || /^[a-z][a-z0-9+.-]*:/i.test(decoded)) {
    throw new Error(`Absolute URL rejected in path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Validate a query parameter name/value pair. */
export function sanitizeQueryParam(name: string, value: string): void {
  if (isForbiddenKey(name)) {
    throw new Error(`Dangerous query parameter name rejected: ${name}`);
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in query parameter: ${name}`);
  }
}

/** Remove prototype-polluting keys from a parsed JSON payload. */
export function stripPrototypePollution(value: unknown, depth = 0): unknown {
  if (depth > 32) {
    throw new Error("Response payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => stripPrototypePollution(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      clean[key] = stripPrototypePollution(entry, depth + 1);
    }
    return clean;
  }
  return value;
}

/** Redact secrets from an error message before it is surfaced or logged. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let safe = message.replace(/([?&]key=)[^&\s"']*/gi, "$1[redacted]");
  safe = safe.replace(/(Ocp-Apim-Subscription-Key["':=\s]+)[^"',\s}]+/gi, "$1[redacted]");
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length > 0) {
      safe = safe.split(secret).join("[redacted]");
    }
  }
  return safe;
}

function normalizeBaseUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (parsed.hostname.length === 0) {
    throw new Error("Base URL must contain a host");
  }
  const pathname = parsed.pathname.endsWith("/") ? parsed.pathname.slice(0, -1) : parsed.pathname;
  return `${parsed.origin}${pathname}`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return stripPrototypePollution(JSON.parse(text));
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the LoL v3 Stats API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SUBSCRIPTION_KEY });
 * const teams = await client.teams();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly queryKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.apiKey = options.apiKey;
    this.queryKey = options.queryKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("Protocol-relative paths are not allowed (SSRF blocked)");
    }
    if (relative.includes("\\")) {
      throw new Error("Backslash paths are not allowed (SSRF blocked)");
    }
    let url: URL;
    try {
      url = new URL(`${base}${relative}`);
    } catch {
      throw new Error("Invalid request URL");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        sanitizeQueryParam(key, text);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Redacted description of this client, safe for logs. */
  describe(): string {
    const keyState = this.apiKey !== undefined && this.apiKey.length > 0 ? "header key set" : "no header key";
    const queryState = this.queryKey !== undefined && this.queryKey.length > 0 ? "query key set" : "no query key";
    return `OrchidClient(${this.baseUrl}, ${keyState}, ${queryState})`;
  }

  /** `GET /{format}/ActiveMemberships` - Memberships (Active). */
  async membershipsActive(params: FormatParams = {}, options: RequestOptions = {}): Promise<Membership[]> {
    return this.request("GET", "/{format}/ActiveMemberships", { format: params.format ?? "json" }, options);
  }

  /** `GET /{format}/Areas` - Areas (Countries). */
  async areasCountries(params: FormatParams = {}, options: RequestOptions = {}): Promise<Area[]> {
    return this.request("GET", "/{format}/Areas", { format: params.format ?? "json" }, options);
  }

  /** `GET /{format}/BoxScore/{gameid}` - Box Score. */
  async boxScore(params: GameIdParams, options: RequestOptions = {}): Promise<BoxScore[]> {
    return this.request("GET", "/{format}/BoxScore/{gameid}", { format: params.format ?? "json", gameid: params.gameid }, options);
  }

  /** `GET /{format}/BoxScores/{date}` - Box Scores by Date. */
  async boxScoresByDate(params: DateParams, options: RequestOptions = {}): Promise<BoxScore[]> {
    return this.request("GET", "/{format}/BoxScores/{date}", { format: params.format ?? "json", date: params.date }, options);
  }

  /** `GET /{format}/Champions` - Champions. */
  async champions(params: FormatParams = {}, options: RequestOptions = {}): Promise<Champion[]> {
    return this.request("GET", "/{format}/Champions", { format: params.format ?? "json" }, options);
  }

  /** `GET /{format}/CompetitionDetails/{competitionid}` - Competition Fixtures (League Details). */
  async competitionFixturesLeagueDetails(params: CompetitionIdParams, options: RequestOptions = {}): Promise<CompetitionDetail> {
    return this.request(
      "GET",
      "/{format}/CompetitionDetails/{competitionid}",
      { format: params.format ?? "json", competitionid: params.competitionid },
      options
    );
  }

  /** `GET /{format}/Competitions` - Competitions (Leagues). */
  async competitionsLeagues(params: FormatParams = {}, options: RequestOptions = {}): Promise<Competition[]> {
    return this.request("GET", "/{format}/Competitions", { format: params.format ?? "json" }, options);
  }

  /** `GET /{format}/GamesByDate/{date}` - Games by Date. */
  async gamesByDate(params: DateParams, options: RequestOptions = {}): Promise<Game[]> {
    return this.request("GET", "/{format}/GamesByDate/{date}", { format: params.format ?? "json", date: params.date }, options);
  }

  /** `GET /{format}/HistoricalMemberships` - Memberships (Historical). */
  async membershipsHistorical(params: FormatParams = {}, options: RequestOptions = {}): Promise<Membership[]> {
    return this.request("GET", "/{format}/HistoricalMemberships", { format: params.format ?? "json" }, options);
  }

  /** `GET /{format}/HistoricalMembershipsByTeam/{teamid}` - Memberships by Team (Historical). */
  async membershipsByTeamHistorical(params: TeamIdParams, options: RequestOptions = {}): Promise<Membership[]> {
    return this.request(
      "GET",
      "/{format}/HistoricalMembershipsByTeam/{teamid}",
      { format: params.format ?? "json", teamid: params.teamid },
      options
    );
  }

  /** `GET /{format}/Items` - Items. */
  async items(params: FormatParams = {}, options: RequestOptions = {}): Promise<Item[]> {
    return this.request("GET", "/{format}/Items", { format: params.format ?? "json" }, options);
  }

  /** `GET /{format}/MembershipsByTeam/{teamid}` - Memberships by Team (Active). */
  async membershipsByTeamActive(params: TeamIdParams, options: RequestOptions = {}): Promise<Membership[]> {
    return this.request(
      "GET",
      "/{format}/MembershipsByTeam/{teamid}",
      { format: params.format ?? "json", teamid: params.teamid },
      options
    );
  }

  /** `GET /{format}/Player/{playerid}` - Player. */
  async player(params: PlayerIdParams, options: RequestOptions = {}): Promise<Player> {
    return this.request("GET", "/{format}/Player/{playerid}", { format: params.format ?? "json", playerid: params.playerid }, options);
  }

  /** `GET /{format}/Players` - Players. */
  async players(params: FormatParams = {}, options: RequestOptions = {}): Promise<Player[]> {
    return this.request("GET", "/{format}/Players", { format: params.format ?? "json" }, options);
  }

  /** `GET /{format}/PlayersByTeam/{teamid}` - Players by Team. */
  async playersByTeam(params: TeamIdParams, options: RequestOptions = {}): Promise<Player[]> {
    return this.request("GET", "/{format}/PlayersByTeam/{teamid}", { format: params.format ?? "json", teamid: params.teamid }, options);
  }

  /** `GET /{format}/Schedule/{roundid}` - Schedule. */
  async schedule(params: RoundIdParams, options: RequestOptions = {}): Promise<Game[]> {
    return this.request("GET", "/{format}/Schedule/{roundid}", { format: params.format ?? "json", roundid: params.roundid }, options);
  }

  /** `GET /{format}/SeasonTeams/{seasonid}` - Season Teams. */
  async seasonTeams(params: SeasonIdParams, options: RequestOptions = {}): Promise<SeasonTeam[]> {
    return this.request("GET", "/{format}/SeasonTeams/{seasonid}", { format: params.format ?? "json", seasonid: params.seasonid }, options);
  }

  /** `GET /{format}/Spells` - Spells. */
  async spells(params: FormatParams = {}, options: RequestOptions = {}): Promise<Spell[]> {
    return this.request("GET", "/{format}/Spells", { format: params.format ?? "json" }, options);
  }

  /** `GET /{format}/Standings/{roundid}` - Standings. */
  async standings(params: RoundIdParams, options: RequestOptions = {}): Promise<Standing[]> {
    return this.request("GET", "/{format}/Standings/{roundid}", { format: params.format ?? "json", roundid: params.roundid }, options);
  }

  /** `GET /{format}/Teams` - Teams. */
  async teams(params: FormatParams = {}, options: RequestOptions = {}): Promise<Team[]> {
    return this.request("GET", "/{format}/Teams", { format: params.format ?? "json" }, options);
  }

  /** `GET /{format}/Venues` - Venues. */
  async venues(params: FormatParams = {}, options: RequestOptions = {}): Promise<Venue[]> {
    return this.request("GET", "/{format}/Venues", { format: params.format ?? "json" }, options);
  }

  private resolvePath(path: string, params: Record<string, string | number | undefined>): string {
    return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      if (!Object.prototype.hasOwnProperty.call(params, name)) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return sanitizePathParam(name, value);
    });
  }

  private safeMessage(message: string): string {
    return redactSecrets(message, [this.apiKey, this.queryKey]);
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined && this.apiKey.length > 0) {
      headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string | number | undefined>,
    options: RequestOptions
  ): Promise<T> {
    const resolved = this.resolvePath(path, pathParams);
    const url = this.buildUrl(resolved, { key: this.queryKey });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders();
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.safeMessage(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          const message = this.safeMessage(error.message);
          if (message !== error.message) {
            const redacted = new Error(message);
            redacted.name = error.name;
            throw redacted;
          }
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.safeMessage(lastError.message));
    }
    throw new Error(this.safeMessage(`Request failed: ${method} ${path}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Convenience helper: true when the caller signal is already aborted. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

/** Convenience factory mirroring `new OrchidClient(options)` with abort pre-check. */
export function assertNotAborted(signal: AbortSignal | undefined): void {
  if (isAborted(signal)) {
    throw new Error("Request aborted");
  }
}
