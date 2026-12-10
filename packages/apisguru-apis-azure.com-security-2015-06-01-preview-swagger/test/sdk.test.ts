import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityCenterClient,
  createClient,
  type FetchLike,
  type JitNetworkAccessPolicy,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const LOCATION = "centralus";
const RG = "myRg1";
const base = `/subscriptions/${SUBSCRIPTION}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(38);
    expect(keys).toContain("GET /providers/Microsoft.Security/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}/{jitNetworkAccessPolicyInitiateType}"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/jitNetworkAccessPolicies/{jitNetworkAccessPolicyName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SecurityCenterClient", () => {
  test("alertsList targets the management host with api-version and OData params", async () => {
    const payload = { value: [{ name: "alert-1" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SecurityCenterClient({ fetch, token: "secret-token" });
    const result = await client.alertsList(SUBSCRIPTION, { filter: "state eq 'Active'", select: "name" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${base}/providers/Microsoft.Security/alerts`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Active'");
    expect(url.searchParams.get("$select")).toBe("name");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("locationsGet encodes path parameters into the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: LOCATION }));
    const client = createClient({ fetch });
    const result = await client.locationsGet(SUBSCRIPTION, LOCATION);
    expect(result).toEqual({ name: LOCATION });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${base}/providers/Microsoft.Security/locations/${LOCATION}`
    );
  });

  test("JIT policy create sends a JSON body and the delete returns void", async () => {
    const policy: JitNetworkAccessPolicy = {
      location: "westeurope",
      properties: {
        virtualMachines: [
          {
            id: "/subscriptions/s/resourceGroups/r/providers/Microsoft.Compute/virtualMachines/vm1",
            ports: [{ maxRequestAccessDuration: "PT3H", number: 22, protocol: "*" }],
          },
        ],
      },
    };
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = createClient({ fetch });
    const created = await client.jitNetworkAccessPoliciesCreateOrUpdate(SUBSCRIPTION, RG, LOCATION, "default", policy);
    expect(created).toEqual(policy);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(policy);

    await expect(
      client.jitNetworkAccessPoliciesDelete(SUBSCRIPTION, RG, LOCATION, "default")
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("JIT policy initiate forwards the request body and returns the request", async () => {
    const accepted = { requestor: "barbara@contoso.com", virtualMachines: [] };
    const { fetch, calls } = mockFetch(() => json(accepted, 202));
    const client = createClient({ fetch });
    const result = await client.jitNetworkAccessPoliciesInitiate(
      SUBSCRIPTION,
      RG,
      LOCATION,
      "default",
      "initiate",
      { virtualMachines: [{ id: "vm1", ports: [{ endTimeUtc: "2018-07-12T09:53:03Z", number: 3389 }] }] }
    );
    expect(result).toEqual(accepted);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${base}/resourceGroups/${RG}/providers/Microsoft.Security/locations/${LOCATION}/jitNetworkAccessPolicies/default/initiate`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      virtualMachines: [{ id: "vm1", ports: [{ endTimeUtc: "2018-07-12T09:53:03Z", number: 3389 }] }],
    });
  });

  test("alert state update posts with no body and resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(
      client.alertsUpdateSubscriptionLevelAlertState(SUBSCRIPTION, LOCATION, "alert-1", "Dismiss")
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${base}/providers/Microsoft.Security/locations/${LOCATION}/alerts/alert-1/Dismiss`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const tasks = { value: [{ name: "task-1" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(tasks)
    );
    const client = new SecurityCenterClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tasksList(SUBSCRIPTION)).resolves.toEqual(tasks);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SecurityCenterClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SecurityCenterClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.locationsGet(SUBSCRIPTION, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new SecurityCenterClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.operationsList()).rejects.toThrow("Malformed JSON response");

    expect(() => new SecurityCenterClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const headerInjection = new SecurityCenterClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "abc\r\nX-Injected: 1",
    });
    await expect(headerInjection.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedProperty: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.Security/alerts/read" }] }));
    const tools = createMcpTools(new SecurityCenterClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"Microsoft.Security/alerts/read\"}]}");
  });

  test("locations_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SecurityCenterClient({ fetch }));
    const invalid = await server.callTool("locations_get", { subscriptionId: "", ascLocation: LOCATION });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("locations_get", {
      subscriptionId: SUBSCRIPTION,
      ascLocation: LOCATION,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("jit create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "default" }));
    const server = createMcpServer(new SecurityCenterClient({ fetch }));
    const result = await server.callTool("jit_network_access_policies_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      ascLocation: LOCATION,
      jitNetworkAccessPolicyName: "default",
      body: { properties: { virtualMachines: [] } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { virtualMachines: [] } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(38);
  });
});
