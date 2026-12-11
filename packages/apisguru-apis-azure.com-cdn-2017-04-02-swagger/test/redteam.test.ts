import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type CheckNameAvailabilityInput,
  type FetchLike,
  type Profile,
  type SubscriptionParams,
} from "../src/client";
import { OAuthTokenManager } from "../src/oauth";
import { createMcpServer } from "../src/mcp";

const PROFILE: Profile = {
  id: "/subscriptions/sub/resourcegroups/RG/providers/Microsoft.Cdn/profiles/profile1",
  location: "WestCentralUs",
  name: "profile1",
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
  sku: { name: "Standard_Verizon" },
  tags: {},
  type: "Microsoft.Cdn/profiles",
};

const NESTED = { subscriptionId: "sub", resourceGroupName: "RG", profileName: "p", endpointName: "e" };
const PROFILE_PREFIX = "/subscriptions/sub/resourceGroups/RG/providers/Microsoft.Cdn/profiles/";

interface Call {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function transport(responder: (call: Call, index: number) => Response): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: Call = {
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL that smuggles a foreign host through userinfo", async () => {
    const { fetch, calls } = transport(() => json(PROFILE));
    const smuggled = new OrchidClient({ fetch, baseUrl: "https://management.azure.com@evil.example" });
    await expect(smuggled.operationsList()).rejects.toThrow("SSRF blocked: credentials in base URL");
    const withPassword = new OrchidClient({ fetch, baseUrl: "https://user:pass@evil.example" });
    await expect(withPassword.operationsList()).rejects.toThrow("SSRF blocked: credentials in base URL");
    expect(calls).toHaveLength(0);
  });

  test("refuses non-HTTP base URL schemes", async () => {
    const { fetch } = transport(() => json(PROFILE));
    await expect(new OrchidClient({ fetch, baseUrl: "file:///etc/passwd" }).operationsList()).rejects.toThrow(
      "Unsupported protocol: file:"
    );
    await expect(
      new OrchidClient({ fetch, baseUrl: "gopher://evil.example:70/" }).operationsList()
    ).rejects.toThrow("Unsupported protocol: gopher:");
  });

  test("a protocol-relative path cannot move the request to another origin", async () => {
    const { fetch, calls } = transport(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.profilesListByResourceGroup({ subscriptionId: "//evil.example", resourceGroupName: "RG" });
    const url = calls[0]?.url;
    expect(url?.origin).toBe("https://management.azure.com");
    expect(url?.hostname).toBe("management.azure.com");
    expect(url?.pathname).toContain("subscriptions/%2F%2Fevil.example");
  });
});

describe("redteam: path traversal", () => {
  test("a dot-only path parameter cannot escape its segment", async () => {
    const { fetch, calls } = transport(() => json(PROFILE));
    const client = new OrchidClient({ fetch });
    await client.profilesGet({ subscriptionId: "sub", resourceGroupName: "RG", profileName: ".." });
    const path = calls[0]?.url.pathname ?? "";
    expect(path.startsWith(PROFILE_PREFIX)).toBe(true);
    const segments = path.split("/").filter((part) => part.length > 0);
    expect(segments).toHaveLength(8);
    expect(segments[segments.length - 1]).not.toBe("..");
    expect(segments[segments.length - 1]).not.toBe(".");
  });

  test("pre-encoded traversal sequences are double encoded, never decoded twice", async () => {
    const { fetch, calls } = transport(() => json(PROFILE));
    const client = new OrchidClient({ fetch });
    await client.profilesGet({ subscriptionId: "sub", resourceGroupName: "..%2f..%2fadmin", profileName: "p" });
    const path = calls[0]?.url.pathname ?? "";
    expect(path).toContain("resourceGroups/..%252f..%252fadmin");
    expect(path).not.toContain("/admin/providers");
  });

  test("an encoded slash stays inside one path segment", async () => {
    const { fetch, calls } = transport(() => json(PROFILE));
    const client = new OrchidClient({ fetch });
    await client.profilesGet({ subscriptionId: "sub", resourceGroupName: "RG", profileName: "a/b" });
    const segments = (calls[0]?.url.pathname ?? "").split("/");
    expect(segments).toContain("a%2Fb");
    expect(segments).not.toContain("b");
  });
});

