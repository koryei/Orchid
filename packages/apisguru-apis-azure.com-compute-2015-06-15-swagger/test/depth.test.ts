import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

type Recorded = { url: string; method: string; headers: Headers; body: string | null };

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const baseOptions = { subscriptionId: "sub-1", token: "t-1", maxRetries: 0 } as const;

describe("depth: every endpoint row is dispatchable", () => {
  test("each SDK endpoint resolves to a same-origin URL with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    for (const endpoint of SDK_ENDPOINTS) {
      const pathParams: Record<string, string> = {};
      for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
        pathParams[match[1] ?? ""] = "seg";
      }
      await client.send(endpoint.method as "GET", endpoint.path, { pathParams });
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.searchParams.get("api-version")).toBe("2015-06-15");
      expect(url.pathname).not.toContain("{");
      expect(url.pathname).not.toContain("//");
    }
  });

  test("operationIds and SDK method names are unique", () => {
    const operationIds = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(operationIds).size).toBe(operationIds.length);
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("depth: optional parameters and empty payloads", () => {
  test("GET query object is forwarded with the $ prefix and empty values dropped", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ ...baseOptions, fetch });
    await client.listImageVersions("westus", "pub", "off", "sku", { filter: "a eq 1", top: 5, orderby: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("a eq 1");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.has("$orderby")).toBe(false);
  });

  test("an empty response body resolves to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    await expect(client.deleteScaleSet("rg", "ss")).resolves.toBeUndefined();
  });

  test("a non-JSON error body is surfaced verbatim on the ApiError", async () => {
    const { fetch } = mockFetch(() => new Response("gateway down", { status: 500 }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    const error = await client.getScaleSet("rg", "ss").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("gateway down");
      expect(error.message).toContain("HTTP 500");
    }
  });

  test("PATCH endpoints send their body and keep the method", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ext" }));
    const client = new OrchidClient({ ...baseOptions, fetch });
    await client.updateVirtualMachineExtension("rg", "vm", "ext", { properties: { publisher: "p" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { publisher: "p" } });
  });

  test("a missing path parameter is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ ...baseOptions, fetch });
    await expect(client.getVirtualMachine("rg", "")).rejects.toThrow("Missing required path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("depth: timeouts and retry budget", () => {
  test("a hanging request is aborted by the per-attempt timeout", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("timed out")));
      });
    const client = new OrchidClient({ ...baseOptions, fetch: hanging, timeoutMs: 5 });
    await expect(client.listUsages("westus")).rejects.toThrow("timed out");
  });

  test("Retry-After in seconds is honoured and then the request succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({}, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const client = new OrchidClient({ ...baseOptions, fetch, maxRetries: 1 });
    await expect(client.listUsages("westus")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("network failures are retried and then surfaced", async () => {
    let attempts = 0;
    const flaky: FetchLike = async () => {
      attempts += 1;
      throw new Error("socket hang up");
    };
    const client = new OrchidClient({ ...baseOptions, fetch: flaky, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.listUsages("westus")).rejects.toThrow("socket hang up");
    expect(attempts).toBe(3);
  });
});

describe("depth: MCP tools", () => {
  test("DELETE tools expose only path parameters and no body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const result = await server.callTool("virtual_machines_delete", { resourceGroupName: "rg", vmName: "vm" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeNull();
  });

  test("GET tools map filter, select and expand onto $ query keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VirtualMachineScaleSetVMs_List");
    if (!tool) {
      throw new Error("VirtualMachineScaleSetVMs_List tool missing");
    }
    const result = await server.callTool(tool.name, {
      resourceGroupName: "rg",
      virtualMachineScaleSetName: "ss",
      filter: "a eq 1",
      select: "name",
      expand: "instanceView",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("a eq 1");
    expect(url.searchParams.get("$select")).toBe("name");
    expect(url.searchParams.get("$expand")).toBe("instanceView");
  });

  test("top out of range and control characters are rejected by the schema", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    expect((await server.callTool("virtual_machines_list", { resourceGroupName: "rg", top: 5000 })).isError).toBe(true);
    expect((await server.callTool("virtual_machines_list", { resourceGroupName: "rg", top: 0 })).isError).toBe(true);
    expect((await server.callTool("virtual_machines_list", { resourceGroupName: "rg\u0001" })).isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("subscriptionId is optional in tool input and defaults to the client", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ ...baseOptions, fetch }));
    const result = await server.callTool("virtual_machines_list_all", {});
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Compute/virtualMachines"
    );
  });

  test("every tool lists a description and a strict schema", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse(null).success).toBe(false);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });
});
