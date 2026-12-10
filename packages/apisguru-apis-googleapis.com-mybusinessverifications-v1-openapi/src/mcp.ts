/**
 * Semantic MCP server for the My Business Verifications API (v1).
 * Every OpenAPI operation is exposed as a tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";

import {
  MyBusinessVerificationsClient,
  VERIFICATION_METHODS,
  type CompleteVerificationResponse,
  type FetchVerificationOptionsResponse,
  type ListVerificationsResponse,
  type MyBusinessVerificationsClientOptions,
  type Verification,
  type VerificationOption,
  type VoiceOfMerchantState,
  type VerifyLocationResponse,
} from "./client";

const postalAddressSchema = z
  .object({
    regionCode: z.string().optional(),
    languageCode: z.string().optional(),
    postalCode: z.string().optional(),
    sortingCode: z.string().optional(),
    administrativeArea: z.string().optional(),
    locality: z.string().optional(),
    sublocality: z.string().optional(),
    addressLines: z.array(z.string()).optional(),
    recipients: z.array(z.string()).optional(),
    organization: z.string().optional(),
    revision: z.number().int().optional(),
  })
  .strict();

const serviceBusinessContextSchema = z.object({ address: postalAddressSchema.optional() }).strict();

const commonQuerySchema = z
  .object({
    accessToken: z.string().optional(),
    alt: z.enum(["json", "media", "proto"]).optional(),
    callback: z.string().optional(),
    fields: z.string().optional(),
    key: z.string().optional(),
    oauthToken: z.string().optional(),
    prettyPrint: z.boolean().optional(),
    quotaUser: z.string().optional(),
    uploadProtocol: z.string().optional(),
    uploadType: z.string().optional(),
    xgafv: z.enum(["1", "2"]).optional(),
  })
  .strict();

const verificationMethodSchema = z.enum(VERIFICATION_METHODS);

const verificationTokenSchema = z.object({ tokenString: z.string().optional() }).strict();

export interface McpToolResult {
  content: { type: "text"; text: string }[];
  structuredContent?: unknown;
}

export interface McpTool {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodTypeAny;
  handler: (input: unknown) => Promise<McpToolResult>;
}

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  handle: (input: z.infer<Schema>) => Promise<McpToolResult>;
}

function toResult<T>(structuredContent: T): McpToolResult {
  return {
    content: [{ type: "text", text: JSON.stringify(structuredContent) }],
    structuredContent,
  };
}

/** Wraps a typed tool definition into an MCP tool that validates its own input. */
function tool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = definition.inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new Error(`Invalid input for MCP tool ${definition.name}: ${parsed.error.message}`);
      }
      return definition.handle(parsed.data);
    },
  };
}

export interface McpServerOptions {
  client: MyBusinessVerificationsClient;
}

