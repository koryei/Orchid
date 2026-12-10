import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DatabaseInstance,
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

const INSTANCE: DatabaseInstance = {
  name: "projects/123/locations/us-central1/instances/my-db",
  databaseUrl: "https://my-db.firebaseio.com",
  project: "projects/123",
  state: "ACTIVE",
  type: "USER_DATABASE",
};

const NAME = "projects/123/locations/us-central1/instances/my-db";
const PARENT = "projects/123/locations/us-central1";

function sorted(values: readonly string[]): string[] {
  return [...values].sort();
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(sorted(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`))).toEqual(
      sorted([
        "DELETE /v1beta/{name}",
        "GET /v1beta/{name}",
        "POST /v1beta/{name}:disable",
        "POST /v1beta/{name}:reenable",
        "POST /v1beta/{name}:undelete",
        "GET /v1beta/{parent}/instances",
        "POST /v1beta/{parent}/instances",
      ])
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("firebasedatabase."))).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("getInstance issues GET on the encoded resource name", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE));
    const client = new OrchidClient({ fetch });
    const result = await client.getInstance(NAME);
    expect(result).toEqual(INSTANCE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://firebasedatabase.googleapis.com/v1beta/${NAME}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteInstance issues DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...INSTANCE, state: "DELETED" }));
    const client = createClient({ fetch });
    const result = await client.deleteInstance(NAME);
    expect(result.state).toBe("DELETED");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("disableInstance posts a JSON body to the :disable custom method", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...INSTANCE, state: "DISABLED" }));
    const client = new OrchidClient({ fetch });
    const result = await client.disableInstance(NAME);
    expect(result.state).toBe("DISABLED");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://firebasedatabase.googleapis.com/v1beta/${NAME}:disable`);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{}");
  });

  test("reenableInstance and undeleteInstance target their custom methods", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE));
    const client = new OrchidClient({ fetch });
    await client.reenableInstance(NAME);
    await client.undeleteInstance(NAME);
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `/v1beta/${NAME}:reenable`,
      `/v1beta/${NAME}:undelete`,
    ]);
  });

  test("listInstances forwards pagination query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ instances: [INSTANCE], nextPageToken: "next" }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.listInstances(PARENT, {
      pageSize: 5,
      pageToken: "cursor",
      showDeleted: true,
      prettyPrint: true,
    });
    expect(result.instances).toHaveLength(1);
    expect(result.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta/${PARENT}/instances`);
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("cursor");
    expect(url.searchParams.get("showDeleted")).toBe("true");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("createInstance sends the instance body and creation query", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE));
    const client = new OrchidClient({ fetch });
    const result = await client.createInstance(
      PARENT,
      { name: NAME, type: "USER_DATABASE" },
      { databaseId: "my-db", validateOnly: true }
    );
    expect(result).toEqual(INSTANCE);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("databaseId")).toBe("my-db");
    expect(url.searchParams.get("validateOnly")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: NAME, type: "USER_DATABASE" });
  });

  test("sends the OAuth bearer token when configured", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE));
    const client = new OrchidClient({ fetch, accessToken: "ya29.token" });
    await client.getInstance(NAME);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer ya29.token");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "rate limited" } }, 429, { "Retry-After": "0" }) : json(INSTANCE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getInstance(NAME)).resolves.toEqual(INSTANCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInstance(NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "permission denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listInstances(PARENT)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getInstance(NAME)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getInstance(NAME, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks SSRF via unsupported protocol and path traversal", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/{name}", { name: NAME })).toThrow("Unsupported protocol");
    const https = new OrchidClient();
    expect(() => https.buildUrl("/v1beta/{name}", { name: "../../etc/passwd" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => https.buildUrl("/v1beta/{name}", {})).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(sorted(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))).toEqual(
      sorted(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(INSTANCE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "firebasedatabase_instances_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler({ name: NAME });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(INSTANCE);
  });

  test("list handler forwards filters and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ instances: [INSTANCE] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("firebasedatabase_instances_list", { parent: PARENT, pageSize: -1 });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("pageSize");
    const ok = await server.callTool("firebasedatabase_instances_list", {
      parent: PARENT,
      showDeleted: true,
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("showDeleted")).toBe("true");
  });

  test("create handler sends the body and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(INSTANCE) : json({ error: { message: "billing required" } }, 400)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const created = await server.callTool("firebasedatabase_instances_create", {
      parent: PARENT,
      databaseId: "my-db",
      body: { name: NAME },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: NAME });
    const failure = await server.callTool("firebasedatabase_instances_create", {
      parent: PARENT,
      body: { name: NAME },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("disable, reenable and undelete handlers call their custom methods", async () => {
    const { fetch, calls } = mockFetch(() => json(INSTANCE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    for (const name of [
      "firebasedatabase_instances_disable",
      "firebasedatabase_instances_reenable",
      "firebasedatabase_instances_undelete",
    ]) {
      const result = await server.callTool(name, { name: NAME });
      expect(result.isError).toBeUndefined();
    }
    expect(calls.map((c) => new URL(c.url).pathname)).toEqual([
      `/v1beta/${NAME}:disable`,
      `/v1beta/${NAME}:reenable`,
      `/v1beta/${NAME}:undelete`,
    ]);
  });

  test("delete handler surfaces API errors and unknown tools are rejected", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "default db" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const deleted = await server.callTool("firebasedatabase_instances_delete", { name: NAME });
    expect(deleted.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
