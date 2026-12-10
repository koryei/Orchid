import { describe, expect, it } from "bun:test";
import {
  ApiError,
  AppHubClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  applicationSchema,
  callTool,
  createClient,
  createMcpServer,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const operationBody = { name: "projects/p/locations/global/operations/op-1", done: false };

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(21);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("DELETE /v1/{name}");
    expect(keys).toContain("GET /v1/{name}:lookupServiceProjectAttachment");
    expect(keys).toContain("POST /v1/{resource}:testIamPermissions");
    expect(keys).toContain("GET /v1/{parent}/discoveredWorkloads");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(endpoint.method).toBe(endpoint.method.toUpperCase());
    }
  });
});

describe("AppHubClient", () => {
  it("lists applications with paging and query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ applications: [{ name: "projects/p/locations/global/applications/a1" }], nextPageToken: "t2" }),
    );
    const client = createClient({ baseUrl: "https://apphub.example.test", token: "ya29.token", fetch });

    const page = await client.listApplications({
      parent: "projects/host-project/locations/global",
      pageSize: 10,
      filter: "state=ACTIVE",
    });

    expect(page.nextPageToken).toBe("t2");
    expect(page.applications?.[0]?.name).toBe("projects/p/locations/global/applications/a1");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      "https://apphub.example.test/v1/projects/host-project/locations/global/applications?pageSize=10&filter=state%3DACTIVE",
    );
    expect(call?.headers.get("Authorization")).toBe("Bearer ya29.token");
    expect(call?.body).toBeUndefined();
  });

  it("creates an application with a JSON body and query params", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(operationBody));
    const client = createClient({ baseUrl: "https://apphub.example.test", fetch });

    const operation = await client.createApplication(
      { parent: "projects/p/locations/global", applicationId: "my-app" },
      { displayName: "My App", scope: { type: "REGIONAL" } },
    );

    expect(operation.name).toBe("projects/p/locations/global/operations/op-1");
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(
      "https://apphub.example.test/v1/projects/p/locations/global/applications?applicationId=my-app",
    );
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ displayName: "My App", scope: { type: "REGIONAL" } });
  });

  it("deletes a service project attachment using the templated resource name", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(operationBody));
    const client = createClient({ baseUrl: "https://apphub.example.test", fetch });

    await client.deleteServiceProjectAttachment({
      name: "projects/host/locations/global/serviceProjectAttachments/svc-1",
      requestId: "11111111-1111-1111-1111-111111111111",
    });

    const call = calls[0];
    expect(call?.method).toBe("DELETE");
    expect(call?.url).toBe(
      "https://apphub.example.test/v1/projects/host/locations/global/serviceProjectAttachments/svc-1?requestId=11111111-1111-1111-1111-111111111111",
    );
    expect(call?.body).toBeUndefined();
  });

  it("awaits an async token provider for each request", async () => {
    let issued = 0;
    const { fetch, calls } = mockFetch(() => jsonResponse({ locations: [{ locationId: "global" }] }));
    const client = new AppHubClient({
      baseUrl: "https://apphub.example.test",
      token: async () => {
        issued += 1;
        return `token-${issued}`;
      },
      fetch,
    });

    const res = await client.listLocations({ name: "projects/p" });

    expect(res.locations?.[0]?.locationId).toBe("global");
    expect(calls[0]?.url).toBe("https://apphub.example.test/v1/projects/p/locations");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  it("sends an API key query parameter when no token is configured", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ permissions: ["apphub.applications.get"] }));
    const client = createClient({ baseUrl: "https://apphub.example.test", apiKey: "AIza-key", fetch });

    const res = await client.testIamPermissions(
      { resource: "projects/p/locations/global/applications/a1" },
      { permissions: ["apphub.applications.get"] },
    );

    expect(res.permissions).toEqual(["apphub.applications.get"]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://apphub.example.test/v1/projects/p/locations/global/applications/a1:testIamPermissions?key=AIza-key",
    );
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ error: { message: "unavailable" } }), { status: 503 })
        : jsonResponse({ operations: [{ name: "op-1" }] }),
    );
    const client = createClient({ baseUrl: "https://apphub.example.test", fetch, baseDelayMs: 1 });

    const res = await client.listOperations({ name: "projects/p/locations/global" });

    expect(res.operations?.[0]?.name).toBe("op-1");
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ name: "projects/p/locations/global/operations/op-2", done: true }),
    );
    const client = createClient({ baseUrl: "https://apphub.example.test", fetch, baseDelayMs: 1 });

    const op = await client.cancelOperation({ name: "projects/p/locations/global/operations/op-2" });

    expect(op.done).toBe(true);
    expect(calls).toHaveLength(2);
    expect(calls[1]?.method).toBe("POST");
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      new Response(JSON.stringify({ error: { code: 403, message: "Permission denied" } }), { status: 403 }),
    );
    const client = createClient({ baseUrl: "https://apphub.example.test", fetch, baseDelayMs: 1 });

    const error = await client
      .getIamPolicy({ resource: "projects/p/locations/global/applications/a1" })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(403);
    expect((error as ApiError).message).toBe("Permission denied");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = createClient({
      baseUrl: "https://apphub.example.test",
      fetch: hangingFetch,
      timeoutMs: 5,
      maxRetries: 0,
    });

    const error = await client.listLocations({ name: "projects/p" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://apphub.example.test" });

    const error = await client.listLocations({ name: "projects/p" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects path traversal in resource names", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://apphub.example.test", fetch });

    const error = await client
      .getServiceProjectAttachment({ name: "projects/p/../../../etc/passwd" })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path segment");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(operationBody));
    const client = createClient({ baseUrl: "https://apphub.example.test", fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("create_workload", {
      parent: "projects/p/locations/global/applications/a1",
      workloadId: "w1",
      workload: { displayName: "Workload" },
    });

    expect(result).toEqual(operationBody);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://apphub.example.test/v1/projects/p/locations/global/applications/a1/workloads?workloadId=w1",
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ displayName: "Workload" });
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: "https://apphub.example.test", fetch });

    const error = await callTool(client, "list_applications", { parent: "", pageSize: -3 }).catch(
      (err: unknown) => err,
    );

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl: "https://apphub.example.test" });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });

  it("validates application payloads strictly", () => {
    expect(applicationSchema.safeParse({ displayName: "App" }).success).toBe(true);
    expect(applicationSchema.safeParse({ displayName: "App", unknownField: 1 }).success).toBe(false);
    expect(applicationSchema.safeParse({ scope: { type: "GALAXY" } }).success).toBe(false);
  });
});
