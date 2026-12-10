/**
 * Type definitions for the Firebase Rules API v1 (firebaserules.googleapis.com).
 *
 * Shapes mirror `specs/valid/apisguru-apis-googleapis.com-firebaserules-v1-openapi.json`.
 */

/** A generic empty message, used as the response of delete operations. */
export interface Empty {
  [key: string]: never;
}

/** Position in the `Source` content: line, column and file index. */
export interface SourcePosition {
  column?: number;
  currentOffset?: number;
  endOffset?: number;
  fileName?: string;
  line?: number;
}

/** `File` containing source content. */
export interface File {
  content: string;
  fingerprint?: string;
  name: string;
}

/** `Source` is one or more `File` messages comprising a logical set of rules. */
export interface Source {
  files: File[];
}

/** Metadata for a Ruleset. */
export interface Metadata {
  services?: string[];
}

/** `Ruleset` is an immutable copy of `Source` with a unique id and creation time. */
export interface Ruleset {
  attachmentPoint?: string;
  createTime?: string;
  metadata?: Metadata;
  name?: string;
  source?: Source;
}

/** `Release` is a named reference to a `Ruleset`. */
export interface Release {
  createTime?: string;
  name?: string;
  rulesetName?: string;
  updateTime?: string;
}

/** Response for ListReleases. */
export interface ListReleasesResponse {
  nextPageToken?: string;
  releases?: Release[];
}

/** Response for ListRulesets. */
export interface ListRulesetsResponse {
  nextPageToken?: string;
  rulesets?: Ruleset[];
}

/** Response for GetReleaseExecutable. */
export interface GetReleaseExecutableResponse {
  executable?: string;
  executableVersion?: string;
  language?: string;
  rulesetName?: string;
  syncTime?: string;
  updateTime?: string;
}

/** Issues include warnings, errors, and deprecation notices. */
export interface Issue {
  description?: string;
  severity?: string;
  sourcePosition?: SourcePosition;
}

/** Arg matchers for the mock function. */
export interface Arg {
  anyValue?: Empty;
  exactValue?: unknown;
}

/** Possible result values from the function mock invocation. */
export interface Result {
  undefined?: Empty;
  value?: unknown;
}

/** Mock function definition. */
export interface FunctionMock {
  args?: Arg[];
  function?: string;
  result?: Result;
}

/** A service-defined function call that was invoked during test execution. */
export interface FunctionCall {
  args?: unknown[];
  function?: string;
}

/** A `TestCase` provides request context plus an expectation. */
export interface TestCase {
  expectation?: string;
  expressionReportLevel?: string;
  functionMocks?: FunctionMock[];
  pathEncoding?: string;
  request?: unknown;
  resource?: unknown;
}

/** `TestSuite` is a collection of `TestCase` instances. */
export interface TestSuite {
  testCases?: TestCase[];
}

/** Describes where in a file an expression is found and what it evaluated to. */
export interface ExpressionReport {
  children?: ExpressionReport[];
  sourcePosition?: SourcePosition;
  values?: ValueCount[];
}

/** How many times an expression evaluated to a particular value. */
export interface ValueCount {
  count?: number;
  value?: unknown;
}

/** Store the position and access outcome for an expression visited in rules. */
export interface VisitedExpression {
  sourcePosition?: SourcePosition;
  value?: unknown;
}

/** Test result message containing state, debug messages and positions. */
export interface TestResult {
  debugMessages?: string[];
  errorPosition?: SourcePosition;
  expressionReports?: ExpressionReport[];
  functionCalls?: FunctionCall[];
  state?: string;
  visitedExpressions?: VisitedExpression[];
}

/** The request for TestRuleset. */
export interface TestRulesetRequest {
  source?: Source;
  testSuite?: TestSuite;
}

/** The response for TestRuleset. */
export interface TestRulesetResponse {
  issues?: Issue[];
  testResults?: TestResult[];
}

/** The request for UpdateRelease. */
export interface UpdateReleaseRequest {
  release?: Release;
  updateMask?: string;
}

/**
 * Google common query parameters present on every operation of the document.
 */
export interface GoogleCommonParams {
  /** V1 error format (`"1"` or `"2"`). */
  xgafv?: string;
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response. */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota-purpose arbitrary string. */
  quotaUser?: string;
  /** Upload protocol for media. */
  upload_protocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}
