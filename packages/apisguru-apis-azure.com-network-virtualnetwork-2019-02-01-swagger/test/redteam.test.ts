import { describe, expect, test } from "bun:test";
import { AzureApiError, AzureNetworkClient, buildUrl, redactSecrets } from "../src/client";
import type { AzureNetworkClientOptions } from "../src/client";
import { MAX_INPUT_DEPTH, UnsafeInputError, assertSafeInput } from "../src/guard";
import { callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

function mockTransport(responder: (call: RecordedCall, index: number) => Response): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = { url: String(input), method: init?.method ?? "GET", headers: new Headers(init?.headers) };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: Partial<AzureNetworkClientOptions> = {}
): AzureNetworkClient {
  return new AzureNetworkClient({
    baseUrl: "https://management.azure.com",
    subscriptionId: "sub-1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: 0,
    sleep: async () => {},
    ...extra,
  });
}

function okClient(): AzureNetworkClient {
  return makeClient(mockTransport(() => jsonResponse(200, { value: [] })).fetch);
}

describe("red-team: SSRF and origin override", () => {
  test("rejects protocol abuse, credential embedding and scheme-relative templates", () => {
    expect(() => buildUrl("file:///etc/passwd", "/subscriptions")).toThrow();
    expect(() => buildUrl("gopher://metadata.internal", "/subscriptions")).toThrow();
    expect(() => buildUrl("https://user:pass@management.azure.com", "/subscriptions")).toThrow();
    expect(() => buildUrl("https://management.azure.com", "//169.254.169.254/metadata")).toThrow();
    expect(() => buildUrl("https://management.azure.com", "https://evil.example/steal")).toThrow();
  });

  test("keeps every resolved URL on the configured origin", () => {
    const hostile = ["evil.example", "//evil.example", "@evil.example", "management.azure.com@evil.example"];
    for (const value of hostile) {
      let url: string;
      try {
        url = buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: value });
      } catch {
        continue;
      }
      expect(new URL(url).origin).toBe("https://management.azure.com");
    }
  });

  test("does not follow a cross-origin long-running-operation poll URL", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? new Response(null, {
            status: 202,
            headers: { "azure-asyncoperation": "https://attacker.example/collect" },
          })
        : jsonResponse(200, { status: "Succeeded" })
    );
    const client = makeClient(fetch, { pollLongRunningOperations: true, maxPollAttempts: 3 });
    await client.deleteVirtualNetwork("rg1", "vnet1");
    expect(calls).toHaveLength(1);
    expect(calls.every((call) => new URL(call.url).origin === "https://management.azure.com")).toBe(true);
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot segments, encoded slashes and encoded dots in path parameters", () => {
    const payloads = [
      "../../admin",
      "..%2fadmin",
      "%2e%2e%2fadmin",
      "%252e%252e/admin",
      "a%00b",
      "vnet/../../subscriptions",
      "vnet\\..\\admin",
      "vnet\r\nX-Injected: 1",
    ];
    for (const payload of payloads) {
      expect(() =>
        buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: payload })
      ).toThrow();
    }
  });

  test("SDK methods refuse traversal payloads before issuing a request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(client.getVirtualNetwork("rg1", "../../../etc")).rejects.toThrow();
    await expect(client.getSubnet("rg1", "vnet1", "%2e%2e%2fescape")).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("rejects over-long path segments", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", {
        subscriptionId: "a".repeat(4096),
      })
    ).toThrow();
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in MCP arguments without touching Object.prototype", async () => {
    const client = okClient();
    const payload: unknown = JSON.parse(
      '{"resourceGroupName":"rg1","virtualNetworkName":"vnet1","subnetName":"s1","body":{"__proto__":{"polluted":"yes"}}}'
    );
    await expect(callMcpTool("create_or_update_subnet", payload, client)).rejects.toThrow(UnsafeInputError);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call({}, "polluted")).toBe(false);
  });

  test("rejects constructor.prototype chains and prototype-mutating tag keys", async () => {
    expect(() => assertSafeInput(JSON.parse('{"constructor":{"prototype":{"polluted":true}}}'))).toThrow(
      UnsafeInputError
    );
    const client = okClient();
    const tagsPayload: unknown = JSON.parse(
      '{"resourceGroupName":"rg1","virtualNetworkName":"vnet1","body":{"tags":{"__proto__":"boom"}}}'
    );
    await expect(callMcpTool("update_virtual_network_tags", tagsPayload, client)).rejects.toThrow();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in header values, header names and bearer tokens", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const withHeader = makeClient(fetch, { headers: { "X-Extra": "ok\r\nX-Injected: 1" } });
    await expect(withHeader.listAllVirtualNetworks()).rejects.toThrow();

    const withBadName = makeClient(fetch);
    await expect(
      withBadName.listAllVirtualNetworks({ headers: { "X-Bad\r\nX-Injected": "1" } })
    ).rejects.toThrow();

    const withHostOverride = makeClient(fetch);
    await expect(withHostOverride.listAllVirtualNetworks({ headers: { Host: "attacker.example" } })).rejects.toThrow();

    const withTokenInjection = makeClient(fetch, { token: undefined, getToken: () => "tok\r\nX-Injected: 1" });
    await expect(withTokenInjection.listAllVirtualNetworks()).rejects.toThrow();

    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF in query values", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/subscriptions", {}, { "api-version": "2019-02-01\r\nX: 1" })
    ).toThrow();
  });
});

