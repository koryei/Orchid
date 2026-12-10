/**
 * Zero-dependency TypeScript SDK for the SpaceTraders API
 * (`apisguru-apis-spacetraders.io-2.0.0-openapi`, OpenAPI 3.0.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const P = {
  factions: "/factions",
  faction: "/factions/{factionSymbol}",
  agent: "/my/agent",
  contracts: "/my/contracts",
  contract: "/my/contracts/{contractId}",
  ships: "/my/ships",
  ship: "/my/ships/{shipSymbol}",
  systems: "/systems",
  system: "/systems/{systemSymbol}",
  waypoints: "/systems/{systemSymbol}/waypoints",
  waypoint: "/systems/{systemSymbol}/waypoints/{waypointSymbol}",
} as const;

/** 100% of the operations defined in the SpaceTraders OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: P.factions, operationId: "get-factions" },
  { method: "GET", path: P.faction, operationId: "get-faction" },
  { method: "GET", path: P.agent, operationId: "get-my-agent" },
  { method: "GET", path: P.contracts, operationId: "get-contracts" },
  { method: "GET", path: P.contract, operationId: "get-contract" },
  { method: "POST", path: `${P.contract}/accept`, operationId: "accept-contract" },
  { method: "POST", path: `${P.contract}/deliver`, operationId: "deliver-contract" },
  { method: "POST", path: `${P.contract}/fulfill`, operationId: "fulfill-contract" },
  { method: "GET", path: P.ships, operationId: "get-my-ships" },
  { method: "POST", path: P.ships, operationId: "purchase-ship" },
  { method: "GET", path: P.ship, operationId: "get-my-ship" },
  { method: "GET", path: `${P.ship}/cargo`, operationId: "get-my-ship-cargo" },
  { method: "POST", path: `${P.ship}/chart`, operationId: "create-chart" },
  { method: "GET", path: `${P.ship}/cooldown`, operationId: "get-ship-cooldown" },
  { method: "POST", path: `${P.ship}/dock`, operationId: "dock-ship" },
  { method: "POST", path: `${P.ship}/extract`, operationId: "extract-resources" },
  { method: "POST", path: `${P.ship}/jettison`, operationId: "jettison" },
  { method: "POST", path: `${P.ship}/jump`, operationId: "jump-ship" },
  { method: "GET", path: `${P.ship}/nav`, operationId: "get-ship-nav" },
  { method: "PATCH", path: `${P.ship}/nav`, operationId: "patch-ship-nav" },
  { method: "POST", path: `${P.ship}/navigate`, operationId: "navigate-ship" },
  { method: "POST", path: `${P.ship}/orbit`, operationId: "orbit-ship" },
  { method: "POST", path: `${P.ship}/purchase`, operationId: "purchase-cargo" },
  { method: "POST", path: `${P.ship}/refine`, operationId: "ship-refine" },
  { method: "POST", path: `${P.ship}/refuel`, operationId: "refuel-ship" },
  { method: "POST", path: `${P.ship}/scan/ships`, operationId: "create-ship-ship-scan" },
  { method: "POST", path: `${P.ship}/scan/systems`, operationId: "create-ship-system-scan" },
  { method: "POST", path: `${P.ship}/scan/waypoints`, operationId: "create-ship-waypoint-scan" },
  { method: "POST", path: `${P.ship}/sell`, operationId: "sell-cargo" },
  { method: "POST", path: `${P.ship}/survey`, operationId: "create-survey" },
  { method: "POST", path: `${P.ship}/transfer`, operationId: "transfer-cargo" },
  { method: "POST", path: `${P.ship}/warp`, operationId: "warp-ship" },
  { method: "POST", path: "/register", operationId: "register" },
  { method: "GET", path: P.systems, operationId: "get-systems" },
  { method: "GET", path: P.system, operationId: "get-system" },
  { method: "GET", path: P.waypoints, operationId: "get-system-waypoints" },
  { method: "GET", path: P.waypoint, operationId: "get-waypoint" },
  { method: "GET", path: `${P.waypoint}/jump-gate`, operationId: "get-jump-gate" },
  { method: "GET", path: `${P.waypoint}/market`, operationId: "get-market" },
  { method: "GET", path: `${P.waypoint}/shipyard`, operationId: "get-shipyard" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Pagination metadata returned by list endpoints. */
