import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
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

const SUB = "subid";
const RG = "rg1";
const NP = "networkProfile1";
const COLLECTION = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkProfiles`;
const ITEM = `${COLLECTION}/${NP}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkProfilesListAll hits the subscription-scoped collection", async () => {
    const payload = { value: [{ name: NP }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.networkProfilesListAll({ subscriptionId: SUB });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/networkProfiles`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("networkProfilesList targets the resource-group collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.networkProfilesList({ subscriptionId: SUB, resourceGroupName: RG });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
  });

  test("networkProfilesGet forwards $expand and encodes path segments", async () => {
    const profile = { name: NP, properties: { provisioningState: "Succeeded" } };
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = new OrchidClient({ fetch });
    const result = await client.networkProfilesGet({
      subscriptionId: SUB,
      resourceGroupName: "rg 1/2",
      networkProfileName: NP,
      expand: "containerNetworkInterfaces",
    });
    expect(result).toEqual(profile);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201%2F2/providers/Microsoft.Network/networkProfiles/${NP}`
    );
    expect(url.searchParams.get("$expand")).toBe("containerNetworkInterfaces");
  });

  test("networkProfilesCreateOrUpdate sends a JSON body with PUT", async () => {
    const body = { location: "westus", properties: {} };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: NP }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.networkProfilesCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkProfileName: NP,
      body,
    });
    expect(created.name).toBe(NP);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM);
  });

  test("networkProfilesUpdateTags patches tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NP, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.networkProfilesUpdateTags({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkProfileName: NP,
      body: { tags: { tag1: "value1" } },
    });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("networkProfilesDelete resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.networkProfilesDelete({
        subscriptionId: SUB,
        resourceGroupName: RG,
        networkProfileName: NP,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.networkProfilesList({ subscriptionId: SUB, resourceGroupName: RG })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkProfilesListAll({ subscriptionId: SUB })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkProfilesListAll({ subscriptionId: SUB })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkProfilesListAll({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.networkProfilesListAll({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and empty path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/networkProfiles")).toThrow("Unsupported protocol");
    const safe = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => safe.networkProfilesListAll({ subscriptionId: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.networkProfilesListAll({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_profiles_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: NP }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_profiles_get");
    if (!tool) {
      throw new Error("network_profiles_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkProfileName: NP,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: NP }));
  });

  test("network_profiles_delete handler reports success text", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_profiles_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkProfileName: NP,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
  });

  test("handlers validate input and surface HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_profiles_list", {
      subscriptionId: SUB,
      resourceGroupName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_profiles_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
  });
});