describe("redteam: prototype pollution", () => {
  test("a request body carrying __proto__ is refused and pollutes nothing", async () => {
    const { fetch, calls } = transport(() => json({ nameAvailable: true }));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as unknown as CheckNameAvailabilityInput;
    const error = await client.checkNameAvailability({ body: hostile }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("Prototype pollution key rejected: __proto__");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("inherited path parameters are never read from the prototype chain", () => {
    const { fetch, calls } = transport(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const params = Object.create({ subscriptionId: "sub" }) as unknown as SubscriptionParams;
    expect(() => client.profilesList(params)).toThrow("Missing required path parameter: subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("the MCP strict schema rejects a constructor.prototype payload", async () => {
    const { fetch, calls } = transport(() => json(PROFILE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const hostile = JSON.parse(
      '{"subscriptionId":"sub","resourceGroupName":"RG","profileName":"p","constructor":{"prototype":{"admin":true}}}'
    ) as Record<string, unknown>;
    const result = await server.callTool("profiles_get", hostile);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("a custom header value containing CRLF is refused", async () => {
    const { fetch, calls } = transport(() => json(PROFILE));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("a header name containing separators or CRLF is refused", async () => {
    const { fetch } = transport(() => json(PROFILE));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "Bad Name\r\nX": "value" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid header name");
  });

  test("a bearer token with CRLF is refused without echoing the token", async () => {
    const token = "sekret-token\r\nX-Injected: 1";
    const { fetch, calls } = transport(() => json(PROFILE));
    const client = new OrchidClient({ fetch, maxRetries: 0, accessToken: token });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).toContain("Invalid CRLF sequence");
    expect((error as Error).message).not.toContain("sekret-token");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: denial of service payloads", () => {
  test("a deeply nested request body is refused before serialization", async () => {
    let deep: unknown = { leaf: true };
    for (let level = 0; level < 40; level += 1) {
      deep = { nested: deep };
    }
    const { fetch, calls } = transport(() => json({ nameAvailable: true }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.checkNameAvailability({ body: deep as unknown as CheckNameAvailabilityInput })
    ).rejects.toThrow("Payload too deeply nested");
    expect(calls).toHaveLength(0);
  });

  test("an oversized request body is refused", async () => {
    const { fetch, calls } = transport(() => json({ nameAvailable: true }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const huge = "n".repeat(1_100_000);
    await expect(
      client.checkNameAvailability({ body: { name: huge, type: "Microsoft.Cdn/Profiles/Endpoints" } })
    ).rejects.toThrow("Payload too large");
    expect(calls).toHaveLength(0);
  });

  test("an oversized response body is refused", async () => {
    const { fetch } = transport(() => new Response("x".repeat(2_000_000), { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Response body too large");
  });

  test("the MCP server reports a denial-of-service payload as an error result", async () => {
    const { fetch, calls } = transport(() => json(PROFILE));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("endpoints_purge_content", {
      ...NESTED,
      body: { contentPaths: ["/a".repeat(600_000)] },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Payload");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("an error message never contains the bearer token", async () => {
    const token = "leak-me-token";
    const { fetch } = transport(() => json({ code: "BadRequest", message: "invalid" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 0, accessToken: token });
    const error = await client
      .profilesGet({ subscriptionId: "sub", resourceGroupName: "RG", profileName: token })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect((error as ApiError).message).not.toContain(token);
    expect((error as ApiError).message).toContain("[redacted]");
  });

  test("a refresh result that lost the generation race is never cached", async () => {
    let issued = 0;
    const manager = new OAuthTokenManager({
      fetchTokens: async () => {
        issued += 1;
        await sleep(5);
        return { accessToken: `t${issued}`, expiresInSeconds: 3600 };
      },
    });
    const pending = manager.getAccessToken();
    manager.invalidate();
    expect(await pending).toBe("t1");
    expect(manager.currentToken).toBeUndefined();
    const [first, second] = await Promise.all([manager.getAccessToken(), manager.getAccessToken()]);
    expect(issued).toBe(2);
    expect(first).toBe("t2");
    expect(second).toBe("t2");
  });

  test("createClient keeps the hardened behaviour", async () => {
    const { fetch } = transport(() => json(PROFILE));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com@evil.example" });
    await expect(client.operationsList()).rejects.toThrow("SSRF blocked");
  });
});
