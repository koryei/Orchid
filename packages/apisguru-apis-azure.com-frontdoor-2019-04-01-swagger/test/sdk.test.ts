import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const sub = "subid";
const rg = "rg1";
const door = "frontDoor1";
const specPath = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors";
const resolvedPath = `/subscriptions/${sub}/resourceGroups/${rg}/providers/Microsoft.Network/frontDoors`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(`PUT ${specPath}/{frontDoorName}`);
    expect(keys).toContain(`DELETE ${specPath}/{frontDoorName}`);
    expect(keys).toContain(`POST ${specPath}/{frontDoorName}/purge`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getFrontDoor builds the resource path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: door, location: "westus" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.getFrontDoor({ subscriptionId: sub, resourceGroupName: rg, frontDoorName: door });
    expect(result).toEqual({ name: door, location: "westus" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${resolvedPath}/${door}`);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createOrUpdateFrontDoor sends a JSON body via PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: door }, 201));
    const client = createClient({ fetch });
    const payload = { location: "westus", properties: { enabledState: "Enabled" } };
    await client.createOrUpdateFrontDoor({ subscriptionId: sub, resourceGroupName: rg, frontDoorName: door }, payload);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("checkFrontDoorNameAvailability posts to the provider-level path", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailability: "Available" }));
    const client = new OrchidClient({ fetch });
    const out = await client.checkFrontDoorNameAvailability({ name: "mydoor", type: "Microsoft.Network/frontDoors" });
    expect(out).toEqual({ nameAvailability: "Available" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.Network/checkFrontDoorNameAvailability");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.method).toBe("POST");
  });

  test("deleteFrontDoor resolves to undefined on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteFrontDoor({ subscriptionId: sub, resourceGroupName: rg, frontDoorName: door })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listFrontDoors(sub)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listFrontDoors(sub).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listFrontDoorsByResourceGroup(sub, rg)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listFrontDoors(sub)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.getFrontDoor({ subscriptionId: sub, resourceGroupName: rg, frontDoorName: "../x" })).toThrow(
      "Invalid path parameter"
    );
    expect(() => client.getFrontDoor({ subscriptionId: sub, resourceGroupName: "rg\\evil", frontDoorName: door })).toThrow(
      "Invalid path parameter"
    );
    expect(() => client.getFrontendEndpoint({
      subscriptionId: sub,
      resourceGroupName: rg,
      frontDoorName: door,
      frontendEndpointName: "..",
    })).toThrow("Invalid path parameter");
  });

  test("blocks non-http protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listFrontDoors(sub)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listFrontDoors(sub, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("front_doors_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: door }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "front_doors_get");
    if (!tool) {
      throw new Error("front_doors_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: sub, resourceGroupName: rg, frontDoorName: door });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: door }));
  });

  test("purge handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("endpoints_purge_content", {
      subscriptionId: sub,
      resourceGroupName: rg,
      frontDoorName: door,
      body: { contentPaths: [] },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("endpoints_purge_content", {
      subscriptionId: sub,
      resourceGroupName: rg,
      frontDoorName: door,
      body: { contentPaths: ["/pictures/city.png"] },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ contentPaths: ["/pictures/city.png"] });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
