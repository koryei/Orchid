/**
 * Zero-dependency TypeScript SDK for AWS Security Token Service (STS).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation in the OpenAPI document is exposed in both
 * of the forms it declares: a query-string GET and an XML-body POST, each
 * addressed at `/#Action=<Operation>`.
 */
import {
  allTagContent,
  appendQuery,
  escapeXml,
  resolveSameOrigin,
  sanitizeHeaderValue,
  tagContent,
  tagText,
  type QueryValues,
} from "./util";

/** The STS API version sent with every request. */
export const API_VERSION = "2011-06-15";
/** Default region for endpoint resolution. */
export const DEFAULT_REGION = "us-east-1";
/** Default STS endpoint. */
export const DEFAULT_BASE_URL = "https://sts.amazonaws.com";
/** XML namespace used by STS request documents. */
export const REQUEST_NAMESPACE = "https://sts.amazonaws.com/doc/2011-06-15/";

/** HTTP methods used by the STS query protocol. */
export type HttpMethod = "GET" | "POST";

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-request options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link StsClient}. */
export interface StsClientConfig {
  baseUrl?: string;
  region?: string;
  /** Static SigV4 query parameters (X-Amz-Algorithm, X-Amz-Signature, ...). */
  authParams?: Record<string, string>;
  /** Resolved per request so short-lived signatures can be refreshed. */
  getAuthParams?: () => Record<string, string> | Promise<Record<string, string>>;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx STS response. */
export class StsError extends Error {
  readonly status: number;
  readonly code: string;
  readonly body: string;

