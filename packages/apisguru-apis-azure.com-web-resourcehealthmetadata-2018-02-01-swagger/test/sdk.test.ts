import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ResourceHealthMetadataCollection,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SUB = "4adb32ad-8327-4cbb-b775-b84b4465bb38";
const RG = "Default-Web-NorthCentralUS";
const SITE = "newsiteinnewASE-NCUS";

const single = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/sites/${SITE}/resourceHealthMetadata/default`,
  name: "default",
  properties: { category: "Shared", signalAvailability: true },
  type: "Microsoft.Web/sites/resourceHealthMetadata",
};

const collection: ResourceHealthMetadataCollection = { nextLink: "", value: [single] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/resourceHealthMetadata",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/resourceHealthMetadata",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata/default",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata/default",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("ResourceHealthMetadata_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("list hits the subscription scope with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.list(SUB);
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Web/resourceHealthMetadata`);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = createClient({ fetch });
    await client.listByResourceGroup(SUB, "rg with space");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20with%20space/providers/Microsoft.Web/resourceHealthMetadata`
    );
  });

  test("listBySite and getBySite target the site scoped paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("/default") ? single : collection)
    );
    const client = new OrchidClient({ fetch });
    const listed = await client.listBySite({ subscriptionId: SUB, resourceGroupName: RG, name: SITE });
    expect(listed.value[0]?.name).toBe("default");
    const got = await client.getBySite({ subscriptionId: SUB, resourceGroupName: RG, name: SITE });
    expect(got.properties?.category).toBe("Shared");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/sites/${SITE}/resourceHealthMetadata`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/sites/${SITE}/resourceHealthMetadata/default`
    );
  });

  test("listBySiteSlot and getBySiteSlot include the slot segment", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("/default") ? single : collection)
    );
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, name: SITE, slot: "Production" };
    await client.listBySiteSlot(params);
    await client.getBySiteSlot(params);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/sites/${SITE}/slots/Production/resourceHealthMetadata`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Web/sites/${SITE}/slots/Production/resourceHealthMetadata/default`
    );
  });

  test("per-call api-version override wins over the client default", async () => {
    const { fetch, calls } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, apiVersion: "2018-02-01" });
    await client.list(SUB, { apiVersion: "2021-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2021-01-01");
  });

  test("listAllPages follows nextLink until exhausted", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ nextLink: "https://management.azure.com/next-page?page=2", value: [single] })
        : json({ value: [{ ...single, name: "second" }] })
    );
    const client = new OrchidClient({ fetch });
    const first = await client.list(SUB);
    const all = await client.listAllPages(first);
    expect(all.map((entry) => entry.name)).toEqual(["default", "second"]);
    expect(calls).toHaveLength(2);
  });

  test("listAllPages rejects off-origin nextLink targets", async () => {
    const { fetch } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch });
    await expect(
      client.listAllPages({ nextLink: "https://evil.example/steal", value: [] })
    ).rejects.toThrow("URL origin mismatch");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(collection)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SUB)).resolves.toEqual(collection);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.list(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.list(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.list(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(collection));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.list(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(collection));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "resource_health_metadata_list");
    if (!tool) {
      throw new Error("resource_health_metadata_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(collection));
  });

  test("slot tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("resource_health_metadata_get_by_site_slot", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: SITE,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("resource_health_metadata_get_by_site_slot", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      name: SITE,
      slot: "Production",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(collection)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
