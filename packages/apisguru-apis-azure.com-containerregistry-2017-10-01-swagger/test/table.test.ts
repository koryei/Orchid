import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, schemaFor } from "../src/mcp";
import { ROWS } from "../src/table";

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

const PATH_VALUES: Readonly<Record<string, string>> = {
  resourceGroupName: "rg",
  registryName: "myRegistry",
  replicationName: "myReplication",
  webhookName: "myWebhook",
};

const BODY_VALUES: Readonly<Record<string, unknown>> = {
  name: "myRegistry",
  type: "Microsoft.ContainerRegistry/registries",
  location: "westus",
  tags: { env: "test" },
  sku: { name: "Standard" },
  properties: {},
  mode: "Force",
  source: { sourceImage: "hello-world:latest" },
  targetTags: ["hello-world:latest"],
  untaggedTargetRepositories: ["hello"],
  quarantinePolicy: { status: "disabled" },
  trustPolicy: { status: "enabled" },
};

/** Positional arguments of one row, in the order the SDK method expects them. */
function callArguments(row: (typeof ROWS)[number]): unknown[] {
  const args: unknown[] = [];
  for (const match of row.path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    if (name === "subscriptionId") continue;
    args.push(PATH_VALUES[name]);
  }
  if (row.body !== undefined && row.body.length > 0) {
    args.push(Object.fromEntries(row.body.map((key) => [key, BODY_VALUES[key]])));
  }
  if (row.path.includes("{subscriptionId}")) {
    args.push("subid");
  }
  return args;
}

describe("table-driven dispatch", () => {
  test("every row calls its method and path", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const methods = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const row of ROWS) {
      await methods[row.call]?.(...callArguments(row));
    }
    expect(calls).toHaveLength(ROWS.length);
    ROWS.forEach((row, index) => {
      const expected = row.path
        .replace("{subscriptionId}", "subid")
        .replace(/\{([^}]+)\}/g, (_match, name: string) => PATH_VALUES[name] ?? "");
      expect(new URL(calls[index]?.url ?? "").pathname).toBe(expected);
      expect(calls[index]?.method).toBe(row.method);
    });
  });

  test("every row sends its body fields as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const methods = client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const row of ROWS.filter((entry) => entry.body !== undefined)) {
      await methods[row.call]?.(...callArguments(row));
      const sent = calls[calls.length - 1];
      expect(sent?.headers.get("Content-Type")).toBe("application/json");
      expect(Object.keys(JSON.parse(sent?.body ?? "{}"))).toEqual([...(row.body ?? [])]);
    }
  });

  test("row count matches the endpoint manifest", () => {
    expect(ROWS).toHaveLength(27);
    expect(new Set(ROWS.map((row) => row.call)).size).toBe(ROWS.length);
  });

  test("per-call subscription id overrides the client default", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.listRegistries("other");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/other/providers/Microsoft.ContainerRegistry/registries"
    );
  });

  test("missing required path parameter is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.getRegistry(undefined as unknown as string, "myRegistry")).rejects.toThrow(
      "Missing required path parameter: resourceGroupName"
    );
    expect(calls).toHaveLength(0);
  });

  test("empty subscription override falls back to the required error", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = createClient({ fetch });
    await expect(client.listRegistries("")).rejects.toThrow("subscriptionId is required");
  });
});

describe("error responses", () => {
  test("404 surfaces ApiError with status and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 2 });
    const error = await client.getRegistry("rg", "myRegistry").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ code: "NotFound", message: "missing" });
      expect(error.name).toBe("ApiError");
    }
    expect(calls).toHaveLength(1);
  });

  test("500 is reported without a retry", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Internal" }, 500));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listUsages("rg", "myRegistry")).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("504 retries then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "Timeout" }, 504, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    await expect(client.listWebhooks("rg", "myRegistry")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("error bodies that are not JSON are kept as text", async () => {
    const { fetch } = mockFetch(() => new Response("gateway down", { status: 400 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    if (!(error instanceof ApiError)) {
      throw new Error("expected ApiError");
    }
    expect(error.body).toBe("gateway down");
  });

  test("empty 200 body resolves undefined", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.deleteWebhook("rg", "myRegistry", "myWebhook")).resolves.toBeUndefined();
  });
});

describe("schema generation", () => {
  test("required path parameters reject empty input", () => {
    const get = ROWS.find((row) => row.operationId === "Registries_Get");
    if (!get) {
      throw new Error("Registries_Get missing");
    }
    expect(schemaFor(get).safeParse({}).success).toBe(false);
    expect(schemaFor(get).safeParse({ resourceGroupName: "rg", registryName: "bad name" }).success).toBe(false);
  });

  test("body fields keep their types and enums", () => {
    const update = ROWS.find((row) => row.operationId === "Registries_Update");
    if (!update) {
      throw new Error("Registries_Update missing");
    }
    const schema = schemaFor(update);
    const base = { resourceGroupName: "rg", registryName: "myRegistry", sku: { name: "Standard" } };
    expect(schema.safeParse(base).success).toBe(true);
    expect(schema.safeParse({ ...base, tags: { a: "b" } }).success).toBe(true);
    expect(schema.safeParse({ ...base, tags: "not-a-record" }).success).toBe(false);
    expect(schema.safeParse({ ...base, sku: { name: "Huge" } }).success).toBe(false);
    expect(schema.safeParse({ resourceGroupName: "rg", registryName: "myRegistry" }).success).toBe(false);
  });

  test("regenerateCredential accepts only known password names", () => {
    const row = ROWS.find((entry) => entry.operationId === "Registries_RegenerateCredential");
    if (!row) {
      throw new Error("Registries_RegenerateCredential missing");
    }
    const schema = schemaFor(row);
    expect(schema.safeParse({ resourceGroupName: "rg", registryName: "myRegistry", name: "password2" }).success).toBe(
      true
    );
    expect(schema.safeParse({ resourceGroupName: "rg", registryName: "myRegistry", name: "root" }).success).toBe(false);
  });

  test("every tool schema is strict and rejects unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.description).toContain(tool.method);
    }
  });

  test("oversized strings are rejected by the length bound", () => {
    const get = ROWS.find((row) => row.operationId === "Registries_Get");
    if (!get) {
      throw new Error("Registries_Get missing");
    }
    const longName = "a".repeat(51);
    expect(schemaFor(get).safeParse({ resourceGroupName: "rg", registryName: longName }).success).toBe(false);
  });
});

describe("MCP envelopes", () => {
  test("invalid input returns a tool error without calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "registries_get");
    if (!tool) {
      throw new Error("registries_get missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools are reported by the server", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("no_such_tool", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
  });

  test("delete tools report the deleted marker", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("replications_delete", {
      resourceGroupName: "rg",
      registryName: "myRegistry",
      replicationName: "myReplication",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"deleted\":true}");
  });
});
