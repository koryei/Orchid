import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ASSIGNMENT_PATH,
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
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const ASSIGNMENT_PARAMS = {
  subscriptionId: "sub-id",
  resourceGroupName: "myResourceGroupName",
  vmName: "myVMName",
  guestConfigurationAssignmentName: "SecureProtocol",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const [endpoint] = SDK_ENDPOINTS;
    expect(endpoint?.method).toBe("DELETE");
    expect(endpoint?.path).toBe(ASSIGNMENT_PATH);
    expect(endpoint?.operationId).toBe("GuestConfigurationAssignments_Delete");
  });
});

describe("OrchidClient", () => {
  test("deleteGuestConfigurationAssignment issues DELETE on the ARM path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteGuestConfigurationAssignment(ASSIGNMENT_PARAMS);
    expect(result).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-id/resourceGroups/myResourceGroupName/providers/Microsoft.Compute/virtualMachines/myVMName" +
        "/providers/Microsoft.GuestConfiguration/guestConfigurationAssignments/SecureProtocol"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-30-preview");
  });

  test("encodes path segments and honours an explicit api-version", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.deleteGuestConfigurationAssignment({
      ...ASSIGNMENT_PARAMS,
      resourceGroupName: "rg with space",
      apiVersion: "2018-06-30-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/rg%20with%20space/");
    expect(url.searchParams.get("api-version")).toBe("2018-06-30-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.deleteGuestConfigurationAssignment(ASSIGNMENT_PARAMS)).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.deleteGuestConfigurationAssignment(ASSIGNMENT_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteGuestConfigurationAssignment(ASSIGNMENT_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(ASSIGNMENT_PATH)).toThrow("Unsupported protocol");
    expect(() =>
      client.deleteGuestConfigurationAssignment({ ...ASSIGNMENT_PARAMS, subscriptionId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.deleteGuestConfigurationAssignment(ASSIGNMENT_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(1);
    for (const tool of MCP_TOOLS) {
      expect(tool.method).toBe("DELETE");
      expect(tool.path).toBe(ASSIGNMENT_PATH);
      expect(tool.operationId).toBe("GuestConfigurationAssignments_Delete");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("guest_configuration_assignments_delete handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "guest_configuration_assignments_delete");
    if (!tool) {
      throw new Error("delete tool missing");
    }
    const result = await tool.handler(ASSIGNMENT_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("guest_configuration_assignments_delete", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("guest_configuration_assignments_delete", ASSIGNMENT_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });

  test("rejects resource group names violating the ARM pattern", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => new Response(null, { status: 200 })).fetch }));
    const invalid = await server.callTool("guest_configuration_assignments_delete", {
      ...ASSIGNMENT_PARAMS,
      resourceGroupName: "bad/group",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("resourceGroupName");
  });
});
