import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  redact,
  sanitizeBody,
  type ApplicationGateway,
} from "../src/client";
import { createMcpTools } from "../src/mcp";
import { TokenStore } from "../src/oauth";
import { GATEWAY_BODY, GATEWAY_PARAMS, GW, RG, SUB, json, mockFetch } from "./helpers";

function nest(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

const POLLUTED = '{"tags":{"__proto__":{"polluted":true}}}';

describe("redteam: SSRF and origin override", () => {
  test("an authority-style path cannot redirect the request to another host", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//attacker.example/collect")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("https://attacker.example/collect")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("/ok/../escape")).toThrow("Invalid endpoint path");
  });

  test("credentials embedded in the base URL are refused", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Credentials in the base URL");
  });

  test("a non-http scheme in the base URL is refused", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and doubled-encoded traversal segments are refused", () => {
    const client = new OrchidClient();
    const hostile = ["../secrets", "..%2fsecrets", "%2e%2e%2fsecrets", "%252e%252e%252f", "..\\secrets", "a/b"];
    for (const resourceGroupName of hostile) {
      expect(() =>
        client.get({ subscriptionId: SUB, resourceGroupName, applicationGatewayName: GW })
      ).toThrow("Unsafe path parameter");
    }
  });

  test("a traversal attempt never reaches the transport", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch });
    expect(() =>
      client.get({ subscriptionId: SUB, resourceGroupName: "%2e%2e", applicationGatewayName: GW })
    ).toThrow("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  test("a scheme-prefixed path parameter is refused", () => {
    const client = new OrchidClient();
    expect(() =>
      client.get({ subscriptionId: SUB, resourceGroupName: RG, applicationGatewayName: "https://evil.example" })
    ).toThrow("Unsafe path parameter");
  });
});

describe("redteam: prototype pollution", () => {
  test("a __proto__ payload in the JSON body is refused before serialization", () => {
    const polluted = JSON.parse(POLLUTED) as unknown as ApplicationGateway;
    expect(() => sanitizeBody(polluted)).toThrow("forbidden key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor and prototype keys are refused as well", () => {
    const viaConstructor = JSON.parse('{"tags":{"constructor":{"prototype":{"x":1}}}}');
    expect(() => sanitizeBody(viaConstructor)).toThrow("forbidden key");
    const viaPrototype = JSON.parse('{"properties":{"prototype":{"y":1}}}');
    expect(() => sanitizeBody(viaPrototype)).toThrow("forbidden key");
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  test("a polluted body is rejected by the SDK without a request", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse(POLLUTED) as unknown as ApplicationGateway;
    await expect(client.createOrUpdate({ ...GATEWAY_PARAMS, body })).rejects.toThrow("forbidden key");
    expect(calls).toHaveLength(0);
  });

  test("a polluted body is rejected by the MCP tool without a request", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const tool = createMcpTools(new OrchidClient({ fetch })).find(
      (entry) => entry.name === "application_gateways_create_or_update"
    );
    if (!tool) {
      throw new Error("create_or_update tool missing");
    }
    const result = await tool.handler({ ...GATEWAY_PARAMS, body: JSON.parse(POLLUTED) });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("a clean body survives the sanitizer unchanged in value", () => {
    const clean = { location: "westus", tags: { env: "prod" } };
    expect(sanitizeBody(clean)).toEqual(clean);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value aborts the request", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Evil: 1" } });
    await expect(client.listAll({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in the bearer token aborts the request without echoing it", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch, accessToken: "secret-token\r\nX-Evil: 1" });
    const error = await client.listAll({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("Invalid CRLF sequence");
      expect(error.message).not.toContain("secret-token");
    }
    expect(calls).toHaveLength(0);
  });

  test("a header name that is not a token is refused", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch, headers: { "X Bad: Name": "value" } });
    await expect(client.listAll({ subscriptionId: SUB })).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a query parameter is refused", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/x", { "$expand": "a\r\nX-Evil: 1" })).toThrow("Invalid CRLF sequence");
    expect(() => client.listAll({ subscriptionId: SUB, apiVersion: "2019-02-01\r\nX-Evil: 1" })).toThrow(
      "Invalid api-version"
    );
  });

  test("a caller supplied Authorization header cannot override the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({
      fetch,
      accessToken: "good-token",
      headers: { Authorization: "Bearer attacker" },
    });
    await client.listAll({ subscriptionId: SUB });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer good-token");
  });
});

