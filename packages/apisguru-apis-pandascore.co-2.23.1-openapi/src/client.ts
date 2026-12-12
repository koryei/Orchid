/**
 * Zero-dependency TypeScript SDK for the PandaScore REST API
 * (`apisguru-apis-pandascore.co-2.23.1-openapi`).
 *
 * Every operation is described once in the shared endpoint table and dispatched
 * by operation id through one generic request function.
 */
import {
  buildUrl as buildRequestUrl,
  resolveTransport,
  sendRequest,
  type ClientOptions,
  type RequestOptions,
  type TransportConfig,
} from "@factory/core/kits/apisguru-apis-pandascore.co-2.23.1-openapi/http";
import {
  ENDPOINT_ROWS,
  SDK_ENDPOINTS,
  type EndpointSpec,
} from "@factory/core/kits/apisguru-apis-pandascore.co-2.23.1-openapi/endpoints";
import {
  incidentsQuery,
  listQuery,
  type IncidentsParams,
  type ListParams,
  type PageParams,
  type QueryMap,
} from "@factory/core/kits/apisguru-apis-pandascore.co-2.23.1-openapi/query";

export { ApiError } from "@factory/core/kits/apisguru-apis-pandascore.co-2.23.1-openapi/http";
export type {
  ClientOptions,
  FetchLike,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-pandascore.co-2.23.1-openapi/http";
export type {
  DeepObjectValue,
  IncidentsParams,
  ListParams,
  PageParams,
  QueryValue,
} from "@factory/core/kits/apisguru-apis-pandascore.co-2.23.1-openapi/query";
export type { EndpointSpec };
export { ENDPOINT_ROWS, SDK_ENDPOINTS };

const DEFAULT_BASE_URL = "https://api.pandascore.co";

/** Operation id to endpoint lookup, built once from the table. */
const ENDPOINTS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Query map of one flat input object: page, sort, deep objects and incident filters. */
function inputQuery(input: Record<string, unknown>): QueryMap {
  return {
    ...listQuery(input as ListParams),
    ...incidentsQuery(input as IncidentsParams),
  };
}

/**
 * Typed client for the PandaScore REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.PANDASCORE_TOKEN });
 * const leagues = await client.getLeagues({ page: 1 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly transport: TransportConfig;

  constructor(options: ClientOptions = {}) {
    this.transport = resolveTransport(options, DEFAULT_BASE_URL);
    this.baseUrl = this.transport.baseUrl;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryMap): URL {
    return buildRequestUrl(this.baseUrl, path, query);
  }

  /** Dispatches any OpenAPI operation by its operation id. */
  async call(
    operationId: string,
    input: object = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    const endpoint = ENDPOINTS_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const flat = input as Record<string, unknown>;
    const pathParams: Record<string, string | number | boolean | undefined> = {};
    for (const name of pathParamNames(endpoint.path)) {
      const value = flat[name];
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        pathParams[name] = value;
      }
    }
    const query = inputQuery(flat);
    return sendRequest(this.transport, endpoint.method, endpoint.path, query, options, pathParams);
  }

  /** `GET /additions` — latest additions (unchanged objects only). */
  getAdditions(params: IncidentsParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_additions", params, options);
  }

  /** `GET /changes` — latest updates. */
  getChanges(params: IncidentsParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_changes", params, options);
  }

  /** `GET /deletions` — latest deleted documents. */
  getDeletions(params: IncidentsParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_deletions", params, options);
  }

  /** `GET /incidents` — latest updates and additions. */
  getIncidents(params: IncidentsParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_incidents", params, options);
  }

  /** `GET /leagues` — list leagues. */
  getLeagues(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_leagues", params, options);
  }

  /** `GET /lives` — currently running live matches. */
  getLives(params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_lives", params, options);
  }

  /** `GET /matches/{match_id_or_slug}` — get a match by ID or slug. */
  getMatch(matchIdOrSlug: string | number, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_matches_matchIdOrSlug", { match_id_or_slug: matchIdOrSlug }, options);
  }

  /** `GET /players` — list players. */
  getPlayers(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_players", params, options);
  }

  /** `GET /series` — list series. */
  getSeries(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_series", params, options);
  }

  /** `GET /teams` — list teams. */
  getTeams(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_teams", params, options);
  }

  /** `GET /teams/{team_id_or_slug}` — get a team by ID or slug. */
  getTeam(teamIdOrSlug: string | number, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_teams_teamIdOrSlug", { team_id_or_slug: teamIdOrSlug }, options);
  }

  /** `GET /tournaments` — list tournaments. */
  getTournaments(params: ListParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_tournaments", params, options);
  }

  /** `GET /tournaments/{tournament_id_or_slug}/brackets` — brackets of a tournament. */
  getTournamentBrackets(
    tournamentIdOrSlug: string | number,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.call(
      "get_tournaments_tournamentIdOrSlug_brackets",
      { tournament_id_or_slug: tournamentIdOrSlug, ...params },
      options
    );
  }

  /** `GET /videogames` — list videogames. */
  getVideogames(params: PageParams = {}, options: RequestOptions = {}): Promise<unknown> {
    return this.call("get_videogames", params, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
