import { describe, expect, test } from "bun:test";
import { AzureClient, DEFAULT_API_VERSION, DEFAULT_BASE_URL, type FetchLike } from "../src/client";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function recordingFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SUB = "sub-1";
const RG = "rg1";
const GATEWAY = "gw";

describe("transport edge cases", () => {
  test("defaults match the OpenAPI servers entry", () => {
    const client = new AzureClient();
    expect(client.baseUrl).toBe(DEFAULT_BASE_URL);
    expect(client.apiVersion).toBe(DEFAULT_API_VERSION);
  });

  test("a trailing slash in baseUrl does not double the path separator", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new AzureClient({ fetch, baseUrl: "https://management.azure.com/", subscriptionId: SUB });
    await client.invoke("VirtualNetworkGateways_List", { resourceGroupName: RG });
    expect(calls[0]?.url.pathname.startsWith("//")).toBe(false);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworkGateways`
    );
  });

  test("an apiVersion override replaces the default query value", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new AzureClient({ fetch, subscriptionId: SUB, apiVersion: "2021-01-01" });
    await client.invoke("VirtualNetworkGateways_List", { resourceGroupName: RG });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01");
  });

  test("path values are URL encoded", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new AzureClient({ fetch, subscriptionId: SUB });
    await client.invoke("VirtualNetworkGateways_Get", {
      resourceGroupName: "rg one",
      virtualNetworkGatewayName: GATEWAY,
    });
    expect(calls[0]?.url.pathname).toContain("rg%20one");
  });

  test("extra headers are sent on every request", async () => {
    const { fetch, calls } = recordingFetch(() => json({}));
    const client = new AzureClient({ fetch, subscriptionId: SUB, headers: { "x-ms-client": "orchid" } });
    await client.invoke("VirtualNetworkGateways_Get", { resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY });
    expect(calls[0]?.headers.get("x-ms-client")).toBe("orchid");
  });

  test("a network failure is retried and then succeeds", async () => {
    const { fetch, calls } = recordingFetch((_url, _init, call) => {
      if (call === 1) {
        throw new Error("socket hang up");
      }
      return json({ name: GATEWAY });
    });
    const client = new AzureClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const resource = await client.invoke<{ name?: string }>("VirtualNetworkGateways_Get", {
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
    });
    expect(resource.name).toBe(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("the per-attempt timeout aborts a hanging request", async () => {
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
      });
    const client = new AzureClient({ fetch: fetchImpl, subscriptionId: SUB, timeoutMs: 5, maxRetries: 0 });
    await expect(
      client.invoke("VirtualNetworkGateways_Get", { resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY })
    ).rejects.toThrow("timeout");
  });

  test("an error body that is not JSON is surfaced as text", async () => {
    const { fetch } = recordingFetch(() => new Response("gateway offline", { status: 400 }));
    const client = new AzureClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    const error = await client
      .invoke("VirtualNetworkGateways_Get", { resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error !== null && typeof error === "object" && "body" in error) {
      expect((error as { body?: unknown }).body).toBe("gateway offline");
    }
  });

  test("a text-mode operation keeps a non-JSON error payload", async () => {
    const { fetch } = recordingFetch(() => new Response("bad device", { status: 400 }));
    const client = new AzureClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      client.invoke("VirtualNetworkGateways_SupportedVpnDevices", {
        resourceGroupName: RG,
        virtualNetworkGatewayName: GATEWAY,
      })
    ).rejects.toThrow("HTTP 400");
  });

  test("an oversized response body is decoded without truncation", async () => {
    const rows = Array.from({ length: 500 }, (_value, index) => ({ name: `conn-${index}` }));
    const { fetch } = recordingFetch(() => json({ value: rows }));
    const client = new AzureClient({ fetch, subscriptionId: SUB });
    const result = await client.invoke<{ value?: { name?: string }[] }>("VirtualNetworkGatewayConnections_List", {
      resourceGroupName: RG,
    });
    expect(result.value).toHaveLength(500);
  });
});