export interface Meta {
  readonly total: number;
  readonly page: number;
  readonly limit: number;
}

/** A page of resources plus pagination metadata. */
export interface Page<T> {
  readonly data: readonly T[];
  readonly meta: Meta;
}

/** Single-resource envelope. */
export interface Envelope<T> {
  readonly data: T;
}

/** An agent account. */
export interface Agent {
  readonly accountId: string;
  readonly symbol: string;
  readonly headquarters: string;
  readonly credits: number;
}

/** A faction of the universe. */
export interface Faction {
  readonly symbol: string;
  readonly name: string;
  readonly description: string;
  readonly headquarters: string;
  readonly traits: readonly { readonly symbol: string; readonly name: string; readonly description: string }[];
}

/** A contract handed to an agent. */
export interface Contract {
  readonly id: string;
  readonly factionSymbol: string;
  readonly type: string;
  readonly accepted: boolean;
  readonly fulfilled: boolean;
  readonly expiration: string;
  readonly terms: {
    readonly deadline: string;
    readonly payment: { readonly onAccepted: number; readonly onFulfilled: number };
    readonly deliver?: readonly {
      readonly tradeSymbol: string;
      readonly destinationSymbol: string;
      readonly unitsRequired: number;
      readonly unitsFulfilled: number;
    }[];
  };
}

/** Ship navigation state. */
export interface Nav {
  readonly systemSymbol: string;
  readonly waypointSymbol: string;
  readonly status: string;
  readonly flightMode: string;
  readonly route: {
    readonly destination: { readonly symbol: string; readonly type: string; readonly systemSymbol: string; readonly x: number; readonly y: number };
    readonly departure: { readonly symbol: string; readonly type: string; readonly systemSymbol: string; readonly x: number; readonly y: number };
    readonly departureTime: string;
    readonly arrival: string;
  };
}

/** Ship cargo hold. */
export interface Cargo {
  readonly capacity: number;
  readonly units: number;
  readonly inventory: readonly {
    readonly symbol: string;
    readonly name: string;
    readonly description: string;
    readonly units: number;
  }[];
}

/** Reactor cooldown state. */
export interface Cooldown {
  readonly shipSymbol: string;
  readonly totalSeconds: number;
  readonly remainingSeconds: number;
  readonly expiration: string;
}

/** A ship owned by an agent. */
export interface Ship {
  readonly symbol: string;
  readonly registration: { readonly name: string; readonly factionSymbol: string; readonly role: string };
  readonly nav: Nav;
  readonly crew: { readonly current: number; readonly required: number; readonly capacity: number };
  readonly frame: { readonly symbol: string; readonly name: string; readonly description: string };
  readonly reactor: { readonly symbol: string; readonly name: string; readonly description: string };
  readonly engine: { readonly symbol: string; readonly name: string; readonly description: string };
  readonly modules: readonly { readonly symbol: string; readonly name: string }[];
  readonly mounts: readonly { readonly symbol: string; readonly name: string }[];
  readonly cargo: Cargo;
  readonly fuel: { readonly current: number; readonly capacity: number };
}

/** A star system. */
export interface System {
  readonly symbol: string;
  readonly sectorSymbol: string;
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly waypoints: readonly { readonly symbol: string; readonly type: string; readonly x: number; readonly y: number }[];
  readonly factions: readonly { readonly symbol: string }[];
}

/** A waypoint inside a system. */
export interface Waypoint {
  readonly symbol: string;
  readonly type: string;
  readonly systemSymbol: string;
  readonly x: number;
  readonly y: number;
  readonly orbitals: readonly { readonly symbol: string }[];
  readonly traits: readonly { readonly symbol: string; readonly name: string; readonly description: string }[];
}

