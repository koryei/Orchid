import { z } from "zod";

/** A YYYYMMDD sale date accepted by the CRM check operation. */
export const saleDate = z.string().regex(/^\d{8}$/);
