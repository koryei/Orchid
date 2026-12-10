import { describe, expect, test } from "bun:test";
import { ServiceBrokerClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const PARENT = "projects/demo/brokers/broker";

function recordingFetch(body: unknown): { fetch: FetchLike; urls: string[]; methods: string[] } {
  const urls: string[] = [];
  const methods: string[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    urls.push(new URL(String(input)).toString());
    methods.push(init?.method ?? "GET");
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, urls, methods };
}

describe("deep resource paths", () => {
  test("service binding lookup fills every path parameter", async () => {
    const { fetch, urls, methods } = recordingFetch({ credentials: { user: "u" } });
    const client = new ServiceBrokerClient({ fetch });
    const result = await client.getServiceBinding(PARENT, "inst-1", "bind-1", { planId: "p" });
    expect(result).toEqual({ credentials: { user: "u" } });
    const url = new URL(urls[0] ?? "");
    expect(methods[0]).toBe("GET");
    expect(url.pathname).toBe(
      `/v1alpha1/${PARENT}/v2/service_instances/inst-1/service_bindings/bind-1`
    );
    expect(url.searchParams.get("planId")).toBe("p");
  });

  test("binding last operation polls the nested operation endpoint", async () => {
    const { fetch, urls } = recordingFetch({ state: "in progress" });
    const client = new ServiceBrokerClient({ fetch });
    await client.getServiceBindingLastOperation(PARENT, "inst-1", "bind-1", { operation: "op-9" });
    const url = new URL(urls[0] ?? "");
    expect(url.pathname).toBe(
      `/v1alpha1/${PARENT}/v2/service_instances/inst-1/service_bindings/bind-1/last_operation`
    );
    expect(url.searchParams.get("operation")).toBe("op-9");
  });

  test("per-call query options merge with endpoint query parameters", async () => {
    const { fetch, urls } = recordingFetch({});
    const client = new ServiceBrokerClient({ fetch });
    await client.listServiceInstances(PARENT, { pageSize: 2 }, { query: { alt: "json", prettyPrint: true } });
    const url = new URL(urls[0] ?? "");
    expect(url.searchParams.get("pageSize")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("empty successful bodies decode to an empty object", async () => {
    const fetchImpl: FetchLike = async () => new Response("", { status: 200 });
    const client = new ServiceBrokerClient({ fetch: fetchImpl });
    await expect(client.testIamPermissions("projects/demo", { permissions: [] })).resolves.toEqual({});
  });

  test("CRLF header values are rejected before any request is sent", async () => {
    const { fetch, urls } = recordingFetch({});
    const client = new ServiceBrokerClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listCatalog(PARENT)).rejects.toThrow("Invalid CRLF sequence");
    expect(urls).toHaveLength(0);
  });
});

describe("MCP tool wiring", () => {
  test("every tool has a non-empty description and unique name", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    for (const tool of MCP_TOOLS) {
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });

  test("handlers dispatch through the server to the matching SDK operation", async () => {
    const { fetch, urls } = recordingFetch({ operation: "op-1" });
    const server = createMcpServer(new ServiceBrokerClient({ fetch }));
    const result = await server.callTool("service_instances_patch", {
      parent: PARENT,
      instanceId: "inst-1",
      body: { plan_id: "p" },
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(urls[0] ?? "").pathname).toBe(`/v1alpha1/${PARENT}/v2/service_instances/inst-1`);
  });
});
