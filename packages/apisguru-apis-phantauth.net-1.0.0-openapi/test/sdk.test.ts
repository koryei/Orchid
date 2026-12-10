import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CLIENT_TOKEN_KINDS,
  PhantAuthClient,
  SDK_ENDPOINTS,
  USER_TOKEN_KINDS,
  createClient,
} from "../src/client.js";
import {
  ClientInputSchema,
  ClientTokenInput,
  MCP_TOOLS,
  UserTokenInput,
  UsernameInput,
  createGetClientTool,
  createGetUserTokenTool,
  createGetUserTool,
  createUserSelfieTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const USER_SAMPLE = {
  "@id": "https://phantauth.net/user/john.smith",
  sub: "john.smith",
  name: "John Smith",
  given_name: "John",
  family_name: "Smith",
  email: "john.smith.XPKEFHI@mailinator.com",
  email_verified: false,
  gender: "male",
  picture: "https://www.gravatar.com/avatar/54c27dd1891df67163ef53616549933f?s=256",
  address: { country: "USA", locality: "San Francisco", postal_code: "98239" },
  updated_at: 1518220800,
};

const CLIENT_SAMPLE = {
  "@id": "https://phantauth.net/client/magic.toolbox",
  client_id: "magic.toolbox",
  client_name: "Magic Toolbox",
  client_secret: "O68dVlLk",
  logo_email: "magic.toolbox.OUUWE4A@mailinator.com",
};

const TEAM_SAMPLE = {
  "@id": "https://phantauth.net/team/dream.team",
  sub: "dream.team",
  name: "Dream Team",
  members: [USER_SAMPLE],
};

const FLEET_SAMPLE = {
  "@id": "https://phantauth.net/fleet/blue.fleet",
  sub: "blue.fleet",
  name: "Blue Fleet",
  members: [CLIENT_SAMPLE],
};

const TENANT_SAMPLE = {
  "@id": "https://phantauth.net/_faker/tenant/faker",
  sub: "faker",
  issuer: "https://phantauth.net/_faker",
  name: "PhantAuth Faker",
  factories: ["team", "user"],
  domain: false,
  subtenant: false,
};

const DOMAIN_SAMPLE = {
  "@id": "https://phantauth.net/domain/phantauth.net",
  sub: "phantauth.net",
  name: "PhantAuth Domain",
  members: [TENANT_SAMPLE],
};

const TOKEN_SAMPLE = "eyJlbmMiOiJBMjU2R0NNIiwiYWxnIjoiZGlyIn0.token.value";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function textResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all ten OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(
      [
        "GET /client/{client_id}",
        "GET /client/{client_id}/token/{kind}",
        "GET /domain/{domainname}",
        "GET /fleet/{fleetname}",
        "GET /team/{teamname}",
        "GET /tenant/{tenantname}",
        "GET /user/{username}",
        "GET /user/{username}/token/{kind}",
        "POST /client",
        "POST /user",
      ].sort()
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(typeof endpoint.operationId).toBe("string");
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(10);
    const toolKeys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("get_user")?.path).toBe("/user/{username}");
    expect(findTool("get_user_token")?.path).toBe("/user/{username}/token/{kind}");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("PhantAuthClient", () => {
  test("getUser requests the default base URL and returns the user", async () => {
    const mock = makeFetch([jsonResponse(USER_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const user = await client.getUser("john.smith");

    expect(user.sub).toBe("john.smith");
    expect(user.address?.locality).toBe("San Francisco");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://phantauth.net");
    expect(url.pathname).toBe("/user/john.smith");
  });

  test("path parameters are percent-encoded and the base path is preserved", async () => {
    const mock = makeFetch([jsonResponse(USER_SAMPLE)]);
    const client = new PhantAuthClient({ fetch: mock.fetch, baseUrl: "https://example.test/_gods" });
    await client.getUser("joe.black;sketch");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/_gods/user/joe.black%3Bsketch");
  });

  test("getClient, getTeam, getFleet, getTenant and getDomain hit their paths", async () => {
    const mock = makeFetch([
      jsonResponse(CLIENT_SAMPLE),
      jsonResponse(TEAM_SAMPLE),
      jsonResponse(FLEET_SAMPLE),
      jsonResponse(TENANT_SAMPLE),
      jsonResponse(DOMAIN_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch });

    expect((await client.getClient("magic.toolbox")).client_id).toBe("magic.toolbox");
    expect((await client.getTeam("dream.team")).members?.[0]?.name).toBe("John Smith");
    expect((await client.getFleet("blue.fleet")).members?.[0]?.client_id).toBe("magic.toolbox");
    expect((await client.getTenant("faker")).issuer).toBe("https://phantauth.net/_faker");
    expect((await client.getDomain("phantauth.net")).members?.[0]?.sub).toBe("faker");

    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/client/magic.toolbox",
      "/team/dream.team",
      "/fleet/blue.fleet",
      "/tenant/faker",
      "/domain/phantauth.net",
    ]);
  });

  test("createUserSelfie posts the user JSON body and returns the token", async () => {
    const mock = makeFetch([textResponse(TOKEN_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const token = await client.createUserSelfie({ sub: "john.smith", name: "John Smith" });

    expect(token).toBe(TOKEN_SAMPLE);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/user");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ sub: "john.smith", name: "John Smith" });
  });

  test("createClientSelfie posts the client JSON body", async () => {
    const mock = makeFetch([textResponse(TOKEN_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createClientSelfie({ client_id: "magic.toolbox", client_name: "Magic Toolbox" });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/client");
    expect(JSON.parse(call?.body ?? "{}").client_id).toBe("magic.toolbox");
  });

  test("getUserToken forwards the kind path segment and scope query", async () => {
    const mock = makeFetch([textResponse(TOKEN_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const token = await client.getUserToken("john.smith", "access", "openid profile");

    expect(token).toBe(TOKEN_SAMPLE);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/user/john.smith/token/access");
    expect(url.searchParams.get("scope")).toBe("openid profile");
  });

  test("getClientToken omits the query string entirely", async () => {
    const mock = makeFetch([textResponse(TOKEN_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.getClientToken("magic.toolbox", "selfie");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/client/magic.toolbox/token/selfie");
    expect(url.search).toBe("");
  });

  test("rejects an unknown token kind before requesting", async () => {
    const mock = makeFetch([textResponse(TOKEN_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const kinds: readonly string[] = USER_TOKEN_KINDS;

    expect(kinds.includes("bogus")).toBe(false);
    expect(CLIENT_TOKEN_KINDS.length).toBe(3);
    await expect(
      client.getUserToken("john.smith", "bogus" as (typeof USER_TOKEN_KINDS)[number])
    ).rejects.toThrow('Invalid user token kind "bogus"');
    expect(mock.calls.length).toBe(0);
  });

  test("rejects path traversal in path parameters", async () => {
    const mock = makeFetch([jsonResponse(USER_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getUser("../admin")).rejects.toThrow("contains forbidden path characters");
    await expect(client.getClient("a/b")).rejects.toThrow("contains forbidden path characters");
    await expect(client.getTeam("   ")).rejects.toThrow("must be a non-empty string");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(USER_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const user = await client.getUser("john.smith");

    expect(user.sub).toBe("john.smith");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(TENANT_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const tenant = await client.getTenant("faker");

    expect(tenant.sub).toBe("faker");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getUser("nobody")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a JSON endpoint returns malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getUser("john.smith")).rejects.toBeInstanceOf(ApiError);
  });

  test("throws ApiError when a JSON endpoint returns an empty body", async () => {
    const mock = makeFetch([rawResponse("")]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getUser("john.smith")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(USER_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.getUser("john.smith")).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_user handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(USER_SAMPLE)]);
    const tool = createGetUserTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ username: "john.smith" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.email).toBe("john.smith.XPKEFHI@mailinator.com");
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/user/john.smith");
  });

  test("get_client handler returns the generated client", async () => {
    const mock = makeFetch([jsonResponse(CLIENT_SAMPLE)]);
    const tool = createGetClientTool({ fetch: mock.fetch });
    const result = await tool.handler({ client_id: "magic.toolbox" });

    expect(result.client_secret).toBe("O68dVlLk");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/client/magic.toolbox");
  });

  test("get_user_token handler forwards kind and scope", async () => {
    const mock = makeFetch([textResponse(TOKEN_SAMPLE)]);
    const tool = createGetUserTokenTool({ fetch: mock.fetch });
    const result = await tool.handler({ username: "john.smith", kind: "id", scope: "openid" });

    expect(result).toBe(TOKEN_SAMPLE);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/user/john.smith/token/id");
    expect(url.searchParams.get("scope")).toBe("openid");
  });

  test("create_user_selfie handler posts the parsed user body", async () => {
    const mock = makeFetch([textResponse(TOKEN_SAMPLE)]);
    const tool = createUserSelfieTool({ fetch: mock.fetch });
    const result = await tool.handler({ sub: "john.smith", email: "john@example.test" });

    expect(result).toBe(TOKEN_SAMPLE);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ sub: "john.smith", email: "john@example.test" });
  });

  test("handler rejects input that fails the strict schema", async () => {
    const mock = makeFetch([jsonResponse(USER_SAMPLE)]);
    const tool = createGetUserTool({ fetch: mock.fetch });

    await expect(tool.handler({ username: "john.smith", unexpected: true } as unknown as UsernameInput)).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("schemas reject unknown properties and invalid enums", () => {
    expect(UsernameInput.safeParse({}).success).toBe(false);
    expect(UsernameInput.safeParse({ username: "a", extra: 1 }).success).toBe(false);
    expect(ClientInputSchema.safeParse({ client_name: "no id" }).success).toBe(false);
    expect(ClientInputSchema.safeParse({ client_id: "magic.toolbox" }).success).toBe(true);
    expect(ClientTokenInput.safeParse({ client_id: "a", kind: "bogus" }).success).toBe(false);
    expect(UserTokenInput.safeParse({ username: "a", kind: "access", scope: "openid" }).success).toBe(true);
  });
});
