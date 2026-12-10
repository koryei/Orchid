/**
 * Semantic MCP server for the AWS Account API (2021-02-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  AccountClient,
  type DeleteAlternateContactRequest,
  type GetAlternateContactRequest,
  type GetRegionOptStatusRequest,
  type JsonObject,
  type ListRegionsRequest,
  type PutAlternateContactRequest,
} from "./client";

const accountIdSchema = z
  .string()
  .regex(/^\d{12}$/)
  .describe("12 digit AWS account ID; defaults to the caller's account when omitted.");

const regionNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("Region code, e.g. af-south-1.");

const alternateContactTypeSchema = z
  .enum(["BILLING", "OPERATIONS", "SECURITY"])
  .describe("Which alternate contact to act on.");

const nextTokenSchema = z
  .string()
  .max(1000)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(50)
  .describe("Maximum number of items to return, between 1 and 50.");

const regionOptStatusSchema = z
  .enum(["ENABLED", "ENABLING", "DISABLING", "DISABLED", "ENABLED_BY_DEFAULT"])
  .describe("Opt-in status of a region.");

const emailAddressSchema = z
  .string()
  .min(1)
  .max(254)
  .regex(/^[\s]*[\w+=.#|!&-]+@[\w.-]+\.[\w]+[\s]*$/)
  .describe("Email address for the alternate contact.");

const nameSchema = z.string().min(1).max(64).describe("Name for the alternate contact.");

const phoneNumberSchema = z
  .string()
  .min(1)
  .max(25)
  .regex(/^[\s0-9()+-]+$/)
  .describe("Phone number for the alternate contact.");

const titleSchema = z.string().min(1).max(50).describe("Title for the alternate contact.");

const contactInformationSchema = z
  .object({
    AddressLine1: z.string().min(1).max(60).describe("First line of the primary contact address."),
    AddressLine2: z.string().min(1).max(60).optional(),
    AddressLine3: z.string().min(1).max(60).optional(),
    City: z.string().min(1).max(50),
    CompanyName: z.string().min(1).max(50).optional(),
    CountryCode: z.string().length(2).describe("ISO-3166 two letter country code."),
    DistrictOrCounty: z.string().min(1).max(50).optional(),
    FullName: z.string().min(1).max(50),
    PhoneNumber: z
      .string()
      .min(1)
      .max(20)
      .regex(/^[+][\s0-9()-]+$/)
      .describe("Phone number, must start with +."),
    PostalCode: z.string().min(1).max(20),
    StateOrRegion: z.string().min(1).max(50).optional(),
    WebsiteUrl: z.string().min(1).max(256).optional(),
  })
  .describe("Primary contact information for the account.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AccountClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: AccountClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (
    input: z.infer<S>,
    client: AccountClient,
    ctx: McpToolContext
  ) => Promise<unknown>;
}

let sharedClient: AccountClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): AccountClient {
  if (sharedClient === null) {
    sharedClient = new AccountClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: AccountClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active, { client: active });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DeleteAlternateContact",
    description: "Deletes the specified alternate contact from an Amazon Web Services account.",
    method: "POST",
    path: "/deleteAlternateContact",
    inputSchema: z.object({
      AccountId: accountIdSchema.optional(),
      AlternateContactType: alternateContactTypeSchema,
    }),
    handler: (input, client) => client.deleteAlternateContact(input as DeleteAlternateContactRequest),
  }),
  defineTool({
    name: "DisableRegion",
    description: "Disables (opts-out) a particular Region for an account.",
    method: "POST",
    path: "/disableRegion",
    inputSchema: z.object({
      AccountId: accountIdSchema.optional(),
      RegionName: regionNameSchema,
    }),
    handler: (input, client) => client.disableRegion(input),
  }),
  defineTool({
    name: "EnableRegion",
    description: "Enables (opts-in) a particular Region for an account.",
    method: "POST",
    path: "/enableRegion",
    inputSchema: z.object({
      AccountId: accountIdSchema.optional(),
      RegionName: regionNameSchema,
    }),
    handler: (input, client) => client.enableRegion(input),
  }),
  defineTool({
    name: "GetAlternateContact",
    description: "Retrieves the specified alternate contact attached to an Amazon Web Services account.",
    method: "POST",
    path: "/getAlternateContact",
    inputSchema: z.object({
      AccountId: accountIdSchema.optional(),
      AlternateContactType: alternateContactTypeSchema,
    }),
    handler: (input, client) => client.getAlternateContact(input as GetAlternateContactRequest),
  }),
  defineTool({
    name: "GetContactInformation",
    description: "Retrieves the primary contact information of an Amazon Web Services account.",
    method: "POST",
    path: "/getContactInformation",
    inputSchema: z.object({ AccountId: accountIdSchema.optional() }),
    handler: (input, client) => client.getContactInformation(input),
  }),
  defineTool({
    name: "GetRegionOptStatus",
    description: "Retrieves the opt-in status of a particular Region.",
    method: "POST",
    path: "/getRegionOptStatus",
    inputSchema: z.object({
      AccountId: accountIdSchema.optional(),
      RegionName: regionNameSchema,
    }),
    handler: (input, client) => client.getRegionOptStatus(input as GetRegionOptStatusRequest),
  }),
  defineTool({
    name: "ListRegions",
    description:
      "Lists all the Regions for a given account and their respective opt-in statuses.",
    method: "POST",
    path: "/listRegions",
    inputSchema: z.object({
      AccountId: accountIdSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      RegionOptStatusContains: z
        .array(regionOptStatusSchema)
        .describe("Filter the region list by these opt-in statuses."),
    }),
    handler: (input, client) => client.listRegions(input as ListRegionsRequest),
  }),
  defineTool({
    name: "PutAlternateContact",
    description: "Modifies the specified alternate contact attached to an Amazon Web Services account.",
    method: "POST",
    path: "/putAlternateContact",
    inputSchema: z.object({
      AccountId: accountIdSchema.optional(),
      AlternateContactType: alternateContactTypeSchema,
      EmailAddress: emailAddressSchema,
      Name: nameSchema,
      PhoneNumber: phoneNumberSchema,
      Title: titleSchema,
    }),
    handler: (input, client) => client.putAlternateContact(input as PutAlternateContactRequest),
  }),
  defineTool({
    name: "PutContactInformation",
    description: "Updates the primary contact information of an Amazon Web Services account.",
    method: "POST",
    path: "/putContactInformation",
    inputSchema: z.object({
      AccountId: accountIdSchema.optional(),
      ContactInformation: contactInformationSchema,
    }),
    handler: (input, client) => client.putContactInformation(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: AccountClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
