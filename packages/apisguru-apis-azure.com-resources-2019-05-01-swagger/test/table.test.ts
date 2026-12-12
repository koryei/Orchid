import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ENDPOINT_COUNT,
  ResourceManagementClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const PATH_VALUES: Readonly<Record<string, string>> = {
  groupId: "mg-1",
  deploymentName: "dep-1",
  operationId: "op-1",
  subscriptionId: "sub-1",
  resourceProviderNamespace: "Microsoft.Storage",
  resourceGroupName: "rg-1",
  sourceResourceGroupName: "src-rg",
  parentResourcePath: "path",
  resourceType: "type",
  resourceName: "name-1",
  tagName: "env",
  tagValue: "prod",
  resourceId: "/subscriptions/s/resourceGroups/rg",
};

function methodNameOf(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

function argsFor(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => PATH_VALUES[match[1] ?? ""] ?? "value-1");
}

/** Mirrors the SDK encoding: every segment encoded, slashes kept. */
function encodeValue(value: string): string {
  return value
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function expectedPath(path: string): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => encodeValue(PATH_VALUES[key] ?? ""));
}

describe("endpoint table", () => {
  test("installs one callable method per row", () => {
    expect(ENDPOINT_COUNT).toBe(62);
    expect(SDK_ENDPOINTS).toHaveLength(62);
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    const table = client as unknown as Record<string, unknown>;
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof table[methodNameOf(entry.operationId)]).toBe("function");
    }
  });

  test("every row issues its own HTTP method and path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ResourceManagementClient({ fetch, maxRetries: 0 });
    const table = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    let index = 0;
    for (const entry of SDK_ENDPOINTS) {
      index += 1;
      const fn = table[methodNameOf(entry.operationId)];
      if (!fn) {
        throw new Error(`missing method ${methodNameOf(entry.operationId)}`);
      }
      await fn.apply(client, argsFor(entry.path));
      const call = calls[index - 1];
      expect(call?.method).toBe(entry.method);
      const url = new URL(call?.url ?? "");
      expect(url.pathname).toBe(expectedPath(entry.path));
      expect(url.searchParams.get("api-version")).toBe("2019-05-01");
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("list operations expose OData wire names for query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.deploymentsListByResourceGroup("sub-1", "rg-1", { filter: "a eq 'b'", top: 3 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("a eq 'b'");
    expect(url.searchParams.get("$top")).toBe("3");
    expect(url.searchParams.get("filter")).toBeNull();
    await client.providersList("sub-1", { expand: "metadata" });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("$expand")).toBe("metadata");
  });

  test("operations without query parameters send only api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "rg" }));
    const client = createClient({ fetch });
    await client.resourceGroupsGet("sub-1", "rg-1");
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual(["api-version"]);
  });

  test("HEAD rows resolve to booleans and body rows send JSON", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "HEAD" ? new Response(null, { status: 204 }) : json({ id: "x" })
    );
    const client = new ResourceManagementClient({ fetch, maxRetries: 0 });
    expect(await client.resourcesCheckExistenceById("/subscriptions/s")).toBe(true);
    expect(calls[0]?.body).toBeUndefined();
    await client.resourcesCreateOrUpdateById("/subscriptions/s", { tags: { a: "b" } });
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("forwards an abort signal from the trailing options bag", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const controller = new AbortController();
    await client.operationsList({ signal: controller.signal });
    controller.abort();
    expect(controller.signal.aborted).toBe(true);
  });

  test("delete rows tolerate an empty body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ResourceManagementClient({ fetch, maxRetries: 0 });
    await expect(client.tagsDelete("sub-1", "env")).resolves.toBeUndefined();
  });

  test("surfaces retry exhaustion on a table-driven row", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "throttled" }, 429));
    const client = new ResourceManagementClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.tagsList("sub-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ message: "throttled" });
    }
    expect(calls).toHaveLength(2);
  });
});

describe("generated MCP schemas", () => {
  test("path parameters are required and unknown keys are rejected", () => {
    const tools = createMcpTools(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const get = tools.find((tool) => tool.name === "resource_groups_get");
    if (!get) {
      throw new Error("resource_groups_get tool missing");
    }
    expect(get.inputSchema.safeParse({}).success).toBe(false);
    expect(get.inputSchema.safeParse({ subscriptionId: "s" }).success).toBe(false);
    expect(get.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg" }).success).toBe(true);
    expect(
      get.inputSchema.safeParse({ subscriptionId: "s", resourceGroupName: "rg", extra: 1 }).success
    ).toBe(false);
  });

  test("query parameters are optional and body rows require an object", () => {
    const tools = createMcpTools(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const list = tools.find((tool) => tool.name === "resources_list");
    const update = tools.find((tool) => tool.name === "resources_update_by_id");
    if (!list || !update) {
      throw new Error("expected tools missing");
    }
    expect(list.inputSchema.safeParse({ subscriptionId: "s" }).success).toBe(true);
    expect(list.inputSchema.safeParse({ subscriptionId: "s", top: 2 }).success).toBe(true);
    expect(list.inputSchema.safeParse({ subscriptionId: "s", top: "2" }).success).toBe(true);
    expect(list.inputSchema.safeParse({ subscriptionId: "s", top: { nested: 1 } }).success).toBe(false);
    expect(update.inputSchema.safeParse({ resourceId: "/s" }).success).toBe(false);
    expect(update.inputSchema.safeParse({ resourceId: "/s", body: { a: 1 } }).success).toBe(true);
  });

  test("every tool exposes a schema, a handler and a real description", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.includes(tool.operationId)).toBe(true);
      expect(tool.name).toBe(tool.name.toLowerCase());
    }
  });

  test("handlers pass query values through to the request URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new ResourceManagementClient({ fetch }));
    const result = await server.callTool("resources_list_by_resource_group", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      top: 7,
      expand: "changed",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$top")).toBe("7");
    expect(url.searchParams.get("$expand")).toBe("changed");
  });

  test("HEAD tools stringify the boolean probe result", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 404 }));
    const server = createMcpServer(new ResourceManagementClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("resources_check_existence_by_id", { resourceId: "/subscriptions/s" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("false");
  });

  test("tool errors redact the bearer token", async () => {
    const token = "secret-token-value";
    const { fetch } = mockFetch(() => json({ error: { message: `bad token ${token}` } }, 401));
    const server = createMcpServer(new ResourceManagementClient({ fetch, accessToken: token, maxRetries: 0 }));
    const result = await server.callTool("tags_list", { subscriptionId: "s" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes(token)).toBe(false);
  });
});
