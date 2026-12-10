import { z } from "zod";
import {
  JournyClient,
  type ApiKeyDetails,
  type ApiMessage,
  type ClientOptions,
  type EventList,
  type PropertyList,
  type SegmentList,
  type TrackingSnippetResult,
  type UpsertMessage,
  type ValidityResult,
} from "./client.js";

const AccountIdentification = z
  .object({
    accountId: z.string().min(1).optional().describe("Unique identifier for the account in your database."),
    domain: z.string().min(1).optional().describe("The domain associated with the account, e.g. acme-inc.com."),
  })
  .strict()
  .refine((value) => value.accountId !== undefined || value.domain !== undefined, {
    message: "Account identification requires an accountId, a domain or both.",
  });

const UserIdentification = z
  .object({
    userId: z.string().min(1).optional().describe("Unique identifier for the user in your database."),
    email: z.string().min(1).optional().describe("Email address of the user."),
  })
  .strict()
  .refine((value) => value.userId !== undefined || value.email !== undefined, {
    message: "User identification requires a userId, an email or both.",
  });

const PropertyValue = z.union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.null()]);
const PropertiesSchema = z.record(PropertyValue);
const MetadataSchema = z.record(z.union([z.string(), z.number(), z.boolean()]));

const EventIdentification = z
  .object({
    account: AccountIdentification.optional(),
    user: UserIdentification.optional(),
  })
  .strict()
  .refine((value) => value.account !== undefined || value.user !== undefined, {
    message: "Event identification requires a user, an account or both.",
  });

export const DeleteAccountInput = z
  .object({ identification: AccountIdentification })
  .strict()
  .describe("Delete an account.");
export type DeleteAccountInput = z.infer<typeof DeleteAccountInput>;

export const UpsertAccountInput = z
  .object({ identification: AccountIdentification, properties: PropertiesSchema.optional() })
  .strict()
  .describe("Update properties and members of an account.");
export type UpsertAccountInput = z.infer<typeof UpsertAccountInput>;

export const AccountUsersInput = z
  .object({
    account: AccountIdentification,
    users: z
      .array(z.object({ identification: UserIdentification }).strict())
      .min(1)
      .max(100)
      .describe("Up to 100 users to attach to or detach from the account."),
  })
  .strict();
export type AccountUsersInput = z.infer<typeof AccountUsersInput>;

export const LinkInput = z
  .object({
    deviceId: z.string().min(1).describe("Value of the __journey cookie set by the JavaScript snippet."),
    identification: UserIdentification,
  })
  .strict();
export type LinkInput = z.infer<typeof LinkInput>;

export const TrackEventInput = z
  .object({
    identification: EventIdentification,
    name: z.string().min(1).describe("Event name, written in past tense, e.g. signed_in."),
    metadata: MetadataSchema.optional().describe("Event metadata such as amount or plan."),
    triggeredAt: z.string().min(1).optional().describe("ISO 8601 datetime, defaults to now."),
  })
  .strict();
export type TrackEventInput = z.infer<typeof TrackEventInput>;

export const TrackingSnippetInput = z
  .object({ domain: z.string().min(1).describe("The website domain to receive a snippet for.") })
  .strict();
export type TrackingSnippetInput = z.infer<typeof TrackingSnippetInput>;

export const DeleteUserInput = z
  .object({ identification: UserIdentification })
  .strict()
  .describe("Delete a user.");
export type DeleteUserInput = z.infer<typeof DeleteUserInput>;

export const UpsertUserInput = z
  .object({ identification: UserIdentification, properties: PropertiesSchema.optional() })
  .strict()
  .describe("Update properties of a user.");
export type UpsertUserInput = z.infer<typeof UpsertUserInput>;

export const EmptyInput = z.object({}).strict();
export type EmptyInput = z.infer<typeof EmptyInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createDeleteAccountTool(options: ClientOptions = {}): McpTool<DeleteAccountInput, ApiMessage> {
  return {
    name: "delete_account",
    description: "Delete an account identified by accountId, domain or both.",
    method: "DELETE",
    path: "/accounts",
    operationId: "deleteAccount",
    inputSchema: DeleteAccountInput,
    handler: async (input) => new JournyClient(options).deleteAccount(DeleteAccountInput.parse(input)),
  };
}

export function createUpsertAccountTool(options: ClientOptions = {}): McpTool<UpsertAccountInput, UpsertMessage> {
  return {
    name: "upsert_account",
    description: "Create or update an account and set its properties.",
    method: "POST",
    path: "/accounts/upsert",
    operationId: "upsertAccount",
    inputSchema: UpsertAccountInput,
    handler: async (input) => new JournyClient(options).upsertAccount(UpsertAccountInput.parse(input)),
  };
}

export function createAddUserToAccountTool(options: ClientOptions = {}): McpTool<AccountUsersInput, ApiMessage> {
  return {
    name: "add_user_to_account",
    description: "Attach up to 100 users to an account.",
    method: "POST",
    path: "/accounts/users/add",
    operationId: "addUserToAccount",
    inputSchema: AccountUsersInput,
    handler: async (input) => new JournyClient(options).addUserToAccount(AccountUsersInput.parse(input)),
  };
}

export function createRemoveUserFromAccountTool(options: ClientOptions = {}): McpTool<AccountUsersInput, void> {
  return {
    name: "remove_user_from_account",
    description: "Detach up to 100 users from an account.",
    method: "POST",
    path: "/accounts/users/remove",
    operationId: "removeUserFromAccount",
    inputSchema: AccountUsersInput,
    handler: async (input) => new JournyClient(options).removeUserFromAccount(AccountUsersInput.parse(input)),
  };
}

