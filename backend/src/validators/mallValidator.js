import { z } from "zod";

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

const name = z.string().trim().min(2, "Mall name must be at least 2 characters").max(100);
const code = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{3,10}$/, "Mall code must be 3-10 letters/numbers");

export const createMallSchema = z
  .object({ name, code, address, contact: contact.optional() })
  .strict();

// Mall Admin can use this (no code, no status)
export const updateMallInfoSchema = z
  .object({ name: name.optional(), address: address.optional(), contact: contact.optional() })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: "Provide at least one field to update" });

// Super Admin can also change the code
export const updateMallFullSchema = z
  .object({
    name: name.optional(),
    code: code.optional(),
    address: address.optional(),
    contact: contact.optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, { message: "Provide at least one field to update" });

export const updateStatusSchema = z
  .object({ status: z.enum(["active", "inactive", "suspended"]) })
  .strict();