/** A market waypoint payload. */
export interface Market {
  readonly symbol: string;
  readonly exports: readonly { readonly symbol: string; readonly name: string; readonly description: string }[];
  readonly imports: readonly { readonly symbol: string; readonly name: string; readonly description: string }[];
  readonly exchange: readonly { readonly symbol: string; readonly name: string; readonly description: string }[];
  readonly tradeGoods?: readonly {
    readonly symbol: string;
    readonly tradeVolume: number;
    readonly supply: string;
    readonly purchasePrice: number;
    readonly sellPrice: number;
  }[];
  readonly transactions?: readonly Transaction[];
}

/** A market or shipyard transaction. */
export interface Transaction {
  readonly waypointSymbol: string;
  readonly shipSymbol: string;
  readonly tradeSymbol: string;
  readonly type: string;
  readonly units: number;
  readonly pricePerUnit: number;
  readonly totalPrice: number;
  readonly timestamp: string;
}

/** A shipyard waypoint payload. */
export interface Shipyard {
  readonly symbol: string;
  readonly shipTypes: readonly { readonly type: string }[];
  readonly ships?: readonly { readonly name: string; readonly description: string; readonly purchasePrice: number; readonly type: string }[];
  readonly transactions?: readonly {
    readonly waypointSymbol: string;
    readonly shipSymbol: string;
    readonly price: number;
    readonly agentSymbol: string;
    readonly timestamp: string;
  }[];
}

/** A resource survey. */
export interface Survey {
  readonly signature: string;
  readonly symbol: string;
  readonly deposits: readonly { readonly symbol: string }[];
  readonly expiration: string;
  readonly size: string;
}

/** Jump gate details. */
export interface JumpGate {
  readonly jumpRange: number;
  readonly factionSymbol?: string;
  readonly connectedSystems: readonly {
    readonly symbol: string;
    readonly sectorSymbol: string;
    readonly type: string;
    readonly x: number;
    readonly y: number;
    readonly distance: number;
    readonly factionSymbol?: string;
  }[];
}

/** Result of registering a new agent. */
export interface RegisterResult {
  readonly token: string;
  readonly agent: Agent;
  readonly faction: Faction;
  readonly contract: Contract;
  readonly ship: Ship;
}

/** Flight modes accepted by `PATCH /my/ships/{shipSymbol}/nav`. */
export type FlightMode = "DRIFT" | "STEALTH" | "CRUISE" | "BURN";

