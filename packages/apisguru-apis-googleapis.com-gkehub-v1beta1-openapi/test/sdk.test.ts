import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  GkeHubApiError,
  GkeHubClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type JsonObject,
} from "../src/client";
import { encodePathValue, fillPath } from "../src/path";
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

function callAt(calls: RecordedCall[], index: number): RecordedCall {
  const call = calls[index];
  if (call === undefined) {
    throw new Error(`no recorded call at index ${index}`);
  }
  return call;
}

const BASE = "https://gkehub.googleapis.com";
const MEMBERSHIP = "projects/p1/locations/global/memberships/m1";

describe("GkeHubClient", () => {
  test("defaults to the documented base URL and locks requests to that origin", () => {
    expect(DEFAULT_BASE_URL).toBe(BASE);
    expect(createClient().buildUrl("/v1beta1/projects/p1/locations")).toBe(
      `${BASE}/v1beta1/projects/p1/locations`
    );
    expect(() => createClient().buildUrl("//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => createClient().buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("listMemberships GETs the collection with encoded path and query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ resources: [{ name: MEMBERSHIP }] }));
    const client = new GkeHubClient({ fetch });

    const res = await client.listMemberships("projects/p1/locations/global", {
      pageSize: 10,
      filter: "labels.env = prod",
    });

    expect(res.resources?.[0]?.name).toBe(MEMBERSHIP);
    const call = callAt(calls, 0);
    expect(call.method).toBe("GET");
    expect(call.body).toBeUndefined();
    const url = new URL(call.url);
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1beta1/projects/p1/locations/global/memberships");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("filter")).toBe("labels.env = prod");
  });

  test("patchMembership PATCHes JSON to the membership resource name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-1", done: false }));
    const client = new GkeHubClient({ fetch });

    const res = await client.patchMembership(
      MEMBERSHIP,
      { description: "primary" },
      { updateMask: "description" }
    );

    expect(res.name).toBe("operations/op-1");
    const call = callAt(calls, 0);
    expect(call.method).toBe("PATCH");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/v1beta1/${MEMBERSHIP}`);
    expect(url.searchParams.get("updateMask")).toBe("description");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ description: "primary" });
  });

  test("cancelOperation POSTs to the colon-verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GkeHubClient({ fetch });

    await client.cancelOperation("projects/p1/locations/global/operations/op-1", {});

    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    expect(new URL(call.url).pathname).toBe(
      "/v1beta1/projects/p1/locations/global/operations/op-1:cancel"
    );
  });

  test("deleteOperation uses DELETE and forwards force/requestId", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GkeHubClient({ fetch });

    await client.deleteOperation("projects/p1/locations/global/operations/op-1", {
      force: true,
      requestId: "req-1",
    });

    const call = callAt(calls, 0);
    expect(call.method).toBe("DELETE");
    const url = new URL(call.url);
    expect(url.searchParams.get("force")).toBe("true");
    expect(url.searchParams.get("requestId")).toBe("req-1");
  });

  test("retries a 503 with Retry-After and then succeeds", async () => {
    let attempt = 0;
    const { fetch, calls } = mockFetch(() => {
      attempt += 1;
      if (attempt === 1) {
        return new Response("unavailable", { status: 503, headers: { "Retry-After": "0" } });
      }
      return json({ operations: [] });
    });
    const client = new GkeHubClient({ fetch, maxRetries: 2 });

    const res = await client.listOperations("projects/p1/locations/global");

    expect(res.operations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("throws GkeHubApiError with the parsed body on a non-retryable 403", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403, message: "denied" } }, 403));
    const client = new GkeHubClient({ fetch });

    let caught: unknown;
    try {
      await client.getOperation("projects/p1/locations/global/operations/op-1");
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(GkeHubApiError);
    const apiError = caught as GkeHubApiError;
    expect(apiError.status).toBe(403);
    expect((apiError.body as JsonObject).error).toEqual({ code: 403, message: "denied" });
    expect(calls).toHaveLength(1);
  });

  test("stops retrying a 502 after maxRetries", async () => {
    const { fetch, calls } = mockFetch(() => new Response("bad gateway", { status: 502 }));
    const client = new GkeHubClient({ fetch, maxRetries: 1 });

    await expect(client.listLocations("projects/p1")).rejects.toBeInstanceOf(GkeHubApiError);
    expect(calls).toHaveLength(2);
  });

  test("aborts when the timeout elapses", async () => {
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new GkeHubClient({ fetch, timeoutMs: 1, maxRetries: 0 });

    await expect(
      client.testIamPermissions(MEMBERSHIP, { permissions: ["gkehub.memberships.get"] })
    ).rejects.toThrow();
  });

  test("respects an external abort signal", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new GkeHubClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();

    await expect(client.generateExclusivityManifest(MEMBERSHIP)).rejects.toThrow();
  });

  test("every declared endpoint is dispatchable and stays on the service origin", () => {
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const path = fillPath(endpoint.path, {
        name: MEMBERSHIP,
        parent: "projects/p1/locations/global",
        resource: MEMBERSHIP,
      });
      const url = new URL(client.buildUrl(path));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/v1beta1/")).toBe(true);
    }
  });
});

describe("path templating", () => {
  test("keeps hierarchical slashes but encodes traversal payloads", () => {
    expect(encodePathValue(MEMBERSHIP)).toBe(MEMBERSHIP);
    expect(encodePathValue("projects/p1/locations/global")).toBe("projects/p1/locations/global");
    expect(encodePathValue("a/../../etc/passwd")).toBe("a/%2E%2E/%2E%2E/etc/passwd");
    expect(encodePathValue("a b?c#d")).toBe("a%20b%3Fc%23d");
    expect(encodePathValue("a\\..\\b")).toBe("a%5C..%5Cb");
    expect(fillPath("/v1beta1/{name}", { name: MEMBERSHIP })).toBe(`/v1beta1/${MEMBERSHIP}`);
  });
});

describe("SDK_ENDPOINTS", () => {
  test("declares 14 unique operations covering every spec method and path", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
    expect(OPERATION_IDS).toHaveLength(14);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(14);
    expect(keys.has("GET /v1beta1/{name}")).toBe(true);
    expect(keys.has("DELETE /v1beta1/{name}")).toBe(true);
    expect(keys.has("PATCH /v1beta1/{name}")).toBe(true);
    expect(keys.has("GET /v1beta1/{name}/locations")).toBe(true);
    expect(keys.has("GET /v1beta1/{name}/operations")).toBe(true);
    expect(keys.has("POST /v1beta1/{name}:cancel")).toBe(true);
    expect(keys.has("GET /v1beta1/{name}:generateConnectManifest")).toBe(true);
    expect(keys.has("GET /v1beta1/{name}:generateExclusivityManifest")).toBe(true);
    expect(keys.has("GET /v1beta1/{parent}/memberships")).toBe(true);
    expect(keys.has("POST /v1beta1/{parent}/memberships")).toBe(true);
    expect(keys.has("GET /v1beta1/{parent}/memberships:validateExclusivity")).toBe(true);
    expect(keys.has("GET /v1beta1/{resource}:getIamPolicy")).toBe(true);
    expect(keys.has("POST /v1beta1/{resource}:setIamPolicy")).toBe(true);
    expect(keys.has("POST /v1beta1/{resource}:testIamPermissions")).toBe(true);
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
    const listMemberships = findTool("memberships.list");
    expect(listMemberships).toBeDefined();
    expect(listMemberships?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      listMemberships?.inputSchema.safeParse({ parent: "projects/p1/locations/global" }).success
    ).toBe(true);
    expect(findTool("memberships.patch")?.inputSchema.safeParse({ name: MEMBERSHIP }).success).toBe(
      false
    );
    expect(
      findTool("memberships.create")?.inputSchema.safeParse({
        parent: "projects/p1/locations/global",
        membershipId: "Bad_Id",
        membership: {},
      }).success
    ).toBe(false);
    expect(findTool("MissingTool")).toBeUndefined();
  });

  test("handler executes the SDK call through callTool", async () => {
    const { fetch, calls } = mockFetch(() => json({ permissions: ["gkehub.memberships.get"] }));
    const client = new GkeHubClient({ fetch });

    const res = await callTool(
      "memberships.testIamPermissions",
      { resource: MEMBERSHIP, permissions: ["gkehub.memberships.get"], prettyPrint: true },
      client
    );

    expect((res as { permissions?: string[] }).permissions).toEqual(["gkehub.memberships.get"]);
    const call = callAt(calls, 0);
    expect(call.method).toBe("POST");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`/v1beta1/${MEMBERSHIP}:testIamPermissions`);
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ permissions: ["gkehub.memberships.get"] });
  });

  test("handler validates input before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GkeHubClient({ fetch });

    await expect(callTool("memberships.getIamPolicy", {}, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    await expect(callTool("Nope", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
