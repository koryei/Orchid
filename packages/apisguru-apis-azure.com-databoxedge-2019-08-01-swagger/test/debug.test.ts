import { describe, expect, test } from "bun:test";
import { z } from "zod";
import {
  boundedName,
  hardenSchema,
  safeObject,
  safeRecord,
  safeRecordArray,
} from "../src/schemas";

const strict = hardenSchema(z.object({ a: z.string() }).strict());
const record = hardenSchema(z.record(z.unknown()));
const arrayOfRecords = hardenSchema(z.array(z.record(z.unknown())));
const obj = safeObject({ a: z.string() });

const poisoned = JSON.parse('{"a":"x","__proto__":{"q":1}}') as unknown;
const nestedPoison = JSON.parse('{"a":"x","b":{"constructor":{"prototype":{"q":1}}}}') as unknown;
const longString = JSON.parse(`{"a":"${"b".repeat(9000)}"}`) as unknown;

describe("schema guards", () => {
  test("strict and record schemas reject polluting keys", () => {
    expect(strict.safeParse(poisoned).success).toBe(false);
    expect(record.safeParse(poisoned).success).toBe(false);
    expect(obj.safeParse(poisoned).success).toBe(false);
    expect(arrayOfRecords.safeParse([poisoned]).success).toBe(false);
    expect(safeRecord.safeParse(poisoned).success).toBe(false);
    expect(safeRecordArray.safeParse([poisoned]).success).toBe(false);
  });

  test("nested constructor.prototype is rejected", () => {
    expect(record.safeParse(nestedPoison).success).toBe(false);
    expect(({} as Record<string, unknown>).q).toBeUndefined();
  });

  test("oversized strings are rejected while valid input still parses", () => {
    expect(strict.safeParse(longString).success).toBe(false);
    expect(strict.safeParse({ a: "ok" }).success).toBe(true);
    expect(record.safeParse({ a: 1, b: [true, null] }).success).toBe(true);
    expect(boundedName.safeParse("device-1").success).toBe(true);
    expect(boundedName.safeParse("bad\r\nname").success).toBe(false);
  });
});
