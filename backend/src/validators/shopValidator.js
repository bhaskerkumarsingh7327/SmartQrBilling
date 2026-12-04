import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID");

const address = z
  .object({
    line1: z.string().trim().min(3, "Address is required").max(150),
    city: z.string().trim().min(2, "City is required").max(60),
    state: z.string().trim().min(2, "State is required").max(60),
    pincode: z.string().trim().regex(/^[1-9][0-9]{5}$/, "Enter a valid 6-digit pincode"),
  })
  .strict();

const contact = z
  .object({
    phone: z.string().trim().regex(/^[6-9][0-9]{9}$/, "Enter a valid 10-digit mobile number").optional(),
    email: z.string().trim().toLowerCase().email("Enter a valid email").optional(),
  })
  .strict();

const gst = z
  .object({
    isRegistered: z.boolean(),
    gstin: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Enter a valid 15-character GSTIN")
      .optional(),
    stateCode: z.string().trim().regex(/^[0-9]{2}$/, "State code must be 2 digits").optional(),
  })
  .strict()
  .refine((g) => !g.isRegistered || (g.gstin && g.stateCode), {
    message: "GSTIN and state code are required for a GST-registered shop",
  });

const name = z.string().trim().min(2, "Shop name must be at least 2 characters").max(100);
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{3,10}$/, "Shop code must be 3-10 letters/numbers");
const type = z.enum(["grocery", "clothing", "supermarket", "electronics", "general", "other"]);
const invoicePrefix = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{2,4}$/, "Invoice prefix must be 2-4 letters/numbers");

const atLeastOne = { message: "Provide at least one field to update" };

// Super Admin can pick any mall (or none). Mall Admin cannot send "mall".
export const createShopSuperSchema = z
  .object({
    mall: objectId.nullable().optional(),
    name,
    code,
    type: type.optional(),
    address,
    contact: contact.optional(),
    gst: gst.optional(),
    invoicePrefix: invoicePrefix.optional(),
  })
  .strict();

export const createShopMallAdminSchema = createShopSuperSchema.omit({ mall: true });

// Super Admin and Mall Admin
export const updateShopFullSchema = z
  .object({
    name: name.optional(),
    code: code.optional(),
    type: type.optional(),
    address: address.optional(),
    contact: contact.optional(),
    gst: gst.optional(),
    invoicePrefix: invoicePrefix.optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, atLeastOne);

// Shopkeeper: no code, no GST
export const updateShopBasicSchema = z
  .object({
    name: name.optional(),
    type: type.optional(),
    address: address.optional(),
    contact: contact.optional(),
    invoicePrefix: invoicePrefix.optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, atLeastOne);

export const updateShopStatusSchema = z
  .object({ status: z.enum(["active", "inactive", "suspended"]) })
  .strict();