  constructor(message: string, status: number, code: string, body: string) {
    super(message);
    this.name = "StsError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Temporary security credentials returned by STS. */
export interface Credentials {
  AccessKeyId: string;
  SecretAccessKey: string;
  SessionToken: string;
  Expiration: string;
}

/** Identifiers for the assumed role session. */
export interface AssumedRoleUser {
  AssumedRoleId: string;
  Arn: string;
}

/** Identifiers for the federated user session. */
export interface FederatedUser {
  FederatedUserId: string;
  Arn: string;
}

/** A session tag key/value pair. */
export interface Tag {
  Key: string;
  Value: string;
}

/** A reference to an IAM managed policy used as a session policy. */
export interface PolicyDescriptor {
  arn?: string;
}

/** Reserved context passed to AssumeRole. */
export interface ProvidedContext {
  ProviderArn?: string;
  ContextAssertion?: string;
}

/** Fields common to every STS response. */
export interface StsResult {
  RequestId?: string;
}

/** Result shared by the AssumeRole family of operations. */
export interface AssumeRoleResult extends StsResult {
  Credentials?: Credentials;
  AssumedRoleUser?: AssumedRoleUser;
  PackedPolicySize?: number;
  SourceIdentity?: string;
}

/** Result of AssumeRoleWithSAML. */
export interface AssumeRoleWithSamlResult extends AssumeRoleResult {
  Subject?: string;
  SubjectType?: string;
  Issuer?: string;
  Audience?: string;
  NameQualifier?: string;
}

/** Result of AssumeRoleWithWebIdentity. */
export interface AssumeRoleWithWebIdentityResult extends AssumeRoleResult {
  SubjectFromWebIdentityToken?: string;
  Provider?: string;
  Audience?: string;
}

/** Result of DecodeAuthorizationMessage. */
export interface DecodeAuthorizationMessageResult extends StsResult {
  DecodedMessage?: string;
}

/** Result of GetAccessKeyInfo. */
export interface GetAccessKeyInfoResult extends StsResult {
  Account?: string;
}

/** Result of GetCallerIdentity. */
export interface GetCallerIdentityResult extends StsResult {
  UserId?: string;
  Account?: string;
  Arn?: string;
}

/** Result of GetFederationToken. */
export interface GetFederationTokenResult extends StsResult {
  Credentials?: Credentials;
  FederatedUser?: FederatedUser;
  PackedPolicySize?: number;
}

/** Result of GetSessionToken. */
export interface GetSessionTokenResult extends StsResult {
  Credentials?: Credentials;
}

/** Parameters of AssumeRole. */
export interface AssumeRoleParams {
  RoleArn: string;
  RoleSessionName: string;
  PolicyArns?: PolicyDescriptor[];
  Policy?: string;
  DurationSeconds?: number;
  Tags?: Tag[];
  TransitiveTagKeys?: string[];
  ExternalId?: string;
  SerialNumber?: string;
  TokenCode?: string;
  SourceIdentity?: string;
  ProvidedContexts?: ProvidedContext[];
}

/** Parameters of AssumeRoleWithSAML. */
export interface AssumeRoleWithSamlParams {
  RoleArn: string;
  PrincipalArn: string;
  SAMLAssertion: string;
  PolicyArns?: PolicyDescriptor[];
  Policy?: string;
  DurationSeconds?: number;
}

/** Parameters of AssumeRoleWithWebIdentity. */
export interface AssumeRoleWithWebIdentityParams {
  RoleArn: string;
  RoleSessionName: string;
  WebIdentityToken: string;
  ProviderId?: string;
  PolicyArns?: PolicyDescriptor[];
  Policy?: string;
  DurationSeconds?: number;
}

/** Parameters of DecodeAuthorizationMessage. */
export interface DecodeAuthorizationMessageParams {
  EncodedMessage: string;
}

/** Parameters of GetAccessKeyInfo. */
export interface GetAccessKeyInfoParams {
  AccessKeyId: string;
}

/** Parameters of GetCallerIdentity (the document defines none). */
export type GetCallerIdentityParams = Record<string, never>;

/** Parameters of GetFederationToken. */
export interface GetFederationTokenParams {
  Name: string;
  Policy?: string;
  PolicyArns?: PolicyDescriptor[];
  DurationSeconds?: number;
  Tags?: Tag[];
}

/** Parameters of GetSessionToken. */
export interface GetSessionTokenParams {
  DurationSeconds?: number;
  SerialNumber?: string;
  TokenCode?: string;
}

/** Every STS operation declared by the OpenAPI document. */
export const STS_ACTIONS = [
  "AssumeRole",
  "AssumeRoleWithSAML",
  "AssumeRoleWithWebIdentity",
  "DecodeAuthorizationMessage",
  "GetAccessKeyInfo",
  "GetCallerIdentity",
  "GetFederationToken",
  "GetSessionToken",
] as const;

/** Name of one STS operation. */
export type StsAction = (typeof STS_ACTIONS)[number];

/** The OpenAPI path of an operation. */
export function pathOf(action: StsAction): string {
  return `/#Action=${action}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = STS_ACTIONS.flatMap((action) => [
  { method: "GET", path: pathOf(action), operationId: `GET_${action}` },
  { method: "POST", path: pathOf(action), operationId: `POST_${action}` },
]);

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** How one request parameter is serialised. */
type ParamKind = "string" | "integer" | "policyArns" | "tags" | "tagKeys" | "contexts";

/** Declaration of one request parameter. */
interface ParamSpec {
  readonly name: string;
  readonly kind: ParamKind;
}

/** One serialised value addressed by an element path. */
type Entry = readonly [readonly string[], string];

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function serialize(kind: ParamKind, name: string, value: unknown): Entry[] {
  switch (kind) {
    case "string":
    case "integer":
      return [[[name], String(value)]];
    case "policyArns":
      return asArray<PolicyDescriptor>(value).flatMap((item, index) =>
        item.arn === undefined ? [] : [[["PolicyArns", `member#${index}`, "arn"], item.arn] as Entry]
      );
    case "tags":
      return asArray<Tag>(value).flatMap((tag, index) => [
        [["Tags", `member#${index}`, "Key"], tag.Key] as Entry,
        [["Tags", `member#${index}`, "Value"], tag.Value] as Entry,
      ]);
    case "tagKeys":
      return asArray<string>(value).map((key, index): Entry => [[name, `member#${index}`], key]);
    case "contexts":
      return asArray<ProvidedContext>(value).flatMap((ctx, index) => {
        const out: Entry[] = [];
        if (ctx.ProviderArn !== undefined) {
          out.push([["ProvidedContexts", `member#${index}`, "ProviderArn"], ctx.ProviderArn]);
        }
        if (ctx.ContextAssertion !== undefined) {
          out.push([["ProvidedContexts", `member#${index}`, "ContextAssertion"], ctx.ContextAssertion]);
        }
        return out;
      });
    default:
      return [];
  }
}

function serializeParams(params: object, specs: readonly ParamSpec[]): Entry[] {
  const source = params as Record<string, unknown>;
  const out: Entry[] = [];
  for (const spec of specs) {
    const value = source[spec.name];
    if (value === undefined) {
      continue;
    }
    out.push(...serialize(spec.kind, spec.name, value));
  }
  return out;
}

function toQuery(entries: Entry[]): QueryValues {
  const out: QueryValues = {};
  for (const [path, value] of entries) {
    out[path.map((segment) => segment.split("#")[0]).join(".")] = value;
  }
  return out;
}

interface XmlTreeNode {
  readonly children: Array<{ readonly name: string; readonly node: XmlTreeNode }>;
  value?: string;
}

function newNode(): XmlTreeNode {
  return { children: [] };
}

function insert(root: XmlTreeNode, path: readonly string[], value: string): void {
  let node = root;
  for (const segment of path) {
    const name = segment.split("#")[0] ?? segment;
    let next = node.children.find((child) => child.name === name)?.node;
    if (next === undefined) {
      next = newNode();
      node.children.push({ name, node: next });
    }
    node = next;
  }
  node.value = value;
}

function renderNode(node: XmlTreeNode): string {
  if (node.children.length === 0) {
    return escapeXml(node.value ?? "");
  }
  return node.children
    .map((child) => `<${child.name}>${renderNode(child.node)}</${child.name}>`)
    .join("");
}

function renderRequestBody(action: StsAction, entries: Entry[]): string {
  const root = newNode();
  for (const [path, value] of entries) {
    insert(root, path, value);
  }
  const inner = renderNode(root);
  return `<${action}Request xmlns="${REQUEST_NAMESPACE}">${inner}</${action}Request>`;
}

function resultBlock(xml: string): string {
  const match = /<(\w+)Result>([\s\S]*?)<\/\1Result>/.exec(xml);
  return match?.[2] ?? xml;
}

function optionalNumber(xml: string, tag: string): number | undefined {
  const text = tagText(xml, tag);
  if (text === undefined || text.length === 0) {
    return undefined;
  }
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseCredentials(block: string): Credentials | undefined {
  const inner = tagContent(block, "Credentials");
  if (inner === undefined) {
    return undefined;
  }
  return {
    AccessKeyId: tagText(inner, "AccessKeyId") ?? "",
    SecretAccessKey: tagText(inner, "SecretAccessKey") ?? "",
    SessionToken: tagText(inner, "SessionToken") ?? "",
    Expiration: tagText(inner, "Expiration") ?? "",
  };
}

function parseAssumedRoleUser(block: string): AssumedRoleUser | undefined {
  const inner = tagContent(block, "AssumedRoleUser");
  if (inner === undefined) {
    return undefined;
  }
  return {
    AssumedRoleId: tagText(inner, "AssumedRoleId") ?? "",
    Arn: tagText(inner, "Arn") ?? "",
  };
}

function parseFederatedUser(block: string): FederatedUser | undefined {
  const inner = tagContent(block, "FederatedUser");
  if (inner === undefined) {
    return undefined;
  }
  return {
    FederatedUserId: tagText(inner, "FederatedUserId") ?? "",
    Arn: tagText(inner, "Arn") ?? "",
  };
}

function parseAssumeRole(xml: string): AssumeRoleResult {
  const block = resultBlock(xml);
  return {
    RequestId: tagText(xml, "RequestId"),
    Credentials: parseCredentials(block),
    AssumedRoleUser: parseAssumedRoleUser(block),
    PackedPolicySize: optionalNumber(block, "PackedPolicySize"),
    SourceIdentity: tagText(block, "SourceIdentity"),
  };
}

function parseAssumeRoleWithSaml(xml: string): AssumeRoleWithSamlResult {
  const block = resultBlock(xml);
  return {
    ...parseAssumeRole(xml),
    Subject: tagText(block, "Subject"),
    SubjectType: tagText(block, "SubjectType"),
    Issuer: tagText(block, "Issuer"),
    Audience: tagText(block, "Audience"),
    NameQualifier: tagText(block, "NameQualifier"),
  };
}

function parseAssumeRoleWithWebIdentity(xml: string): AssumeRoleWithWebIdentityResult {
  const block = resultBlock(xml);
  return {
    ...parseAssumeRole(xml),
    SubjectFromWebIdentityToken: tagText(block, "SubjectFromWebIdentityToken"),
    Provider: tagText(block, "Provider"),
    Audience: tagText(block, "Audience"),
  };
}

function parseDecodeAuthorizationMessage(xml: string): DecodeAuthorizationMessageResult {
  return {
    RequestId: tagText(xml, "RequestId"),
    DecodedMessage: tagText(resultBlock(xml), "DecodedMessage"),
  };
}

function parseGetAccessKeyInfo(xml: string): GetAccessKeyInfoResult {
  return {
    RequestId: tagText(xml, "RequestId"),
    Account: tagText(resultBlock(xml), "Account"),
  };
}

function parseGetCallerIdentity(xml: string): GetCallerIdentityResult {
  const block = resultBlock(xml);
  return {
    RequestId: tagText(xml, "RequestId"),
    UserId: tagText(block, "UserId"),
    Account: tagText(block, "Account"),
    Arn: tagText(block, "Arn"),
  };
}

function parseGetFederationToken(xml: string): GetFederationTokenResult {
  const block = resultBlock(xml);
  return {
    RequestId: tagText(xml, "RequestId"),
    Credentials: parseCredentials(block),
    FederatedUser: parseFederatedUser(block),
    PackedPolicySize: optionalNumber(block, "PackedPolicySize"),
  };
}

function parseGetSessionToken(xml: string): GetSessionTokenResult {
  return {
    RequestId: tagText(xml, "RequestId"),
    Credentials: parseCredentials(resultBlock(xml)),
  };
}

function errorCodeOf(xml: string): string {
  const code = allTagContent(xml, "Code")[0];
  return code === undefined || code.length === 0 ? "UnknownError" : code;
}

/**
 * Client for AWS Security Token Service.
 *
 * Transport concerns (origin locking, header sanitising, timeouts, abort
 * signals and retry with exponential backoff) live in one place so every
 * operation stays a thin, typed wrapper.
 */
export class StsClient {
  private readonly baseUrl: string;
  private readonly authParams: Record<string, string>;
  private readonly getAuthParams:
    | (() => Record<string, string> | Promise<Record<string, string>>)
    | undefined;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: StsClientConfig = {}) {
    this.baseUrl = (
      config.baseUrl ??
      (config.region ? `https://sts.${config.region}.amazonaws.com` : DEFAULT_BASE_URL)
    ).replace(/\/+$/, "");
    this.authParams = config.authParams ?? {};
    this.getAuthParams = config.getAuthParams;
    this.defaultHeaders = { Accept: "text/xml, application/xml", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** The base URL this client targets. */
  get endpoint(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async authQuery(): Promise<QueryValues> {
    const dynamic = this.getAuthParams === undefined ? {} : await this.getAuthParams();
    return { ...this.authParams, ...dynamic };
  }

  private async call<T>(
    action: StsAction,
    method: HttpMethod,
    params: object,
    specs: readonly ParamSpec[],
    parse: (xml: string) => T,
    options?: RequestOptions
  ): Promise<T> {
    const entries = serializeParams(params, specs);
    const auth = await this.authQuery();
    const head: QueryValues = { Action: action, Version: API_VERSION, ...auth };
    const query = method === "GET" ? { ...head, ...toQuery(entries) } : head;
    const url = this.buildUrl(appendQuery(pathOf(action), query));
    const body = method === "POST" ? renderRequestBody(action, entries) : undefined;
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "text/xml; charset=utf-8");
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return parse(text);
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        const code = errorCodeOf(text);
        const detail = allTagContent(text, "Message")[0] ?? "";
        throw new StsError(
          `STS ${action} failed: ${code}${detail.length > 0 ? ` (${detail})` : ""}`,
          response.status,
          code,
          text
        );
      } catch (error) {
        lastError = error;
        if (error instanceof StsError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** AssumeRole via query parameters. */
  assumeRole(params: AssumeRoleParams, options?: RequestOptions): Promise<AssumeRoleResult> {
    return this.call("AssumeRole", "GET", params, ASSUME_ROLE_PARAMS, parseAssumeRole, options);
  }

  /** AssumeRole via an XML request body. */
  assumeRolePost(params: AssumeRoleParams, options?: RequestOptions): Promise<AssumeRoleResult> {
    return this.call("AssumeRole", "POST", params, ASSUME_ROLE_PARAMS, parseAssumeRole, options);
  }

  /** AssumeRoleWithSAML via query parameters. */
  assumeRoleWithSaml(
    params: AssumeRoleWithSamlParams,
    options?: RequestOptions
  ): Promise<AssumeRoleWithSamlResult> {
    return this.call(
      "AssumeRoleWithSAML",
      "GET",
      params,
      ASSUME_ROLE_WITH_SAML_PARAMS,
      parseAssumeRoleWithSaml,
      options
    );
  }

  /** AssumeRoleWithSAML via an XML request body. */
  assumeRoleWithSamlPost(
    params: AssumeRoleWithSamlParams,
    options?: RequestOptions
  ): Promise<AssumeRoleWithSamlResult> {
    return this.call(
      "AssumeRoleWithSAML",
      "POST",
      params,
      ASSUME_ROLE_WITH_SAML_PARAMS,
      parseAssumeRoleWithSaml,
      options
    );
  }

  /** AssumeRoleWithWebIdentity via query parameters. */
  assumeRoleWithWebIdentity(
    params: AssumeRoleWithWebIdentityParams,
    options?: RequestOptions
  ): Promise<AssumeRoleWithWebIdentityResult> {
    return this.call(
      "AssumeRoleWithWebIdentity",
      "GET",
      params,
      ASSUME_ROLE_WITH_WEB_IDENTITY_PARAMS,
      parseAssumeRoleWithWebIdentity,
      options
    );
  }

  /** AssumeRoleWithWebIdentity via an XML request body. */
  assumeRoleWithWebIdentityPost(
    params: AssumeRoleWithWebIdentityParams,
    options?: RequestOptions
  ): Promise<AssumeRoleWithWebIdentityResult> {
    return this.call(
      "AssumeRoleWithWebIdentity",
      "POST",
      params,
      ASSUME_ROLE_WITH_WEB_IDENTITY_PARAMS,
      parseAssumeRoleWithWebIdentity,
      options
    );
  }

  /** DecodeAuthorizationMessage via query parameters. */
  decodeAuthorizationMessage(
    params: DecodeAuthorizationMessageParams,
    options?: RequestOptions
  ): Promise<DecodeAuthorizationMessageResult> {
    return this.call(
      "DecodeAuthorizationMessage",
      "GET",
      params,
      DECODE_PARAMS,
      parseDecodeAuthorizationMessage,
      options
    );
  }

  /** DecodeAuthorizationMessage via an XML request body. */
  decodeAuthorizationMessagePost(
    params: DecodeAuthorizationMessageParams,
    options?: RequestOptions
  ): Promise<DecodeAuthorizationMessageResult> {
    return this.call(
      "DecodeAuthorizationMessage",
      "POST",
      params,
      DECODE_PARAMS,
      parseDecodeAuthorizationMessage,
      options
    );
  }

  /** GetAccessKeyInfo via query parameters. */
  getAccessKeyInfo(
    params: GetAccessKeyInfoParams,
    options?: RequestOptions
  ): Promise<GetAccessKeyInfoResult> {
    return this.call("GetAccessKeyInfo", "GET", params, ACCESS_KEY_PARAMS, parseGetAccessKeyInfo, options);
  }

  /** GetAccessKeyInfo via an XML request body. */
  getAccessKeyInfoPost(
    params: GetAccessKeyInfoParams,
    options?: RequestOptions
  ): Promise<GetAccessKeyInfoResult> {
    return this.call("GetAccessKeyInfo", "POST", params, ACCESS_KEY_PARAMS, parseGetAccessKeyInfo, options);
  }

  /** GetCallerIdentity via query parameters. */
  getCallerIdentity(
    params: GetCallerIdentityParams = {},
    options?: RequestOptions
  ): Promise<GetCallerIdentityResult> {
    return this.call("GetCallerIdentity", "GET", params, NO_PARAMS, parseGetCallerIdentity, options);
  }

  /** GetCallerIdentity via an XML request body. */
  getCallerIdentityPost(
    params: GetCallerIdentityParams = {},
    options?: RequestOptions
  ): Promise<GetCallerIdentityResult> {
    return this.call("GetCallerIdentity", "POST", params, NO_PARAMS, parseGetCallerIdentity, options);
  }

  /** GetFederationToken via query parameters. */
  getFederationToken(
    params: GetFederationTokenParams,
    options?: RequestOptions
  ): Promise<GetFederationTokenResult> {
    return this.call(
      "GetFederationToken",
      "GET",
      params,
      FEDERATION_TOKEN_PARAMS,
      parseGetFederationToken,
      options
    );
  }

  /** GetFederationToken via an XML request body. */
  getFederationTokenPost(
    params: GetFederationTokenParams,
    options?: RequestOptions
  ): Promise<GetFederationTokenResult> {
    return this.call(
      "GetFederationToken",
      "POST",
      params,
      FEDERATION_TOKEN_PARAMS,
      parseGetFederationToken,
      options
    );
  }

  /** GetSessionToken via query parameters. */
  getSessionToken(
    params: GetSessionTokenParams = {},
    options?: RequestOptions
  ): Promise<GetSessionTokenResult> {
    return this.call("GetSessionToken", "GET", params, SESSION_TOKEN_PARAMS, parseGetSessionToken, options);
  }

  /** GetSessionToken via an XML request body. */
  getSessionTokenPost(
    params: GetSessionTokenParams = {},
    options?: RequestOptions
  ): Promise<GetSessionTokenResult> {
    return this.call("GetSessionToken", "POST", params, SESSION_TOKEN_PARAMS, parseGetSessionToken, options);
  }
}

const NO_PARAMS: readonly ParamSpec[] = [];

const ASSUME_ROLE_PARAMS: readonly ParamSpec[] = [
  { name: "RoleArn", kind: "string" },
  { name: "RoleSessionName", kind: "string" },
  { name: "PolicyArns", kind: "policyArns" },
  { name: "Policy", kind: "string" },
  { name: "DurationSeconds", kind: "integer" },
  { name: "Tags", kind: "tags" },
  { name: "TransitiveTagKeys", kind: "tagKeys" },
  { name: "ExternalId", kind: "string" },
  { name: "SerialNumber", kind: "string" },
  { name: "TokenCode", kind: "string" },
  { name: "SourceIdentity", kind: "string" },
  { name: "ProvidedContexts", kind: "contexts" },
];

const ASSUME_ROLE_WITH_SAML_PARAMS: readonly ParamSpec[] = [
  { name: "RoleArn", kind: "string" },
  { name: "PrincipalArn", kind: "string" },
  { name: "SAMLAssertion", kind: "string" },
  { name: "PolicyArns", kind: "policyArns" },
  { name: "Policy", kind: "string" },
  { name: "DurationSeconds", kind: "integer" },
];

const ASSUME_ROLE_WITH_WEB_IDENTITY_PARAMS: readonly ParamSpec[] = [
  { name: "RoleArn", kind: "string" },
  { name: "RoleSessionName", kind: "string" },
  { name: "WebIdentityToken", kind: "string" },
  { name: "ProviderId", kind: "string" },
  { name: "PolicyArns", kind: "policyArns" },
  { name: "Policy", kind: "string" },
  { name: "DurationSeconds", kind: "integer" },
];

const DECODE_PARAMS: readonly ParamSpec[] = [{ name: "EncodedMessage", kind: "string" }];

const ACCESS_KEY_PARAMS: readonly ParamSpec[] = [{ name: "AccessKeyId", kind: "string" }];

const FEDERATION_TOKEN_PARAMS: readonly ParamSpec[] = [
  { name: "Name", kind: "string" },
  { name: "Policy", kind: "string" },
  { name: "PolicyArns", kind: "policyArns" },
  { name: "DurationSeconds", kind: "integer" },
  { name: "Tags", kind: "tags" },
];

const SESSION_TOKEN_PARAMS: readonly ParamSpec[] = [
  { name: "DurationSeconds", kind: "integer" },
  { name: "SerialNumber", kind: "string" },
  { name: "TokenCode", kind: "string" },
];

/** Creates a client with the given configuration. */
export function createClient(config: StsClientConfig = {}): StsClient {
  return new StsClient(config);
}
