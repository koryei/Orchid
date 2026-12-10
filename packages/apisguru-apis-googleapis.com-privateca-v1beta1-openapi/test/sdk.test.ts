import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  PrivateCaApiError,
  PrivateCaClient,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, listTools } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://privateca.googleapis.com";
const OP_NAME = "projects/p/locations/us-east1/operations/op-1";
const RESOURCE = "projects/p/locations/us-east1/caPools/pool";

function call(index: number, calls: RecordedCall[]): RecordedCall {
  const entry = calls[index];
  if (entry === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return entry;
}

async function rejectionMessage(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
  throw new Error("expected the call to reject, but it resolved");
}

describe("PrivateCaClient", () => {
  test("defaults to the documented base URL and builds encoded paths", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    const client = createClient();
    expect(client.buildUrl(`/v1beta1/${OP_NAME}`)).toBe(`${BASE}/v1beta1/${OP_NAME}`);
    expect(client.buildUrl(`/v1beta1/${OP_NAME}`, { pageSize: 5, filter: "done=true" })).toBe(
      `${BASE}/v1beta1/${OP_NAME}?pageSize=5&filter=done%3Dtrue`
    );
  });

  test("encodes path segments but keeps resource name separators", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PrivateCaClient({ fetch });

    await client.getOperation("projects/p/locations/us east1/operations/op 1");

    expect(call(0, calls).url).toBe(
      `${BASE}/v1beta1/projects/p/locations/us%20east1/operations/op%201`
    );
  });

  test("getOperation issues GET with bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: OP_NAME, done: true }));
    const client = new PrivateCaClient({ fetch, accessToken: "test-token" });

    const res = await client.getOperation(OP_NAME);

    expect(res.done).toBe(true);
    expect(calls).toHaveLength(1);
    expect(call(0, calls).method).toBe("GET");
    expect(call(0, calls).url).toBe(`${BASE}/v1beta1/${OP_NAME}`);
    expect(call(0, calls).headers.get("Authorization")).toBe("Bearer test-token");
    expect(call(0, calls).body).toBeUndefined();
  });

  test("deleteOperation issues DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PrivateCaClient({ fetch });

    const res = await client.deleteOperation(OP_NAME);

    expect(res).toEqual({});
    expect(call(0, calls).method).toBe("DELETE");
    expect(call(0, calls).url).toBe(`${BASE}/v1beta1/${OP_NAME}`);
    expect(call(0, calls).body).toBeUndefined();
  });

  test("listLocations forwards filter, pageSize and pageToken as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [{ locationId: "us-east1" }] }));
    const client = new PrivateCaClient({ fetch });

    const res = await client.listLocations("projects/p", {
      filter: "displayName=tokyo",
      pageSize: 10,
      pageToken: "tok",
    });

    expect(res.locations?.[0]?.locationId).toBe("us-east1");
    const url = new URL(call(0, calls).url);
    expect(url.pathname).toBe("/v1beta1/projects/p/locations");
    expect(url.searchParams.get("filter")).toBe("displayName=tokyo");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("tok");
  });

  test("listOperations omits undefined query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = new PrivateCaClient({ fetch });

    await client.listOperations("projects/p");

    const url = new URL(call(0, calls).url);
    expect(url.pathname).toBe("/v1beta1/projects/p/operations");
    expect(url.search).toBe("");
  });

  test("cancelOperation POSTs an empty JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PrivateCaClient({ fetch });

    await client.cancelOperation(OP_NAME);

    expect(call(0, calls).method).toBe("POST");
    expect(call(0, calls).url).toBe(`${BASE}/v1beta1/${OP_NAME}:cancel`);
    expect(call(0, calls).headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call(0, calls).body ?? "{}")).toEqual({});
  });

  test("getIamPolicy sends options.requestedPolicyVersion", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3, bindings: [] }));
    const client = new PrivateCaClient({ fetch });

    const res = await client.getIamPolicy(RESOURCE, { requestedPolicyVersion: 3 });

    expect(res.version).toBe(3);
    const url = new URL(call(0, calls).url);
    expect(url.pathname).toBe(`/v1beta1/${RESOURCE}:getIamPolicy`);
    expect(url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("setIamPolicy POSTs the policy payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 1, etag: "abc" }));
    const client = new PrivateCaClient({ fetch });

    const res = await client.setIamPolicy(RESOURCE, {
      policy: { bindings: [{ role: "roles/privateca.admin", members: ["user:a@b.com"] }] },
    });

    expect(res.etag).toBe("abc");
    expect(call(0, calls).method).toBe("POST");
    expect(call(0, calls).url).toBe(`${BASE}/v1beta1/${RESOURCE}:setIamPolicy`);
    const sent = JSON.parse(call(0, calls).body ?? "{}") as JsonObject;
    expect(sent.policy).toEqual({
      bindings: [{ role: "roles/privateca.admin", members: ["user:a@b.com"] }],
    });
  });

  test("testIamPermissions POSTs the permission list", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ permissions: ["privateca.certificates.create"] })
    );
    const client = new PrivateCaClient({ fetch });

    const res = await client.testIamPermissions(RESOURCE, {
      permissions: ["privateca.certificates.create"],
    });

    expect(res.permissions).toEqual(["privateca.certificates.create"]);
    expect(call(0, calls).url).toBe(`${BASE}/v1beta1/${RESOURCE}:testIamPermissions`);
    expect(JSON.parse(call(0, calls).body ?? "{}")).toEqual({
      permissions: ["privateca.certificates.create"],
    });
  });

  test("retries a 503 and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      return attempt === 1 ? new Response("unavailable", { status: 503 }) : json({ done: true });
    });
    const client = new PrivateCaClient({ fetch, maxRetries: 2 });

    const res = await client.getOperation(OP_NAME);

    expect(res.done).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on 429", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("slow down", {
          status: 429,
          headers: { "Retry-After": "0" },
        });
      }
      return json({ name: OP_NAME });
    });
    const client = new PrivateCaClient({ fetch, maxRetries: 1 });

    const res = await client.getOperation(OP_NAME);

    expect(res.name).toBe(OP_NAME);
    expect(calls).toHaveLength(2);
  });

  test("throws PrivateCaApiError with the parsed body on 404", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 404, message: "not found", status: "NOT_FOUND" } }, 404)
    );
    const client = new PrivateCaClient({ fetch });

    let caught: unknown;
    try {
      await client.getOperation("projects/p/locations/us/missing");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(PrivateCaApiError);
    const apiError = caught as PrivateCaApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as JsonObject).error).toEqual({
      code: 404,
      message: "not found",
      status: "NOT_FOUND",
    });
    expect(calls).toHaveLength(1);
  });

  test("stops retrying once maxRetries is exhausted", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new PrivateCaClient({ fetch, maxRetries: 1 });

    await expect(client.getOperation(OP_NAME)).rejects.toBeInstanceOf(PrivateCaApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PrivateCaClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(client.getOperation(OP_NAME)).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new PrivateCaClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.getOperation(OP_NAME)).rejects.toThrow();
  });

  test("rejects path traversal in resource names before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PrivateCaClient({ fetch });

    const message = await rejectionMessage(() => client.getOperation("projects/p/../secret"));

    expect(message).toContain("path traversal");
    expect(calls).toHaveLength(0);
  });

  test("rejects control characters in resource names before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PrivateCaClient({ fetch });

    const message = await rejectionMessage(() =>
      client.getOperation("projects/p/\r\nX-Injected: 1")
    );

    expect(message).toContain("control characters");
    expect(calls).toHaveLength(0);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares the 8 unique operations of the v1beta1 spec", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(8);
    expect(keys.has("DELETE /v1beta1/{name}")).toBe(true);
    expect(keys.has("GET /v1beta1/{name}")).toBe(true);
    expect(keys.has("POST /v1beta1/{name}:cancel")).toBe(true);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MCP_TOOLS", () => {
  test("covers exactly the SDK endpoint surface with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((t) => `${t.method} ${t.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("listTools exposes name, description and input schema", () => {
    const listed = listTools();
    expect(listed).toHaveLength(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("input schemas reject invalid payloads", () => {
    expect(findTool("getOperation")?.inputSchema.safeParse({}).success).toBe(false);
    expect(findTool("getOperation")?.inputSchema.safeParse({ name: OP_NAME }).success).toBe(true);
    expect(
      findTool("testIamPermissions")?.inputSchema.safeParse({ resource: RESOURCE }).success
    ).toBe(false);
    expect(
      findTool("testIamPermissions")
        ?.inputSchema.safeParse({ resource: RESOURCE, permissions: ["a.b"] })
        .success
    ).toBe(true);
    expect(findTool("getIamPolicy")?.inputSchema.safeParse({ resource: RESOURCE }).success).toBe(
      true
    );
    expect(findTool("missingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["privateca.certificates.get"] }));
    const client = new PrivateCaClient({ fetch });

    const res = await callTool(
      "testIamPermissions",
      { resource: RESOURCE, permissions: ["privateca.certificates.get"] },
      client
    );

    expect((res as JsonObject).permissions).toEqual(["privateca.certificates.get"]);
    expect(call(0, calls).method).toBe("POST");
    expect(call(0, calls).url).toBe(`${BASE}/v1beta1/${RESOURCE}:testIamPermissions`);
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PrivateCaClient({ fetch });

    const message = await rejectionMessage(() => callTool("deleteOperation", {}, client));

    expect(message.length).toBeGreaterThan(0);
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
