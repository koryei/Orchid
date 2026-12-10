/**
 * Semantic MCP (Model Context Protocol) server surface for the Nexmo Pricing API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link PricingClient}.
 */
import { z } from "zod";
import { PricingClient } from "./client";
import type { PricingServiceType } from "./types";

/** A single MCP tool exposing one pricing operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: PricingClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: PricingClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: PricingClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const serviceType = z
  .enum(["sms", "sms-transit", "voice"])
  .describe("The type of service to retrieve pricing for: sms, sms-transit or voice");

const apiKey = z.string().min(1).describe("Nexmo API key; overrides the client credential").optional();
const apiSecret = z.string().min(1).describe("Nexmo API secret; overrides the client credential").optional();

/** The `type` path parameter shared by all three operations. */
const typePath = z.object({ type: serviceType }).strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "retrieve_pricing_all_countries",
    description: "Retrieves outbound pricing information for every country.",
    method: "GET",
    path: "/get-full-pricing/outbound/{type}",
    inputSchema: typePath.extend({ api_key: apiKey, api_secret: apiSecret }).strict(),
    handler: async (input, client) =>
      client.retrievePricingAllCountries(
        input.type as PricingServiceType,
        pickCredentials(input.api_key, input.api_secret)
      ),
  }),
  defineTool({
    name: "retrieve_prefix_pricing",
    description: "Retrieves outbound pricing information for a specific dialing prefix.",
    method: "GET",
    path: "/get-prefix-pricing/outbound/{type}",
    inputSchema: typePath
      .extend({
        prefix: z
          .string()
          .min(1)
          .regex(/^[0-9]+$/, "Dialing prefix must be numeric")
          .describe("The numerical dialing prefix to look up pricing for, e.g. 44 or 1"),
        api_key: apiKey,
        api_secret: apiSecret,
      })
      .strict(),
    handler: async (input, client) =>
      client.retrievePrefixPricing(
        input.type as PricingServiceType,
        input.prefix,
        pickCredentials(input.api_key, input.api_secret)
      ),
  }),
  defineTool({
    name: "retrieve_pricing_country",
    description: "Retrieves outbound pricing information for a specific two letter country code.",
    method: "GET",
    path: "/get-pricing/outbound/{type}",
    inputSchema: typePath
      .extend({
        country: z
          .string()
          .length(2)
          .regex(/^[A-Za-z]{2}$/, "Country must be a two letter ISO 3166-1 alpha-2 code")
          .describe("Two letter country code, for example CA"),
        api_key: apiKey,
        api_secret: apiSecret,
      })
      .strict(),
    handler: async (input, client) =>
      client.retrievePricingCountry(
        input.type as PricingServiceType,
        input.country,
        pickCredentials(input.api_key, input.api_secret)
      ),
  }),
];

/** Drops undefined credential overrides so the client credentials stay in effect. */
function pickCredentials(key?: string, secret?: string): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  if (key !== undefined) out.api_key = key;
  if (secret !== undefined) out.api_secret = secret;
  return out;
}

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: PricingClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
