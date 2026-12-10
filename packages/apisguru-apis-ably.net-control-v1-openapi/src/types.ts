/**
 * TypeScript types for the Ably Control API v1.
 *
 * Derived from the OpenAPI 3.0.1 document at
 * https://control.ably.net/v1 (specs/valid/apisguru-apis-ably.net-control-v1-openapi.json).
 */

/** Generic JSON object used where the specification keeps a free-form object. */
export type JsonObject = Record<string, unknown>;

/** Error envelope returned by every failing control-plane response. */
export interface ControlApiError {
  message: string;
  code: number;
  statusCode: number;
  href: string;
  details?: JsonObject | null;
}

/** App resource as returned by the control plane. */
export interface AppResponse {
  id?: string;
  accountId?: string;
  name?: string;
  status?: string;
  created?: number;
  modified?: number;
  tlsOnly?: boolean | null;
  apnsUseSandboxEndpoint?: boolean | null;
  _links?: JsonObject | null;
}

/** Body for `POST /accounts/{account_id}/apps`. */
export interface AppPost {
  name: string;
  status?: string;
  tlsOnly?: boolean | null;
  apnsCertificate?: string | null;
  apnsPrivateKey?: string | null;
  apnsUseSandboxEndpoint?: boolean | null;
  fcmKey?: string | null;
}

/** Body for `PATCH /apps/{id}`. */
export interface AppPatch {
  name?: string;
  status?: string;
  tlsOnly?: boolean | null;
  apnsCertificate?: string | null;
  apnsPrivateKey?: string | null;
  apnsUseSandboxEndpoint?: boolean | null;
  fcmKey?: string | null;
}

/** Multipart body for `POST /apps/{id}/pkcs12`. */
export interface AppPkcs12 {
  p12File: string;
  p12Pass: string;
}

/** Per-channel capability map, e.g. `{ channel1: ["publish", "subscribe"] }`. */
export type Capability = Record<string, string[]>;

/** Key resource as returned by the control plane. */
export interface KeyResponse {
  id?: string;
  appId?: string;
  name?: string;
  key?: string;
  status?: number;
  capability?: Capability;
  created?: number;
  modified?: number;
}

/** Body for `POST /apps/{app_id}/keys`. */
export interface KeyPost {
  name: string;
  capability: Capability;
}

/** Body for `PATCH /apps/{app_id}/keys/{key_id}`. */
export interface KeyPatch {
  name?: string;
  capability?: Capability;
}

/** Namespace resource as returned by the control plane. */
export interface NamespaceResponse {
  id?: string;
  appId?: string;
  persisted?: boolean;
  persistLast?: boolean;
  pushEnabled?: boolean;
  authenticated?: boolean;
  tlsOnly?: boolean;
  exposeTimeserial?: boolean;
  created?: number;
  modified?: number;
}

/** Body for `POST /apps/{app_id}/namespaces`. */
export interface NamespacePost {
  id: string;
  persisted?: boolean;
  persistLast?: boolean;
  pushEnabled?: boolean;
  authenticated?: boolean;
  tlsOnly?: boolean;
  exposeTimeserial?: boolean;
}

/** Body for `PATCH /apps/{app_id}/namespaces/{namespace_id}`. */
export interface NamespacePatch {
  persisted?: boolean;
  persistLast?: boolean;
  pushEnabled?: boolean;
  authenticated?: boolean;
  tlsOnly?: boolean;
  exposeTimeserial?: boolean;
}

/** Queue definition sent when creating a queue. */
export interface QueuePost {
  name: string;
  ttl: number;
  maxLength: number;
  region: string;
}

/** Queue resource as returned by the control plane. */
export interface QueueResponse {
  id?: string;
  appId?: string;
  name?: string;
  region?: string;
  ttl?: number;
  maxLength?: number;
  state?: string;
  deadletter?: boolean;
  deadletterId?: string | null;
  messages?: { ready?: number | null; total?: number | null; unacknowledged?: number | null };
  stats?: { publishRate?: number | null; deliveryRate?: number | null; acknowledgementRate?: number | null };
  amqp?: { uri?: string; queueName?: string };
  stomp?: { uri?: string; host?: string; destination?: string };
}

/** Source of an integration rule. */
export interface RuleSource {
  channelFilter: string;
  type: string;
}

/** Patchable source of an integration rule. */
export interface RuleSourcePatch {
  channelFilter?: string;
  type?: string;
}

/** Rule types supported by the control plane. */
export type RuleType =
  | "http"
  | "http/ifttt"
  | "http/zapier"
  | "http/cloudflare-worker"
  | "http/azure-function"
  | "http/google-cloud-function"
  | "aws/lambda"
  | "aws/kinesis"
  | "aws/sqs"
  | "amqp"
  | "amqp/external"
  | "kafka"
  | "pulsar"
  | "unsupported";

/** Integration rule as returned by the control plane. */
export interface RuleResponse {
  id?: string;
  appId?: string;
  version?: string;
  status?: string;
  ruleType: RuleType;
  requestMode?: string;
  source: RuleSource;
  target: JsonObject;
  created?: number;
  modified?: number;
  _links?: JsonObject | null;
}

/** Body for `POST /apps/{app_id}/rules` (discriminated by `ruleType`). */
export interface RulePost {
  ruleType: RuleType;
  requestMode?: string;
  status?: string;
  source: RuleSource;
  target: JsonObject;
}

/** Body for `PATCH /apps/{app_id}/rules/{rule_id}`. */
export interface RulePatch {
  ruleType: RuleType;
  requestMode?: string;
  status?: string;
  source?: RuleSourcePatch;
  target?: JsonObject;
}

/** Token details returned by `GET /me`. */
export interface MeResponse {
  account?: { id: string; name: string };
  user?: { id: number; email: string };
  token?: { id: string; name: string; capabilities: string[] };
}

/** Name/value header pair accepted by several rule targets. */
export interface HeaderPair {
  name?: string;
  value?: string;
}

/** Any JSON-serialisable request body. */
export type RequestBody = JsonObject | string | number | boolean | unknown[];
