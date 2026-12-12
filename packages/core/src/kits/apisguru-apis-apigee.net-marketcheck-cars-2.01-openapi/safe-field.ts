import { safeText } from "./strict-object";
import { z } from "zod";

/** A bounded string that must not carry CRLF or NUL characters. */
export const safeTextField = safeText;
