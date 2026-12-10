/**
 * TypeScript types for the Betfair Exchange Streaming API, transcribed from
 * `specs/valid/apisguru-apis-betfair.com-1.0.1423-openapi.json`.
 *
 * The streaming API is a CRLF-delimited JSON socket protocol: clients send
 * {@link RequestMessage} variants and receive {@link ResponseMessage} variants.
 */

/** Base of every request sent over the stream socket. */
export interface RequestMessage {
  /** Client generated unique id to link request with response (like json rpc). */
  id?: number;
  /** The operation type. */
  op?: string;
}

/** Base of every response received from the stream socket. */
export interface ResponseMessage {
  /** Client generated unique id to link request with response (like json rpc). */
  id?: number;
  /** The operation type. */
  op?: string;
}

/** Authentication request carrying the app key and session token. */
export interface AuthenticationMessage extends RequestMessage {
  appKey?: string;
  session?: string;
}

/** Keep-alive request. */
export type HeartbeatMessage = RequestMessage;

/** Selection inside a key line definition. */
export interface KeyLineSelection {
  /** Handicap. */
  hc?: number;
  /** Selection id. */
  id?: number;
}

/** Key line definition grouping selections. */
export interface KeyLineDefinition {
  kl?: KeyLineSelection[];
}

/** Price ladder flavour of a market. */
export interface PriceLadderDefinition {
  type?: "CLASSIC" | "FINEST" | "LINE_RANGE";
}

/** Runner definition published in a market definition. */
export interface RunnerDefinition {
  adjustmentFactor?: number;
  bsp?: number;
  /** Handicap (null if not applicable). */
  hc?: number;
  /** Selection id. */
  id?: number;
  removalDate?: string;
  sortPriority?: number;
  status?: "ACTIVE" | "WINNER" | "LOSER" | "REMOVED" | "REMOVED_VACANT" | "HIDDEN" | "PLACED";
}

/** Market definition describing the market and its runners. */
export interface MarketDefinition {
  betDelay?: number;
  bettingType?: "ODDS" | "LINE" | "RANGE" | "ASIAN_HANDICAP_DOUBLE_LINE" | "ASIAN_HANDICAP_SINGLE_LINE";
  bspMarket?: boolean;
  bspReconciled?: boolean;
  complete?: boolean;
  countryCode?: string;
  crossMatching?: boolean;
  discountAllowed?: boolean;
  eachWayDivisor?: number;
  eventId?: string;
  eventTypeId?: string;
  inPlay?: boolean;
  keyLineDefinition?: KeyLineDefinition;
  lineInterval?: number;
  lineMaxUnit?: number;
  lineMinUnit?: number;
  marketBaseRate?: number;
  marketTime?: string;
  marketType?: string;
  numberOfActiveRunners?: number;
  numberOfWinners?: number;
  openDate?: string;
  persistenceEnabled?: boolean;
  priceLadderDefinition?: PriceLadderDefinition;
  raceType?: string;
  regulators?: string[];
  runners?: RunnerDefinition[];
  runnersVoidable?: boolean;
  settledTime?: string;
  status?: "INACTIVE" | "OPEN" | "SUSPENDED" | "CLOSED";
  suspendTime?: string;
  timezone?: string;
  turnInPlayEnabled?: boolean;
  venue?: string;
  version?: number;
}

/** Filter narrowing the markets sent for a market subscription. */
export interface MarketFilter {
  bettingTypes?: Array<
    "ODDS" | "LINE" | "RANGE" | "ASIAN_HANDICAP_DOUBLE_LINE" | "ASIAN_HANDICAP_SINGLE_LINE"
  >;
  bspMarket?: boolean;
  countryCodes?: string[];
  eventIds?: string[];
  eventTypeIds?: string[];
  marketIds?: string[];
  marketTypes?: string[];
  raceTypes?: string[];
  turnInPlayEnabled?: boolean;
  venues?: string[];
}

/** Filter controlling which market data fields are streamed. */
export interface MarketDataFilter {
  fields?: Array<
    | "EX_BEST_OFFERS_DISP"
    | "EX_BEST_OFFERS"
    | "EX_ALL_OFFERS"
    | "EX_TRADED"
    | "EX_TRADED_VOL"
    | "EX_LTP"
    | "EX_MARKET_DEF"
    | "SP_TRADED"
    | "SP_PROJECTED"
  >;
  ladderLevels?: number;
}

/** Subscription request for market data. */
export interface MarketSubscriptionMessage extends RequestMessage {
  clk?: string;
  conflateMs?: number;
  heartbeatMs?: number;
  initialClk?: string;
  marketDataFilter?: MarketDataFilter;
  marketFilter?: MarketFilter;
  segmentationEnabled?: boolean;
}

/** Filter controlling which order data is streamed. */
export interface OrderFilter {
  accountIds?: number[];
  customerStrategyRefs?: string[];
  includeOverallPosition?: boolean;
  partitionMatchedByStrategyRef?: boolean;
}

