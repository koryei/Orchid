import { z } from "zod";
import { FrontlineClient, type ClientOptions, type FrontlineUser } from "./client.js";

export const FetchUserInput = z
  .object({
    sid: z
      .string()
      .min(1)
      .describe("The SID or identity of the Frontline User resource to fetch."),
  })
  .strict();

export type FetchUserInput = z.infer<typeof FetchUserInput>;

export const UpdateUserInput = z
  .object({
    sid: z
      .string()
      .min(1)
      .describe("The SID or identity of the Frontline User resource to update."),
    avatar: z.string().describe("The avatar URL shown in the Frontline application.").optional(),
    friendlyName: z.string().describe("The string you assigned to describe the User.").optional(),
    isAvailable: z
      .boolean()
      .describe("Whether the User is available for new conversations.")
      .optional(),
    state: z
      .enum(["active", "deactivated"])
      .describe("Current state of this user.")
      .optional(),
  })
  .strict();

export type UpdateUserInput = z.infer<typeof UpdateUserInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<FrontlineUser>;
}

export function createFetchUserTool(options: ClientOptions = {}): McpTool<FetchUserInput> {
  return {
    name: "fetch_user",
    description: "Fetch a single Frontline user by SID or identity, returning its profile fields.",
    method: "GET",
    path: "/v1/Users/{Sid}",
    operationId: "FetchUser",
    inputSchema: FetchUserInput,
    handler: async (input: FetchUserInput): Promise<FrontlineUser> => {
      const parsed = FetchUserInput.parse(input);
      return new FrontlineClient(options).fetchUser({ sid: parsed.sid });
    },
  };
}

export function createUpdateUserTool(options: ClientOptions = {}): McpTool<UpdateUserInput> {
  return {
    name: "update_user",
    description:
      "Update an existing Frontline user's avatar, friendly name, availability, or active state.",
    method: "POST",
    path: "/v1/Users/{Sid}",
    operationId: "UpdateUser",
    inputSchema: UpdateUserInput,
    handler: async (input: UpdateUserInput): Promise<FrontlineUser> => {
      const parsed = UpdateUserInput.parse(input);
      return new FrontlineClient(options).updateUser(parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<FetchUserInput | UpdateUserInput>[] = [
  createFetchUserTool(),
  createUpdateUserTool(),
];

export function findTool(
  name: string
): McpTool<FetchUserInput | UpdateUserInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
