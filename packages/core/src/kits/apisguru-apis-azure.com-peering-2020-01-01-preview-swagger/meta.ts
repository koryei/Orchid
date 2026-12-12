/**
 * Per-operation metadata that is not visible in the endpoint table: the query
 * parameters and request body each MCP tool accepts, keyed by operation id.
 * `mcp-core.ts` turns this into Zod schemas, so a tool is described in one line.
 */
import { z } from "zod";

const MAX_NAME = 128;
const MAX_TEXT = 1024;
const MAX_TAGS = 64;
const MAX_ITEMS = 256;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const nameText = (description: string): z.ZodString => z.string().min(1).max(MAX_NAME).describe(description);
const freeText = (description: string): z.ZodString => z.string().max(MAX_TEXT).describe(description);

function boundedRecord(valueSchema: z.ZodTypeAny, max: number): z.ZodTypeAny {
  return z
    .record(valueSchema)
    .refine((record) => Object.keys(record).length <= max, `At most ${max} entries are allowed`)
    .refine((record) => Object.keys(record).every((key) => !FORBIDDEN_KEYS.has(key)), "Illegal record key");
}

/** A bounded JSON value; depth and size are additionally capped by inspectInput. */
const jsonValue: z.ZodTypeAny = z.lazy(() =>
  z.union([
    z.string().max(MAX_TEXT),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValue).max(MAX_ITEMS),
    z.record(jsonValue),
  ]),
);

const jsonObject = z.record(jsonValue).describe("The JSON request body");
const resourceTags = z
  .object({ tags: boundedRecord(z.string().max(MAX_TEXT), MAX_TAGS).optional() })
  .strict()
  .describe("Gets or sets the tags, a dictionary of descriptors arm object");
const availabilityBody = z
  .object({
    peeringServiceLocation: freeText("The location of the peering service").optional(),
    peeringServiceProvider: freeText("The name of the peering service provider").optional(),
  })
  .strict();
const kind = z.enum(["Direct", "Exchange"]).describe("The kind of the peering");

/** `[input field, query key, schema]` for one query parameter. */
export type QueryField = readonly [string, string, z.ZodTypeAny];

/** Query parameters and body of one operation. */
export interface Meta {
  readonly query?: readonly QueryField[];
  readonly body?: z.ZodTypeAny;
}

/** Operation id to its extra input metadata. */
export const META: Readonly<Record<string, Meta>> = {
  CheckServiceProviderAvailability: { body: availabilityBody },
  LegacyPeerings_List: {
    query: [
      ["peeringLocation", "peeringLocation", nameText("The location of the peering")],
      ["kind", "kind", kind],
      ["asn", "asn", z.number().int().optional().describe("The ASN of a legacy peering")],
    ],
  },
  PeeringLocations_List: {
    query: [
      ["kind", "kind", kind],
      ["directPeeringType", "directPeeringType", z.enum(["Edge", "Transit", "Cdn", "Internal", "Ix", "IxRs"]).optional()],
    ],
  },
  PeeringServiceLocations_List: {
    query: [["country", "country", freeText("The country of interest").optional()]],
  },
  Prefixes_ListByPeeringService: {
    query: [["expand", "$expand", freeText("The properties to be expanded").optional()]],
  },
  Prefixes_Get: { query: [["expand", "$expand", freeText("The properties to be expanded").optional()]] },
  PeerAsns_CreateOrUpdate: { body: jsonObject },
  PeeringServices_Update: { body: resourceTags },
  PeeringServices_CreateOrUpdate: { body: jsonObject },
  Prefixes_CreateOrUpdate: { body: jsonObject },
  Peerings_Update: { body: resourceTags },
  Peerings_CreateOrUpdate: { body: jsonObject },
  RegisteredAsns_CreateOrUpdate: { body: jsonObject },
  RegisteredPrefixes_CreateOrUpdate: { body: jsonObject },
};
