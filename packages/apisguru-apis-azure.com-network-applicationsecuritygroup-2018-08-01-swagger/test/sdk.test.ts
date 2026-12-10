import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const SUB = "subid";
const RG = "rg1";
const ASG = "test-asg";

const sampleGroup = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationSecurityGroups/${ASG}`,
  location: "westus",
  name: ASG,
  properties: { provisioningState: "Succeeded", resourceGuid: "00000000-0000-0000-0000-000000000000" },
  type: "Microsoft.Network/applicationSecurityGroups",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAll hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleGroup] }));
    const client = new OrchidClient({ fetch, token: "abc" });
    const result = await client.listAll({ subscriptionId: SUB });
    expect(result.value?.[0]?.name).toBe(ASG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/applicationSecurityGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list scopes to a resource group and honours a custom api version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2020-01-01", baseUrl: "https://example.test/root" });
    await client.list({ subscriptionId: SUB, resourceGroupName: RG });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      `/root/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/applicationSecurityGroups`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("get resolves a single group and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGroup));
    const client = new OrchidClient({ fetch });
    const group = await client.get({
      subscriptionId: SUB,
      resourceGroupName: "rg one",
      applicationSecurityGroupName: ASG,
    });
    expect(group.name).toBe(ASG);
    expect(calls[0]?.url).toContain("/resourceGroups/rg%20one/");
    expect(calls[0]?.url.endsWith(`/applicationSecurityGroups/${ASG}?api-version=2018-08-01`)).toBe(true);
  });

  test("createOrUpdate sends a PUT JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGroup, 201));
    const client = new OrchidClient({ fetch, getToken: async () => "dynamic" });
    const created = await client.createOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, applicationSecurityGroupName: ASG },
      { location: "westus" }
    );
    expect(created.name).toBe(ASG);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer dynamic");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("delete accepts 200, 202 and 204 empty responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await expect(
      client.delete({ subscriptionId: SUB, resourceGroupName: RG, applicationSecurityGroupName: ASG })
    ).resolves.toBeUndefined();
    await expect(
      client.delete({ subscriptionId: SUB, resourceGroupName: RG, applicationSecurityGroupName: ASG })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAll({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.list({ subscriptionId: SUB, resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.get({ subscriptionId: SUB, resourceGroupName: RG, applicationSecurityGroupName: ASG })).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts when the caller signal fires", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAll({ subscriptionId: SUB }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsafe path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() =>
      safe.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "../evil" })
    ).toThrow("Unsafe path parameter");
    expect(() => safe.expandPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listAll({ subscriptionId: SUB })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleGroup));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_security_groups_get");
    if (!tool) {
      throw new Error("application_security_groups_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationSecurityGroupName: ASG,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(ASG);
  });

  test("create_or_update validates input and forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGroup, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_security_groups_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationSecurityGroupName: ASG,
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("application_security_groups_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationSecurityGroupName: ASG,
      body: { location: "westus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("delete handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("application_security_groups_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationSecurityGroupName: ASG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("list_all succeeds and unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [sampleGroup] })).fetch })
    );
    const ok = await server.callTool("application_security_groups_list_all", { subscriptionId: SUB });
    expect(ok.isError).toBeUndefined();
    expect(server.listTools()).toHaveLength(5);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