export function createGetEventsTool(options: ClientOptions = {}): McpTool<EmptyInput, EventList> {
  return {
    name: "get_events",
    description: "List the events defined for the workspace.",
    method: "GET",
    path: "/events",
    operationId: "getEvents",
    inputSchema: EmptyInput,
    handler: async () => new JournyClient(options).getEvents(),
  };
}

export function createTrackJourneyEventTool(options: ClientOptions = {}): McpTool<TrackEventInput, ApiMessage> {
  return {
    name: "track_journey_event",
    description: "Track an event through the deprecated POST /events endpoint.",
    method: "POST",
    path: "/events",
    operationId: "trackJourneyEvent",
    inputSchema: TrackEventInput,
    handler: async (input) => new JournyClient(options).trackJourneyEvent(TrackEventInput.parse(input)),
  };
}

export function createLinkTool(options: ClientOptions = {}): McpTool<LinkInput, ApiMessage> {
  return {
    name: "link_web_activity",
    description: "Link anonymous web activity to a known user.",
    method: "POST",
    path: "/link",
    operationId: "link",
    inputSchema: LinkInput,
    handler: async (input) => new JournyClient(options).link(LinkInput.parse(input)),
  };
}

export function createGetAccountPropertiesTool(options: ClientOptions = {}): McpTool<EmptyInput, PropertyList> {
  return {
    name: "get_account_properties",
    description: "List the account properties available in the workspace.",
    method: "GET",
    path: "/properties/accounts",
    operationId: "getAccountProperties",
    inputSchema: EmptyInput,
    handler: async () => new JournyClient(options).getAccountProperties(),
  };
}

export function createGetUserPropertiesTool(options: ClientOptions = {}): McpTool<EmptyInput, PropertyList> {
  return {
    name: "get_user_properties",
    description: "List the user properties available in the workspace.",
    method: "GET",
    path: "/properties/users",
    operationId: "getUserProperties",
    inputSchema: EmptyInput,
    handler: async () => new JournyClient(options).getUserProperties(),
  };
}

export function createGetAccountSegmentsTool(options: ClientOptions = {}): McpTool<EmptyInput, SegmentList> {
  return {
    name: "get_account_segments",
    description: "List the account segments available in the workspace.",
    method: "GET",
    path: "/segments/accounts",
    operationId: "getAccountSegments",
    inputSchema: EmptyInput,
    handler: async () => new JournyClient(options).getAccountSegments(),
  };
}

export function createGetUserSegmentsTool(options: ClientOptions = {}): McpTool<EmptyInput, SegmentList> {
  return {
    name: "get_user_segments",
    description: "List the user segments available in the workspace.",
    method: "GET",
    path: "/segments/users",
    operationId: "getUserSegments",
    inputSchema: EmptyInput,
    handler: async () => new JournyClient(options).getUserSegments(),
  };
}

export function createTrackEventTool(options: ClientOptions = {}): McpTool<TrackEventInput, ApiMessage> {
  return {
    name: "track_event",
    description: "Track an event for a user, an account or both.",
    method: "POST",
    path: "/track",
    operationId: "trackEvent",
    inputSchema: TrackEventInput,
    handler: async (input) => new JournyClient(options).trackEvent(TrackEventInput.parse(input)),
  };
}

export function createGetTrackingSnippetTool(
  options: ClientOptions = {}
): McpTool<TrackingSnippetInput, TrackingSnippetResult> {
  return {
    name: "get_tracking_snippet",
    description: "Get the JavaScript tracking snippet for a website domain.",
    method: "GET",
    path: "/tracking/snippet",
    operationId: "getTrackingSnippet",
    inputSchema: TrackingSnippetInput,
    handler: async (input) => new JournyClient(options).getTrackingSnippet(TrackingSnippetInput.parse(input)),
  };
}

export function createDeleteUserTool(options: ClientOptions = {}): McpTool<DeleteUserInput, ApiMessage> {
  return {
    name: "delete_user",
    description: "Delete a user identified by userId, email or both.",
    method: "DELETE",
    path: "/users",
    operationId: "deleteUser",
    inputSchema: DeleteUserInput,
    handler: async (input) => new JournyClient(options).deleteUser(DeleteUserInput.parse(input)),
  };
}

export function createUpsertUserTool(options: ClientOptions = {}): McpTool<UpsertUserInput, UpsertMessage> {
  return {
    name: "upsert_user",
    description: "Create or update a user and set its properties.",
    method: "POST",
    path: "/users/upsert",
    operationId: "upsertUser",
    inputSchema: UpsertUserInput,
    handler: async (input) => new JournyClient(options).upsertUser(UpsertUserInput.parse(input)),
  };
}

export function createGetValidityTool(options: ClientOptions = {}): McpTool<EmptyInput, ValidityResult> {
  return {
    name: "get_validity",
    description: "Validate the API key and read the permissions it grants.",
    method: "GET",
    path: "/validate",
    operationId: "getValidity",
    inputSchema: EmptyInput,
    handler: async () => new JournyClient(options).getValidity(),
  };
}

export const MCP_TOOLS = [
  createDeleteAccountTool(),
  createUpsertAccountTool(),
  createAddUserToAccountTool(),
  createRemoveUserFromAccountTool(),
  createGetEventsTool(),
  createTrackJourneyEventTool(),
  createLinkTool(),
  createGetAccountPropertiesTool(),
  createGetUserPropertiesTool(),
  createGetAccountSegmentsTool(),
  createGetUserSegmentsTool(),
  createTrackEventTool(),
  createGetTrackingSnippetTool(),
  createDeleteUserTool(),
  createUpsertUserTool(),
  createGetValidityTool(),
] as const;

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export type ApiKeyPermissionDetails = ApiKeyDetails;
