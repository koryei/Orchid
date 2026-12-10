import { z } from "zod";
import { UuidClient, type ClientOptions, type UuidResponse } from "./client.js";

const CountField = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Number of UUIDs to generate (defaults to 1).");

export const GenerateUuidInput = z
  .object({
    count: CountField,
  })
  .strict();
export type GenerateUuidInput = z.infer<typeof GenerateUuidInput>;

export const ParseUuidInput = z
  .object({
    uuidstr: z.string().min(1).describe("UUID string to parse and validate."),
  })
  .strict();
export type ParseUuidInput = z.infer<typeof ParseUuidInput>;

export const GenerateUuidByVersionInput = z
  .object({
    version: z
      .number()
      .int()
      .min(0)
      .max(5)
      .describe("Version of the UUID spec to use (0-5). Use 0 for the nil UUID."),
    count: CountField,
    type: z
      .enum(["dns", "url", "oid", "x500", "nil"])
      .optional()
      .describe("Namespace type for v3 and v5 UUIDs (dns/url/oid/x500/nil)."),
    text: z
      .string()
      .optional()
      .describe("Text value hashed for v3 and v5 UUIDs, e.g. a domain when type is dns."),
  })
  .strict();
export type GenerateUuidByVersionInput = z.infer<typeof GenerateUuidByVersionInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGenerateUuidTool(
  options: ClientOptions = {}
): McpTool<GenerateUuidInput, UuidResponse> {
  return {
    name: "uuid_generate",
    description:
      "Generate one or more random version 4 UUIDs, optionally specifying how many to return.",
    method: "GET",
    path: "/uuid",
    operationId: "get_uuid_uuid_get",
    inputSchema: GenerateUuidInput,
    handler: async (input: GenerateUuidInput): Promise<UuidResponse> => {
      const parsed = GenerateUuidInput.parse(input);
      return new UuidClient(options).generateUuid(parsed);
    },
  };
}

export function createParseUuidTool(options: ClientOptions = {}): McpTool<ParseUuidInput, UuidResponse> {
  return {
    name: "uuid_parse",
    description: "Parse a UUID string, reporting whether it is valid and which spec version it uses.",
    method: "POST",
    path: "/uuid",
    operationId: "parse_uuid_uuid_post",
    inputSchema: ParseUuidInput,
    handler: async (input: ParseUuidInput): Promise<UuidResponse> => {
      const parsed = ParseUuidInput.parse(input);
      return new UuidClient(options).parseUuid(parsed);
    },
  };
}

export function createGenerateUuidByVersionTool(
  options: ClientOptions = {}
): McpTool<GenerateUuidByVersionInput, UuidResponse> {
  return {
    name: "uuid_generate_by_version",
    description:
      "Generate UUIDs for a specific spec version (0-5); v3 and v5 accept a namespace type and text value.",
    method: "GET",
    path: "/uuid/version/{version}",
    operationId: "get_uuid_by_version_uuid_version__version__get",
    inputSchema: GenerateUuidByVersionInput,
    handler: async (input: GenerateUuidByVersionInput): Promise<UuidResponse> => {
      const parsed = GenerateUuidByVersionInput.parse(input);
      return new UuidClient(options).generateUuidByVersion(parsed);
    },
  };
}

export type UuidMcpTool =
  | McpTool<GenerateUuidInput, UuidResponse>
  | McpTool<ParseUuidInput, UuidResponse>
  | McpTool<GenerateUuidByVersionInput, UuidResponse>;

export const MCP_TOOLS: readonly UuidMcpTool[] = [
  createGenerateUuidTool(),
  createParseUuidTool(),
  createGenerateUuidByVersionTool(),
];

export function findTool(name: string): UuidMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
