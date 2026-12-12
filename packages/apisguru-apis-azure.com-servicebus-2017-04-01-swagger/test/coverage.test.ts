import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike, type NamespaceListParams } from "../src/client";
import { ROUTES } from "../src/endpoints";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

/** Valid sample value of every path placeholder of the spec. */
const PATH_VALUES: Record<string, string> = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  namespaceName: "ns-one",
  authorizationRuleName: "rule-1",
  alias: "alias-1",
  configName: "$default",
  queueName: "queue-1",
  topicName: "topic-1",
  subscriptionName: "sub-entity",
  ruleName: "rule-1",
  sku: "Standard",
};

function placeholders(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

function expectedPath(template: string): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => encodeURIComponent(PATH_VALUES[key] ?? ""));
}

/** `Namespaces_Get` becomes `namespacesGet`, derived here independently. */
function methodOf(operationId: string): string {
  const [head = "", ...rest] = operationId.split("_");
  return head.charAt(0).toLowerCase() + head.slice(1) + rest.join("");
}

function pathParams(template: string): Record<string, string> {
  const params: Record<string, string> = {};
  for (const name of placeholders(template)) {
    params[name] = PATH_VALUES[name] ?? "";
  }
  return params;
}

type Callable = (params: object, body?: unknown, options?: object) => Promise<unknown>;

type Row = readonly [method: string, path: string, operationId: string];

const rows: Row[] = ROUTES.map((row) => row.split(" ") as unknown as Row);

describe("100% operation dispatch coverage", () => {
  test("every route row is reachable through its generated SDK method", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, accessToken: "tok-1" });
    const target = client as unknown as Record<string, Callable | undefined>;
    for (const [method, path, operationId] of rows) {
      const fn = target[methodOf(operationId)];
      expect(typeof fn).toBe("function");
      if (fn === undefined) {
        throw new Error(`missing generated method for ${operationId}`);
      }
      const params = pathParams(path);
      const before = calls.length;
      if (method === "GET" || method === "DELETE") {
        await fn.call(client, params);
      } else if (operationId.endsWith("CheckNameAvailability")) {
        await fn.call(client, { ...params, name: "ns-one" });
      } else if (operationId.includes("Regenerate")) {
        await fn.call(client, params, { keyType: "PrimaryKey" });
      } else {
        await fn.call(client, params, { location: "South Central US" });
      }
      expect(calls.length).toBe(before + 1);
      const call = calls[before];
      expect(call?.method).toBe(method);
      const url = new URL(call?.url ?? "");
      expect(url.pathname).toBe(expectedPath(path));
      expect(url.searchParams.get("api-version")).toBe("2017-04-01");
      expect(call?.headers.get("Authorization")).toBe("Bearer tok-1");
      expect(call?.headers.get("Accept")).toBe("application/json");
    }
  });

  test("the manifest has one unique key per row and no duplicated operation id", () => {
    expect(SDK_ENDPOINTS).toHaveLength(rows.length);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(rows.length);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(rows.length);
  });

  test("check-name-availability operations POST the name as JSON", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await client.namespacesCheckNameAvailability({ subscriptionId: "sub-1", name: "ns-one" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "ns-one" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.ServiceBus/CheckNameAvailability"
    );
  });

  test("paged list operations forward $skip and $top", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    const params: NamespaceListParams = {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      namespaceName: "ns-one",
      skip: 2,
      top: 7,
    };
    await client.queuesListByNamespace(params);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("$top")).toBe("7");
  });

  test("an explicit apiVersion overrides the client default", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, apiVersion: "2017-04-01" });
    await client.operationsList({ apiVersion: "2020-01-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });
});

describe("100% MCP tool coverage", () => {
  /** Extra fields a tool may need, tried in order until its schema accepts. */
  const VARIANTS: readonly Record<string, unknown>[] = [
    {},
    { name: "ns-one" },
    { body: { keyType: "PrimaryKey" } },
    { body: { location: "South Central US" } },
    { body: { location: "South Central US" }, name: "ns-one" },
  ];

  function validInput(tool: (typeof MCP_TOOLS)[number]): Record<string, unknown> {
    const base: Record<string, unknown> = {};
    for (const name of placeholders(tool.path)) {
      base[name] = PATH_VALUES[name] ?? "";
    }
    for (const variant of VARIANTS) {
      const candidate = { ...base, ...variant };
      if (tool.inputSchema.safeParse(candidate).success) {
        return candidate;
      }
    }
    throw new Error(`no valid input found for ${tool.name}`);
  }

  test("every tool accepts valid input and calls the transport", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.tools).toHaveLength(rows.length);
    for (const tool of server.tools) {
      const before = calls.length;
      const result = await tool.handler(validInput(tool));
      expect(result.isError).toBeUndefined();
      expect(calls.length).toBe(before + 1);
      expect(calls[before]?.method).toBe(tool.method);
      expect(new URL(calls[before]?.url ?? "").pathname).toBe(expectedPath(tool.path));
    }
  });

  test("every tool rejects a missing path parameter and an unknown key", () => {
    for (const tool of MCP_TOOLS) {
      const input = validInput(tool);
      const required = placeholders(tool.path);
      if (required.length > 0) {
        const first = required[0] ?? "";
        const missing = { ...input };
        delete missing[first];
        expect(tool.inputSchema.safeParse(missing).success).toBe(false);
      } else {
        expect(tool.inputSchema.safeParse({ ...input, apiVersion: undefined }).success).toBe(true);
      }
      expect(tool.inputSchema.safeParse({ ...input, injected: 1 }).success).toBe(false);
    }
  });

  test("paging tools accept $skip/$top bounds and reject out-of-range values", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const params = { subscriptionId: "sub-1", resourceGroupName: "rg-1", namespaceName: "ns-one", skip: 1, top: 5 };
    const ok = await server.callTool("topics_list_by_namespace", params);
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$skip")).toBe("1");
    expect(url.searchParams.get("$top")).toBe("5");
    const tooBig = await server.callTool("topics_list_by_namespace", { ...params, top: 10_000 });
    expect(tooBig.isError).toBe(true);
    expect(tooBig.content[0]?.text).toContain("Invalid input");
  });

  test("regenerate tools forward the key body and listKeys sends none", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const scope = {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      namespaceName: "ns-one",
      authorizationRuleName: "rule-1",
    };
    await server.callTool("namespaces_regenerate_keys", { ...scope, body: { keyType: "SecondaryKey" } });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyType: "SecondaryKey" });
    await server.callTool("namespaces_list_keys", scope);
    expect(calls[1]?.body).toBeNull();
  });

  test("migration config tools only accept the $default configuration", async () => {
    const { fetch } = mockFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", namespaceName: "ns-one" };
    const accepted = await server.callTool("migration_configs_get", { ...scope, configName: "$default" });
    expect(accepted.isError).toBeUndefined();
    const rejected = await server.callTool("migration_configs_get", { ...scope, configName: "other" });
    expect(rejected.isError).toBe(true);
  });

  test("delete tools serialize the transport payload and unknown tools error", async () => {
    const { fetch } = mockFetch();
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("queues_delete", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      namespaceName: "ns-one",
      queueName: "queue-1",
    });
    expect(result.content[0]?.text).toBe('{"ok":true}');
    const unknown = await server.callTool("nope_tool", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: nope_tool");
  });
});
