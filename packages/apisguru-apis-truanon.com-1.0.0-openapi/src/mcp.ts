import { z } from "zod";
import {
  TruAnonClient,
  type ClientOptions,
  type MemberProfile,
  type ProofToken,
} from "./client.js";

export const MemberParamsInput = z
  .object({
    id: z.string().min(1).describe("This is your unique username or member ID."),
    service: z
      .string()
      .min(1)
      .describe("The service name given to you by TruAnon, usually the root domain of your site."),
  })
  .strict();

export type MemberParamsInput = z.infer<typeof MemberParamsInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createGetProfileTool(
  options: ClientOptions = {}
): McpTool<MemberParamsInput, MemberProfile> {
  return {
    name: "get_profile",
    description:
      "Request confirmed profile data from TruAnon for your unique member ID and service identifier.",
    method: "GET",
    path: "/api/get_profile",
    operationId: "getProfile",
    inputSchema: MemberParamsInput,
    handler: async (input: MemberParamsInput): Promise<MemberProfile> => {
      const parsed = MemberParamsInput.parse(input);
      const client = new TruAnonClient(options);
      return client.getProfile(parsed);
    },
  };
}

export function createGetTokenTool(
  options: ClientOptions = {}
): McpTool<MemberParamsInput, ProofToken> {
  return {
    name: "get_token",
    description:
      "Request a TruAnon Proof token so the member can confirm identity in the verifyProfile popup interface.",
    method: "GET",
    path: "/api/request_token",
    operationId: "getToken",
    inputSchema: MemberParamsInput,
    handler: async (input: MemberParamsInput): Promise<ProofToken> => {
      const parsed = MemberParamsInput.parse(input);
      const client = new TruAnonClient(options);
      return client.getToken(parsed);
    },
  };
}

export type TruAnonTool =
  | McpTool<MemberParamsInput, MemberProfile>
  | McpTool<MemberParamsInput, ProofToken>;

export const MCP_TOOLS: readonly TruAnonTool[] = [createGetProfileTool(), createGetTokenTool()];

export function findTool(name: string): TruAnonTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
