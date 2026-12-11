/**
 * Zero-dependency TypeScript SDK for the SpaceTraders API
 * (`apisguru-apis-spacetraders.io-2.0.0-openapi`, OpenAPI 3.0.0).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation comes from the compact route table in `./endpoints`: the
 * typed method surface is declared once as an interface (erased at build
 * time) and bound from the table at runtime, which keeps the bundle tiny.
 *
 * Hostile input handling lives in `./security`: origin overrides, path
 * traversal, prototype pollution, CRLF injection and oversized payloads are
 * rejected before a request leaves the process, and error messages never
 * carry the bearer token.
 */
import { ROUTES, SDK_ENDPOINTS, splitRow } from "./endpoints";
import {
  assertHeaderValue,
  assertSafePath,
  redact,
  safeEntries,
  sanitizeJson,
  sanitizePathParam,
} from "./security";

export { SDK_ENDPOINTS } from "./endpoints";
export type { EndpointSpec } from "./endpoints";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Pagination metadata returned by list endpoints. */
export interface Meta {
  total: number;
  page: number;
  limit: number;
}

/** A page of resources plus pagination metadata. */
export interface Page<T> {
  data: T[];
  meta: Meta;
}

/** Single-resource envelope. */
export interface Envelope<T> {
  data: T;
}

/** An agent account. */
export interface Agent {
  accountId: string;
  symbol: string;
  headquarters: string;
  credits: number;
}

/** A faction of the universe. */
export interface Faction {
  symbol: string;
  name: string;
  description: string;
  headquarters: string;
  traits: { symbol: string; name: string; description: string }[];
}

/** A contract handed to an agent. */
export interface Contract {
  id: string;
  factionSymbol: string;
  type: string;
  accepted: boolean;
  fulfilled: boolean;
  expiration: string;
  terms: {
    deadline: string;
    payment: { onAccepted: number; onFulfilled: number };
    deliver?: { tradeSymbol: string; destinationSymbol: string; unitsRequired: number; unitsFulfilled: number }[];
  };
}

/** A waypoint reference inside a nav route. */
export interface WaypointRef {
  symbol: string;
  type: string;
  systemSymbol: string;
  x: number;
  y: number;
}

/** Ship navigation state. */
export interface Nav {
  systemSymbol: string;
  waypointSymbol: string;
  status: string;
  flightMode: string;
  route: { destination: WaypointRef; departure: WaypointRef; departureTime: string; arrival: string };
}

/** Ship cargo hold. */
export interface Cargo {
  capacity: number;
  units: number;
  inventory: { symbol: string; name: string; description: string; units: number }[];
}

/** Reactor cooldown state. */
export interface Cooldown {
  shipSymbol: string;
  totalSeconds: number;
  remainingSeconds: number;
  expiration: string;
}

/** Fuel tank state. */
export interface Fuel {
  current: number;
  capacity: number;
}

/** A ship owned by an agent. */
export interface Ship {
  symbol: string;
  registration: { name: string; factionSymbol: string; role: string };
  nav: Nav;
  crew: { current: number; required: number; capacity: number };
  frame: { symbol: string; name: string; description: string };
  reactor: { symbol: string; name: string; description: string };
  engine: { symbol: string; name: string; description: string };
  modules: { symbol: string; name: string }[];
  mounts: { symbol: string; name: string }[];
  cargo: Cargo;
  fuel: Fuel;
}

/** A star system. */
export interface System {
  symbol: string;
  sectorSymbol: string;
  type: string;
  x: number;
  y: number;
  waypoints: { symbol: string; type: string; x: number; y: number }[];
  factions: { symbol: string }[];
}

/** A waypoint inside a system. */
export interface Waypoint {
  symbol: string;
  type: string;
  systemSymbol: string;
  x: number;
  y: number;
  orbitals: { symbol: string }[];
  traits: { symbol: string; name: string; description: string }[];
}

/** A market or shipyard transaction. */
export interface Transaction {
  waypointSymbol: string;
  shipSymbol: string;
  tradeSymbol: string;
  type: string;
  units: number;
  pricePerUnit: number;
  totalPrice: number;
  timestamp: string;
}

/** A market waypoint payload. */
export interface Market {
  symbol: string;
  exports: { symbol: string; name: string; description: string }[];
  imports: { symbol: string; name: string; description: string }[];
  exchange: { symbol: string; name: string; description: string }[];
  tradeGoods?: { symbol: string; tradeVolume: number; supply: string; purchasePrice: number; sellPrice: number }[];
  transactions?: Transaction[];
}

/** A shipyard waypoint payload. */
export interface Shipyard {
  symbol: string;
  shipTypes: { type: string }[];
  ships?: { name: string; description: string; purchasePrice: number; type: string }[];
  transactions?: { waypointSymbol: string; shipSymbol: string; price: number; agentSymbol: string; timestamp: string }[];
}

/** A resource survey. */
export interface Survey {
  signature: string;
  symbol: string;
  deposits: { symbol: string }[];
  expiration: string;
  size: string;
}