describe("redteam: oversized payloads and deep nesting", () => {
  test("a deeply nested body is refused", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch });
    const body = nest(200) as unknown as ApplicationGateway;
    await expect(client.createOrUpdate({ ...GATEWAY_PARAMS, body })).rejects.toThrow("nesting limit");
    expect(calls).toHaveLength(0);
  });

  test("a body with a huge node count is refused", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch });
    const body = { zones: new Array(25_000).fill("z") } as unknown as ApplicationGateway;
    await expect(client.createOrUpdate({ ...GATEWAY_PARAMS, body })).rejects.toThrow("node limit");
    expect(calls).toHaveLength(0);
  });

  test("oversized path and query parameters are refused quickly", () => {
    const client = new OrchidClient();
    const started = performance.now();
    expect(() => client.listAll({ subscriptionId: "%".repeat(5_000) })).toThrow("too long");
    expect(() =>
      client.backendHealth({ ...GATEWAY_PARAMS, expand: "e".repeat(5_000) })
    ).toThrow("too long");
    expect(performance.now() - started).toBeLessThan(1_000);
  });

  test("a NUL byte in the body is refused", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch });
    const body = { name: "gate\u0000way" } as unknown as ApplicationGateway;
    await expect(client.createOrUpdate({ ...GATEWAY_PARAMS, body })).rejects.toThrow("NUL byte");
  });
});

describe("redteam: credential leakage", () => {
  test("redact strips bearer credentials from any message", () => {
    expect(redact("Authorization: Bearer sk-live-12345 rejected")).not.toContain("sk-live-12345");
    expect(redact("no credentials here")).toBe("no credentials here");
  });

  test("an HTTP error message never contains the access token", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, accessToken: "super-secret-token", maxRetries: 0 });
    const error = await client.listAll({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("HTTP 401");
      expect(error.message).not.toContain("super-secret-token");
    }
  });

  test("the token is never placed in the request URL", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_BODY));
    const client = new OrchidClient({ fetch, accessToken: "super-secret-token" });
    await client.get(GATEWAY_PARAMS);
    expect(calls[0]?.url.toString()).not.toContain("super-secret-token");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer super-secret-token");
  });

  test("validation errors name the parameter, never its value", () => {
    const client = new OrchidClient();
    const error = (() => {
      try {
        client.get({ subscriptionId: SUB, resourceGroupName: "secret-value/../x", applicationGatewayName: GW });
        return undefined;
      } catch (err: unknown) {
        return err;
      }
    })();
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("resourceGroupName");
      expect(error.message).not.toContain("secret-value");
    }
  });
});

describe("redteam: OAuth refresh races", () => {
  test("invalidate during an in-flight refresh cannot drop the fresh token", async () => {
    const store = new TokenStore(async () => "fresh", "stale");
    const pending = store.get(true);
    store.invalidate("stale");
    expect(await pending).toBe("fresh");
    expect(store.current).toBe("fresh");
    expect(store.refreshes).toBe(1);
  });

  test("refreshIfStale forces a new token after the seen token was invalidated", async () => {
    const store = new TokenStore(async () => "t2", "t1");
    store.invalidate("t1");
    expect(await store.refreshIfStale("t1")).toBe("t2");
    expect(store.refreshes).toBe(1);
  });

  test("a failing refresh cannot leak the previous token into the error", async () => {
    const store = new TokenStore(async () => {
      throw new Error("identity endpoint rejected the request");
    }, "old-token");
    const error = await store.get(true).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("old-token");
    }
    expect(store.pending).toBe(false);
  });
});
