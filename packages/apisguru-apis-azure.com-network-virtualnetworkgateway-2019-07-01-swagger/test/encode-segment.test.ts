import { describe, expect, test } from "bun:test";
import { OrchidClient, UnsafeInputError, encodeSegment, type FetchLike } from "../src/client";

const fetchStub: FetchLike = async () => new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });

function capture(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
}

const client = new OrchidClient({ fetch: fetchStub, subscriptionId: "00000000-0000-0000-0000-000000000000" });

describe("encodeSegment", () => {
  test("encodes ordinary values and keeps spaces escaped", () => {
    expect(encodeSegment("rg 1")).toBe("rg%201");
    expect(encodeSegment("a/b")).toBe("a%2Fb");
    expect(encodeSegment("conn.S2S_v2")).toBe("conn.S2S_v2");
  });

  test("rejects dot segments, encoded traversal, backslashes and control characters", () => {
    for (const hostile of ["..", "../etc", "..%2f..", "%2e%2e", "a\\b", "%5C", "rg\r\nX: 1", "a\u0000b", "x".repeat(300)]) {
      expect(capture(() => encodeSegment(hostile))).toBeInstanceOf(UnsafeInputError);
    }
    expect(capture(() => encodeSegment(""))).toBeInstanceOf(UnsafeInputError);
  });

  test("cannot produce an encoded dot segment", () => {
    for (const value of ["a.b", ".hidden", "trailing."]) {
      expect(encodeSegment(value)).not.toContain("..");
    }
  });

  test("the client rejects traversal in every path parameter before fetching", async () => {
    await expect(
      client.getVirtualNetworkGateway({ resourceGroupName: "../escape", virtualNetworkGatewayName: "gw" })
    ).rejects.toBeInstanceOf(UnsafeInputError);
    await expect(
      client.listConnections({ resourceGroupName: "rg", subscriptionId: "%2e%2e" })
    ).rejects.toBeInstanceOf(UnsafeInputError);
    await expect(
      client.deleteLocalNetworkGateway({ resourceGroupName: "rg", localNetworkGatewayName: "a\\b" })
    ).rejects.toBeInstanceOf(UnsafeInputError);
    await expect(
      client.startConnectionPacketCapture({ resourceGroupName: "rg", virtualNetworkGatewayConnectionName: "c%2F.." })
    ).rejects.toBeInstanceOf(UnsafeInputError);
  });
});
