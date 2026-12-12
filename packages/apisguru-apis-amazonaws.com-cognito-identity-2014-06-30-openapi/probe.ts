import type { GetIdInput } from "../src/client";
import { sanitizePayload } from "../src/guard";

const hostile = JSON.parse(
  '{"IdentityPoolId":"us-east-1:0f0f0f0f-1111-2222-3333-444444444444","__proto__":{"polluted":"yes"}}'
) as unknown as GetIdInput;
const clean = sanitizePayload(hostile);
console.log(JSON.stringify(clean));
