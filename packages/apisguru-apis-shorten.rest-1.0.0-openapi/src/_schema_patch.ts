import { z } from "zod";

/**
 * Strict Zod input schemas for the semantic MCP tools of the Shorten.REST API.
 *
 * Every schema is `.strict()` so unknown keys are rejected, and every field
 * carries a description derived from the OpenAPI parameter documentation.
 * The PUT schema is the one deliberate deviation from the POST schema:
 * updating an alias requires `aliasName`, because the alias to update must be
 * identified unambiguously (the API default of `@rnd` only applies on create).
 */

export const domainNameSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Domain the alias belongs to, without http/https or a leading slash (default short.fyi)");

export const aliasNameSchema = z
  .string()
  .min(1)
  .describe("Alias value without a leading slash, e.g. aBcDe012");

export const optionalAliasNameSchema = z
  .string()
  .optional()
  .describe("Requested alias, may contain the @rnd macro (default @rnd)");

export const destinationSchema = z
  .object({
    url: z.string().min(1).describe("Destination URL"),
    country: z.string().length(2).optional().describe("ISO alpha-2 country code"),
    os: z.string().min(1).optional().describe("Operating system name from the supported OS list"),
  })
  .strict();

export const metaTagSchema = z
  .object({
    name: z.string().min(1).describe("Meta tag name"),
    content: z.string().describe("Meta tag content"),
  })
  .strict();

export const snippetSchema = z
  .object({
    id: z.string().min(1).describe("Snippet identifier from the supported snippets list"),
    parameters: z.record(z.string()).optional().describe("Snippet parameters"),
  })
  .strict();

export const aliasBodySchema = z
  .object({
    destinations: z.array(destinationSchema).optional().describe("Per country/OS redirect targets"),
    metatags: z.array(metaTagSchema).optional().describe("Meta tags injected on redirect"),
    snippets: z.array(snippetSchema).optional().describe("Tracking snippets fired on click"),
  })
  .strict();

export const continueFromSchema = z
  .string()
  .min(1)
  .optional()
  .describe("An ID returned by a previous query to continue retrieval (lastId)");

export const limitSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("Number of results to return per request (1-1000, default 1000)");

export const aliasKeySchema = z
  .object({ domainName: domainNameSchema, aliasName: aliasNameSchema })
  .strict();

export const createAliasSchema = z
  .object({
    domainName: domainNameSchema,
    aliasName: optionalAliasNameSchema,
    body: aliasBodySchema.describe("Alias properties"),
  })
  .strict();

export const updateAliasSchema = z
  .object({
    domainName: domainNameSchema,
    aliasName: aliasNameSchema,
    body: aliasBodySchema.describe("Alias properties you wish to be updated"),
  })
  .strict();

export const listAliasesSchema = z
  .object({ domainName: domainNameSchema, continueFrom: continueFromSchema, limit: limitSchema })
  .strict();

export const listClicksSchema = z
  .object({ continueFrom: continueFromSchema, limit: limitSchema })
  .strict();

export const statisticsSchema = z
  .object({
    aliasId: z.string().optional().describe("Alias ID"),
    dateFrom: z.string().optional().describe("Start date, e.g. 2001-05-02"),
    dateTo: z.string().optional().describe("End date, e.g. 2001-05-02"),
    domain: z.string().optional().describe("Domain name"),
    lastId: z.number().int().optional().describe("Last ID for pagination"),
  })
  .strict();
