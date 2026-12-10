import { z } from "zod";
import {
  CLIENT_TOKEN_KINDS,
  USER_TOKEN_KINDS,
  PhantAuthClient,
  type Client,
  type ClientOptions,
  type Domain,
  type Fleet,
  type Team,
  type Tenant,
  type User,
} from "./client.js";

const AddressSchema = z
  .object({
    country: z.string().optional().describe("Country name component."),
    formatted: z.string().optional().describe("Full mailing address, formatted for display."),
    locality: z.string().optional().describe("City or locality component."),
    postal_code: z.string().optional().describe("Zip code or postal code component."),
    region: z.string().optional().describe("State, province, prefecture, or region component."),
    street_address: z.string().optional().describe("Full street address component."),
  })
  .strict();

export const UserInputSchema = z
  .object({
    sub: z.string().optional().describe("Subject - user identifier at the issuer."),
    name: z.string().optional().describe("Full name in displayable form."),
    given_name: z.string().optional().describe("Given name(s) or first name(s)."),
    family_name: z.string().optional().describe("Surname(s) or last name(s)."),
    middle_name: z.string().optional().describe("Middle name(s)."),
    nickname: z.string().optional().describe("Casual name of the user."),
    preferred_username: z.string().optional().describe("Shorthand name used at the relying party."),
    profile: z.string().optional().describe("URL of the user's profile page."),
    picture: z.string().optional().describe("URL of the user's profile picture."),
    website: z.string().optional().describe("URL of the user's webpage or blog."),
    email: z.string().optional().describe("Preferred email address."),
    email_verified: z.boolean().optional().describe("True if the email address has been verified."),
    gender: z.string().optional().describe("Gender: female, male or unknown."),
    birthdate: z.string().optional().describe("Birthday in ISO 8601 YYYY-MM-DD format."),
    zoneinfo: z.string().optional().describe("Time zone from the zoneinfo database."),
    locale: z.string().optional().describe("Locale as a BCP47 language tag."),
    phone_number: z.string().optional().describe("Preferred telephone number."),
    phone_number_verified: z.boolean().optional().describe("True if the phone number has been verified."),
    address: AddressSchema.optional().describe("Preferred postal address."),
    password: z.string().optional().describe("The user's generated password."),
    updated_at: z.number().optional().describe("Seconds since the epoch of the last update."),
  })
  .strict();

export const ClientInputSchema = z
  .object({
    client_id: z.string().min(1).describe("OAuth 2.0 client identifier string."),
    client_name: z.string().optional().describe("Human-readable client name."),
    client_secret: z.string().optional().describe("OAuth 2.0 client secret string."),
    client_uri: z.string().optional().describe("URL of a web page about the client."),
    logo_email: z.string().optional().describe("Email address used to generate a gravatar logo_uri."),
    logo_uri: z.string().optional().describe("URL referencing a logo for the client."),
    policy_uri: z.string().optional().describe("URL of the client's privacy policy."),
    tos_uri: z.string().optional().describe("URL of the client's terms of service."),
    software_id: z.string().optional().describe("Identifier assigned by the client developer."),
    software_version: z.string().optional().describe("Version identifier of the client software."),
    token_endpoint_auth_method: z.string().optional().describe("Requested token endpoint auth method."),
    scope: z.string().optional().describe("Space-separated list of scope values."),
    grant_types: z.array(z.string()).optional().describe("OAuth 2.0 grant types the client can use."),
    response_types: z.array(z.string()).optional().describe("OAuth 2.0 response types the client can use."),
    redirect_uris: z.array(z.string()).optional().describe("Redirection URIs for redirect-based flows."),
    contacts: z.array(z.string()).optional().describe("Ways to contact the client, typically emails."),
  })
  .strict();

export const ClientIdInput = z
  .object({
    client_id: z.string().min(1).describe("A client ID or email address."),
  })
  .strict();

export const ClientTokenInput = z
  .object({
    client_id: z.string().min(1).describe("A client ID or email address."),
    kind: z
      .enum(CLIENT_TOKEN_KINDS)
      .describe("Token type to generate: registration, selfie or plain."),
  })
  .strict();

