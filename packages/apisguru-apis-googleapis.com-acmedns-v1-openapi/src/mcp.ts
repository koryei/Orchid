import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type CommonParams } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the ACME DNS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-acmedns-v1-openapi";
const SERVER_VERSION = "v1";

const commonFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Partial response field selector."),
  key: z.string().min(1).optional().describe("API key for the calling project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z
    .string()
    .min(1)
    .max(40)
    .optional()
    .describe("Arbitrary quota identity, at most 40 characters."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media (raw, multipart)."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media (media, multipart)."),
};

const txtRecordSchema = z
  .object({
    digest: z.string().optional().describe("ACME challenge data placed in the TXT record."),
    fqdn: z.string().optional().describe("Domain or subdomain for the record."),
    updateTime: z.string().optional().describe("Output only. UTC time of the last record update."),
  })
  .strict()
  .describe("A TXT record message representing an ACME DNS-01 challenge.");

const rootDomainSchema = z
  .string()
  .min(1)
  .describe('Required. SLD + TLD domain name, for example "google.com". MAY be Unicode or Punycode.');

const getChallengeSetSchema = z
  .object({
    rootDomain: rootDomainSchema,
    ...commonFields,
  })
  .strict();

const rotateChallengesSchema = z
  .object({
    rootDomain: rootDomainSchema,
    accessToken: z
      .string()
      .min(1)
      .optional()
      .describe("Required. ACME DNS access token procured from the Google Domains website."),
    keepExpiredRecords: z
      .boolean()
      .optional()
      .describe("Keep records older than 30 days that were used for previous requests."),
    recordsToAdd: z.array(txtRecordSchema).optional().describe("ACME TXT record challenges to add."),
    recordsToRemove: z
      .array(txtRecordSchema)
      .optional()
      .describe("ACME TXT record challenges to remove."),
    xgafv: commonFields.xgafv,
    oauthAccessToken: commonFields.accessToken,
    alt: commonFields.alt,
    callback: commonFields.callback,
    fields: commonFields.fields,
    key: commonFields.key,
    oauthToken: commonFields.oauthToken,
    prettyPrint: commonFields.prettyPrint,
    quotaUser: commonFields.quotaUser,
    uploadProtocol: commonFields.uploadProtocol,
    uploadType: commonFields.uploadType,
  })
  .strict();

type CommonInput = {
  xgafv?: "1" | "2";
  accessToken?: string;
  oauthAccessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
};

function toCommonParams(input: CommonInput): CommonParams {
  const params: CommonParams = {
    alt: input.alt,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauthToken: input.oauthToken,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    uploadProtocol: input.uploadProtocol,
    uploadType: input.uploadType,
  };
  const xgafv = input.xgafv;
  if (xgafv !== undefined) {
    params.xgafv = xgafv;
  }
  const accessToken = input.accessToken ?? input.oauthAccessToken;
  if (accessToken !== undefined) {
    params.accessToken = accessToken;
  }
  return params;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "acme_challenge_sets_get",
      description:
        "Gets the ACME challenge set for a given domain name, listing every ACME TXT record that exists on the domain. Domain names must be provided in Punycode.",
      method: "GET",
      path: "/v1/acmeChallengeSets/{rootDomain}",
      operationId: "acmedns.acmeChallengeSets.get",
      inputSchema: getChallengeSetSchema,
      handler: (input) =>
        run(getChallengeSetSchema, input, async (parsed) =>
          client.getAcmeChallengeSet(parsed.rootDomain, toCommonParams(parsed))
        ),
    },
    {
      name: "acme_challenge_sets_rotate_challenges",
      description:
        "Rotates the ACME challenges for a given domain name. By default removes challenges older than 30 days. Records may be added or removed for multiple subdomains at once.",
      method: "POST",
      path: "/v1/acmeChallengeSets/{rootDomain}:rotateChallenges",
      operationId: "acmedns.acmeChallengeSets.rotateChallenges",
      inputSchema: rotateChallengesSchema,
      handler: (input) =>
        run(rotateChallengesSchema, input, async (parsed) =>
          client.rotateChallenges(
            parsed.rootDomain,
            {
              accessToken: parsed.accessToken,
              keepExpiredRecords: parsed.keepExpiredRecords,
              recordsToAdd: parsed.recordsToAdd,
              recordsToRemove: parsed.recordsToRemove,
            },
            toCommonParams(parsed)
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
