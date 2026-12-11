import { describe, expect, test } from "bun:test";
import { ApiError, ComputeClient, type FetchLike } from "../src/client";
import { OAuthError, OAuthTokenManager } from "../src/oauth";
import { createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-oauth";
const TOKEN_URL = "https://login.example.test/oauth2/token";

function tokenFetch(handler: (call: number) => Response | Promise<Response>): {
  fetch: FetchLike;
  calls: { url: string; body: string | undefined }[];
} {
  const calls: { url: string; body: string | undefined }[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input instanceof Request ? input.url : input),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function tokenResponse(token: string, expiresIn = 3600): Response {
  return new Response(JSON.stringify({ access_token: token, token_type: "Bearer", expires_in: expiresIn }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("OAuth single-flight refresh races", () => {
  test("20 concurrent getToken calls collapse into exactly one refresh", async () => {
    const harness = tokenFetch(() => tokenResponse("token-a"));
    const manager = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "client-1",
      clientSecret: "shhh",
      fetch: harness.fetch,
    });
    const tokens = await Promise.all(Array.from({ length: 20 }, () => manager.getToken()));
    expect(new Set(tokens)).toEqual(new Set(["token-a"]));
    expect(harness.calls).toHaveLength(1);
    expect(manager.refreshCount).toBe(1);
  });

  test("a slow in-flight refresh is joined, not restarted", async () => {
    const harness = tokenFetch(
      () =>
        new Promise<Response>((resolve) => {
          setTimeout(() => resolve(tokenResponse("token-slow")), 10);
        })
    );
    const manager = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "client-1",
      clientSecret: "shhh",
      fetch: harness.fetch,
    });
    const first = manager.getToken();
    await new Promise((resolve) => setTimeout(resolve, 1));
    const second = manager.getToken();
    const third = manager.getToken();
    expect(await Promise.all([first, second, third])).toEqual(["token-slow", "token-slow", "token-slow"]);
    expect(harness.calls).toHaveLength(1);
  });

  test("cached token is reused until it expires", async () => {
    let clock = 1_000_000;
    const harness = tokenFetch((call) => tokenResponse(`token-${call}`, 3600));
    const manager = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "client-1",
      clientSecret: "shhh",
      fetch: harness.fetch,
      now: () => clock,
      skewMs: 60_000,
    });
    expect(await manager.getToken()).toBe("token-1");
    clock += 1000;
    expect(await manager.getToken()).toBe("token-1");
    expect(harness.calls).toHaveLength(1);
    clock += 3_600_000;
    expect(await manager.getToken()).toBe("token-2");
    expect(harness.calls).toHaveLength(2);
  });

  test("token near expiry is refreshed early because of the skew window", async () => {
    let clock = 0;
    const harness = tokenFetch((call) => tokenResponse(`token-${call}`, 120));
    const manager = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "client-1",
      clientSecret: "shhh",
      fetch: harness.fetch,
      now: () => clock,
      skewMs: 60_000,
    });
    expect(await manager.getToken()).toBe("token-1");
    clock = 61_000;
    expect(await manager.getToken()).toBe("token-2");
  });

  test("a failed refresh rejects every waiter and a later call retries", async () => {
    const harness = tokenFetch((call) =>
      call === 1
        ? new Response(JSON.stringify({ error: "invalid_client" }), { status: 401 })
        : tokenResponse("token-recovered")
    );
    const manager = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "client-1",
      clientSecret: "shhh",
      fetch: harness.fetch,
    });
    const results = await Promise.allSettled([manager.getToken(), manager.getToken(), manager.getToken()]);
    expect(results.every((entry) => entry.status === "rejected")).toBe(true);
    const first = results[0];
    if (first?.status === "rejected") {
      expect(first.reason).toBeInstanceOf(OAuthError);
    }
    expect(manager.current).toBeNull();
    expect(await manager.getToken()).toBe("token-recovered");
    expect(manager.refreshCount).toBe(2);
  });

  test("malformed token JSON and missing access_token raise OAuthError", async () => {
    const malformed = tokenFetch(() => new Response("{not-json", { status: 200 }));
    const badJson = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "c",
      clientSecret: "s",
      fetch: malformed.fetch,
    });
    await expect(badJson.getToken()).rejects.toThrow("Token endpoint returned malformed JSON");

    const empty = tokenFetch(() => tokenResponse(""));
    const noToken = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "c",
      clientSecret: "s",
      fetch: empty.fetch,
    });
    await expect(noToken.getToken()).rejects.toThrow("Token endpoint returned no access_token");
  });

  test("invalidate forces the next call to refresh", async () => {
    const harness = tokenFetch((call) => tokenResponse(`token-${call}`));
    const manager = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "client-1",
      clientSecret: "shhh",
      fetch: harness.fetch,
    });
    expect(await manager.getToken()).toBe("token-1");
    manager.invalidate();
    expect(await manager.getToken()).toBe("token-2");
  });

  test("token request posts form-encoded client credentials", async () => {
    const harness = tokenFetch(() => tokenResponse("token-a"));
    const manager = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "client-1",
      clientSecret: "shhh",
      scope: "https://management.azure.com/.default",
      fetch: harness.fetch,
    });
    await manager.getToken();
    const body = new URLSearchParams(harness.calls[0]?.body ?? "");
    expect(body.get("grant_type")).toBe("client_credentials");
    expect(body.get("client_id")).toBe("client-1");
    expect(body.get("scope")).toBe("https://management.azure.com/.default");
    expect(harness.calls[0]?.url).toBe(TOKEN_URL);
  });

  test("SDK tokenProvider is resolved per attempt and shared across concurrent calls", async () => {
    const harness = tokenFetch(() => tokenResponse("token-sdk"));
    const manager = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "client-1",
      clientSecret: "shhh",
      fetch: harness.fetch,
    });
    const seen: string[] = [];
    const sdkFetch: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return new Response(JSON.stringify({ value: [] }), { status: 200 });
    };
    const client = new ComputeClient({
      fetch: sdkFetch,
      tokenProvider: () => manager.getToken(),
    });
    await Promise.all([
      client.request("Images_List", { path: { subscriptionId: SUBSCRIPTION } }),
      client.request("VirtualMachines_ListAll", { path: { subscriptionId: SUBSCRIPTION } }),
      client.request("AvailabilitySets_List", {
        path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP },
      }),
    ]);
    expect(seen).toEqual(["Bearer token-sdk", "Bearer token-sdk", "Bearer token-sdk"]);
    expect(harness.calls).toHaveLength(1);
  });

  test("a rejected tokenProvider surfaces to the caller without retrying", async () => {
    const failing = tokenFetch(() => new Response("nope", { status: 503 }));
    const manager = new OAuthTokenManager({
      tokenUrl: TOKEN_URL,
      clientId: "c",
      clientSecret: "s",
      fetch: failing.fetch,
    });
    let networkCalls = 0;
    const client = new ComputeClient({
      fetch: async () => {
        networkCalls += 1;
        return new Response("{}", { status: 200 });
      },
      tokenProvider: () => manager.getToken(),
      maxRetries: 3,
    });
    await expect(
      client.request("Images_List", { path: { subscriptionId: SUBSCRIPTION } })
    ).rejects.toThrow(OAuthError);
    expect(networkCalls).toBe(0);
  });
});

