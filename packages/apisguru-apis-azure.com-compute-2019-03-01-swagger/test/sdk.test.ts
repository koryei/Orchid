import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ApiError,
  ComputeClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  pathParamNames,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolName } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

interface SpecDocument {
  paths?: Record<string, Record<string, { operationId?: string }>>;
}

const SPEC_PATH = join(
  import.meta.dir,
  "..",
  "..",
  "..",
  "specs",
  "valid",
  "apisguru-apis-azure.com-compute-2019-03-01-swagger.json"
);

function specOperationKeys(): string[] {
  const spec = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as SpecDocument;
  const keys: string[] = [];
  for (const [path, operations] of Object.entries(spec.paths ?? {})) {
    for (const method of Object.keys(operations)) {
      keys.push(`${method.toUpperCase()} ${path}`);
    }
  }
  return keys.sort();
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "myResourceGroup";

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI paths and methods", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(sdkKeys).toEqual(specOperationKeys());
    expect(new Set(sdkKeys).size).toBe(sdkKeys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("pathParamNames extracts every template placeholder", () => {
    expect(
      pathParamNames(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Compute/virtualMachines/{vmName}"
      )
    ).toEqual(["subscriptionId", "resourceGroupName", "vmName"]);
    expect(pathParamNames("/providers/Microsoft.Compute/operations")).toEqual([]);
  });

  test("toolName converts operationIds to unique snake_case names", () => {
    expect(toolName("VirtualMachineScaleSetVMs_GetInstanceView")).toBe(
      "virtual_machine_scale_set_vms_get_instance_view"
    );
    expect(toolName("AvailabilitySets_CreateOrUpdate")).toBe("availability_sets_create_or_update");
    const names = SDK_ENDPOINTS.map((entry) => toolName(entry.operationId));
    expect(new Set(names).size).toBe(names.length);
  });
});

describe("ComputeClient", () => {
  test("listOperations targets the management host with api-version and auth header", async () => {
    const payload = { value: [{ name: "Microsoft.Compute/virtualMachines/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ComputeClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Compute/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getVirtualMachine fills nested path parameters", async () => {
    const vm = { id: "vm-1", name: "myVM", location: "westus" };
    const { fetch, calls } = mockFetch(() => json(vm));
    const client = new ComputeClient({ fetch });
    const result = await client.getVirtualMachine(SUBSCRIPTION, RESOURCE_GROUP, "myVM");
    expect(result).toEqual(vm);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/myVM`
    );
  });

  test("request forwards query parameters and JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }, 201));
    const client = createClient({ fetch });
    const result = await client.request(
      "PUT",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/images/{imageName}",
      {
        pathParams: { subscriptionId: SUBSCRIPTION, imageName: "myImage" },
        query: { $top: 5, $filter: "location eq 'westus'" },
        body: { location: "westus" },
      }
    );
    expect(result.status).toBe(201);
    expect(result.data).toEqual({ ok: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("location eq 'westus'");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("callOperation resolves an operationId and deallocate returns the raw response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new ComputeClient({ fetch });
    const accepted = await client.callOperation("VirtualMachines_Deallocate", {
      pathParams: { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, vmName: "myVM" },
    });
    expect(accepted.status).toBe(202);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/virtualMachines/myVM/deallocate")).toBe(true);

    await expect(client.callOperation("Does_Not_Exist")).rejects.toThrow("Unknown operationId");
  });

  test("retries 429 honouring Retry-After then surfaces ApiError on 503", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ComputeClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUsages(SUBSCRIPTION, "westus")).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ComputeClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing params, malformed JSON and bad protocols", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new ComputeClient({ fetch });
    expect(() => fillPath("/subscriptions/{subscriptionId}/providers", { subscriptionId: "../secrets" })).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => fillPath("/subscriptions/{subscriptionId}/providers", {})).toThrow("Missing path parameter");
    await expect(client.request("GET", "/subscriptions/{subscriptionId}/providers", {})).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new ComputeClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new ComputeClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    await expect(
      new ComputeClient({ fetch, headers: { "X-Bad": "value\r\nInjected: 1" } }).listOperations()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("times out slow requests with AbortController", async () => {
    const slow: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new ComputeClient({ fetch: slow, timeoutMs: 5, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("aborted");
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
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new ComputeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
    expect(calls[0]?.method).toBe("GET");
  });

  test("validation failures and HTTP errors surface as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ComputeClient({ fetch }));
    const invalid = await server.callTool("virtual_machines_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_machines_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vmName: "myVM",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("scale set deallocate forwards path params and body, unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const server = createMcpServer(new ComputeClient({ fetch }));
    const result = await server.callTool("virtual_machine_scale_sets_deallocate", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vmScaleSetName: "vmss1",
      body: { instanceIds: ["0", "1"] },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/virtualMachineScaleSets/vmss1/deallocate")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ instanceIds: ["0", "1"] });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("force recovery walk requires the platformUpdateDomain query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ walkPerformed: true }));
    const server = createMcpServer(new ComputeClient({ fetch }));
    const name = "virtual_machine_scale_sets_force_recovery_service_fabric_platform_update_domain_walk";
    const missing = await server.callTool(name, {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vmScaleSetName: "vmss1",
    });
    expect(missing.isError).toBe(true);

    const ok = await server.callTool(name, {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      vmScaleSetName: "vmss1",
      platformUpdateDomain: 2,
    });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("platformUpdateDomain")).toBe("2");
  });
});
