import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertSafeInput,
  pathSegment,
  safeJson,
  sanitize,
  type FetchLike,
  type Resource,
} from "../src/client";
import { createMcpTools } from "../src/mcp";
import { GATEWAY, GATEWAY_PARAMS, HUB, HUB_LIST, HUB_PARAMS, SUBSCRIPTION_PARAMS } from "./fixtures";

const TOKEN = "super-secret-token";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function toolNamed(name: string) {
  const tool = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json(HUB)).fetch })).find(
    (entry) => entry.name === name
  );
  if (!tool) {
    throw new Error(`tool missing: ${name}`);
  }
  return tool;
}

describe("red team: SSRF and origin override", () => {
  test("path and query values cannot move the request off the configured origin", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json(HUB)).fetch });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/virtualHubs", { subscriptionId: "//evil.example" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/virtualHubs", {
        subscriptionId: "https://evil.example/steal",
      })
    ).toThrow("Unsafe path parameter");

    const url = client.buildUrl(
      "/subscriptions/{subscriptionId}/virtualHubs",
      { subscriptionId: "sub" },
      { "api-version": "2018-07-01&host=evil.example" }
    );
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
    expect(url.searchParams.get("host")).toBeNull();
    expect(url.searchParams.get("api-version")).toBe("2018-07-01&host=evil.example");
  });

  test("credentials embedded in baseUrl are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://attacker:pass@management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "sub" })).toThrow(
      "Credentials are not allowed"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });
});

describe("red team: path traversal", () => {
  test("every traversal encoding is refused before it reaches the URL", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json(HUB)).fetch });
    const attacks = [
      "../other",
      "..%2fother",
      "%2e%2e%2fother",
      "%2E%2E/other",
      "%252e%252e%252fother",
      "a/../b",
      "..\\other",
      "site\u0000name",
    ];
    for (const attack of attacks) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: attack })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("harmless names are still percent-encoded, not rejected", () => {
    expect(pathSegment("site one")).toBe("site%20one");
    expect(pathSegment("hub#1")).toBe("hub%231");
    expect(pathSegment("hub?x=1")).toBe("hub%3Fx%3D1");
  });
});

describe("red team: prototype pollution", () => {
  test("pollution keys in JSON bodies are refused", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const client = new OrchidClient({ fetch });
    const protoBody = JSON.parse('{"__proto__":{"polluted":true}}') as unknown as Resource;
    await expect(client.virtualHubsCreateOrUpdate(HUB_PARAMS, protoBody)).rejects.toThrow("Unsafe payload key");
    const nested = JSON.parse('{"tags":{"constructor":{"prototype":{"polluted":true}}}}') as unknown as Resource;
    await expect(client.virtualHubsCreateOrUpdate(HUB_PARAMS, nested)).rejects.toThrow("Unsafe payload key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("safeJson copies data without touching object prototypes", () => {
    const source = JSON.parse('{"tags":{"env":"test"},"properties":{"a":1}}') as unknown;
    const copy = safeJson(source) as Record<string, unknown>;
    expect(copy).toEqual({ tags: { env: "test" }, properties: { a: 1 } });
    expect(Object.getPrototypeOf(copy)).toBe(Object.prototype);
    expect(() => safeJson(JSON.parse('{"a":{"__proto__":1}}') as unknown)).toThrow("Unsafe payload key");
    expect(() => safeJson(() => 1)).toThrow("Unsupported payload value");
  });
});