describe("MCP chaos behaviour", () => {
  function mcpClient(handler: () => Response): ComputeClient {
    return new ComputeClient({ fetch: async () => handler(), maxRetries: 0, baseDelayMs: 1 });
  }

  test("tool handler reports a 429 ApiError with its status prefix", async () => {
    const tools = createMcpTools(mcpClient(() => new Response(JSON.stringify({ message: "throttled" }), { status: 429 })));
    const tool = tools.find((entry) => entry.name === "images_list");
    if (!tool) {
      throw new Error("images_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("tool handler serialises an empty 204 response as a status object", async () => {
    const tools = createMcpTools(mcpClient(() => new Response(null, { status: 204 })));
    const tool = tools.find((entry) => entry.name === "virtual_machines_delete");
    if (!tool) {
      throw new Error("virtual_machines_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vmName: "vm-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":204}');
  });

  test("tool handler rejects malformed JSON success bodies as an error result", async () => {
    const tools = createMcpTools(mcpClient(() => new Response("{broken", { status: 200 })));
    const tool = tools.find((entry) => entry.name === "virtual_machine_sizes_list");
    if (!tool) {
      throw new Error("virtual_machine_sizes_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: "westus" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("strict schema rejects extra and missing path parameters", async () => {
    const tools = createMcpTools(mcpClient(() => new Response("{}", { status: 200 })));
    const tool = tools.find((entry) => entry.name === "virtual_machines_get");
    if (!tool) {
      throw new Error("virtual_machines_get tool missing");
    }
    expect((await tool.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, vmName: "v", extra: 1 })).isError).toBe(true);
    expect((await tool.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP })).isError).toBe(true);
  });

  test("tool handler surfaces a network failure as an error result", async () => {
    const client = new ComputeClient({
      fetch: async () => {
        throw new TypeError("connection reset");
      },
      maxRetries: 0,
    });
    const tools = createMcpTools(client);
    const tool = tools.find((entry) => entry.name === "usage_list");
    if (!tool) {
      throw new Error("usage_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, location: "westus" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("connection reset");
  });

  test("ApiError from a query-parameter operation keeps the numeric status", async () => {
    const client = mcpClient(() => new Response(JSON.stringify({ message: "boom" }), { status: 500 }));
    const error = await client
      .request("Images_Get", {
        path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, imageName: "img" },
        query: { $expand: "instanceView" },
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
  });
});
