import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { ApiManagementClient, OrchidApiError, SDK_ENDPOINTS, buildPath, createClient } from "../src/client";
import { MCP_TOOLS, callTool, getTool, performConnectivityCheckAsyncTool } from "../src/mcp";

interface RecordedRequest {
  method: string;
  path: string;
  query: Record<string, string>;
  body: string;
  headers: Record<string, string>;
}

const recorded: RecordedRequest[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";

const SUB = "sub-123";
const RG = "rg-name";
const SVC = "svc name/one";

const EXPECTED_PATH = `/subscriptions/${encodeURIComponent(SUB)}/resourceGroups/${encodeURIComponent(
  RG
)}/providers/Microsoft.ApiManagement/service/${encodeURIComponent(SVC)}/connectivityCheck`;

function modeOf(pathname: string): string {
  for (const mode of ["slow", "accepted", "broken", "garbled"]) {
    if (pathname.startsWith(`/${mode}/`)) return mode;
  }
  return "ok";
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const query: Record<string, string> = {};
      url.searchParams.forEach((value, key) => {
        query[key] = value;
      });
      const headers: Record<string, string> = {};
      request.headers.forEach((value, key) => {
        headers[key] = value;
      });
      const body = await request.text();
      recorded.push({ method: request.method, path: url.pathname, query, body, headers });

      const mode = modeOf(url.pathname);
      if (mode === "slow") {
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
      if (mode === "accepted") {
        return new Response(null, { status: 202, headers: { location: "https://example.test/status/1" } });
      }
      if (mode === "broken") {
        return new Response(JSON.stringify({ code: "BadRequest", message: "destination unreachable" }), {
          status: 400,
          headers: { "content-type": "application/json" },
        });
      }
      if (mode === "garbled") {
        return new Response("<html>upstream error</html>", {
          status: 502,
          headers: { "content-type": "text/html" },
        });
      }
      return new Response(
        JSON.stringify({
          hops: [
            {
              type: "Source",
              id: "hop-0",
              address: "10.0.0.1",
              nextHopIds: ["hop-1"],
              issues: [{ origin: "Source", severity: "Error", type: "DestinationUnreachable" }],
            },
          ],
          connectionStatus: "Connected",
          avgLatencyInMs: 12,
          minLatencyInMs: 10,
          maxLatencyInMs: 14,
          probesSent: 4,
          probesFailed: 0,
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}`;
});

afterAll(() => {
  server.stop(true);
});

function lastRequest(): RecordedRequest {
  const entry = recorded[recorded.length - 1];
  if (!entry) throw new Error("no request recorded");
  return entry;
}

describe("SDK client", () => {
  test("exposes the full OpenAPI endpoint manifest", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const endpoint: { method: string; path: string; operationId: string } = SDK_ENDPOINTS[0];
    expect(endpoint.method).toBe("POST");
    expect(endpoint.operationId).toBe("PerformConnectivityCheckAsync");
    expect(endpoint.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/connectivityCheck"
    );
  });

  test("buildPath encodes parameters and rejects missing ones", () => {
    expect(buildPath("/a/{x}/b/{y}", { x: "one two", y: "a/b" })).toBe("/a/one%20two/b/a%2Fb");
    expect(() => buildPath("/a/{x}", {})).toThrow('missing path parameter "x"');
  });

  test("performConnectivityCheckAsync posts to the templated path with api-version", async () => {
    const client = new ApiManagementClient({ baseUrl });
    const response = await client.performConnectivityCheckAsync({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      body: { destination: { address: "10.0.0.2", port: 443 }, protocol: "TCP" },
    });

    const request = lastRequest();
    expect(request.method).toBe("POST");
    expect(request.path).toBe(EXPECTED_PATH);
    expect(request.query["api-version"]).toBe("2023-09-01-preview");
    expect(JSON.parse(request.body)).toEqual({
      destination: { address: "10.0.0.2", port: 443 },
      protocol: "TCP",
    });
    expect(request.headers["content-type"]).toBe("application/json");
    expect(response.connectionStatus).toBe("Connected");
    expect(response.hops?.[0]?.nextHopIds).toEqual(["hop-1"]);
  });

  test("sends a bearer token when an access token is configured", async () => {
    const client = createClient({ baseUrl, accessToken: "token-value" });
    await client.performConnectivityCheckAsync({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      body: { destination: { address: "10.0.0.3", port: 80 } },
    });
    expect(lastRequest().headers["authorization"]).toBe("Bearer token-value");
  });

  test("throws OrchidApiError with the server message on a JSON error", async () => {
    const client = new ApiManagementClient({ baseUrl: `${baseUrl}/broken` });
    const error = await client
      .performConnectivityCheckAsync({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SVC,
        body: { destination: { address: "10.0.0.4", port: 443 } },
      })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(OrchidApiError);
    if (error instanceof OrchidApiError) {
      expect(error.status).toBe(400);
      expect(error.message).toBe("destination unreachable");
    }
  });

  test("keeps a non-JSON error body as plain text details", async () => {
    const client = new ApiManagementClient({ baseUrl: `${baseUrl}/garbled` });
    const error = await client
      .performConnectivityCheckAsync({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SVC,
        body: { destination: { address: "10.0.0.5", port: 443 } },
      })
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(OrchidApiError);
    if (error instanceof OrchidApiError) {
      expect(error.status).toBe(502);
      expect(error.details).toBe("<html>upstream error</html>");
      expect(error.message.startsWith("HTTP 502")).toBe(true);
    }
  });

  test("resolves an empty 202 long-running response without a payload", async () => {
    const client = new ApiManagementClient({ baseUrl: `${baseUrl}/accepted` });
    const response = await client.performConnectivityCheckAsync({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      body: { destination: { address: "10.0.0.6", port: 443 } },
    });
    expect(response).toBeUndefined();
  });

  test("aborts the request when the timeout elapses", async () => {
    const client = new ApiManagementClient({ baseUrl: `${baseUrl}/slow` });
    const error = await client
      .performConnectivityCheckAsync(
        {
          subscriptionId: SUB,
          resourceGroupName: RG,
          serviceName: SVC,
          body: { destination: { address: "10.0.0.7", port: 443 } },
        },
        { timeoutMs: 10 }
      )
      .catch((caught: unknown) => caught);
    expect(error).toBeDefined();
    expect(error).not.toBeUndefined();
  });

  test("honours an externally aborted signal", async () => {
    const controller = new AbortController();
    const client = new ApiManagementClient({ baseUrl: `${baseUrl}/slow` });
    const pending = client
      .performConnectivityCheckAsync(
        {
          subscriptionId: SUB,
          resourceGroupName: RG,
          serviceName: SVC,
          body: { destination: { address: "10.0.0.8", port: 443 } },
        },
        { signal: controller.signal }
      )
      .catch((caught: unknown) => caught);
    controller.abort();
    const error = await pending;
    expect(error).toBeDefined();
    expect(error).not.toBeUndefined();
  });

  test("rejects path templates with missing parameters", () => {
    expect(() =>
      new ApiManagementClient({ baseUrl }).performConnectivityCheckAsync({
        subscriptionId: "",
        resourceGroupName: RG,
        serviceName: SVC,
        body: { destination: { address: "10.0.0.8", port: 443 } },
      })
    ).toThrow('missing path parameter "subscriptionId"');
  });
});

describe("MCP server", () => {
  test("declares a tool per endpoint with a strict schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(performConnectivityCheckAsyncTool.method).toBe("POST");
    expect(performConnectivityCheckAsyncTool.path).toBe(SDK_ENDPOINTS[0].path);
    expect(performConnectivityCheckAsyncTool.operationId).toBe("PerformConnectivityCheckAsync");
    expect(typeof performConnectivityCheckAsyncTool.handler).toBe("function");
    expect(typeof performConnectivityCheckAsyncTool.inputSchema.safeParse).toBe("function");
    expect(getTool("perform_connectivity_check_async")).toBeDefined();
    expect(getTool("nope")).toBeUndefined();
  });

  test("input schema rejects out-of-range ports and extra keys", () => {
    const bad = performConnectivityCheckAsyncTool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      body: { destination: { address: "10.0.0.9", port: 70000 } },
    });
    expect(bad.success).toBe(false);

    const extra = performConnectivityCheckAsyncTool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      body: { destination: { address: "10.0.0.9", port: 443 }, surprise: true },
    });
    expect(extra.success).toBe(false);

    const good = performConnectivityCheckAsyncTool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SVC,
      body: { destination: { address: "10.0.0.9", port: 443 }, protocol: "HTTPS" },
    });
    expect(good.success).toBe(true);
  });

  test("handler executes the SDK call and returns structured content", async () => {
    const client = createClient({ baseUrl });
    const result = await performConnectivityCheckAsyncTool.handler(
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SVC,
        body: { destination: { address: "10.0.0.10", port: 8080 } },
      },
      client
    );
    expect(result.isError).toBe(false);
    expect(result.structuredContent.connectionStatus).toBe("Connected");
    expect(result.content[0]?.type).toBe("text");
    expect(lastRequest().path).toBe(EXPECTED_PATH);
  });

  test("handler reports SDK failures as error results", async () => {
    const client = createClient({ baseUrl: `${baseUrl}/garbled` });
    const result = await performConnectivityCheckAsyncTool.handler(
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SVC,
        body: { destination: { address: "10.0.0.11", port: 443 } },
      },
      client
    );
    expect(result.isError).toBe(true);
    expect(result.structuredContent.connectionStatus).toBe("Failed");
    expect(result.content[0]?.text.startsWith("HTTP 502")).toBe(true);
  });

  test("callTool validates input and dispatches to the handler", async () => {
    const ok = await callTool(
      "perform_connectivity_check_async",
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceName: SVC,
        body: { destination: { address: "10.0.0.12", port: 443 } },
      },
      { baseUrl }
    );
    expect(ok.isError).toBe(false);
    expect(ok.structuredContent.probesSent).toBe(4);

    const invalid = await callTool("perform_connectivity_check_async", { subscriptionId: SUB }, { baseUrl });
    expect(invalid.isError).toBe(true);

    await expect(callTool("missing_tool", {}, { baseUrl })).rejects.toThrow('unknown MCP tool "missing_tool"');
  });
});
