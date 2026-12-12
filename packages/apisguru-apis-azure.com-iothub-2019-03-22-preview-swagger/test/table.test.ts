import { describe, expect, test } from "bun:test";
import {
  IotHubClient,
  SDK_ENDPOINTS,
  endpointByOperationId,
  pathParamNames,
  type FetchLike,
} from "../src/client";
import { BODY_SCHEMAS, MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function mockFetch(body: unknown = {}, status = 200): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "tableGroup";
const HUB = "tableHub";

describe("endpoint table", () => {
  test("every row exposes unique path parameters that appear in its template", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const names = pathParamNames(endpoint.path);
      expect(new Set(names).size).toBe(names.length);
      for (const name of names) {
        expect(endpoint.path).toContain(`{${name}}`);
        expect(endpoint.path.split(`{${name}}`).length).toBe(2);
      }
    }
  });

  test("subscription scoped rows start with subscriptionId", () => {
    const scoped = SDK_ENDPOINTS.filter((entry) => entry.path.startsWith("/subscriptions/"));
    expect(scoped.length).toBeGreaterThan(0);
    for (const entry of scoped) {
      expect(pathParamNames(entry.path)[0]).toBe("subscriptionId");
    }
  });

  test("rows are addressable by operation id", () => {
    const endpoint = endpointByOperationId("IotHubResource_GetStats");
    expect(endpoint.method).toBe("GET");
    expect(endpoint.path.endsWith("/IotHubStats")).toBe(true);
    expect(() => endpointByOperationId("Not_An_Operation")).toThrow("Unknown operation");
  });

  test("callOperation dispatches any row of the table with its path parameters", async () => {
    const { fetch, calls } = mockFetch({ value: [] });
    const client = new IotHubClient({ fetch });
    const result = await client.callOperation<{ value: unknown[] }>("IotHubResource_ListJobs", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      resourceName: HUB,
    });
    expect(result.value).toEqual([]);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/IotHubs/${HUB}/jobs`)).toBe(true);
  });
});

describe("generated MCP input schemas", () => {
  test("a body operation rejects a malformed payload before dispatch", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new IotHubClient({ fetch }));
    const invalid = await server.callTool("iothub_check_name_availability", {
      subscriptionId: SUBSCRIPTION,
      body: { name: "" },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("a body operation forwards the parsed payload", async () => {
    const { fetch, calls } = mockFetch({ nameAvailable: true });
    const server = createMcpServer(new IotHubClient({ fetch }));
    const result = await server.callTool("iothub_check_name_availability", {
      subscriptionId: SUBSCRIPTION,
      body: { name: "newHub" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "newHub" });
  });

  test("the certificate name pattern rejects hostile segments", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new IotHubClient({ fetch }));
    for (const certificateName of ["../../etc/passwd", "", "a".repeat(65)]) {
      const invalid = await server.callTool("certificates_get", {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: GROUP,
        resourceName: HUB,
        certificateName,
      });
      expect(invalid.isError).toBe(true);
    }
    expect(calls).toHaveLength(0);
  });

  test("verify forwards the If-Match header and the certificate body", async () => {
    const { fetch, calls } = mockFetch({ name: "cert" });
    const server = createMcpServer(new IotHubClient({ fetch }));
    const result = await server.callTool("certificates_verify", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      resourceName: HUB,
      certificateName: "cert-1",
      ifMatch: "etag-9",
      body: { certificate: "base64" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ certificate: "base64" });
  });

  test("createOrUpdate accepts an omitted If-Match and rejects an unknown field", async () => {
    const { fetch, calls } = mockFetch({ name: HUB });
    const server = createMcpServer(new IotHubClient({ fetch }));
    const base = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      resourceName: HUB,
      body: { location: "centraluseuap", sku: { name: "S1" } },
    };
    const rejected = await server.callTool("iothub_create_or_update", { ...base, extra: true });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const accepted = await server.callTool("iothub_create_or_update", base);
    expect(accepted.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBeNull();
  });

  test("a delete without a payload reports the status object", async () => {
    const { fetch } = mockFetch(undefined, 204);
    const server = createMcpServer(new IotHubClient({ fetch }));
    const result = await server.callTool("iothub_delete_eventhub_consumer_group", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      resourceName: HUB,
      eventHubEndpointName: "events",
      name: "group-1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"deleted"}');
  });

  test("every body schema is strict and every tool schema exposes safeParse", () => {
    for (const schema of Object.values(BODY_SCHEMAS)) {
      expect(schema.safeParse({ unexpected: true }).success).toBe(false);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});
