/**
 * Zod vocabulary of the ThreatJammer MCP tools.
 *
 * Every parameter of every operation is described once here as a
 * {@link ParamDef}; the tool table only references these definitions, so the
 * schemas stay real without being typed out per endpoint.
 */
import { z } from "zod";
import { inspectJsonPayload } from "./guards";

/** Where an input field of one operation travels in the HTTP request. */
export type ParamLocation = "path" | "query" | "body" | "form";

/** One parameter of one operation with its location and schema. */
export interface ParamDef {
  readonly key: string;
  readonly location: ParamLocation;
  readonly schema: z.ZodTypeAny;
}

/** Longest accepted free-form string parameter. */
export const MAX_TEXT = 2_048;
/** Longest accepted array parameter. */
export const MAX_ARRAY = 500;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Bounded, control-character free text parameter. */
export const text = (label: string): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(MAX_TEXT)
    .refine((value: string): boolean => !CONTROL_CHARS.test(value), "Control characters are not allowed")
    .describe(label);

/** Service-assigned UUID parameter. */
export const uuid = (label: string): z.ZodString => z.string().uuid().describe(label);

/** Integer parameter. */
export const num = (label: string): z.ZodNumber => z.number().int().describe(label);

/** Boolean parameter. */
export const flag = (label: string): z.ZodBoolean => z.boolean().describe(label);

/** Free-form JSON object parameter, bounded by the shared JSON inspector. */
export const json = (label: string): z.ZodTypeAny =>
  z
    .record(z.unknown())
    .superRefine((value: Record<string, unknown>, ctx: z.RefinementCtx): void => {
      const problem = inspectJsonPayload(value);
      if (problem !== null) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
      }
    })
    .describe(label);

/** Resource type filter accepted by the list endpoints. */
export const RESOURCE_TYPE = z
  .enum(["cidr", "country", "continent", "as", "datacenter", "useragent"])
  .describe("Resource type filter of the list");

/** Public IPv4 or IPv6 address. */
export const ADDRESS = text("Public IPv4 or IPv6 address");

/** `page` / `page_size` of every paged endpoint. */
export const PAGE_PARAMS: readonly ParamDef[] = [
  { key: "page", location: "query", schema: num("Page number, first page is 1").optional() },
  { key: "page_size", location: "query", schema: num("Number of items per page").optional() },
];

/** Allowlist identifier. */
export const ALLOWLIST_ID: ParamDef = { key: "allowlist_id", location: "path", schema: uuid("Allowlist identifier") };
/** Denylist identifier. */
export const DENYLIST_ID: ParamDef = { key: "denylist_id", location: "path", schema: uuid("Denylist identifier") };

/** Metadata fields accepted when updating a list. */
export const LIST_UPDATE_BODY: readonly ParamDef[] = [
  { key: "name", location: "body", schema: text("Human readable name of the list").optional() },
  { key: "description", location: "body", schema: text("Long description of the list").optional() },
  {
    key: "tags",
    location: "body",
    schema: z.array(z.string().max(MAX_TEXT)).max(MAX_ARRAY).describe("Tags of the list").optional(),
  },
  { key: "ttl", location: "body", schema: num("Time to live in seconds").optional() },
];

/** Content delta accepted when updating a list. */
export const LIST_CONTENT_BODY: readonly ParamDef[] = [
  {
    key: "append",
    location: "body",
    schema: z.array(z.string().max(MAX_TEXT)).max(MAX_ARRAY).describe("Items to add").optional(),
  },
  {
    key: "remove",
    location: "body",
    schema: z.array(z.string().max(MAX_TEXT)).max(MAX_ARRAY).describe("Items to remove").optional(),
  },
];

/** Origin status payload shared by the allowlist and denylist endpoints. */
export const LIST_ORIGIN_BODY: readonly ParamDef[] = [
  { key: "origin", location: "body", schema: text("Protocol and domain of the origin") },
  {
    key: "status",
    location: "body",
    schema: z.enum(["ACTIVE", "INACTIVE", "DELETED"]).describe("New status of the origin"),
  },
  { key: "ttl", location: "body", schema: num("Time to live of the origin in seconds").optional() },
];

/** Activation payload of a public list. */
export const PUBLIC_STATUS_BODY: readonly ParamDef[] = [
  { key: "status", location: "body", schema: z.enum(["ACTIVE", "INACTIVE"]).describe("New status of the list") },
  { key: "expiry", location: "body", schema: num("Expiry as UNIX timestamp in seconds").optional() },
];

/** Origin selector query parameter. */
export const ORIGIN_QUERY: ParamDef = {
  key: "query",
  location: "query",
  schema: text("Origin, e.g. https://example.com"),
};

/** Time-bucketed analysis parameters. */
export const ANALYSIS_PARAMS: readonly ParamDef[] = [
  ORIGIN_QUERY,
  { key: "interval", location: "query", schema: z.enum(["HOURLY"]).describe("Aggregation interval") },
  { key: "from_timestamp", location: "query", schema: num("Start of the analysis in UNIX milliseconds") },
  {
    key: "to_timestamp",
    location: "query",
    schema: num("End of the analysis in UNIX milliseconds").optional(),
  },
];

/** Origin token identifier. */
export const ORIGIN_TOKEN_ID: ParamDef = {
  key: "origin_token_id",
  location: "body",
  schema: text("Identifier of the origin token"),
};