/** Jump gate details. */
export interface JumpGate {
  jumpRange: number;
  factionSymbol?: string;
  connectedSystems: {
    symbol: string;
    sectorSymbol: string;
    type: string;
    x: number;
    y: number;
    distance: number;
    factionSymbol?: string;
  }[];
}

/** Result of registering a new agent. */
export interface RegisterResult {
  token: string;
  agent: Agent;
  faction: Faction;
  contract: Contract;
  ship: Ship;
}

/** Flight modes accepted by `PATCH /my/ships/{shipSymbol}/nav`. */
export type FlightMode = "DRIFT" | "STEALTH" | "CRUISE" | "BURN";

/** Parameters accepted by list endpoints. */
export interface PageParams {
  page?: number;
  limit?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  token?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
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

/** The typed method surface of {@link OrchidClient}, one method per operation. */
export interface OrchidMethods {
  getFactions(params?: PageParams, options?: RequestOptions): Promise<Page<Faction>>;
  getFaction(factionSymbol: string, options?: RequestOptions): Promise<Envelope<Faction>>;
  getMyAgent(options?: RequestOptions): Promise<Envelope<Agent>>;
  getContracts(params?: PageParams, options?: RequestOptions): Promise<Page<Contract>>;
  getContract(contractId: string, options?: RequestOptions): Promise<Envelope<Contract>>;
  acceptContract(contractId: string, options?: RequestOptions): Promise<Envelope<{ contract: Contract; agent: Agent }>>;
  deliverContract(
    contractId: string,
    body: { shipSymbol: string; tradeSymbol: string; units: number },
    options?: RequestOptions
  ): Promise<Envelope<{ contract: Contract; cargo: Cargo }>>;
  fulfillContract(contractId: string, options?: RequestOptions): Promise<Envelope<{ contract: Contract; agent: Agent }>>;
  getMyShips(params?: PageParams, options?: RequestOptions): Promise<Page<Ship>>;
  purchaseShip(
    body: { shipType: string; waypointSymbol: string },
    options?: RequestOptions
  ): Promise<Envelope<{ ship: Ship; agent: Agent; transaction: Transaction }>>;
  getMyShip(shipSymbol: string, options?: RequestOptions): Promise<Envelope<Ship>>;
  getMyShipCargo(shipSymbol: string, options?: RequestOptions): Promise<Envelope<Cargo>>;
  createChart(
    shipSymbol: string,
    options?: RequestOptions
  ): Promise<Envelope<{ chart: { waypointSymbol: string; submittedBy: string; submittedOn: string }; waypoint: Waypoint }>>;
  getShipCooldown(shipSymbol: string, options?: RequestOptions): Promise<Envelope<Cooldown>>;
  dockShip(shipSymbol: string, options?: RequestOptions): Promise<Envelope<{ nav: Nav }>>;
  extractResources(
    shipSymbol: string,
    body?: { survey?: Survey },
    options?: RequestOptions
  ): Promise<Envelope<{ extraction: { shipSymbol: string; yield: { symbol: string; units: number } }; cooldown: Cooldown; cargo: Cargo }>>;
  jettison(shipSymbol: string, body: { symbol: string; units: number }, options?: RequestOptions): Promise<Envelope<{ cargo: Cargo }>>;
  jumpShip(shipSymbol: string, body: { systemSymbol: string }, options?: RequestOptions): Promise<Envelope<{ nav: Nav; cooldown: Cooldown }>>;
  getShipNav(shipSymbol: string, options?: RequestOptions): Promise<Envelope<Nav>>;
  patchShipNav(shipSymbol: string, body: { flightMode?: FlightMode }, options?: RequestOptions): Promise<Envelope<Nav>>;
  navigateShip(shipSymbol: string, body: { waypointSymbol: string }, options?: RequestOptions): Promise<Envelope<{ nav: Nav; fuel: Fuel }>>;
  orbitShip(shipSymbol: string, options?: RequestOptions): Promise<Envelope<{ nav: Nav }>>;
  purchaseCargo(
    shipSymbol: string,
    body: { symbol: string; units: number },
    options?: RequestOptions
  ): Promise<Envelope<{ agent: Agent; cargo: Cargo; transaction: Transaction }>>;
  shipRefine(
    shipSymbol: string,
    body: { produce: string },
    options?: RequestOptions
  ): Promise<
    Envelope<{
      cargo: Cargo;
      cooldown: Cooldown;
      produced: { tradeSymbol: string; units: number }[];
      consumed: { tradeSymbol: string; units: number }[];
    }>
  >;
  refuelShip(shipSymbol: string, options?: RequestOptions): Promise<Envelope<{ agent: Agent; fuel: Fuel }>>;
  createShipShipScan(
    shipSymbol: string,
    options?: RequestOptions
  ): Promise<Envelope<{ cooldown: Cooldown; ships: { symbol: string; nav: Nav; registration: { name: string; factionSymbol: string; role: string } }[] }>>;
  createShipSystemScan(
    shipSymbol: string,
    options?: RequestOptions
  ): Promise<Envelope<{ cooldown: Cooldown; systems: { symbol: string; sectorSymbol: string; type: string; x: number; y: number; distance: number }[] }>>;
  createShipWaypointScan(shipSymbol: string, options?: RequestOptions): Promise<Envelope<{ cooldown: Cooldown; waypoints: Waypoint[] }>>;
  sellCargo(
    shipSymbol: string,
    body: { symbol: string; units: number },
    options?: RequestOptions
  ): Promise<Envelope<{ agent: Agent; cargo: Cargo; transaction: Transaction }>>;
  createSurvey(shipSymbol: string, options?: RequestOptions): Promise<Envelope<{ cooldown: Cooldown; surveys: Survey[] }>>;
  transferCargo(
    shipSymbol: string,
    body: { shipSymbol: string; tradeSymbol: string; units: number },
    options?: RequestOptions
  ): Promise<Envelope<{ cargo: Cargo }>>;
  warpShip(shipSymbol: string, body: { waypointSymbol: string }, options?: RequestOptions): Promise<Envelope<{ nav: Nav; fuel: Fuel }>>;
  register(
    body: { symbol: string; faction: "COSMIC" | "VOID" | "GALACTIC" | "QUANTUM" | "DOMINION" },
    options?: RequestOptions
  ): Promise<Envelope<RegisterResult>>;
  getSystems(params?: PageParams, options?: RequestOptions): Promise<Page<System>>;
  getSystem(systemSymbol: string, options?: RequestOptions): Promise<Envelope<System>>;
  getSystemWaypoints(systemSymbol: string, params?: PageParams, options?: RequestOptions): Promise<Page<Waypoint>>;
  getWaypoint(systemSymbol: string, waypointSymbol: string, options?: RequestOptions): Promise<Envelope<Waypoint>>;
  getJumpGate(systemSymbol: string, waypointSymbol: string, options?: RequestOptions): Promise<Envelope<JumpGate>>;
  getMarket(systemSymbol: string, waypointSymbol: string, options?: RequestOptions): Promise<Envelope<Market>>;
  getShipyard(systemSymbol: string, waypointSymbol: string, options?: RequestOptions): Promise<Envelope<Shipyard>>;
}
/** Method name of an operation: `get-factions` becomes `getFactions`. */
export function methodName(operationId: string): string {
  const [first = "", ...rest] = operationId.split("-");
  return first + rest.map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join("");
}

/** Path parameter names of a route template, in order of appearance. */
export function pathParams(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").filter((name) => name !== "");
}

const BASE = "https://api.spacetraders.io/v2";
const RETRY = new Set([429, 502, 503, 504]);

function fillPath(template: string, params: Record<string, string> | undefined): string {
  const filled = template.replace(/\{(\w+)\}/g, (_m, key: string) => {
    const value = params?.[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(sanitizePathParam(key, value));
  });
  return assertSafePath(filled);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

interface Call {
  path?: Record<string, string>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/** The runtime method table every client instance carries. */
type MethodTable = Record<string, (...args: unknown[]) => Promise<unknown>>;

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
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;

    for (const row of ROUTES) {
      const { method, path, operationId, flags } = splitRow(row);
      const names = pathParams(path);
      const expected = names.length + (flags.includes("q") ? 1 : 0) + (flags.includes("b") ? 1 : 0);
      const invoke = (...args: unknown[]): Promise<unknown> => {
        const options = args.length > expected ? (args.pop() as RequestOptions) : {};
        const call: Call = { signal: options.signal };
        if (names.length > 0) {
          const values: Record<string, string> = {};
          for (const name of names) {
            values[name] = String(args.shift());
          }
          call.path = values;
        }
        if (flags.includes("q")) {
          call.query = (args.shift() ?? {}) as Record<string, QueryValue>;
        }
        if (flags.includes("b")) {
          call.body = args.shift();
        }
        return this.request(method, path, call);
      };
      Object.defineProperty(this, methodName(operationId), { value: invoke, enumerable: false });
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const safePath = assertSafePath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${safePath.startsWith("/") ? safePath : `/${safePath}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of safeEntries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private fail(message: string, status: number, body: unknown): ApiError {
    return new ApiError(redact(message, this.token), status, body);
  }

  private async request<T>(method: string, template: string, call: Call = {}): Promise<T> {
    const path = fillPath(template, call.path);
    const url = this.buildUrl(path, call.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      call.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of safeEntries(this.headers)) {
          headers.set(assertHeaderValue(key, "header name"), assertHeaderValue(String(value)));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined && this.token !== "") {
          headers.set("Authorization", `Bearer ${assertHeaderValue(this.token, "authorization")}`);
        }
        let payload: string | undefined;
        if (call.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(sanitizeJson(call.body));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();

        if (!response.ok && RETRY.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }

        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            throw this.fail("Malformed JSON response", response.status, text);
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        throw this.fail(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
        call.signal?.removeEventListener("abort", forward);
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

/** The client's typed method surface, one method per OpenAPI operation. */
export interface OrchidClient extends OrchidMethods {}

/** Invoke one SDK method by operation id with already-validated arguments. */
export function invoke(client: OrchidClient, operationId: string, args: unknown[]): Promise<unknown> {
  const fn = (client as unknown as MethodTable)[methodName(operationId)];
  if (fn === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return fn(...args);
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
