import { z } from "zod";
import {
  TradeworksClient,
  type ApiResponse,
  type ClientOptions,
  type PasswordDTO,
  type TradingAccount,
  type UserDTO,
} from "./client.js";

export const PasswordDTOSchema = z
  .object({
    newPassword: z.string().min(1).optional().describe("The new password to set."),
    oldPassword: z.string().min(1).optional().describe("The current password, when required."),
  })
  .strict();

export const TradingAccountSchema = z
  .object({
    brokerServer: z.string().min(1).optional().describe("MT4 broker server hostname."),
    magickUsername: z.string().min(1).optional().describe("Tradeworks username owning the account."),
    password: z.string().min(1).optional().describe("MT4 account password."),
    username: z.string().min(1).optional().describe("MT4 account login name."),
  })
  .strict();

export const UserSchema = z
  .object({
    affiliateId: z.string().min(1).optional().describe("Affiliate identifier attributed to the signup."),
    email: z.string().min(1).optional().describe("Email address of the new user."),
    firstName: z.string().min(1).optional().describe("Given name."),
    lastName: z.string().min(1).optional().describe("Family name."),
    password: z.string().min(1).optional().describe("Initial password."),
    subscriptionType: z.string().min(1).optional().describe("Subscription tier requested."),
    username: z.string().min(1).optional().describe("Unique Tradeworks username."),
  })
  .strict();

export const GetStrategyInput = z
  .object({
    strategyId: z.string().min(1).describe("Identifier of the strategy to fetch."),
  })
  .strict();

export const GetTemplateStrategiesInput = z.object({}).strict();

export const AddTradingAccountInput = z
  .object({
    account: TradingAccountSchema.describe("Trading account details to register."),
  })
  .strict();

export const UpdateTradingAccountPasswordInput = z
  .object({
    username: z.string().min(1).describe("Tradeworks username."),
    brokerserver: z.string().min(1).describe("MT4 broker server."),
    mt4username: z.string().min(1).describe("MT4 account login."),
    password: PasswordDTOSchema.describe("Old and new password pair."),
  })
  .strict();

export const CreateUserInput = z
  .object({
    user: UserSchema.describe("User details for the new Tradeworks account."),
  })
  .strict();

export const CheckEmailAvailableInput = z
  .object({
    email: z.string().min(1).describe("Email address to test for availability."),
  })
  .strict();

export const UpdateUserPasswordInput = z
  .object({
    username: z.string().min(1).describe("Tradeworks username."),
    password: PasswordDTOSchema.describe("Old and new password pair."),
  })
  .strict();

export const CheckUsernameAvailableInput = z
  .object({
    username: z.string().min(1).describe("Username to test for availability."),
  })
  .strict();

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<ApiResponse>;
}

export function createGetStrategyTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetStrategyInput>> {
  return {
    name: "get_strategy",
    description: "Fetch a single trading strategy definition by its identifier.",
    method: "GET",
    path: "/strategies/strategyId/{strategyId}",
    operationId: "getStrategiesStrategyIdStrategyId",
    inputSchema: GetStrategyInput,
    handler: async (input) => {
      const parsed = GetStrategyInput.parse(input);
      return new TradeworksClient(options).getStrategy(parsed.strategyId);
    },
  };
}

export function createGetTemplateStrategiesTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof GetTemplateStrategiesInput>> {
  return {
    name: "get_template_strategies",
    description: "List every template strategy available on the Tradeworks platform.",
    method: "GET",
    path: "/strategies/templates",
    operationId: "getStrategiesTemplates",
    inputSchema: GetTemplateStrategiesInput,
    handler: async (input) => {
      GetTemplateStrategiesInput.parse(input);
      return new TradeworksClient(options).getTemplateStrategies();
    },
  };
}

export function createAddTradingAccountTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof AddTradingAccountInput>> {
  return {
    name: "add_trading_account",
    description: "Register a new MT4 trading account with the Tradeworks platform.",
    method: "POST",
    path: "/tradingAccounts",
    operationId: "postTradingAccounts",
    inputSchema: AddTradingAccountInput,
    handler: async (input) => {
      const parsed = AddTradingAccountInput.parse(input);
      const account: TradingAccount = parsed.account;
      return new TradeworksClient(options).addTradingAccount(account);
    },
  };
}

export function createUpdateTradingAccountPasswordTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof UpdateTradingAccountPasswordInput>> {
  return {
    name: "update_trading_account_password",
    description: "Change the password of an MT4 trading account bound to a Tradeworks user.",
    method: "PUT",
    path: "/tradingAccounts/password/{username}/{brokerserver}/{mt4username}",
    operationId: "putTradingAccountsPasswordUsernameBrokerserverMt4username",
    inputSchema: UpdateTradingAccountPasswordInput,
    handler: async (input) => {
      const parsed = UpdateTradingAccountPasswordInput.parse(input);
      const password: PasswordDTO = parsed.password;
      return new TradeworksClient(options).updateTradingAccountPassword({
        username: parsed.username,
        brokerserver: parsed.brokerserver,
        mt4username: parsed.mt4username,
        password,
      });
    },
  };
}

export function createCreateUserTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CreateUserInput>> {
  return {
    name: "create_user",
    description: "Create a new Tradeworks user account.",
    method: "POST",
    path: "/users",
    operationId: "postUsers",
    inputSchema: CreateUserInput,
    handler: async (input) => {
      const parsed = CreateUserInput.parse(input);
      const user: UserDTO = parsed.user;
      return new TradeworksClient(options).createUser(user);
    },
  };
}

export function createCheckEmailAvailableTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CheckEmailAvailableInput>> {
  return {
    name: "check_email_available",
    description: "Check whether an email address is still available for registration.",
    method: "GET",
    path: "/users/email/{email}",
    operationId: "getUsersEmailEmail",
    inputSchema: CheckEmailAvailableInput,
    handler: async (input) => {
      const parsed = CheckEmailAvailableInput.parse(input);
      return new TradeworksClient(options).checkEmailAvailable(parsed.email);
    },
  };
}

export function createUpdateUserPasswordTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof UpdateUserPasswordInput>> {
  return {
    name: "update_user_password",
    description: "Update the password of an existing Tradeworks user.",
    method: "PUT",
    path: "/users/password/{username}",
    operationId: "putUsersPasswordUsername",
    inputSchema: UpdateUserPasswordInput,
    handler: async (input) => {
      const parsed = UpdateUserPasswordInput.parse(input);
      const password: PasswordDTO = parsed.password;
      return new TradeworksClient(options).updateUserPassword({
        username: parsed.username,
        password,
      });
    },
  };
}

export function createCheckUsernameAvailableTool(
  options: ClientOptions = {}
): McpTool<z.infer<typeof CheckUsernameAvailableInput>> {
  return {
    name: "check_username_available",
    description: "Check whether a Tradeworks username is still available.",
    method: "GET",
    path: "/users/username/{username}",
    operationId: "getUsersUsernameUsername",
    inputSchema: CheckUsernameAvailableInput,
    handler: async (input) => {
      const parsed = CheckUsernameAvailableInput.parse(input);
      return new TradeworksClient(options).checkUsernameAvailable(parsed.username);
    },
  };
}

export type McpToolInput =
  | z.infer<typeof GetStrategyInput>
  | z.infer<typeof GetTemplateStrategiesInput>
  | z.infer<typeof AddTradingAccountInput>
  | z.infer<typeof UpdateTradingAccountPasswordInput>
  | z.infer<typeof CreateUserInput>
  | z.infer<typeof CheckEmailAvailableInput>
  | z.infer<typeof UpdateUserPasswordInput>
  | z.infer<typeof CheckUsernameAvailableInput>;

export const MCP_TOOLS: readonly McpTool<McpToolInput>[] = [
  createGetStrategyTool() as McpTool<McpToolInput>,
  createGetTemplateStrategiesTool() as McpTool<McpToolInput>,
  createAddTradingAccountTool() as McpTool<McpToolInput>,
  createUpdateTradingAccountPasswordTool() as McpTool<McpToolInput>,
  createCreateUserTool() as McpTool<McpToolInput>,
  createCheckEmailAvailableTool() as McpTool<McpToolInput>,
  createUpdateUserPasswordTool() as McpTool<McpToolInput>,
  createCheckUsernameAvailableTool() as McpTool<McpToolInput>,
];

export function findTool(name: string): McpTool<McpToolInput> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