export const DomainInput = z
  .object({
    domainname: z.string().min(1).describe("Fully qualified DNS name of the domain, e.g. phantauth.net."),
  })
  .strict();

export const FleetInput = z
  .object({
    fleetname: z.string().min(1).describe("Identifier or email address of the fleet."),
  })
  .strict();

export const TeamInput = z
  .object({
    teamname: z.string().min(1).describe("Identifier or email address of the team."),
  })
  .strict();

export const TenantInput = z
  .object({
    tenantname: z.string().min(1).describe("Full DNS domain name of the tenant, e.g. default or faker."),
  })
  .strict();

export const UsernameInput = z
  .object({
    username: z.string().min(1).describe("The username or email used for generation purposes."),
  })
  .strict();

export const UserTokenInput = z
  .object({
    username: z.string().min(1).describe("A username or email address."),
    kind: z
      .enum(USER_TOKEN_KINDS)
      .describe("Token type to generate: access, refresh, authorization, id, selfie or plain."),
    scope: z.string().optional().describe("OpenID Connect scope requested for the token."),
  })
  .strict();

export type UserInput = z.infer<typeof UserInputSchema>;
export type ClientInput = z.infer<typeof ClientInputSchema>;
export type ClientIdInput = z.infer<typeof ClientIdInput>;
export type ClientTokenInput = z.infer<typeof ClientTokenInput>;
export type DomainInput = z.infer<typeof DomainInput>;
export type FleetInput = z.infer<typeof FleetInput>;
export type TeamInput = z.infer<typeof TeamInput>;
export type TenantInput = z.infer<typeof TenantInput>;
export type UsernameInput = z.infer<typeof UsernameInput>;
export type UserTokenInput = z.infer<typeof UserTokenInput>;

export interface McpTool<TInput, TResult> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly responseKind: "json" | "text";
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TResult>;
}

function makeTool<TInput, TResult>(
  options: ClientOptions,
  tool: Omit<McpTool<TInput, TResult>, "handler"> & {
    call: (client: PhantAuthClient, input: TInput) => Promise<TResult>;
  },
): McpTool<TInput, TResult> {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    responseKind: tool.responseKind,
    inputSchema: tool.inputSchema,
    handler: async (input: TInput): Promise<TResult> => {
      const parsed = tool.inputSchema.parse(input);
      return tool.call(new PhantAuthClient(options), parsed);
    },
  };
}

export function createClientSelfieTool(options: ClientOptions = {}): McpTool<ClientInput, string> {
  return makeTool<ClientInput, string>(options, {
    name: "create_client_selfie",
    description:
      "Create an opaque selfie token from client data. The token can later be used as a client ID, so the client properties are taken from the token.",
    method: "POST",
    path: "/client",
    operationId: "createClientSelfie",
    responseKind: "text",
    inputSchema: ClientInputSchema,
    call: (client, input) => client.createClientSelfie(input),
  });
}

export function createGetClientTool(options: ClientOptions = {}): McpTool<ClientIdInput, Client> {
  return makeTool<ClientIdInput, Client>(options, {
    name: "get_client",
    description:
      "Generate a random OpenID Connect client deterministically from a client ID. Dot or space characters in the ID produce the client name.",
    method: "GET",
    path: "/client/{client_id}",
    operationId: "getClient",
    responseKind: "json",
    inputSchema: ClientIdInput,
    call: (client, input) => client.getClient(input.client_id),
  });
}

export function createGetClientTokenTool(options: ClientOptions = {}): McpTool<ClientTokenInput, string> {
  return makeTool<ClientTokenInput, string>(options, {
    name: "get_client_token",
    description: "Generate an OpenID Connect token of the given kind for a client, mainly for testing purposes.",
    method: "GET",
    path: "/client/{client_id}/token/{kind}",
    operationId: "getClientToken",
    responseKind: "text",
    inputSchema: ClientTokenInput,
    call: (client, input) => client.getClientToken(input.client_id, input.kind),
  });
}