describe("red team: CRLF and header injection", () => {
  test("custom headers cannot inject lines or override reserved names", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_LIST));
    const crlf = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Test": "a\r\nX-Evil: 1" } });
    await expect(crlf.virtualHubsList(SUBSCRIPTION_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    const badName = new OrchidClient({ fetch, maxRetries: 0, headers: { "X Test": "value" } });
    await expect(badName.virtualHubsList(SUBSCRIPTION_PARAMS)).rejects.toThrow("Invalid header name");
    const host = new OrchidClient({ fetch, maxRetries: 0, headers: { Host: "evil.example" } });
    await expect(host.virtualHubsList(SUBSCRIPTION_PARAMS)).rejects.toThrow("Reserved header not allowed");
    const auth = new OrchidClient({ fetch, maxRetries: 0, headers: { Authorization: "Bearer forged" } });
    await expect(auth.virtualHubsList(SUBSCRIPTION_PARAMS)).rejects.toThrow("Reserved header not allowed");
    expect(calls).toHaveLength(0);
  });

  test("a CRLF-bearing access token is refused instead of being sent", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_LIST));
    const client = new OrchidClient({ fetch, maxRetries: 0, accessToken: `${TOKEN}\r\nX-Injected: 1` });
    await expect(client.virtualHubsList(SUBSCRIPTION_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS, oversized payloads and deep nesting", () => {
  test("oversized path parameters are refused by the MCP schemas", async () => {
    const tool = toolNamed("virtual_hubs_list");
    const huge = await tool.inputSchema.safeParse({ subscriptionId: "a".repeat(5_000) });
    expect(huge.success).toBe(false);
    const repeated = await tool.inputSchema.safeParse({ subscriptionId: "a".repeat(200) });
    expect(repeated.success).toBe(false);
    const ok = await tool.inputSchema.safeParse({ subscriptionId: "d18d258f-bdba-4de1-8b51-e79d6c181d5e" });
    expect(ok.success).toBe(true);
    expect(() => assertSafeInput("a".repeat(4_097))).toThrow("Input exceeds");
    expect(() => assertSafeInput("a".repeat(80))).toThrow("repeated character run");
  });

  test("deeply nested and oversized JSON bodies are rejected without recursion blow-up", async () => {
    const tool = toolNamed("virtual_hubs_create_or_update");
    let deep: unknown = { leaf: true };
    for (let level = 0; level < 80; level += 1) {
      deep = { child: deep };
    }
    const nested = await tool.inputSchema.safeParse({
      ...HUB_PARAMS,
      body: deep as Record<string, unknown>,
    });
    expect(nested.success).toBe(false);
    const oversized = await tool.inputSchema.safeParse({
      ...HUB_PARAMS,
      body: { tags: { env: "a".repeat(10_000) } },
    });
    expect(oversized.success).toBe(false);
  });

  test("the create-or-update handler refuses polluted bodies", async () => {
    const tool = toolNamed("virtual_hubs_create_or_update");
    const polluted = await tool.handler({
      ...HUB_PARAMS,
      body: JSON.parse('{"__proto__":{"x":1}}') as Record<string, unknown>,
    });
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text ?? "").toContain("Unsafe payload key");
  });

  test("vpn configuration download refuses non-https and oversized targets", async () => {
    const tool = toolNamed("vpn_sites_configuration_download");
    const base = { ...HUB_PARAMS, virtualWANName: "wan1" };
    const insecure = await tool.inputSchema.safeParse({ ...base, outputBlobSasUrl: "http://blob.example/sas" });
    expect(insecure.success).toBe(false);
    const sas = await tool.inputSchema.safeParse({
      ...base,
      outputBlobSasUrl: `https://blob.example/sas?${"a".repeat(3_000)}`,
    });
    expect(sas.success).toBe(false);
    const tooMany = await tool.inputSchema.safeParse({
      ...base,
      outputBlobSasUrl: "https://blob.example/sas",
      vpnSites: Array.from({ length: 101 }, () => ({ id: "site" })),
    });
    expect(tooMany.success).toBe(false);
  });
});

describe("red team: token leakage and concurrent refresh", () => {
  test("tokens never reach error messages or MCP results", async () => {
    const failing: FetchLike = () => Promise.reject(new Error(`upstream said Bearer ${TOKEN}`));
    const client = new OrchidClient({ fetch: failing, accessToken: TOKEN, maxRetries: 0 });
    const error = await client.virtualHubsList(SUBSCRIPTION_PARAMS).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(TOKEN);
      expect(error.message).toContain("[redacted]");
    }

    const httpClient = new OrchidClient({
      fetch: mockFetch(() => json({ code: "InternalError" }, 500)).fetch,
      accessToken: TOKEN,
      maxRetries: 0,
    });
    const apiError = await httpClient.virtualHubsList(SUBSCRIPTION_PARAMS).catch((err: unknown) => err);
    expect(apiError instanceof Error).toBe(true);
    if (apiError instanceof Error) {
      expect(apiError.message).not.toContain(TOKEN);
      expect(apiError.message).toContain("HTTP 500");
    }

    const tool = createMcpTools(
      new OrchidClient({ fetch: failing, accessToken: TOKEN, maxRetries: 0 })
    ).find((entry) => entry.name === "virtual_hubs_list");
    if (!tool) {
      throw new Error("virtual_hubs_list tool missing");
    }
    const result = await tool.handler(SUBSCRIPTION_PARAMS);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(TOKEN);
    expect(sanitize(`Authorization: Bearer ${TOKEN}`)).not.toContain(TOKEN);
    expect(sanitize(`refresh failed with token=${TOKEN}`)).not.toContain(TOKEN);
    expect(sanitize(`api_key: ${TOKEN}`)).not.toContain(TOKEN);
  });

  test("concurrent refreshes never hand one request another request's token", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      accessToken: async () => {
        refreshes += 1;
        const mine = refreshes;
        await new Promise((done) => setTimeout(done, 1));
        if (mine === 1) {
          throw new Error(`refresh failed for Bearer ${TOKEN}`);
        }
        return `token-${mine}`;
      },
    });
    const settled = await Promise.allSettled([
      client.vpnGatewaysGet(GATEWAY_PARAMS),
      client.vpnGatewaysGet(GATEWAY_PARAMS),
      client.vpnGatewaysGet(GATEWAY_PARAMS),
    ]);
    expect(settled.filter((entry) => entry.status === "rejected")).toHaveLength(1);
    const rejection = settled.find((entry) => entry.status === "rejected");
    if (rejection && rejection.status === "rejected") {
      const message = rejection.reason instanceof Error ? rejection.reason.message : String(rejection.reason);
      expect(message).not.toContain(TOKEN);
    }
    const sent = calls.map((call) => call.headers.get("Authorization") ?? "");
    expect(sent).toHaveLength(2);
    for (const header of sent) {
      expect(header).toMatch(/^Bearer token-[23]$/);
      expect(header).not.toContain("undefined");
      expect(header).not.toContain(TOKEN);
    }
    expect(refreshes).toBe(3);
  });
});
