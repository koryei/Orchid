import { SDK_ENDPOINTS } from "../src/client";

const spec = JSON.parse(await Bun.file(process.argv[2] ?? "specs/valid/apisguru-apis-googleapis.com-healthcare-v1-openapi.json").text());
const specKeys = new Set<string>();
for (const [p, ops] of Object.entries<Record<string, unknown>>(spec.paths)) {
  for (const m of ["get", "post", "put", "patch", "delete", "head", "options"]) {
    if (ops[m]) specKeys.add(`${m.toUpperCase()} ${p}`);
  }
}
const mine = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
console.log("extra:", [...mine].filter((k) => !specKeys.has(k)));
console.log("missing:", [...specKeys].filter((k) => !mine.has(k)));
console.log("spec count:", specKeys.size, "mine:", mine.size);
