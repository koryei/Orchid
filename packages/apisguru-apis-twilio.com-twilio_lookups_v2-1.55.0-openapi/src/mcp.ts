import { z } from "zod";
import {
  ApiError,
  LookupsClient,
  type FetchPhoneNumberParams,
  type PhoneNumber,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Lookups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_lookups_v2-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const phoneNumberSchema = z
  .string()
  .min(2)
  .max(32)
  .regex(
    /^\+?[0-9A-Za-z ().-]{2,32}$/,
    "PhoneNumber must be an E.164 or national format number such as +15108675310"
  )
  .describe("The phone number to lookup in E.164 or national format (default country code +1)");

const countryCodeSchema = z
  .string()
  .regex(/^[A-Za-z]{2}$/, "CountryCode must be an ISO 3166-1 alpha-2 code");

const fieldsSchema = z
  .union([
    z.string(),
    z.array(
      z.enum([
        "validation",
        "caller_name",
        "sim_swap",
        "call_forwarding",
        "line_status",
        "line_type_intelligence",
        "identity_match",
        "reassigned_number",
        "sms_pumping_risk",
        "phone_number_quality_score",
      ])
    ),
  ])
  .describe(
    "Fields to return: validation, caller_name, sim_swap, call_forwarding, line_status, line_type_intelligence, identity_match, reassigned_number, sms_pumping_risk, phone_number_quality_score"
  );

const shortText = (label: string) => z.string().min(1).max(128).describe(label);

const dateSchema = z
  .string()
  .regex(/^\d{4}-?\d{2}-?\d{2}$/, "Date must use YYYYMMDD or YYYY-MM-DD")
  .describe("Date in YYYYMMDD format");

const fetchPhoneNumberSchema = z
  .object({
    PhoneNumber: phoneNumberSchema,
    Fields: fieldsSchema.optional(),
    CountryCode: countryCodeSchema
      .describe("ISO 3166-1 alpha-2 country code used for national-format numbers")
      .optional(),
    FirstName: shortText("User's first name (identity_match only)").optional(),
    LastName: shortText("User's last name (identity_match only)").optional(),
    AddressLine1: shortText("User's first address line (identity_match only)").optional(),
    AddressLine2: shortText("User's second address line (identity_match only)").optional(),
    City: shortText("User's city (identity_match only)").optional(),
    State: shortText("User's country subdivision (identity_match only)").optional(),
    PostalCode: shortText("User's postal zip code (identity_match only)").optional(),
    AddressCountryCode: countryCodeSchema
      .describe("User's country code (identity_match only)")
      .optional(),
    NationalId: shortText("User's national ID such as SSN or passport (identity_match only)")
      .optional(),
    DateOfBirth: dateSchema.describe("User's date of birth (identity_match only)").optional(),
    LastVerifiedDate: dateSchema
      .describe("Date consent was obtained (reassigned_number only)")
      .optional(),
  })
  .strict();

type FetchPhoneNumberInput = z.infer<typeof fetchPhoneNumberSchema>;

/** Translate the OpenAPI parameter names into the SDK parameter object. */
function toSdkParams(input: FetchPhoneNumberInput): FetchPhoneNumberParams {
  const params: FetchPhoneNumberParams = {
    ...(input.Fields !== undefined ? { fields: input.Fields } : {}),
    ...(input.CountryCode !== undefined ? { countryCode: input.CountryCode } : {}),
    ...(input.FirstName !== undefined ? { firstName: input.FirstName } : {}),
    ...(input.LastName !== undefined ? { lastName: input.LastName } : {}),
    ...(input.AddressLine1 !== undefined ? { addressLine1: input.AddressLine1 } : {}),
    ...(input.AddressLine2 !== undefined ? { addressLine2: input.AddressLine2 } : {}),
    ...(input.City !== undefined ? { city: input.City } : {}),
    ...(input.State !== undefined ? { state: input.State } : {}),
    ...(input.PostalCode !== undefined ? { postalCode: input.PostalCode } : {}),
    ...(input.AddressCountryCode !== undefined
      ? { addressCountryCode: input.AddressCountryCode }
      : {}),
    ...(input.NationalId !== undefined ? { nationalId: input.NationalId } : {}),
    ...(input.DateOfBirth !== undefined ? { dateOfBirth: input.DateOfBirth } : {}),
    ...(input.LastVerifiedDate !== undefined ? { lastVerifiedDate: input.LastVerifiedDate } : {}),
  };
  return params;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
    return errorResult(
      new Error(
        parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")
      )
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: LookupsClient): readonly McpTool[] {
  return [
    {
      name: "fetch_phone_number",
      description:
        "Query information on a phone number so that you can make a trusted interaction with your user. Returns validation, caller name, SIM swap, call forwarding, line status, line type intelligence, identity match, reassigned number, SMS pumping risk and quality score data packages when requested through Fields (GET /v2/PhoneNumbers/{PhoneNumber}).",
      method: "GET",
      path: "/v2/PhoneNumbers/{PhoneNumber}",
      operationId: "FetchPhoneNumber",
      inputSchema: fetchPhoneNumberSchema,
      handler: (input) =>
        run(
          fetchPhoneNumberSchema,
          input,
          async (parsed: FetchPhoneNumberInput): Promise<PhoneNumber> =>
            client.fetchPhoneNumber(parsed.PhoneNumber, toSdkParams(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LookupsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LookupsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LookupsClient());
