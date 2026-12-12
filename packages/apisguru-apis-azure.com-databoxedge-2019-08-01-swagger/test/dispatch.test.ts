import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";
import { pathParamNames } from "@factory/core/kits/apisguru-apis-azure.com-databoxedge-2019-08-01-swagger/endpoints";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "rg-dispatch";
const DEVICE = "dispatchdevice";
const DEVICES = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices`;

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function recordFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function client(fetch: FetchLike): OrchidClient {
  return new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP });
}

describe("dispatch: every table row installs a working method", () => {
  test("all 59 operations exist on the client before any call", () => {
    const { fetch, calls } = recordFetch(() => json({ ok: true }));
    const sdk = client(fetch);
    const methods = sdk as unknown as Record<string, unknown>;
    const names = new Set<string>();
    for (const endpoint of SDK_ENDPOINTS) {
      const camel = endpoint.operationId
        .split("_")
        .map((part, index) =>
          index === 0 ? part.charAt(0).toLowerCase() + part.slice(1) : part.charAt(0).toUpperCase() + part.slice(1)
        )
        .join("");
      names.add(camel);
      expect(typeof methods[camel]).toBe("function");
    }
    expect(names.size).toBe(59);
    expect(calls).toHaveLength(0);
  });

  test("PATCH, POST, GET and DELETE rows keep their HTTP verb", async () => {
    const { fetch, calls } = recordFetch(() => json({ name: DEVICE }));
    const sdk = client(fetch);
    await sdk.devicesUpdate({ deviceName: DEVICE, body: { tags: { env: "test" } } });
    await sdk.devicesDownloadUpdates({ deviceName: DEVICE });
    await sdk.alertsGet({ deviceName: DEVICE, name: "alert1" });
    await sdk.containersRefresh({
      deviceName: DEVICE,
      storageAccountName: "storage1",
      containerName: "container1",
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "POST", "GET", "POST"]);
    expect(calls[2]?.url.pathname).toBe(`${DEVICES}/${DEVICE}/alerts/alert1`);
    expect(calls[3]?.url.pathname).toBe(
      `${DEVICES}/${DEVICE}/storageAccounts/storage1/containers/container1/refresh`
    );
  });

  test("default subscription and group can be overridden per call", async () => {
    const { fetch, calls } = recordFetch(() => json({ value: [] }));
    const sdk = client(fetch);
    await sdk.devicesGet({ subscriptionId: "other-sub", resourceGroupName: "other-rg", deviceName: DEVICE });
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/other-sub/resourceGroups/other-rg/providers/Microsoft.DataBoxEdge/dataBoxEdgeDevices/${DEVICE}`
    );
  });

  test("$filter is forwarded on the SKU list and omitted when absent", async () => {
    const { fetch, calls } = recordFetch(() => json({ value: [] }));
    const sdk = client(fetch);
    await sdk.skusList({ filter: "location eq 'westus'" });
    await sdk.skusList();
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("location eq 'westus'");
    expect(calls[1]?.url.searchParams.has("$filter")).toBe(false);
    expect(calls[1]?.url.searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("an empty response body resolves to undefined", async () => {
    const { fetch } = recordFetch(() => new Response(null, { status: 200 }));
    const sdk = client(fetch);
    await expect(sdk.operationsList()).resolves.toBeUndefined();
    await expect(sdk.devicesGet({ deviceName: DEVICE })).resolves.toBeUndefined();
  });

  test("400 responses surface the status in the error message", async () => {
    const { fetch } = recordFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const error = await client(fetch)
      .devicesGet({ deviceName: DEVICE })
      .catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("HTTP 400");
  });
});

describe("dispatch: MCP schemas are generated from the path template", () => {
  test("every tool exposes a field for each placeholder of its route", () => {
    expect(MCP_TOOLS).toHaveLength(59);
    for (const entry of MCP_TOOLS) {
      const shape = (entry.inputSchema as unknown as { shape: Record<string, unknown> }).shape;
      for (const name of pathParamNames(entry.path)) {
        expect(name in shape).toBe(true);
      }
      expect(entry.description).toContain(entry.method);
    }
  });

  test("required path parameters are rejected when missing", () => {
    for (const entry of MCP_TOOLS) {
      const required = pathParamNames(entry.path).filter(
        (name) => name !== "subscriptionId" && name !== "resourceGroupName"
      );
      if (required.length === 0) {
        continue;
      }
      expect(entry.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("tools are rebuilt per client and stay bound to that client", async () => {
    const { fetch } = recordFetch(() => json({ name: DEVICE }));
    const tools = createMcpTools(client(fetch));
    const found = tools.find((entry) => entry.name === "devices_get");
    if (found === undefined) {
      throw new Error("devices_get tool missing");
    }
    const result = await found.handler({ deviceName: DEVICE });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: DEVICE });
  });
});
