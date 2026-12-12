import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourceManagementClient,
  SDK_ENDPOINTS,
  assertSafePayload,
  buildPath,
  createClient,
} from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";
import { HARDENED_MCP_TOOLS, MAX_INPUT_CHARS, findHardenedTool } from "../src/mcp-guard.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("query wiring", () => {
  test("forwards scalars and drops empty strings and objects", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.request("GET", "/subscriptions/{subscriptionId}/resources", {
      subscriptionId: "sub-1",
      filter: "",
      expand: true,
      top: { nested: 1 },
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(url.searchParams.get("$expand")).toBe("true");
    expect(url.searchParams.has("$top")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
  });

  test("encodes a filter expression with spaces and quotes", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listResources({ subscriptionId: "sub-1", filter: "resourceType eq 'Microsoft.Compute/virtualMachines'" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("resourceType eq 'Microsoft.Compute/virtualMachines'");
  });

  test("honours an api-version override", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, apiVersion: "2020-01-01" });
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });
});

describe("error responses", () => {
  test("exposes the status and the parsed body on ApiError", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "ResourceGroupNotFound" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.getResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg-1" }).catch(
      (caught: unknown) => caught
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(404);
    expect((error as ApiError).body).toEqual({ error: { code: "ResourceGroupNotFound" } });
  });

  test("keeps the raw text body when an error response is not JSON", async () => {
    const mock = makeFetch([new Response("<html>boom</html>", { status: 400 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.listTags({ subscriptionId: "sub-1" }).catch((caught: unknown) => caught);
    expect((error as ApiError).body).toBe("<html>boom</html>");
  });

  test("accepts a 201 with a location header for a create", async () => {
    const mock = makeFetch([jsonResponse({ name: "env" }, 201, { Location: "https://management.azure.com/op/1" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateTag({ subscriptionId: "sub-1", tagName: "env" });

    expect(result?.name).toBe("env");
  });

  test("returns undefined for a 204 delete", async () => {
    const mock = makeFetch([new Response(null, { status: 204 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteTag({ subscriptionId: "sub-1", tagName: "env" });

    expect(result).toBeUndefined();
  });
});

describe("edge inputs", () => {
  test("rejects a missing path parameter for every templated row", async () => {
    const mock = makeFetch([]);
    const client = new ResourceManagementClient({ fetch: mock.fetch });

    for (const endpoint of SDK_ENDPOINTS) {
      if (!endpoint.path.includes("{")) {
        continue;
      }
      await expect(client.request(endpoint.method, endpoint.path, {})).rejects.toThrow("is required");
    }
    expect(mock.calls.length).toBe(0);
  });

  test("buildPath refuses a parameter that is only traversal", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", { subscriptionId: ".." })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("an oversized path parameter is encoded without truncation", () => {
    const huge = "a".repeat(100_000);
    expect(buildPath("/subscriptions/{subscriptionId}", { subscriptionId: huge })).toBe(`/subscriptions/${huge}`);
  });
});

describe("MCP schemas", () => {
  test("every templated tool requires each of its path parameters", () => {
    for (const tool of MCP_TOOLS) {
      const keys = [...tool.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
      if (keys.length === 0) {
        continue;
      }
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("optional query parameters are accepted when absent", () => {
    const tool = findTool("resources_list");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ subscriptionId: "sub-1" }).success).toBe(true);
  });

  test("a negative top is refused", () => {
    const tool = findTool("resources_list");
    expect(tool?.inputSchema.safeParse({ subscriptionId: "sub-1", top: -1 }).success).toBe(false);
  });

  test("a body tool refuses unknown top-level keys", () => {
    const tool = findTool("resource_groups_create_or_update");
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg-1", unexpected: true }).success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg-1", body: { location: "westus" } })
        .success
    ).toBe(true);
  });

  test("createTools returns one tool per table row", () => {
    const tools = createTools({ fetch: makeFetch([]).fetch });
    expect(tools.length).toBe(MCP_TOOLS.length);
  });
});

describe("hardened MCP surface", () => {
  test("exposes one hardened tool per tool", () => {
    expect(HARDENED_MCP_TOOLS.length).toBe(MCP_TOOLS.length);
    expect(findHardenedTool("resource_groups_list")?.name).toBe("resource_groups_list");
    expect(findHardenedTool("missing_tool")).toBeUndefined();
  });

  test("the guarded schema rejects an oversized input", () => {
    const tool = findHardenedTool("resources_calculate_template_hash");
    expect(tool).toBeDefined();
    const parsed = tool?.inputSchema.safeParse({ template: { blob: "x".repeat(MAX_INPUT_CHARS + 10) } });
    expect(parsed?.success).toBe(false);
  });

  test("a prototype-polluting key is refused by the payload guard", () => {
    const hostile = JSON.parse('{"template":{"__proto__":{"polluted":true}}}') as { template: unknown };
    expect(() => assertSafePayload(hostile.template)).toThrow("Unsafe payload key");
  });

  test("the guarded handler rejects oversized input before any request", async () => {
    const mock = makeFetch([]);
    const tool = HARDENED_MCP_TOOLS.find((entry) => entry.name === "resource_groups_list");
    expect(tool).toBeDefined();
    await expect(tool?.handler({ subscriptionId: "x".repeat(MAX_INPUT_CHARS + 10) })).rejects.toThrow(
      `Tool input exceeds ${MAX_INPUT_CHARS} characters`
    );
    expect(mock.calls.length).toBe(0);
  });
});
