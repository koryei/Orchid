import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ComputeClient,
  OPERATIONS,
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
const RESOURCE_GROUP = "rg-compute";

describe("SDK endpoint manifest", () => {
  test("has a unique entry per operation with method and path", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.length).toBe(OPERATIONS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/locations/{location}/vmSizes"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}/extensions/{vmExtensionName}"
    );
  });
});

describe("ComputeClient", () => {
  test("listBySubscription targets the management host with api-version and auth header", async () => {
    const payload = { value: [{ name: "as1", location: "westus" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ComputeClient({ fetch, token: "secret-token" });
    const response = await client.request("AvailabilitySets_ListBySubscription", {
      path: { subscriptionId: SUBSCRIPTION },
    });
    expect(response.data).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Compute/availabilitySets`);
    expect(url.searchParams.get("api-version")).toBe("2016-04-30-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("forwards $filter, $top, $orderby and $expand query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.request("VirtualMachineImages_List", {
      path: {
        subscriptionId: SUBSCRIPTION,
        location: "westus",
        publisherName: "pub",
        offer: "off",
        skus: "sku",
      },
      query: { $filter: "name eq 'x'", $top: 5, $orderby: "name" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("name eq 'x'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$orderby")).toBe("name");
    expect(url.searchParams.get("api-version")).toBe("2016-04-30-preview");

    await client.request("Images_Get", {
      path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, imageName: "img" },
      query: { $expand: "instanceView" },
    });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$expand")).toBe("instanceView");
  });

  test("sends a JSON body on PUT and handles 201/204 responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "vm1" }, 201) : new Response(null, { status: 204 })
    );
    const client = new ComputeClient({ fetch });
    const created = await client.request("VirtualMachines_CreateOrUpdate", {
      path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, vmName: "vm1" },
      body: { location: "westus", properties: { hardwareProfile: { vmSize: "Standard_D1" } } },
    });
    expect(created.status).toBe(201);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { hardwareProfile: { vmSize: "Standard_D1" } },
    });

    const deleted = await client.request("VirtualMachines_Delete", {
      path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, vmName: "vm1" },
    });
    expect(deleted.status).toBe(204);
    expect(deleted.data).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("encodes path segments instead of letting them escape the route", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ComputeClient({ fetch });
    await client.request("VirtualMachineScaleSetVMs_Get", {
      path: {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "rg one",
        vmScaleSetName: "ss",
        instanceId: "0",
      },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toContain("/resourceGroups/rg%20one/");
    expect(url.pathname.endsWith("/virtualmachines/0")).toBe(true);
  });

  test("retries 429 honouring Retry-After and then surfaces ApiError on persistent 503", async () => {
    const sizes = { value: [{ name: "Standard_D1", numberOfCores: 1 }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sizes)
    );
    const client = new ComputeClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.data("VirtualMachineSizes_List", {
        path: { subscriptionId: SUBSCRIPTION, location: "westus" },
      })
    ).resolves.toEqual(sizes);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ComputeClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .request("Usage_List", { path: { subscriptionId: SUBSCRIPTION, location: "westus" } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects missing path params, traversal values, CRLF headers and foreign origins", async () => {
    const client = new ComputeClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.request("Images_Get", {
        path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, imageName: ".." },
      })
    ).rejects.toThrow("Path traversal segment rejected");
    await expect(
      client.request("Images_Get", {
        path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, imageName: "" },
      })
    ).rejects.toThrow("Missing path parameter: imageName");

    const crlf = new ComputeClient({
      token: "abc\r\nX-Injected: 1",
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(
      crlf.request("VirtualMachines_ListAll", { path: { subscriptionId: SUBSCRIPTION } })
    ).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new ComputeClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    const polluted: Record<string, string> = JSON.parse('{"__proto__":"x"}');
    expect(() => new ComputeClient().buildUrl("/providers", polluted)).toThrow(
      "Forbidden query parameter"
    );
  });

  test("rejects malformed JSON success bodies and unknown operation ids", async () => {
    const client = new ComputeClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      client.request("AvailabilitySets_List", {
        path: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP },
      })
    ).rejects.toThrow("Malformed JSON response");

    await expect(
      client.request("Does_Not_Exist" as unknown as "Images_List", {
        path: { subscriptionId: SUBSCRIPTION },
      })
    ).rejects.toThrow("Unknown operation: Does_Not_Exist");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("availability_sets_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "as1", location: "westus" }));
    const tools = createMcpTools(new ComputeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "availability_sets_get");
    if (!tool) {
      throw new Error("availability_sets_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      availabilitySetName: "as1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"name":"as1","location":"westus"}');
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/availabilitySets/as1")).toBe(true);
  });

  test("virtual_machines_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ComputeClient({ fetch }));
    const invalid = await server.callTool("virtual_machines_get", {
      subscriptionId: "",
      resourceGroupName: "rg",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_machines_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vmName: "vm1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("virtual_machines_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vm1" }));
    const server = createMcpServer(new ComputeClient({ fetch }));
    const result = await server.callTool("virtual_machines_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vmName: "vm1",
      body: { location: "westus" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(OPERATIONS.length);
  });
});