/** Parameters accepted by {@link OrchidClient.getFactions} and other list endpoints. */
export interface PageParams {
  page?: number;
  limit?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Agent bearer token sent in the `Authorization` header. */
  token?: string;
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://api.spacetraders.io/v2";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function fillPath(template: string, params: Record<string, string> | undefined): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = params ? params[key] : undefined;
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Internal shape of one request. */
interface Call {
  readonly path?: Record<string, string>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the SpaceTraders API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AGENT_TOKEN });
 * const { data } = await client.getMyAgent();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /factions` — list all discovered factions. */
  getFactions(params: PageParams = {}, options: RequestOptions = {}): Promise<Page<Faction>> {
    return this.request("GET", P.factions, { query: { ...params }, ...options });
  }

  /** `GET /factions/{factionSymbol}` — view the details of a faction. */
  getFaction(factionSymbol: string, options: RequestOptions = {}): Promise<Envelope<Faction>> {
    return this.request("GET", P.faction, { path: { factionSymbol }, ...options });
  }

  /** `GET /my/agent` — fetch your agent's details. */
  getMyAgent(options: RequestOptions = {}): Promise<Envelope<Agent>> {
    return this.request("GET", P.agent, options);
  }

  /** `GET /my/contracts` — list all of your contracts. */
  getContracts(params: PageParams = {}, options: RequestOptions = {}): Promise<Page<Contract>> {
    return this.request("GET", P.contracts, { query: { ...params }, ...options });
  }

  /** `GET /my/contracts/{contractId}` — get the details of a contract. */
  getContract(contractId: string, options: RequestOptions = {}): Promise<Envelope<Contract>> {
    return this.request("GET", P.contract, { path: { contractId }, ...options });
  }

  /** `POST /my/contracts/{contractId}/accept` — accept a contract. */
  acceptContract(contractId: string, options: RequestOptions = {}): Promise<Envelope<{ contract: Contract; agent: Agent }>> {
    return this.request("POST", `${P.contract}/accept`, { path: { contractId }, ...options });
  }

  /** `POST /my/contracts/{contractId}/deliver` — deliver cargo on a contract. */
  deliverContract(
    contractId: string,
    body: { shipSymbol: string; tradeSymbol: string; units: number },
    options: RequestOptions = {}
  ): Promise<Envelope<{ contract: Contract; cargo: Cargo }>> {
    return this.request("POST", `${P.contract}/deliver`, { path: { contractId }, body, ...options });
  }

  /** `POST /my/contracts/{contractId}/fulfill` — fulfill a contract. */
  fulfillContract(contractId: string, options: RequestOptions = {}): Promise<Envelope<{ contract: Contract; agent: Agent }>> {
    return this.request("POST", `${P.contract}/fulfill`, { path: { contractId }, ...options });
  }

  /** `GET /my/ships` — retrieve all of your ships. */
  getMyShips(params: PageParams = {}, options: RequestOptions = {}): Promise<Page<Ship>> {
    return this.request("GET", P.ships, { query: { ...params }, ...options });
  }

  /** `POST /my/ships` — purchase a ship at a shipyard waypoint. */
  purchaseShip(
    body: { shipType: string; waypointSymbol: string },
    options: RequestOptions = {}
  ): Promise<Envelope<{ ship: Ship; agent: Agent; transaction: Transaction }>> {
    return this.request("POST", P.ships, { body, ...options });
  }

  /** `GET /my/ships/{shipSymbol}` — retrieve the details of your ship. */
  getMyShip(shipSymbol: string, options: RequestOptions = {}): Promise<Envelope<Ship>> {
    return this.request("GET", P.ship, { path: { shipSymbol }, ...options });
  }

  /** `GET /my/ships/{shipSymbol}/cargo` — retrieve the cargo of your ship. */
  getMyShipCargo(shipSymbol: string, options: RequestOptions = {}): Promise<Envelope<Cargo>> {
    return this.request("GET", `${P.ship}/cargo`, { path: { shipSymbol }, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/chart` — chart the current waypoint. */
  createChart(
    shipSymbol: string,
    options: RequestOptions = {}
  ): Promise<Envelope<{ chart: { waypointSymbol: string; submittedBy: string; submittedOn: string }; waypoint: Waypoint }>> {
    return this.request("POST", `${P.ship}/chart`, { path: { shipSymbol }, ...options });
  }

  /** `GET /my/ships/{shipSymbol}/cooldown` — retrieve the ship's reactor cooldown. */
  getShipCooldown(shipSymbol: string, options: RequestOptions = {}): Promise<Envelope<Cooldown>> {
    return this.request("GET", `${P.ship}/cooldown`, { path: { shipSymbol }, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/dock` — dock your ship at its current location. */
  dockShip(shipSymbol: string, options: RequestOptions = {}): Promise<Envelope<{ nav: Nav }>> {
    return this.request("POST", `${P.ship}/dock`, { path: { shipSymbol }, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/extract` — extract resources into your ship. */
  extractResources(
    shipSymbol: string,
    body: { survey?: Survey } = {},
    options: RequestOptions = {}
  ): Promise<Envelope<{ extraction: { shipSymbol: string; yield: { symbol: string; units: number } }; cooldown: Cooldown; cargo: Cargo }>> {
    return this.request("POST", `${P.ship}/extract`, { path: { shipSymbol }, body, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/jettison` — jettison cargo from the hold. */
  jettison(shipSymbol: string, body: { symbol: string; units: number }, options: RequestOptions = {}): Promise<Envelope<{ cargo: Cargo }>> {
    return this.request("POST", `${P.ship}/jettison`, { path: { shipSymbol }, body, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/jump` — jump instantly to a target system. */
  jumpShip(shipSymbol: string, body: { systemSymbol: string }, options: RequestOptions = {}): Promise<Envelope<{ nav: Nav; cooldown: Cooldown }>> {
    return this.request("POST", `${P.ship}/jump`, { path: { shipSymbol }, body, ...options });
  }

  /** `GET /my/ships/{shipSymbol}/nav` — get the nav status of a ship. */
  getShipNav(shipSymbol: string, options: RequestOptions = {}): Promise<Envelope<Nav>> {
    return this.request("GET", `${P.ship}/nav`, { path: { shipSymbol }, ...options });
  }

  /** `PATCH /my/ships/{shipSymbol}/nav` — update nav data such as flight mode. */
  patchShipNav(shipSymbol: string, body: { flightMode?: FlightMode }, options: RequestOptions = {}): Promise<Envelope<Nav>> {
    return this.request("PATCH", `${P.ship}/nav`, { path: { shipSymbol }, body, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/navigate` — navigate to a waypoint in-system. */
  navigateShip(
    shipSymbol: string,
    body: { waypointSymbol: string },
    options: RequestOptions = {}
  ): Promise<Envelope<{ nav: Nav; fuel: { current: number; capacity: number } }>> {
    return this.request("POST", `${P.ship}/navigate`, { path: { shipSymbol }, body, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/orbit` — move your ship into orbit. */
  orbitShip(shipSymbol: string, options: RequestOptions = {}): Promise<Envelope<{ nav: Nav }>> {
    return this.request("POST", `${P.ship}/orbit`, { path: { shipSymbol }, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/purchase` — purchase cargo. */
  purchaseCargo(
    shipSymbol: string,
    body: { symbol: string; units: number },
    options: RequestOptions = {}
  ): Promise<Envelope<{ agent: Agent; cargo: Cargo; transaction: Transaction }>> {
    return this.request("POST", `${P.ship}/purchase`, { path: { shipSymbol }, body, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/refine` — refine raw materials on your ship. */
  shipRefine(
    shipSymbol: string,
    body: { produce: string },
    options: RequestOptions = {}
  ): Promise<Envelope<{ cargo: Cargo; cooldown: Cooldown; produced: readonly { tradeSymbol: string; units: number }[]; consumed: readonly { tradeSymbol: string; units: number }[] }>> {
    return this.request("POST", `${P.ship}/refine`, { path: { shipSymbol }, body, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/refuel` — refuel your ship from the local market. */
  refuelShip(shipSymbol: string, options: RequestOptions = {}): Promise<Envelope<{ agent: Agent; fuel: { current: number; capacity: number } }>> {
    return this.request("POST", `${P.ship}/refuel`, { path: { shipSymbol }, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/scan/ships` — scan for nearby ships. */
  createShipShipScan(
    shipSymbol: string,
    options: RequestOptions = {}
  ): Promise<Envelope<{ cooldown: Cooldown; ships: readonly { symbol: string; nav: Nav; registration: { name: string; factionSymbol: string; role: string } }[] }>> {
    return this.request("POST", `${P.ship}/scan/ships`, { path: { shipSymbol }, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/scan/systems` — scan for nearby systems. */
  createShipSystemScan(
    shipSymbol: string,
    options: RequestOptions = {}
  ): Promise<Envelope<{ cooldown: Cooldown; systems: readonly { symbol: string; sectorSymbol: string; type: string; x: number; y: number; distance: number }[] }>> {
    return this.request("POST", `${P.ship}/scan/systems`, { path: { shipSymbol }, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/scan/waypoints` — scan for nearby waypoints. */
  createShipWaypointScan(shipSymbol: string, options: RequestOptions = {}): Promise<Envelope<{ cooldown: Cooldown; waypoints: readonly Waypoint[] }>> {
    return this.request("POST", `${P.ship}/scan/waypoints`, { path: { shipSymbol }, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/sell` — sell cargo. */
  sellCargo(
    shipSymbol: string,
    body: { symbol: string; units: number },
    options: RequestOptions = {}
  ): Promise<Envelope<{ agent: Agent; cargo: Cargo; transaction: Transaction }>> {
    return this.request("POST", `${P.ship}/sell`, { path: { shipSymbol }, body, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/survey` — survey the current waypoint. */
  createSurvey(shipSymbol: string, options: RequestOptions = {}): Promise<Envelope<{ cooldown: Cooldown; surveys: readonly Survey[] }>> {
    return this.request("POST", `${P.ship}/survey`, { path: { shipSymbol }, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/transfer` — transfer cargo between ships. */
  transferCargo(
    shipSymbol: string,
    body: { shipSymbol: string; tradeSymbol: string; units: number },
    options: RequestOptions = {}
  ): Promise<Envelope<{ cargo: Cargo }>> {
    return this.request("POST", `${P.ship}/transfer`, { path: { shipSymbol }, body, ...options });
  }

  /** `POST /my/ships/{shipSymbol}/warp` — warp to a destination in another system. */
  warpShip(
    shipSymbol: string,
    body: { waypointSymbol: string },
    options: RequestOptions = {}
  ): Promise<Envelope<{ nav: Nav; fuel: { current: number; capacity: number } }>> {
    return this.request("POST", `${P.ship}/warp`, { path: { shipSymbol }, body, ...options });
  }

  /** `POST /register` — create a new agent. */
  register(
    body: { symbol: string; faction: "COSMIC" | "VOID" | "GALACTIC" | "QUANTUM" | "DOMINION" },
    options: RequestOptions = {}
  ): Promise<Envelope<RegisterResult>> {
    return this.request("POST", "/register", { body, ...options });
  }

  /** `GET /systems` — return a list of all systems. */
  getSystems(params: PageParams = {}, options: RequestOptions = {}): Promise<Page<System>> {
    return this.request("GET", P.systems, { query: { ...params }, ...options });
  }

  /** `GET /systems/{systemSymbol}` — get the details of a system. */
  getSystem(systemSymbol: string, options: RequestOptions = {}): Promise<Envelope<System>> {
    return this.request("GET", P.system, { path: { systemSymbol }, ...options });
  }

  /** `GET /systems/{systemSymbol}/waypoints` — fetch all waypoints of a system. */
  getSystemWaypoints(systemSymbol: string, params: PageParams = {}, options: RequestOptions = {}): Promise<Page<Waypoint>> {
    return this.request("GET", P.waypoints, { path: { systemSymbol }, query: { ...params }, ...options });
  }

  /** `GET /systems/{systemSymbol}/waypoints/{waypointSymbol}` — view a waypoint. */
  getWaypoint(systemSymbol: string, waypointSymbol: string, options: RequestOptions = {}): Promise<Envelope<Waypoint>> {
    return this.request("GET", P.waypoint, { path: { systemSymbol, waypointSymbol }, ...options });
  }

  /** `GET /systems/{systemSymbol}/waypoints/{waypointSymbol}/jump-gate` — jump gate details. */
  getJumpGate(systemSymbol: string, waypointSymbol: string, options: RequestOptions = {}): Promise<Envelope<JumpGate>> {
    return this.request("GET", `${P.waypoint}/jump-gate`, { path: { systemSymbol, waypointSymbol }, ...options });
  }

  /** `GET /systems/{systemSymbol}/waypoints/{waypointSymbol}/market` — market data. */
  getMarket(systemSymbol: string, waypointSymbol: string, options: RequestOptions = {}): Promise<Envelope<Market>> {
    return this.request("GET", `${P.waypoint}/market`, { path: { systemSymbol, waypointSymbol }, ...options });
  }

  /** `GET /systems/{systemSymbol}/waypoints/{waypointSymbol}/shipyard` — shipyard data. */
  getShipyard(systemSymbol: string, waypointSymbol: string, options: RequestOptions = {}): Promise<Envelope<Shipyard>> {
    return this.request("GET", `${P.waypoint}/shipyard`, { path: { systemSymbol, waypointSymbol }, ...options });
  }

  private async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
    const path = fillPath(template, call.path);
    const url = this.buildUrl(path, call.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined && this.token !== "") {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (call.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(call.body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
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
