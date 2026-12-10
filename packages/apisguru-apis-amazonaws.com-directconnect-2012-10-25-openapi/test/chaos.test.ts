import { describe, expect, test } from "bun:test";
import { DirectConnectApiError, DirectConnectClient } from "../src/client";
import { callAt, json, mockFetch, noContent, text } from "./mock";

const BASE = "https://directconnect.us-east-1.amazonaws.com";
const CONNECTION_ID = "dxcon-fg5678gh";
const LAG_ID = "dxlag-abc123";

/** Reads a response as an untyped value so chaos payloads can be inspected freely. */
function asUnknown(value: unknown): unknown {
  return value;
}

describe("rate limiting and transient outages", () => {
  test("429 with Retry-After backs off and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) => {
      if (attempt === 1) {
        return text("slow down", 429, { "Retry-After": "0" });
      }
      return json({ lags: [{ lagId: LAG_ID, lagState: "available" }] });
    });
    const client = new DirectConnectClient({ fetch, maxRetries: 2 });

    const res = await client.describeLags({});

    expect(res.lags?.[0]?.lagId).toBe(LAG_ID);
    expect(calls).toHaveLength(2);
  });

  test("429 without Retry-After still retries with exponential backoff", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) => {
      if (attempt < 3) {
        return text("too many requests", 429);
      }
      return json({ connections: [{ connectionId: CONNECTION_ID }] });
    });
    const client = new DirectConnectClient({ fetch, maxRetries: 2 });

    const res = await client.describeConnections();

    expect(res.connections?.[0]?.connectionId).toBe(CONNECTION_ID);
    expect(calls).toHaveLength(3);
  });

  test("a malformed Retry-After header falls back to exponential backoff", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) => {
      if (attempt === 1) {
        return text("throttled", 429, { "Retry-After": "not-a-number" });
      }
      return json({ locations: [] });
    });
    const client = new DirectConnectClient({ fetch, maxRetries: 1 });

    const res = await client.describeLocations();

    expect(res.locations).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("503 transient outage is retried and recovers", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) => {
      if (attempt < 3) {
        return text("service unavailable", 503, { "Retry-After": "0" });
      }
      return json({ virtualGateways: [{ virtualGatewayId: "vgw-1" }] });
    });
    const client = new DirectConnectClient({ fetch, maxRetries: 2 });

    const res = await client.describeVirtualGateways();

    expect(res.virtualGateways?.[0]?.virtualGatewayId).toBe("vgw-1");
    expect(calls).toHaveLength(3);
  });

  test("504 gateway timeout is retried like a 502", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) => {
      if (attempt === 1) {
        return text("gateway timeout", 504);
      }
      return json({ interconnects: [{ interconnectId: "dxcon-1" }] });
    });
    const client = new DirectConnectClient({ fetch, maxRetries: 1 });

    const res = await client.describeInterconnects();

    expect(res.interconnects?.[0]?.interconnectId).toBe("dxcon-1");
    expect(calls).toHaveLength(2);
  });

  test("a persistent 502 surfaces DirectConnectApiError after exhausting retries", async () => {
    const { fetch, calls } = mockFetch(() => text("bad gateway", 502));
    const client = new DirectConnectClient({ fetch, maxRetries: 2 });

    let caught: unknown;
    try {
      await client.deleteLag({ lagId: LAG_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DirectConnectApiError);
    expect((caught as DirectConnectApiError).status).toBe(502);
    expect(calls).toHaveLength(3);
  });

  test("a non-retryable 400 is never retried", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ __type: "DirectConnectClientException", message: "bad request" }, 400)
    );
    const client = new DirectConnectClient({ fetch, maxRetries: 3 });

    await expect(client.deleteConnection({ connectionId: CONNECTION_ID })).rejects.toBeInstanceOf(
      DirectConnectApiError
    );
    expect(calls).toHaveLength(1);
  });

  test("500 is retried because it is listed as a transient status", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) => {
      if (attempt === 1) {
        return text("internal error", 500);
      }
      return json({ agreements: [] });
    });
    const client = new DirectConnectClient({ fetch, maxRetries: 1 });

    const res = await client.describeCustomerMetadata();

    expect(res.agreements).toEqual([]);
    expect(calls).toHaveLength(2);
  });
});

describe("timeouts and aborts", () => {
  test("AbortController timeout aborts a hung request", async () => {
    const { fetch } = mockFetch(
      (call) =>
        new Promise<Response>((_resolve, reject) => {
          call.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        })
    );
    const client = new DirectConnectClient({ fetch, timeoutMs: 5, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.describeLoa({ connectionId: CONNECTION_ID });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).toBe("aborted");
  });

  test("a timeout during retry backoff rejects without extra attempts", async () => {
    const { fetch, calls } = mockFetch(() => text("throttled", 429, { "Retry-After": "1" }));
    const controller = new AbortController();
    const client = new DirectConnectClient({ fetch, maxRetries: 3, signal: controller.signal });

    const pending = client.describeLags({});
    setTimeout(() => controller.abort(), 5);

    await expect(pending).rejects.toThrow(/abort/i);
    expect(calls).toHaveLength(1);
  });

  test("a pre-aborted signal rejects before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const controller = new AbortController();
    controller.abort();
    const client = new DirectConnectClient({ fetch, signal: controller.signal });

    await expect(client.describeVirtualInterfaces()).rejects.toThrow(/aborted/i);
    expect(calls).toHaveLength(0);
  });

  test("per-request signal is forwarded to fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ locations: [] }));
    const client = new DirectConnectClient({ fetch });
    const controller = new AbortController();

    await client.describeLocations({ signal: controller.signal });

    expect(calls).toHaveLength(1);
    expect(callAt(calls, 0).signal).toBeDefined();
  });
});

