import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DdosCustomPolicy,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const scope = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  ddosCustomPolicyName: "test-ddos-custom-policy",
};
const policyTemplate =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ddosCustomPolicies/{ddosCustomPolicyName}";
const base =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ddosCustomPolicies/test-ddos-custom-policy";

const samplePolicy: DdosCustomPolicy = {
  id: base,
  location: "westus",
  name: "test-ddos-custom-policy",
  type: "Microsoft.Network/ddosCustomPolicies",
  properties: {
    provisioningState: "Succeeded",
    publicIPAddresses: [
      {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/publicIPAddresses/test-ip",
      },
    ],
    resourceGuid: "00000000-0000-0000-0000-000000000000",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `DELETE ${policyTemplate}`,
      `GET ${policyTemplate}`,
      `PATCH ${policyTemplate}`,
      `PUT ${policyTemplate}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDdosCustomPolicy hits the policy path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePolicy));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const policy = await client.getDdosCustomPolicy(scope);
    expect(policy.name).toBe("test-ddos-custom-policy");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(base);
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("createOrUpdate PUTs the JSON body to a custom base url", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePolicy, 201));
    const client = createClient({ fetch, baseUrl: "https://example.test/", accessToken: "t" });
    const body: DdosCustomPolicy = {
      location: "westus",
      properties: {
        protocolCustomSettings: [{ protocol: "Tcp", triggerRateOverride: "20000" }],
      },
    };
    const created = await client.createOrUpdate({ ...scope, apiVersion: "2020-01-01", body });
    expect(created.id).toBe(base);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(base);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateTags PATCHes the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...samplePolicy, tags: { tag1: "value1", tag2: "value2" } }));
    const client = new OrchidClient({ fetch });
    const body = { tags: { tag1: "value1", tag2: "value2" } };
    const updated = await client.updateTags({ ...scope, body });
    expect(updated.tags).toEqual({ tag1: "value1", tag2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteDdosCustomPolicy resolves on empty responses for 200, 202 and 204", async () => {
    for (const status of [200, 202, 204]) {
      const { fetch, calls } = mockFetch(() => new Response(null, { status }));
      const client = new OrchidClient({ fetch });
      await client.deleteDdosCustomPolicy(scope);
      expect(calls[0]?.method).toBe("DELETE");
      expect(new URL(calls[0]?.url ?? "").pathname).toBe(base);
    }
  });

  test("encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePolicy));
    const client = new OrchidClient({ fetch });
    await client.getDdosCustomPolicy({ ...scope, ddosCustomPolicyName: "a b/c" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(base.replace("test-ddos-custom-policy", "a%20b%2Fc"));
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(samplePolicy)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDdosCustomPolicy(scope)).resolves.toEqual(samplePolicy);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDdosCustomPolicy(scope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDdosCustomPolicy(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDdosCustomPolicy(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDdosCustomPolicy(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/ddosCustomPolicies")).toThrow("Unsupported protocol");
    const strict = new OrchidClient();
    expect(() => strict.getDdosCustomPolicy({ ...scope, ddosCustomPolicyName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getDdosCustomPolicy(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${policyTemplate}`,
      `PUT ${policyTemplate}`,
      `PATCH ${policyTemplate}`,
      `DELETE ${policyTemplate}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("ddos_custom_policies_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(samplePolicy));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ddos_custom_policies_get");
    if (!tool) {
      throw new Error("get tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as DdosCustomPolicy;
    expect(parsed.id).toBe(base);
  });

  test("ddos_custom_policies_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePolicy, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ddos_custom_policies_create_or_update", scope);
    expect(invalid.isError).toBe(true);
    const created = await server.callTool("ddos_custom_policies_create_or_update", {
      ...scope,
      body: { location: "westus", properties: { protocolCustomSettings: [{ protocol: "Udp" }] } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");

    const failing = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ error: { code: "Bad" } }, 400)).fetch })
    );
    const failure = await failing.callTool("ddos_custom_policies_get", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("ddos_custom_policies_update_tags and delete handlers plus unknown tools", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ ...samplePolicy, tags: { a: "b" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("ddos_custom_policies_update_tags", {
      ...scope,
      body: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("ddos_custom_policies_delete", scope);
    expect(deleted.content[0]?.text).toBe("deleted");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
