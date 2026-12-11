import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourcesClient,
  createClient,
  type FetchLike,
  type ResourceGroup,
} from "../src/client";
import { SingleFlightTokenSource, createOAuthFetch } from "../src/oauth";
import { createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg-redteam";
const SCOPE = `/subscriptions/${SUBSCRIPTION}`;
const SECRET = "super-secret-bearer-token";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function recordingFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: (init?.method ?? "GET").toUpperCase(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function badInput(text: string): Record<string, unknown> {
  return JSON.parse(text) as Record<string, unknown>;
}

describe("redteam: SSRF and origin override", () => {
  test("hostile base URL protocols are refused before any request", () => {
    for (const baseUrl of ["ftp://evil.test", "file:///etc/passwd", "javascript:alert(1)"]) {
      expect(() => new ResourcesClient({ baseUrl }).buildUrl("/providers")).toThrow();
    }
  });

  test("protocol-relative and userinfo paths cannot move the request off-origin", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    const sneaky = client.buildUrl("//evil.test/providers");
    expect(sneaky.origin).toBe("https://management.azure.com");
    expect(sneaky.host).toBe("management.azure.com");
    const userinfo = client.buildUrl("/@evil.test/providers");
    expect(userinfo.origin).toBe("https://management.azure.com");
    expect(userinfo.host).toBe("management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot, encoded dot-dot and encoded slashes are rejected in resource paths", async () => {
    const { fetch, calls } = recordingFetch();
    const client = createClient({ fetch });
    const attacks = ["../../secrets", "..%2fsecrets", "%2e%2e/secrets", "a/..%2F..%2Fb", "..\\windows"];
    for (const attack of attacks) {
      await expect(client.getPolicyAssignmentById(attack)).rejects.toThrow("Path traversal segment rejected");
    }
    expect(calls).toHaveLength(0);
  });

  test("traversal in plain path parameters and parent resource paths is rejected", async () => {
    const { fetch, calls } = recordingFetch();
    const client = createClient({ fetch });
    await expect(client.getResourceGroup(SUBSCRIPTION, "..")).rejects.toThrow("Path traversal segment rejected");
    await expect(
      client.getResource(SUBSCRIPTION, RESOURCE_GROUP, "Microsoft.Compute", "../secrets", "t", "n")
    ).rejects.toThrow("Path traversal segment rejected");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys in JSON bodies are refused", async () => {
    const { fetch, calls } = recordingFetch();
    const client = createClient({ fetch });
    const proto = badInput('{"location":"westus","__proto__":{"polluted":true}}');
    await expect(
      client.createOrUpdateResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, proto as unknown as ResourceGroup)
    ).rejects.toThrow("Unsafe object key rejected: __proto__");
    const nested = badInput('{"location":"westus","constructor":{"prototype":{"polluted":true}}}');
    await expect(
      client.createOrUpdateResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, nested as unknown as ResourceGroup)
    ).rejects.toThrow("Unsafe object key rejected: constructor");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluting query keys and MCP bodies are refused", async () => {
    const client = createClient({ fetch: recordingFetch().fetch });
    const query = badInput('{"__proto__":"1"}') as Record<string, string>;
    expect(() => client.buildUrl("/subscriptions/x", query)).toThrow("Unsafe query parameter rejected: __proto__");

    const server = createMcpServer(client);
    const result = await server.callTool("resource_groups_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      body: badInput('{"constructor":{"prototype":{"polluted":true}}}'),
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe object key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in tokens, header names, header values and query values never reaches the network", async () => {
    const { fetch, calls } = recordingFetch();
    await expect(
      new ResourcesClient({ fetch, token: "abc\r\nX-Evil: 1" }).listTags(SUBSCRIPTION)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new ResourcesClient({ fetch, headers: { "X-Trace": "ok\nX-Evil: 1" } }).listTags(SUBSCRIPTION)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new ResourcesClient({ fetch, headers: { "X-Bad\r\nX-Evil": "1" } }).listTags(SUBSCRIPTION)
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    const client = createClient({ fetch });
    await expect(client.listResourceGroups(SUBSCRIPTION, { filter: "a\r\nX-Evil: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: denial of service", () => {
  test("deeply nested payloads are refused by the SDK instead of recursing", async () => {
    const { fetch, calls } = recordingFetch();
    const client = createClient({ fetch });
    let deep: Record<string, unknown> = { leaf: true };
    for (let level = 0; level < 200; level += 1) {
      deep = { nested: deep };
    }
    await expect(
      client.createOrUpdateResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, deep as unknown as ResourceGroup)
    ).rejects.toThrow("Payload nesting too deep");
    expect(calls).toHaveLength(0);
  });

  test("MCP tool dispatch refuses deep-nesting payloads as a tool error", async () => {
    const server = createMcpServer(createClient({ fetch: recordingFetch().fetch }));
    let deep: Record<string, unknown> = { leaf: true };
    for (let level = 0; level < 200; level += 1) {
      deep = { nested: deep };
    }
    const result = await server.callTool("resource_groups_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      body: deep,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Payload nesting too deep");
  });

  test("adversarial path segments are scanned in linear time", async () => {
    const { fetch } = recordingFetch();
    const client = createClient({ fetch });
    const adversarial = "a/".repeat(50_000);
    const started = performance.now();
    await client.getResourceGroup(SUBSCRIPTION, adversarial);
    expect(performance.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: token leakage and OAuth races", () => {
  test("transport errors never echo the bearer token", async () => {
    const leaky: FetchLike = async () => {
      throw new Error(`connect ECONNREFUSED with ${SECRET}`);
    };
    const client = new ResourcesClient({ fetch: leaky, token: SECRET, maxRetries: 0 });
    const error = await client.listTags(SUBSCRIPTION).catch((reason: unknown) => reason);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("HTTP error messages never echo the bearer token", async () => {
    const failing: FetchLike = async () =>
      new Response(JSON.stringify({ code: "Forbidden" }), { status: 403 });
    const client = new ResourcesClient({ fetch: failing, token: SECRET, maxRetries: 0 });
    const error = await client.listTags(SUBSCRIPTION).catch((reason: unknown) => reason);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(SECRET);
      expect(error.status).toBe(403);
    }
  });

  test("tokens carrying CRLF are refused by the OAuth layer", async () => {
    const { fetch, calls } = recordingFetch();
    const source = new SingleFlightTokenSource({ refresh: async () => "bad\r\nX-Evil: 1" });
    const oauthFetch = createOAuthFetch({ tokenSource: source, fetch });
    await expect(oauthFetch(`${SCOPE}/tagNames`)).rejects.toThrow("Invalid access token");
    expect(calls).toHaveLength(0);
  });

  test("concurrent 401 responses collapse into one refresh per wave", async () => {
    let refreshes = 0;
    const source = new SingleFlightTokenSource({
      refresh: async () => {
        refreshes += 1;
        const issued = `wave-token-${refreshes}`;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return issued;
      },
    });
    const inner: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      return authorization === "Bearer wave-token-2"
        ? new Response(JSON.stringify({ value: [] }), { status: 200 })
        : new Response(null, { status: 401 });
    };
    const oauthFetch = createOAuthFetch({ tokenSource: source, fetch: inner });
    const responses = await Promise.all(
      Array.from({ length: 12 }, () => oauthFetch(`${SCOPE}/tagNames`))
    );
    expect(responses.every((response) => response.status === 200)).toBe(true);
    expect(refreshes).toBe(2);
    expect(source.refreshes).toBe(2);
    expect(source.current()).toBe("wave-token-2");
  });
});