describe("malformed and empty payloads", () => {
  test("malformed JSON on a 200 is returned as raw text instead of throwing", async () => {
    const { fetch } = mockFetch(() => text("{not json", 200));
    const client = new DirectConnectClient({ fetch });

    const res = await client.describeLocations();

    expect(asUnknown(res)).toBe("{not json");
  });

  test("malformed JSON on an error response keeps the raw body", async () => {
    const { fetch } = mockFetch(() => text("<<gateway error>>", 400));
    const client = new DirectConnectClient({ fetch });

    let caught: unknown;
    try {
      await client.describeLocations();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(DirectConnectApiError);
    const apiError = caught as DirectConnectApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.body).toBe("<<gateway error>>");
    expect(apiError.code).toBeUndefined();
  });

  test("an empty 204 response resolves to an empty object", async () => {
    const { fetch } = mockFetch(() => noContent());
    const client = new DirectConnectClient({ fetch });

    const res = await client.tagResource({
      resourceArn: "arn:aws:directconnect:us-east-1:123456789012:dxcon/dxcon-1",
      tags: [{ key: "env", value: "prod" }],
    });

    expect(res).toEqual({});
  });

  test("an empty body with a 200 status resolves to an empty object", async () => {
    const { fetch } = mockFetch(() => text("", 200));
    const client = new DirectConnectClient({ fetch });

    const res = await client.untagResource({
      resourceArn: "arn:aws:directconnect:us-east-1:123456789012:dxcon/dxcon-1",
      tagKeys: ["env"],
    });

    expect(res).toEqual({});
  });

  test("an empty 204 during retry recovery is treated as success", async () => {
    const { fetch, calls } = mockFetch((_call, attempt) => {
      if (attempt === 1) {
        return text("throttled", 503, { "Retry-After": "0" });
      }
      return noContent();
    });
    const client = new DirectConnectClient({ fetch, maxRetries: 1 });

    const res = await client.deleteVirtualInterface({ virtualInterfaceId: "dxvif-1" });

    expect(res).toEqual({});
    expect(calls).toHaveLength(2);
  });

  test("error __type is normalised to the code after the namespace separator", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "com.amazonaws.directconnect#DirectConnectServerException" }, 400)
    );
    const client = new DirectConnectClient({ fetch });

    let caught: unknown;
    try {
      await client.describeLocations();
    } catch (err) {
      caught = err;
    }

    expect((caught as DirectConnectApiError).code).toBe("DirectConnectServerException");
  });
});

describe("stateful connection lifecycle", () => {
  test("create, describe and delete share one consistent mock backend", async () => {
    const store = new Map<string, { connectionId: string; connectionState: string }>();
    let nextId = 0;
    const { fetch, calls } = mockFetch((call) => {
      const target = call.headers.get("X-Amz-Target") ?? "";
      const body = call.body === undefined ? {} : (JSON.parse(call.body) as Record<string, unknown>);
      if (target.endsWith(".CreateConnection")) {
        nextId += 1;
        const connectionId = `dxcon-${nextId}`;
        store.set(connectionId, { connectionId, connectionState: "requested" });
        return json({ connectionId, connectionState: "requested" });
      }
      if (target.endsWith(".DescribeConnections")) {
        return json({ connections: [...store.values()] });
      }
      if (target.endsWith(".DeleteConnection")) {
        const connectionId = String(body["connectionId"]);
        store.delete(connectionId);
        return json({ connectionId, connectionState: "deleted" });
      }
      return json({ __type: "UnknownOperationException" }, 400);
    });
    const client = new DirectConnectClient({ fetch });

    const created = await client.createConnection({
      location: "EqSE2",
      bandwidth: "1Gbps",
      connectionName: "primary",
    });
    const listed = await client.describeConnections();
    const deleted = await client.deleteConnection({ connectionId: created.connectionId ?? "" });
    const after = await client.describeConnections();

    expect(created.connectionState).toBe("requested");
    expect(listed.connections).toHaveLength(1);
    expect(deleted.connectionState).toBe("deleted");
    expect(after.connections).toHaveLength(0);
    expect(calls).toHaveLength(4);
    expect(store.size).toBe(0);
  });

  test("X-Amz-Target always matches the operation selector in the URL fragment", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new DirectConnectClient({ fetch });

    await client.describeLags({});
    await client.describeLocations();

    const first = callAt(calls, 0);
    const second = callAt(calls, 1);
    expect(first.headers.get("X-Amz-Target")).toBe("OvertureService.DescribeLags");
    expect(first.url).toBe(`${BASE}/#X-Amz-Target=OvertureService.DescribeLags`);
    expect(second.headers.get("X-Amz-Target")).toBe("OvertureService.DescribeLocations");
  });
});
