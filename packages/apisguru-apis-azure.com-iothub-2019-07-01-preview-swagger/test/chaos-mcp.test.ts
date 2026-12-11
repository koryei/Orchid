import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { CERT_NAME, HUB, HUB_NAME, HUB_PARAMS, NAMED_HUB_PARAMS, RG, SUB_ID } from "./fixtures";
import { errorText, firstText, payload } from "./chaos-mcp-tail";
import { empty, json, raw, withServer } from "./mock-server";

const HUBS = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Devices/IotHubs`;
const NAMED = `${HUBS}/${NAMED_HUB_PARAMS.iotHubName}`;

function server(baseUrl: string) {
  return createMcpServer(new OrchidClient({ baseUrl, baseDelayMs: 1, maxRetries: 1 }));
}

describe("chaos: MCP dispatch under a flaky upstream", () => {
  test("retries a 503 and returns the recovered payload as text content", async () => {
    await withServer(
      (_request, index) => (index === 1 ? json({ code: "Unavailable" }, 503) : json(HUB)),
      async (mock) => {
        const result = await server(mock.baseUrl).callTool("iot_hub_resource_get", HUB_PARAMS);
        expect(payload<{ name: string }>(result).name).toBe(HUB_NAME);
        expect(mock.requests).toHaveLength(2);
      }
    );
  });

  test("reports an exhausted 429 as an isError result prefixed with the status", async () => {
    await withServer(
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }),
      async (mock) => {
        const result = await server(mock.baseUrl).callTool("iot_hub_resource_get", HUB_PARAMS);
        expect(errorText(result).startsWith("429:")).toBe(true);
        expect(mock.requests).toHaveLength(2);
      }
    );
  });

  test("a malformed JSON body becomes an isError result instead of throwing", async () => {
    await withServer(
      () => raw("{broken", 200),
      async (mock) => {
        const result = await server(mock.baseUrl).callTool("iot_hub_resource_list_keys", HUB_PARAMS);
        expect(errorText(result)).toContain("Malformed JSON response");
        expect(mock.requests).toHaveLength(1);
      }
    );
  });

  test("an empty 204 delete yields a null text payload", async () => {
    await withServer(
      () => empty(204),
      async (mock) => {
        const result = await server(mock.baseUrl).callTool("iot_hub_resource_delete", HUB_PARAMS);
        expect(result.isError).toBeUndefined();
        expect(firstText(result)).toBe("null");
      }
    );
  });

  test("a hanging upstream surfaces as an isError timeout result", async () => {
    await withServer(
      () => "hang",
      async (mock) => {
        const mcp = createMcpServer(
          new OrchidClient({ baseUrl: mock.baseUrl, timeoutMs: 15, maxRetries: 0 })
        );
        const result = await mcp.callTool("iot_hub_resource_get_stats", HUB_PARAMS);
        expect(errorText(result)).toContain("aborted");
      }
    );
  });

  test("rejects an unsafe path parameter before any request is sent", async () => {
    await withServer(
      () => json(HUB),
      async (mock) => {
        const result = await server(mock.baseUrl).callTool("iot_hub_resource_get", {
          ...HUB_PARAMS,
          resourceName: "../secrets",
        });
        expect(result.isError).toBe(true);
        expect(mock.requests).toHaveLength(0);
      }
    );
  });

  test("rejects unknown keys via the strict Zod schema", async () => {
    await withServer(
      () => json(HUB),
      async (mock) => {
        const result = await server(mock.baseUrl).callTool("iot_hub_resource_get", {
          ...HUB_PARAMS,
          extra: "nope",
        });
        expect(result.isError).toBe(true);
        expect(mock.requests).toHaveLength(0);
      }
    );
  });

  test("dispatches every named-hub routing tool against one mock", async () => {
    await withServer(
      (request) => {
        if (request.path.endsWith("/routingEndpointsHealth")) {
          return json({ value: [{ endpointId: "events", healthStatus: "healthy" }] });
        }
        if (request.path.endsWith("/$testall")) {
          return json({ routes: [] });
        }
        if (request.path.endsWith("/$testnew")) {
          return json({ result: "true" });
        }
        return empty(202);
      },
      async (mock) => {
        const mcp = server(mock.baseUrl);
        const failover = await mcp.callTool("iot_hub_manual_failover", {
          ...NAMED_HUB_PARAMS,
          body: { failoverRegion: "eastus" },
        });
        const all = await mcp.callTool("iot_hub_resource_test_all_routes", {
          ...NAMED_HUB_PARAMS,
          body: { routingSource: "DeviceMessages" },
        });
        const one = await mcp.callTool("iot_hub_resource_test_route", {
          ...NAMED_HUB_PARAMS,
          body: {
            route: { name: "r", source: "DeviceMessages", endpointNames: ["events"], isEnabled: true },
          },
        });
        const health = await mcp.callTool("iot_hub_resource_get_endpoint_health", NAMED_HUB_PARAMS);
        expect(failover.isError).toBeUndefined();
        expect(all.isError).toBeUndefined();
        expect(payload<{ result: string }>(one).result).toBe("true");
        expect(health.isError).toBeUndefined();
        expect(mock.requests.map((request) => `${request.method} ${request.path}`)).toEqual([
          `POST ${NAMED}/failover`,
          `POST ${NAMED}/routing/routes/$testall`,
          `POST ${NAMED}/routing/routes/$testnew`,
          `GET ${NAMED}/routingEndpointsHealth`,
        ]);
      }
    );
  });

  test("certificate tools forward If-Match and body to the mock", async () => {
    await withServer(
      () => json({ id: "cert", etag: "e1" }),
      async (mock) => {
        const mcp = server(mock.baseUrl);
        const params = { ...HUB_PARAMS, certificateName: CERT_NAME };
        await mcp.callTool("certificates_generate_verification_code", { ...params, ifMatch: "etag-1" });
        await mcp.callTool("certificates_verify", {
          ...params,
          body: { certificate: "leaf" },
          ifMatch: "etag-2",
        });
        expect(mock.requests).toHaveLength(2);
        expect(mock.requests[0]?.headers.get("If-Match")).toBe("etag-1");
        expect(mock.requests[1]?.headers.get("If-Match")).toBe("etag-2");
        expect(JSON.parse(mock.requests[1]?.body ?? "{}")).toEqual({ certificate: "leaf" });
      }
    );
  });

  test("unknown tools are rejected while every registered tool keeps a callable schema", async () => {
    await withServer(
      () => json({}),
      async (mock) => {
        const mcp = server(mock.baseUrl);
        const unknown = await mcp.callTool("nope", {});
        expect(firstText(unknown)).toBe("Unknown tool: nope");
        expect(unknown.isError).toBe(true);
        const listed = mcp.listTools();
        expect(listed.length).toBe(32);
        for (const tool of listed) {
          expect(typeof tool.inputSchema.safeParse).toBe("function");
          expect(tool.description.length).toBeGreaterThan(0);
        }
      }
    );
  });
});
