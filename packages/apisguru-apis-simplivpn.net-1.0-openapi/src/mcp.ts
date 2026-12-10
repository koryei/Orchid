import { z } from "zod";
import { SimpliVpnClient, type ApiResponse, type ClientOptions } from "./client.js";

const UsernameSchema = z
  .string()
  .min(1)
  .describe("The VPN account username. At least one character.");

const PasswordSchema = z
  .string()
  .min(1)
  .describe("The account password. At least one character.");

export const UsernameInput = z
  .object({
    username: UsernameSchema,
  })
  .strict();

export const RegisterInput = z
  .object({
    username: UsernameSchema,
    password: PasswordSchema,
    await: z
      .boolean()
      .optional()
      .describe("When true the registration waits for the account to become ready before responding."),
  })
  .strict();

export const LoginInput = z
  .object({
    username: UsernameSchema,
    password: PasswordSchema,
  })
  .strict();

export const EmptyInput = z.object({}).strict();

export type UsernameInput = z.infer<typeof UsernameInput>;
export type RegisterInput = z.infer<typeof RegisterInput>;
export type LoginInput = z.infer<typeof LoginInput>;
export type EmptyInput = z.infer<typeof EmptyInput>;

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

export function createDisableUserTool(options: ClientOptions = {}): McpTool<UsernameInput, ApiResponse> {
  return {
    name: "disable_user",
    description: "Disable a user's VPN access. Requires an authenticated user bearer token.",
    method: "POST",
    path: "/disable-user",
    operationId: "DisableUser",
    inputSchema: UsernameInput,
    handler: async (input: UsernameInput): Promise<ApiResponse> => {
      const parsed = UsernameInput.parse(input);
      return new SimpliVpnClient(options).disableUser({ username: parsed.username });
    },
  };
}

export function createEnableUserTool(options: ClientOptions = {}): McpTool<UsernameInput, ApiResponse> {
  return {
    name: "enable_user",
    description: "Enable a user's VPN access. Must be called with that user's bearer auth token.",
    method: "POST",
    path: "/enable-user",
    operationId: "EnableUser",
    inputSchema: UsernameInput,
    handler: async (input: UsernameInput): Promise<ApiResponse> => {
      const parsed = UsernameInput.parse(input);
      return new SimpliVpnClient(options).enableUser({ username: parsed.username });
    },
  };
}

export function createLoginTool(options: ClientOptions = {}): McpTool<LoginInput, ApiResponse> {
  return {
    name: "login",
    description:
      "Log a user in. The response carries a bearer auth token valid for seven days; re-login whenever a request returns unauthorized.",
    method: "POST",
    path: "/login",
    operationId: "Login",
    inputSchema: LoginInput,
    handler: async (input: LoginInput): Promise<ApiResponse> => {
      const parsed = LoginInput.parse(input);
      return new SimpliVpnClient(options).login({ username: parsed.username, password: parsed.password });
    },
  };
}

export function createRegisterTool(options: ClientOptions = {}): McpTool<RegisterInput, ApiResponse> {
  return {
    name: "register",
    description:
      "Register a VPN user account. Requires the admin API key. Check /username-available first; a new account is auto-enabled.",
    method: "POST",
    path: "/register",
    operationId: "Register",
    inputSchema: RegisterInput,
    handler: async (input: RegisterInput): Promise<ApiResponse> => {
      const parsed = RegisterInput.parse(input);
      const params: { username: string; password: string; await?: boolean } = {
        username: parsed.username,
        password: parsed.password,
      };
      if (parsed.await !== undefined) {
        params.await = parsed.await;
      }
      return new SimpliVpnClient(options).register(params);
    },
  };
}

export function createGetServerSummariesTool(options: ClientOptions = {}): McpTool<EmptyInput, ApiResponse> {
  return {
    name: "get_server_summaries",
    description: "List the per-server summaries of the SimpliVPN fleet.",
    method: "GET",
    path: "/server-summaries",
    operationId: "GetServerSummaries",
    inputSchema: EmptyInput,
    handler: async (input: EmptyInput): Promise<ApiResponse> => {
      EmptyInput.parse(input);
      return new SimpliVpnClient(options).getServerSummaries();
    },
  };
}

export function createGetServersTool(options: ClientOptions = {}): McpTool<EmptyInput, ApiResponse> {
  return {
    name: "get_servers",
    description: "List every VPN server exposed by SimpliVPN.",
    method: "GET",
    path: "/servers",
    operationId: "GetServers",
    inputSchema: EmptyInput,
    handler: async (input: EmptyInput): Promise<ApiResponse> => {
      EmptyInput.parse(input);
      return new SimpliVpnClient(options).getServers();
    },
  };
}

export function createUsernameAvailableTool(options: ClientOptions = {}): McpTool<UsernameInput, ApiResponse> {
  return {
    name: "username_available",
    description:
      "Check whether a username is free before registering an account. Requires the admin API key.",
    method: "POST",
    path: "/username-available",
    operationId: "UsernameAvailable",
    inputSchema: UsernameInput,
    handler: async (input: UsernameInput): Promise<ApiResponse> => {
      const parsed = UsernameInput.parse(input);
      return new SimpliVpnClient(options).usernameAvailable({ username: parsed.username });
    },
  };
}

export const MCP_TOOLS = [
  createDisableUserTool(),
  createEnableUserTool(),
  createLoginTool(),
  createRegisterTool(),
  createGetServerSummariesTool(),
  createGetServersTool(),
  createUsernameAvailableTool(),
] as const;

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
