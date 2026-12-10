import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathValue,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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

const BASE = "https://contactcenteraiplatform.googleapis.com";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "DELETE /v1alpha1/{name}",
      "GET /v1alpha1/{name}",
      "PATCH /v1alpha1/{name}",
      "GET /v1alpha1/{name}/locations",
      "GET /v1alpha1/{name}/operations",
      "POST /v1alpha1/{name}:cancel",
      "GET /v1alpha1/{parent}/contactCenters",
      "POST /v1alpha1/{parent}/contactCenters",
      "GET /v1alpha1/{parent}:queryContactCenterQuota",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getOperation interpolates the resource name and sends the auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/locations/l/operations/o", done: true }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const op = await client.getOperation("projects/p/locations/l/operations/o");
    expect(op.done).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${BASE}/v1alpha1/projects/p/locations/l/operations/o`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("listContactCenters forwards paging and filter query params", async () => {
    const payload = { contactCenters: [{ displayName: "cc" }], nextPageToken: "t2" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listContactCenters("projects/p/locations/us-central1", {
      filter: "state=STATE_DEPLOYED",
      orderBy: "displayName",
      pageSize: 5,
      pageToken: "t1",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/projects/p/locations/us-central1/contactCenters");
    expect(url.searchParams.get("filter")).toBe("state=STATE_DEPLOYED");
    expect(url.searchParams.get("orderBy")).toBe("displayName");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t1");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("createContactCenter posts a JSON body with query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op1" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const op = await client.createContactCenter(
      "projects/p/locations/l",
      { displayName: "My CC", customerDomainPrefix: "mycc" },
      { contactCenterId: "cc-1", requestId: "uuid-1" }
    );
    expect(op.name).toBe("operations/op1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1alpha1/projects/p/locations/l/contactCenters");
    expect(url.searchParams.get("contactCenterId")).toBe("cc-1");
    expect(url.searchParams.get("requestId")).toBe("uuid-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      displayName: "My CC",
      customerDomainPrefix: "mycc",
    });
  });

  test("patchContactCenter sends PATCH with update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: false }));
    const client = new OrchidClient({ fetch });
    await client.patchContactCenter(
      "projects/p/locations/l/contactCenters/cc",
      { displayName: "Renamed" },
      { updateMask: "displayName" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe("/v1alpha1/projects/p/locations/l/contactCenters/cc");
    expect(url.searchParams.get("updateMask")).toBe("displayName");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Renamed" });
  });

  test("cancelOperation posts to the colon-verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.cancelOperation("projects/p/locations/l/operations/o");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/projects/p/locations/l/operations/o:cancel");
    expect(calls[0]?.method).toBe("POST");
  });

  test("deleteOperation uses DELETE and forwards requestId", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteOperation("projects/p/locations/l/operations/o", { requestId: "uuid-2" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("requestId")).toBe("uuid-2");
  });

  test("queryContactCenterQuota returns the quota payload", async () => {
    const quota = { quotas: [{ contactCenterCountLimit: 3, contactCenterInstanceSize: "STANDARD_SMALL" }] };
    const { fetch } = mockFetch(() => json(quota));
    const client = new OrchidClient({ fetch });
    await expect(client.queryContactCenterQuota("projects/p")).resolves.toEqual(quota);
  });

  test("listLocations and listOperations decode their envelopes", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/locations")
        ? json({ locations: [{ locationId: "us-central1" }] })
        : json({ operations: [{ name: "op" }] })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.listLocations("projects/p")).resolves.toEqual({
      locations: [{ locationId: "us-central1" }],
    });
    await expect(client.listOperations("projects/p")).resolves.toEqual({ operations: [{ name: "op" }] });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ locations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listLocations("projects/p")).resolves.toEqual({ locations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("operations/o").catch((err: unknown) => err);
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
    await expect(client.listContactCenters("projects/p")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getOperation("operations/o")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("operations/o", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v1alpha1/{name}", {})).toThrow("Missing path parameter");
    expect(() => client.buildUrl("/v1alpha1/{name}", { name: "projects/../../etc" })).toThrow(
      "Path traversal blocked"
    );
    expect(encodePathValue("projects/p locations")).toBe("projects/p%20locations");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "DELETE /v1alpha1/{name}",
      "GET /v1alpha1/{name}",
      "PATCH /v1alpha1/{name}",
      "GET /v1alpha1/{name}/locations",
      "GET /v1alpha1/{name}/operations",
      "POST /v1alpha1/{name}:cancel",
      "GET /v1alpha1/{parent}/contactCenters",
      "POST /v1alpha1/{parent}/contactCenters",
      "GET /v1alpha1/{parent}:queryContactCenterQuota",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_locations handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "us-east1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_locations");
    if (!tool) {
      throw new Error("list_locations tool missing");
    }
    const result = await tool.handler({ name: "projects/p", pageSize: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"locations\":[{\"locationId\":\"us-east1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("2");
  });

  test("create_contact_center validates input and posts the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op2" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_contact_center", {
      parent: "projects/p/locations/l",
      contactCenterId: "cc-2",
      contactCenter: { displayName: "New CC" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "New CC" });
  });

  test("handlers report validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_operation", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_operation", { name: "operations/o" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
