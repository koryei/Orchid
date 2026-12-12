import { describe, expect, test } from "bun:test";
import type { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, type McpTool } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const SUB = "11111111-1111-1111-1111-111111111111";
const RG = "rg-ops";
const SCOPE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Peering`;

function pathParamsOf(path: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1] ?? "";
    params[name] = name === "subscriptionId" ? SUB : name === "resourceGroupName" ? RG : `${name}-1`;
  }
  return params;
}

/** Smallest input accepted by a tool: path values plus one valid value per required field. */
function validInput(tool: McpTool): Record<string, unknown> {
  const shape = (tool.inputSchema as unknown as { shape: Record<string, z.ZodTypeAny> }).shape;
  const input: Record<string, unknown> = {};
  for (const [name, field] of Object.entries(shape)) {
    const pathValue = pathParamsOf(tool.path)[name];
    const candidates: unknown[] = [pathValue, "Direct", "x", 1, {}, []];
    if (field.safeParse(undefined).success) {
      continue;
    }
    const accepted = candidates.find((candidate) => candidate !== undefined && field.safeParse(candidate).success);
    input[name] = accepted;
  }
  return input;
}

describe("generic dispatch over the whole endpoint table", () => {
  test("every operation routes to its method and path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: "ok" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    for (const endpoint of SDK_ENDPOINTS) {
      await client.call(endpoint.operationId, { path: pathParamsOf(endpoint.path) });
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    SDK_ENDPOINTS.forEach((endpoint, index) => {
      expect(calls[index]?.method).toBe(endpoint.method);
      expect(new URL(calls[index]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01-preview");
    });
  });

  test("unknown operation ids are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.call("Peerings_DoesNotExist")).rejects.toThrow("Unknown operation");
    expect(calls).toHaveLength(0);
  });

  test("a missing path parameter is reported by name", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.call("Peerings_Get", { path: { resourceGroupName: RG } })).rejects.toThrow("subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("DELETE with an empty 204 body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.call("PeeringServices_Delete", { path: { resourceGroupName: RG, peeringServiceName: "s1" } })
    ).resolves.toBeUndefined();
  });

  test("absent optional query parameters are dropped from the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listPrefixesByPeeringService(RG, "svc1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.has("$expand")).toBe(false);
    expect(url.pathname).toBe(`${SCOPE}/peeringServices/svc1/prefixes`);
  });

  test("non-retryable 404 surfaces an ApiError carrying the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    const error = await client.getPeering(RG, "missing").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ error: { code: "NotFound" } });
    }
    expect(calls).toHaveLength(1);
  });

  test("an injected access token is sent as a bearer header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, getAccessToken: async () => "token-abc" });
    await client.listOperations();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("a trailing slash on the base url keeps the request on the same origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.listOperations();
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
  });

  test("a network failure is retried and then succeeds", async () => {
    let attempts = 0;
    const flaky: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("socket hang up");
      }
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch: flaky, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });
});

describe("MCP tools of every operation", () => {
  test("each tool accepts its minimal input and rejects unknown fields", () => {
    for (const tool of MCP_TOOLS) {
      const input = validInput(tool);
      expect(tool.inputSchema.safeParse(input).success).toBe(true);
      expect(tool.inputSchema.safeParse({ ...input, bogus: 1 }).success).toBe(false);
    }
  });

  test("each tool handler reaches the SDK for its own operation", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: "ok" })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, validInput(tool));
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(MCP_TOOLS.length);
  });

  test("a create tool without its body is rejected before the request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const create = tools.find((tool) => tool.name === "peerings_create_or_update");
    if (!create) {
      throw new Error("peerings_create_or_update tool missing");
    }
    const result = await create.handler({ resourceGroupName: RG, peeringName: "p1" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("a tool handler reports a transport failure as an error result", async () => {
    const failing: FetchLike = async () => {
      throw new Error("connection reset");
    };
    const server = createMcpServer(new OrchidClient({ fetch: failing, maxRetries: 0 }));
    const result = await server.callTool("operations_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("connection reset");
  });

  test("an empty response body is reported as ok", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("peerings_delete", { resourceGroupName: RG, peeringName: "p1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("hostile nested input is rejected without touching the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    let nested: Record<string, unknown> = { value: "leaf" };
    for (let i = 0; i < 40; i += 1) {
      nested = { nested };
    }
    const result = await server.callTool("peerings_create_or_update", {
      resourceGroupName: RG,
      peeringName: "p1",
      body: nested,
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