export function createGetDomainTool(options: ClientOptions = {}): McpTool<DomainInput, Domain> {
  return makeTool<DomainInput, Domain>(options, {
    name: "get_domain",
    description: "Get the configuration data of a PhantAuth domain, including its tenants. Used for diagnostics.",
    method: "GET",
    path: "/domain/{domainname}",
    operationId: "getDomain",
    responseKind: "json",
    inputSchema: DomainInput,
    call: (client, input) => client.getDomain(input.domainname),
  });
}

export function createGetFleetTool(options: ClientOptions = {}): McpTool<FleetInput, Fleet> {
  return makeTool<FleetInput, Fleet>(options, {
    name: "get_fleet",
    description:
      "Generate a random group of clients (a fleet) deterministically from a fleet name. Members are generated from the fleet name.",
    method: "GET",
    path: "/fleet/{fleetname}",
    operationId: "getFleet",
    responseKind: "json",
    inputSchema: FleetInput,
    call: (client, input) => client.getFleet(input.fleetname),
  });
}

export function createGetTeamTool(options: ClientOptions = {}): McpTool<TeamInput, Team> {
  return makeTool<TeamInput, Team>(options, {
    name: "get_team",
    description:
      "Generate a random group of users (a team) deterministically from a team name. Members are generated from the team name.",
    method: "GET",
    path: "/team/{teamname}",
    operationId: "getTeam",
    responseKind: "json",
    inputSchema: TeamInput,
    call: (client, input) => client.getTeam(input.teamname),
  });
}

export function createGetTenantTool(options: ClientOptions = {}): McpTool<TenantInput, Tenant> {
  return makeTool<TenantInput, Tenant>(options, {
    name: "get_tenant",
    description: "Get the configuration data of a PhantAuth tenant. Used for diagnostics in tenant customization.",
    method: "GET",
    path: "/tenant/{tenantname}",
    operationId: "getTenant",
    responseKind: "json",
    inputSchema: TenantInput,
    call: (client, input) => client.getTenant(input.tenantname),
  });
}

export function createUserSelfieTool(options: ClientOptions = {}): McpTool<UserInput, string> {
  return makeTool<UserInput, string>(options, {
    name: "create_user_selfie",
    description:
      "Create an opaque selfie token from user data. The token can later be used as a login name, so the user properties are taken from the token.",
    method: "POST",
    path: "/user",
    operationId: "createUserSelfie",
    responseKind: "text",
    inputSchema: UserInputSchema,
    call: (client, input) => client.createUserSelfie(input),
  });
}

export function createGetUserTool(options: ClientOptions = {}): McpTool<UsernameInput, User> {
  return makeTool<UsernameInput, User>(options, {
    name: "get_user",
    description:
      "Generate a random OpenID Connect user deterministically from a username. An email address customizes the picture via gravatar.",
    method: "GET",
    path: "/user/{username}",
    operationId: "getUser",
    responseKind: "json",
    inputSchema: UsernameInput,
    call: (client, input) => client.getUser(input.username),
  });
}

export function createGetUserTokenTool(options: ClientOptions = {}): McpTool<UserTokenInput, string> {
  return makeTool<UserTokenInput, string>(options, {
    name: "get_user_token",
    description:
      "Generate an OpenID Connect token of the given kind for a user, avoiding a full authentication flow in tests.",
    method: "GET",
    path: "/user/{username}/token/{kind}",
    operationId: "getUserToken",
    responseKind: "text",
    inputSchema: UserTokenInput,
    call: (client, input) => client.getUserToken(input.username, input.kind, input.scope),
  });
}

export const MCP_TOOLS = [
  createClientSelfieTool(),
  createGetClientTool(),
  createGetClientTokenTool(),
  createGetDomainTool(),
  createGetFleetTool(),
  createGetTeamTool(),
  createGetTenantTool(),
  createUserSelfieTool(),
  createGetUserTool(),
  createGetUserTokenTool(),
] as const;

export type McpToolEntry = (typeof MCP_TOOLS)[number];

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
