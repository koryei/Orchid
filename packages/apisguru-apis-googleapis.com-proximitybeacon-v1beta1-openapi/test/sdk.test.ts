import { describe, expect, test } from "bun:test";
import { ApiError, ProximityBeaconClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(17);
    expect(keys).toContain("POST /v1beta1/beaconinfo:getforobserved");
    expect(keys).toContain("DELETE /v1beta1/{attachmentName}");
    expect(keys).toContain("PUT /v1beta1/{namespaceName}");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("ProximityBeaconClient", () => {
  test("beaconsList hits /v1beta1/beacons with pagination and filter query params", async () => {
    const payload = { beacons: [{ beaconName: "beacons/3!abc" }], nextPageToken: "next", totalCount: "1" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ProximityBeaconClient({ fetch });
    const result = await client.beaconsList({ pageSize: 10, pageToken: "tok", projectId: "proj", q: "status:active" });

    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://proximitybeacon.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/beacons");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("projectId")).toBe("proj");
    expect(url.searchParams.get("q")).toBe("status:active");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("beaconsGet expands and encodes the beaconName path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ beaconName: "beacons/3!abc", status: "ACTIVE" }));
    const client = createClient({ fetch, accessToken: "token-1" });
    const beacon = await client.beaconsGet({ beaconName: "beacons/3!abc", projectId: "proj" });

    expect(beacon.status).toBe("ACTIVE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/beacons/3!abc");
    expect(url.searchParams.get("projectId")).toBe("proj");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("beaconsRegister sends a JSON body and projectId", async () => {
    const { fetch, calls } = mockFetch(() => json({ beaconName: "beacons/3!abc" }));
    const client = new ProximityBeaconClient({ fetch });
    const created = await client.beaconsRegister({
      projectId: "proj",
      body: { advertisedId: { id: "abc", type: "EDDYSTONE" }, description: "Lobby" },
    });

    expect(created.beaconName).toBe("beacons/3!abc");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/beacons:register");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      advertisedId: { id: "abc", type: "EDDYSTONE" },
      description: "Lobby",
    });
  });

  test("attachmentsBatchDelete posts to the action path with namespacedType", async () => {
    const { fetch, calls } = mockFetch(() => json({ numDeleted: 2 }));
    const client = new ProximityBeaconClient({ fetch });
    const result = await client.attachmentsBatchDelete({
      beaconName: "beacons/3!abc",
      namespacedType: "ns/type",
    });

    expect(result.numDeleted).toBe(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/v1beta1/beacons/3!abc/attachments:batchDelete");
    expect(url.searchParams.get("namespacedType")).toBe("ns/type");
  });

  test("beaconinfoGetforobserved posts observations and returns beacon info", async () => {
    const payload = { beacons: [{ beaconName: "beacons/3!abc", attachments: [{ namespacedType: "ns/t" }] }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ProximityBeaconClient({ fetch });
    const result = await client.beaconinfoGetforobserved({
      body: { namespacedTypes: ["ns/t"], observations: [{ advertisedId: { id: "abc", type: "EDDYSTONE" } }] },
    });

    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/beaconinfo:getforobserved");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}").namespacedTypes).toEqual(["ns/t"]);
  });

  test("namespacesUpdate puts a namespace body on the namespaceName path", async () => {
    const { fetch, calls } = mockFetch(() => json({ namespaceName: "namespaces/abc", servingVisibility: "PUBLIC" }));
    const client = new ProximityBeaconClient({ fetch });
    const namespace = await client.namespacesUpdate({
      namespaceName: "namespaces/abc",
      body: { servingVisibility: "PUBLIC" },
    });

    expect(namespace.servingVisibility).toBe("PUBLIC");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/namespaces/abc");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ servingVisibility: "PUBLIC" });
  });

  test("attachmentsDelete and attachmentsCreate address the attachment resource", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/attachments") ? json({ namespacedType: "ns/t" }) : json({})
    );
    const client = new ProximityBeaconClient({ fetch });

    await client.attachmentsDelete({ attachmentName: "beacons/3!abc/attachments/c5e937" });
    await client.attachmentsCreate({
      beaconName: "beacons/3!abc",
      body: { namespacedType: "ns/t", data: "YWJj" },
    });

    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1beta1/beacons/3!abc/attachments/c5e937");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1beta1/beacons/3!abc/attachments");
    expect(JSON.parse(calls[1]?.body ?? "{}").data).toBe("YWJj");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({})
    );
    const client = new ProximityBeaconClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.beaconsActivate({ beaconName: "beacons/3!abc" })).resolves.toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new ProximityBeaconClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEidparams().catch((err: unknown) => err);

    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new ProximityBeaconClient({ fetch, maxRetries: 3 });
    await expect(client.namespacesList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ProximityBeaconClient({ fetch, maxRetries: 0 });
    await expect(client.diagnosticsList({ beaconName: "beacons/3!abc" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ProximityBeaconClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.beaconsGet({ beaconName: "beacons/3!abc" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects missing path parameters and cross-origin base URLs", async () => {
    const client = new ProximityBeaconClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.beaconsGet({ beaconName: "" })).rejects.toThrow("Missing required path parameter");
    const unsafe = new ProximityBeaconClient({ baseUrl: "ftp://example.test" });
    expect(() => unsafe.buildUrl("/v1beta1/beacons")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(17);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("beacons_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ beaconName: "beacons/3!abc", status: "ACTIVE" }));
    const tools = createMcpTools(new ProximityBeaconClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "beacons_get");
    if (!tool) {
      throw new Error("beacons_get tool missing");
    }
    const result = await tool.handler({ beaconName: "beacons/3!abc" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").status).toBe("ACTIVE");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const server = createMcpServer(new ProximityBeaconClient({ fetch }));

    const invalid = await server.callTool("beacons_list", { pageSize: -1 });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("beacons_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new ProximityBeaconClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
