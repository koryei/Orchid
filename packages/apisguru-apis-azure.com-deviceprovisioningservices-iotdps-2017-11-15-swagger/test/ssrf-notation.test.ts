import { describe, expect, test } from "bun:test";
import { IotDpsClient } from "../src/client";
import { expandIpv4, isInternalHost } from "../src/security";

const OPERATIONS = "/providers/Microsoft.Devices/operations";

describe("ssrf: legacy IPv4 notations", () => {
  const vectors = [
    "127.0.0.1",
    "127.1",
    "0x7f.0.0.1",
    "0177.0.0.1",
    "2130706433",
    "0",
    "10.0.0.1",
    "192.168.1.10",
    "172.16.5.4",
    "169.254.169.254",
    "100.64.0.1",
    "198.18.0.1",
  ];

  for (const host of vectors) {
    test(`rejects ${host}`, () => {
      const client = new IotDpsClient({ baseUrl: `http://${host}/` });
      expect(() => client.buildUrl(OPERATIONS)).toThrow("SSRF blocked");
    });
  }

  test("still allows a public address", () => {
    const client = new IotDpsClient({ baseUrl: "https://20.40.1.1/" });
    expect(client.buildUrl(OPERATIONS).origin).toBe("https://20.40.1.1");
  });
});

describe("ssrf: IPv6 notations", () => {
  const vectors = ["[::1]", "[::]", "[fe80::1]", "[fd00::1]", "[fc00::abcd]", "[::ffff:127.0.0.1]", "[::ffff:10.0.0.1]"];

  for (const host of vectors) {
    test(`rejects ${host}`, () => {
      const client = new IotDpsClient({ baseUrl: `http://${host}/` });
      expect(() => client.buildUrl(OPERATIONS)).toThrow("SSRF blocked");
    });
  }

  test("still allows a public IPv6 address", () => {
    const client = new IotDpsClient({ baseUrl: "http://[2606:4700:4700::1111]/" });
    expect(client.buildUrl(OPERATIONS).protocol).toBe("http:");
  });
});

describe("ssrf: metadata host names", () => {
  for (const host of ["metadata", "metadata.google.internal", "instance-data", "localhost", "api.localhost"]) {
    test(`rejects ${host}`, () => {
      expect(isInternalHost(host)).toBe(true);
    });
  }

  test("allows the documented Azure management host", () => {
    expect(isInternalHost("management.azure.com")).toBe(false);
  });
});

describe("ipv4 shorthand expansion", () => {
  const vectors: readonly [string, number[]][] = [
    ["127.1", [127, 0, 0, 1]],
    ["0x7f.0.0.1", [127, 0, 0, 1]],
    ["0177.0.0.1", [127, 0, 0, 1]],
    ["2130706433", [127, 0, 0, 1]],
    ["10.1", [10, 0, 0, 1]],
    ["20.40.1.1", [20, 40, 1, 1]],
  ];

  for (const [input, expected] of vectors) {
    test(`expands ${input}`, () => {
      expect(expandIpv4(input)).toEqual(expected);
    });
  }

  test("returns null for names and out-of-range octets", () => {
    expect(expandIpv4("management.azure.com")).toBeNull();
    expect(expandIpv4("256.0.0.1")).toBeNull();
    expect(expandIpv4("1.2.3.4.5")).toBeNull();
  });
});