/** Subscription request for order data. */
export interface OrderSubscriptionMessage extends RequestMessage {
  clk?: string;
  conflateMs?: number;
  heartbeatMs?: number;
  initialClk?: string;
  orderFilter?: OrderFilter;
  segmentationEnabled?: boolean;
}

/** Example envelope covering every request type. */
export interface AllRequestTypesExample {
  authentication?: AuthenticationMessage;
  heartbeat?: HeartbeatMessage;
  marketSubscription?: MarketSubscriptionMessage;
  opTypes?: "heartbeat" | "authentication" | "marketSubscription" | "orderSubscription";
  orderSubscriptionMessage?: OrderSubscriptionMessage;
}

/** Connection response carrying the connection id. */
export interface ConnectionMessage extends ResponseMessage {
  connectionId?: string;
}

/** Status response, also used for errors. */
export interface StatusMessage extends ResponseMessage {
  connectionClosed?: boolean;
  connectionId?: string;
  connectionsAvailable?: number;
  errorCode?:
    | "NO_APP_KEY"
    | "INVALID_APP_KEY"
    | "NO_SESSION"
    | "INVALID_SESSION_INFORMATION"
    | "NOT_AUTHORIZED"
    | "INVALID_INPUT"
    | "INVALID_CLOCK"
    | "UNEXPECTED_ERROR"
    | "TIMEOUT"
    | "SUBSCRIPTION_LIMIT_EXCEEDED"
    | "INVALID_REQUEST"
    | "CONNECTION_FAILED"
    | "MAX_CONNECTION_LIMIT_EXCEEDED"
    | "TOO_MANY_REQUESTS";
  errorMessage?: string;
  statusCode?: "SUCCESS" | "FAILURE";
}

/** Change to a single runner inside a market change. */
export interface RunnerChange {
  atb?: number[][];
  atl?: number[][];
  batb?: number[][];
  batl?: number[][];
  bdatb?: number[][];
  bdatl?: number[][];
  hc?: number;
  id?: number;
  ltp?: number;
  spb?: number[][];
  spf?: number;
  spl?: number[][];
  spn?: number;
  trd?: number[][];
  tv?: number;
}

/** Change to a single market. */
export interface MarketChange {
  con?: boolean;
  id?: string;
  img?: boolean;
  marketDefinition?: MarketDefinition;
  rc?: RunnerChange[];
  tv?: number;
}

/** Streamed market change message. */
export interface MarketChangeMessage extends ResponseMessage {
  clk?: string;
  conflateMs?: number;
  ct?: "SUB_IMAGE" | "RESUB_DELTA" | "HEARTBEAT";
  heartbeatMs?: number;
  initialClk?: string;
  mc?: MarketChange[];
  pt?: number;
  segmentType?: "SEG_START" | "SEG" | "SEG_END";
  status?: number;
}

/** A single matched/unmatched order. */
export interface Order {
  avp?: number;
  bsp?: number;
  cd?: number;
  id?: string;
  ld?: number;
  lsrc?: string;
  md?: number;
  ot?: "L" | "LOC" | "MOC";
  p?: number;
  pd?: number;
  pt?: "L" | "P" | "MOC";
  rac?: string;
  rc?: string;
  rfo?: string;
  rfs?: string;
  s?: number;
  sc?: number;
  side?: "B" | "L";
  sl?: number;
  sm?: number;
  sr?: number;
  status?: "E" | "EC";
  sv?: number;
}

/** Matched amounts grouped by strategy reference. */
export interface StrategyMatchChange {
  mb?: number[][];
  ml?: number[][];
}

/** Change to the orders of a single runner. */
export interface OrderRunnerChange {
  fullImage?: boolean;
  hc?: number;
  id?: number;
  mb?: number[][];
  ml?: number[][];
  smc?: Record<string, StrategyMatchChange>;
  uo?: Order[];
}

/** Change to the orders of a single market. */
export interface OrderMarketChange {
  accountId?: number;
  closed?: boolean;
  fullImage?: boolean;
  id?: string;
  orc?: OrderRunnerChange[];
}

/** Streamed order change message. */
export interface OrderChangeMessage extends ResponseMessage {
  clk?: string;
  conflateMs?: number;
  ct?: "SUB_IMAGE" | "RESUB_DELTA" | "HEARTBEAT";
  heartbeatMs?: number;
  initialClk?: string;
  oc?: OrderMarketChange[];
  pt?: number;
  segmentType?: "SEG_START" | "SEG" | "SEG_END";
  status?: number;
}

/** Example envelope covering every response type. */
export interface AllResponseTypesExample {
  connection?: ConnectionMessage;
  marketChangeMessage?: MarketChangeMessage;
  opTypes?: "connection" | "status" | "mcm" | "ocm";
  orderChangeMessage?: OrderChangeMessage;
  status?: StatusMessage;
}
