import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, ValidationError, type Peering } from "../src/client";
import {
  PEER_ASN_NAME,
  PEERING_NAME,
  RESOURCE_GROUP,
  clientFor,
  closeAll,
  json,
  mock,
} from "./mock-server";

afterAll(() => {
  closeAll();
});

const peering: Peering = {
  name: PEERING_NAME,
  kind: "Exchange",
  location: "eastus",
  sku: { family: "Exchange", name: "Basic_Exchange_Free", size: "Free", tier: "Basic" },
};

describe("chaos: malformed and empty bodies", () => {
  test("malformed JSON on 200 is reported as an ApiError", async () => {
    const server = await mock(() => ({ status: 200, body: "{not-json" }));
    const error = await clientFor(server).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
      expect(error.body).toBe("{not-json");
    }
  });

  test("malformed JSON on 400 keeps the raw text body", async () => {
    const server = await mock(() => ({ status: 400, body: "<html>bad request</html>" }));
    const error = await clientFor(server).operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("<html>bad request</html>");
    }
  });

  test("empty 204 resolves to undefined for DELETE", async () => {
    const server = await mock(() => ({ status: 204 }));
    const client = clientFor(server);
    await expect(
      client.peeringsDelete({ resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME })
    ).resolves.toBeUndefined();
    expect(server.requests[0]?.method).toBe("DELETE");
  });

  test("empty 200 body resolves to undefined", async () => {
    const server = await mock(() => ({ status: 200 }));
    const client = clientFor(server);
    await expect(client.peerAsnsDelete({ peerAsnName: PEER_ASN_NAME })).resolves.toBeUndefined();
  });

  test("truncated JSON object is rejected", async () => {
    const server = await mock(() => ({ status: 200, body: '{"value":[' }));
    await expect(clientFor(server).operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("an empty body on a GET resolves to undefined", async () => {
    const server = await mock(() => ({ status: 200, body: "" }));
    const result = await clientFor(server).operationsList();
    expect(result).toBeUndefined();
  });
});

describe("chaos: stateful resource lifecycle", () => {
  test("PUT, GET, PATCH and DELETE mutate the mocked resource", async () => {
    let stored: Record<string, unknown> | null = null;
    const server = await mock((_call, request) => {
      const key = new URL(request.url).pathname;
      if (request.method === "PUT") {
        stored = { name: PEERING_NAME, tags: {}, path: key };
        return json(stored, 201);
      }
      if (request.method === "PATCH") {
        stored = { ...(stored ?? {}), tags: { env: "test" } };
        return json(stored);
      }
      if (request.method === "DELETE") {
        stored = null;
        return { status: 202, headers: { Location: key } };
      }
      return stored ? json(stored) : json({ code: "NotFound" }, 404);
    });
    const client = clientFor(server);
    const created = await client.peeringsCreateOrUpdate({
      resourceGroupName: RESOURCE_GROUP,
      peeringName: PEERING_NAME,
      body: peering,
    });
    expect(created.name).toBe(PEERING_NAME);
    const patched = await client.peeringsUpdate({
      resourceGroupName: RESOURCE_GROUP,
      peeringName: PEERING_NAME,
      body: { tags: { env: "test" } },
    });
    expect(patched.tags?.env).toBe("test");
    await client.peeringsDelete({ resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME });
    const missing = await client.peeringsGet({ resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME }).catch(
      (err: unknown) => err
    );
    expect(missing instanceof ApiError).toBe(true);
    if (missing instanceof ApiError) {
      expect(missing.status).toBe(404);
    }
    expect(server.requests.map((request) => request.method)).toEqual(["PUT", "PATCH", "DELETE", "GET"]);
  });

  test("a 202 with an empty body resolves to undefined", async () => {
    const server = await mock(() => ({ status: 202 }));
    const client = clientFor(server);
    await expect(
      client.peeringsDelete({ resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME })
    ).resolves.toBeUndefined();
  });

  test("a 400 validation failure does not retry", async () => {
    const server = await mock(() => json({ code: "InvalidRequest", message: "bad kind" }, 400));
    const client = clientFor(server);
    const error = await client
      .peeringsCreateOrUpdate({ resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME, body: peering })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(server.requests).toHaveLength(1);
  });

  test("a 409 conflict on create is surfaced with its body", async () => {
    const server = await mock(() => json({ code: "Conflict" }, 409));
    const client = clientFor(server);
    const error = await client
      .peeringsCreateOrUpdate({ resourceGroupName: RESOURCE_GROUP, peeringName: PEERING_NAME, body: peering })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(409);
      expect(error.body).toEqual({ code: "Conflict" });
    }
  });

  test("a 404 on a peer ASN delete is surfaced", async () => {
    const server = await mock(() => json({ code: "NotFound" }, 404));
    const error = await clientFor(server).peerAsnsDelete({ peerAsnName: PEER_ASN_NAME }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
  });

  test("a missing subscription is rejected before any HTTP call", async () => {
    const server = await mock(() => json({ value: [] }));
    const client = clientFor(server, { subscriptionId: undefined });
    await expect(client.peeringsListBySubscription()).rejects.toThrow(ValidationError);
    expect(server.requests).toHaveLength(0);
  });
});