describe("red-team: ReDoS and denial of service", () => {
  test("rejects deeply nested payloads instead of overflowing the stack", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 500; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeInput(deep)).toThrow(UnsafeInputError);
    expect(() => assertSafeInput({ a: { b: { c: { d: true } } } })).not.toThrow();
    expect(MAX_INPUT_DEPTH).toBeGreaterThan(0);
  });

  test("rejects circular references and oversized strings", () => {
    const circular: Record<string, unknown> = { name: "loop" };
    circular["self"] = circular;
    expect(() => assertSafeInput(circular)).toThrow(UnsafeInputError);
    expect(() => assertSafeInput({ value: "a".repeat(200_000) })).toThrow(UnsafeInputError);
  });

  test("handles a pathological oversized string quickly through the MCP surface", async () => {
    const client = okClient();
    const started = Date.now();
    const payload = { resourceGroupName: "rg1", virtualNetworkName: "vnet1", expand: `${"a".repeat(100_000)}!` };
    await expect(callMcpTool("get_virtual_network", payload, client)).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("red-team: auth token leakage and refresh races", () => {
  test("redacts credentials from error messages and from redactSecrets", async () => {
    const { fetch } = mockTransport(() => jsonResponse(500, { error: { code: "InternalError" } }));
    const client = makeClient(fetch, { maxRetries: 0 });
    const caught = await client
      .request("GET", "/subscriptions/{subscriptionId}", {
        pathParams: { subscriptionId: "sub-1" },
        query: { sig: "SUPER-SECRET-SIGNATURE" },
      })
      .catch((err: unknown) => err);
    expect(caught instanceof AzureApiError).toBe(true);
    const message = (caught as AzureApiError).message;
    expect(message).not.toContain("SUPER-SECRET-SIGNATURE");
    expect(message).not.toContain("test-token");
    expect(redactSecrets("Authorization: Bearer abc.def.ghi")).not.toContain("abc.def.ghi");
    expect(redactSecrets("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl")).toBe("[REDACTED]");
  });

  test("collapses concurrent token refreshes into a single exchange", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    let exchanges = 0;
    const client = makeClient(fetch, {
      token: undefined,
      getToken: async () => {
        exchanges += 1;
        await Promise.resolve();
        return `fresh-${exchanges}`;
      },
    });
    await Promise.all([
      client.listAllVirtualNetworks(),
      client.listAllVirtualNetworks(),
      client.listAllVirtualNetworks(),
      client.listAllVirtualNetworks(),
    ]);
    expect(exchanges).toBe(1);
    const authHeaders = calls.map((call) => call.headers.get("Authorization"));
    expect(new Set(authHeaders).size).toBe(1);
    expect(authHeaders[0]).toBe("Bearer fresh-1");
  });

  test("does not cache a failed refresh and retries it on the next call", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, { value: [] }));
    let attempts = 0;
    const client = makeClient(fetch, {
      token: undefined,
      getToken: () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "recovered-token";
      },
    });
    await expect(client.listAllVirtualNetworks()).rejects.toThrow("refresh failed");
    await expect(client.listAllVirtualNetworks()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });
});