/** Creates the semantic MCP tools bound to a concrete SDK client. */
export function createMcpTools(options: McpServerOptions): McpTool[] {
  const client = options.client;

  const fetchVerificationOptions: McpTool = tool({
    name: "mybusinessverifications_locations_fetchVerificationOptions",
    description:
      "Reports all eligible verification options for a location in a specific language (POST /v1/{location}:fetchVerificationOptions).",
    method: "POST",
    path: "/v1/{location}:fetchVerificationOptions",
    operationId: "mybusinessverifications.locations.fetchVerificationOptions",
    inputSchema: z
      .object({
        location: z.string().min(1).describe("Required. The location to verify, e.g. locations/12345."),
        context: serviceBusinessContextSchema
          .optional()
          .describe("Optional. Extra context for the verification of service businesses."),
        languageCode: z
          .string()
          .min(1)
          .describe("Required. BCP 47 language code used for the verification process."),
        query: commonQuerySchema.optional().describe("Optional Google API query parameters."),
      })
      .strict(),
    handle: async (input): Promise<McpToolResult> => {
      const response: FetchVerificationOptionsResponse = await client.fetchVerificationOptions(
        input.location,
        {
          ...(input.context === undefined ? {} : { context: input.context }),
          languageCode: input.languageCode,
        },
        { query: input.query }
      );
      const optionsList: VerificationOption[] = response.options ?? [];
      return toResult({ options: optionsList });
    },
  });

  const getVoiceOfMerchantState: McpTool = tool({
    name: "mybusinessverifications_locations_getVoiceOfMerchantState",
    description: "Gets the VoiceOfMerchant state for a location (GET /v1/{name}/VoiceOfMerchantState).",
    method: "GET",
    path: "/v1/{name}/VoiceOfMerchantState",
    operationId: "mybusinessverifications.locations.getVoiceOfMerchantState",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Required. Resource name of the location."),
        query: commonQuerySchema.optional().describe("Optional Google API query parameters."),
      })
      .strict(),
    handle: async (input): Promise<McpToolResult> => {
      const response: VoiceOfMerchantState = await client.getVoiceOfMerchantState(input.name, {
        query: input.query,
      });
      return toResult(response);
    },
  });

  const completeVerification: McpTool = tool({
    name: "mybusinessverifications_locations_verifications_complete",
    description: "Completes a PENDING verification (POST /v1/{name}:complete).",
    method: "POST",
    path: "/v1/{name}:complete",
    operationId: "mybusinessverifications.locations.verifications.complete",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Required. Resource name of the verification to complete."),
        pin: z.string().describe("Required. PIN code received by the merchant."),
        query: commonQuerySchema.optional().describe("Optional Google API query parameters."),
      })
      .strict(),
    handle: async (input): Promise<McpToolResult> => {
      const response: CompleteVerificationResponse = await client.completeVerification(
        input.name,
        { pin: input.pin },
        { query: input.query }
      );
      const verification: Verification | undefined = response.verification;
      return toResult({ verification: verification ?? null });
    },
  });

  const verifyLocation: McpTool = tool({
    name: "mybusinessverifications_locations_verify",
    description: "Starts the verification process for a location (POST /v1/{name}:verify).",
    method: "POST",
    path: "/v1/{name}:verify",
    operationId: "mybusinessverifications.locations.verify",
    inputSchema: z
      .object({
        name: z.string().min(1).describe("Required. Resource name of the location to verify."),
        method: verificationMethodSchema.describe("Required. Verification method."),
        context: serviceBusinessContextSchema
          .optional()
          .describe("Optional. Extra context for service businesses (required for CUSTOMER_LOCATION_ONLY)."),
        emailAddress: z.string().optional().describe("Optional. Input for the EMAIL method."),
        languageCode: z.string().optional().describe("Optional. BCP 47 language code."),
        mailerContact: z.string().optional().describe("Optional. Input for the ADDRESS method."),
        phoneNumber: z.string().optional().describe("Optional. Input for the PHONE_CALL/SMS methods."),
        token: verificationTokenSchema.optional().describe("Optional. Input for the VETTED_PARTNER method."),
        query: commonQuerySchema.optional().describe("Optional Google API query parameters."),
      })
      .strict(),
    handle: async (input): Promise<McpToolResult> => {
      const response: VerifyLocationResponse = await client.verifyLocation(
        input.name,
        {
          ...(input.context === undefined ? {} : { context: input.context }),
          ...(input.emailAddress === undefined ? {} : { emailAddress: input.emailAddress }),
          ...(input.languageCode === undefined ? {} : { languageCode: input.languageCode }),
          ...(input.mailerContact === undefined ? {} : { mailerContact: input.mailerContact }),
          method: input.method,
          ...(input.phoneNumber === undefined ? {} : { phoneNumber: input.phoneNumber }),
          ...(input.token === undefined ? {} : { token: input.token }),
        },
        { query: input.query }
      );
      const verification: Verification | undefined = response.verification;
      return toResult({ verification: verification ?? null });
    },
  });

  const listVerifications: McpTool = tool({
    name: "mybusinessverifications_locations_verifications_list",
    description: "Lists verifications of a location, ordered by create time (GET /v1/{parent}/verifications).",
    method: "GET",
    path: "/v1/{parent}/verifications",
    operationId: "mybusinessverifications.locations.verifications.list",
    inputSchema: z
      .object({
        parent: z
          .string()
          .min(1)
          .describe("Required. Resource name of the location that verification requests belong to."),
        pageSize: z.number().int().min(1).max(100).optional().describe("How many verifications per page."),
        pageToken: z.string().optional().describe("Returns the next page of verifications."),
        query: commonQuerySchema.optional().describe("Optional Google API query parameters."),
      })
      .strict(),
    handle: async (input): Promise<McpToolResult> => {
      const response: ListVerificationsResponse = await client.listVerifications(input.parent, {
        ...(input.pageSize === undefined ? {} : { pageSize: input.pageSize }),
        ...(input.pageToken === undefined ? {} : { pageToken: input.pageToken }),
        query: input.query,
      });
      const verifications: Verification[] = response.verifications ?? [];
      return toResult({
        verifications,
        nextPageToken: response.nextPageToken ?? null,
      });
    },
  });

  return [
    fetchVerificationOptions,
    getVoiceOfMerchantState,
    completeVerification,
    verifyLocation,
    listVerifications,
  ];
}

/** Builds an MCP server (tool registry) for the My Business Verifications API. */
export function createMcpServer(options: MyBusinessVerificationsClientOptions = {}): {
  tools: McpTool[];
  callTool: (name: string, input: unknown) => Promise<McpToolResult>;
} {
  const tools = createMcpTools({ client: new MyBusinessVerificationsClient(options) });
  const callTool = async (name: string, input: unknown): Promise<McpToolResult> => {
    const found = tools.find((candidate) => candidate.name === name);
    if (found === undefined) throw new Error(`Unknown MCP tool: ${name}`);
    return found.handler(input);
  };
  return { tools, callTool };
}

const defaultServer = createMcpServer();

/** All 5 OpenAPI operations exposed as semantic MCP tools (100% parity). */
export const MCP_TOOLS: McpTool[] = defaultServer.tools;

/** Dispatches a tool call by name against the default MCP server. */
export const callMcpTool: (name: string, input: unknown) => Promise<McpToolResult> = defaultServer.callTool;
