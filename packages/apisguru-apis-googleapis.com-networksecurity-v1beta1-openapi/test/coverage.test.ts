import { describe, expect, test } from "bun:test";
import { ApiError, NetworkSecurityClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (call: Recorded, index: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const recorded: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    };
    calls.push(recorded);
    return handler(recorded, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("endpoint table", () => {
  test("every row has a method, a template path and a namespaced operation id", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      expect(["GET", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
      expect(endpoint.path.startsWith("/v1beta1/")).toBe(true);
      expect(endpoint.operationId.startsWith("networksecurity.")).toBe(true);
    }
  });
});

describe("query parameter plumbing", () => {
  test("drops empty query values and keeps false booleans", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new NetworkSecurityClient({ fetch });
    await client.deleteUrlList("projects/p/locations/global/urlLists/a", { force: false });
    expect(calls[0]?.url.searchParams.get("force")).toBe("false");
    await client.listUrlLists("projects/p", { pageSize: 1, pageToken: "" });
    expect(calls[1]?.url.searchParams.has("pageToken")).toBe(false);
    expect(calls[1]?.url.searchParams.has("filter")).toBe(false);
  });

  test("getIamPolicy sends the dotted requestedPolicyVersion parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ version: 3 }));
    const client = new NetworkSecurityClient({ fetch });
    const policy = await client.getIamPolicy("projects/p/locations/global/serverTlsPolicies/a", {
      requestedPolicyVersion: 3,
    });
    expect(policy.version).toBe(3);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.searchParams.get("options.requestedPolicyVersion")).toBe("3");
  });

  test("patchUrlList sends the update mask with a PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/op-2" }));
    const client = new NetworkSecurityClient({ fetch });
    await client.patchUrlList(
      "projects/p/locations/global/urlLists/a",
      { values: ["a.test"] },
      { updateMask: "values" }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.searchParams.get("updateMask")).toBe("values");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ values: ["a.test"] });
  });
});

describe("response handling", () => {
  test("rejects a response body above the accepted size", async () => {
    const { fetch } = mockFetch(() => new Response("x".repeat(1_048_577), { status: 200 }));
    const client = new NetworkSecurityClient({ fetch, maxRetries: 0 });
    await expect(client.getUrlList("projects/p/locations/global/urlLists/a")).rejects.toThrow(
      "Response body exceeds the maximum accepted size"
    );
  });

  test("truncates a long non-JSON error body and keeps the status", async () => {
    const { fetch } = mockFetch(() => new Response("<html>".repeat(200), { status: 500 }));
    const client = new NetworkSecurityClient({ fetch, maxRetries: 0 });
    const error = await client.listUrlLists("projects/p").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(typeof error.body).toBe("string");
      expect(String(error.body).length).toBeLessThanOrEqual(512);
    }
  });

  test("redacts a credential echoed by the upstream in an error message", async () => {
    const secret = "ya29.echoed-secret";
    const { fetch } = mockFetch(() => json({ message: `bad token ${secret}` }, 403));
    const client = new NetworkSecurityClient({ fetch, maxRetries: 0 });
    const error = await client.getUrlList("projects/p/locations/global/urlLists/a").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("HTTP 403");
    }
  });
});

describe("MCP schemas", () => {
  test("create tools validate their path parameter and short id", () => {
    const tools = createMcpTools(new NetworkSecurityClient({}));
    const createUrlList = tools.find((tool) => tool.name === "create_url_list");
    const createFirewallEndpoint = tools.find((tool) => tool.name === "create_firewall_endpoint");
    if (!createUrlList || !createFirewallEndpoint) {
      throw new Error("expected create tools are missing");
    }
    expect(createUrlList.inputSchema.safeParse({ parent: "projects/p", body: {} }).success).toBe(true);
    expect(createUrlList.inputSchema.safeParse({ parent: "" }).success).toBe(false);
    expect(createUrlList.inputSchema.safeParse({ parent: "projects/../etc" }).success).toBe(false);
    expect(createUrlList.inputSchema.safeParse({ parent: "projects/p", urlListId: "a\r\nb" }).success).toBe(false);
    expect(createUrlList.inputSchema.safeParse({ parent: "projects/p" }).success).toBe(false);
    expect(
      createFirewallEndpoint.inputSchema.safeParse({ parent: "organizations/o", requestId: "r-1", body: {} }).success
    ).toBe(true);
    expect(createFirewallEndpoint.inputSchema.safeParse({ parent: "organizations/o", extra: 1 }).success).toBe(false);
  });

  test("get_iam_policy bounds the requested policy version", () => {
    const tool = createMcpTools(new NetworkSecurityClient({})).find((entry) => entry.name === "get_iam_policy");
    if (!tool) {
      throw new Error("get_iam_policy tool missing");
    }
    expect(tool.inputSchema.safeParse({ resource: "projects/p", requestedPolicyVersion: 3 }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ resource: "projects/p", requestedPolicyVersion: 9 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ resource: "projects/p", requestedPolicyVersion: -1 }).success).toBe(false);
  });

  test("list_address_groups accepts pagination and rejects unknown fields", () => {
    const tool = createMcpTools(new NetworkSecurityClient({})).find((entry) => entry.name === "list_address_groups");
    if (!tool) {
      throw new Error("list_address_groups tool missing");
    }
    expect(tool.inputSchema.safeParse({ parent: "projects/p", pageSize: 10, pageToken: "t" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ parent: "projects/p", pageSize: 0 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: "projects/p", pageSize: 10_000 }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: "projects/p", orderBy: "name" }).success).toBe(false);
  });

  test("describe text is derived from the endpoint table rather than typed by hand", () => {
    const tool = createMcpTools(new NetworkSecurityClient({})).find((entry) => entry.name === "list_url_lists");
    if (!tool) {
      throw new Error("list_url_lists tool missing");
    }
    expect(tool.description).toBe("networksecurity.projects.locations.urlLists.list (GET /v1beta1/{parent}/urlLists)");
    expect(tool.method).toBe("GET");
    expect(tool.path).toBe("/v1beta1/{parent}/urlLists");
  });
});
