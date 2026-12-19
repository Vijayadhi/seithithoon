import { z } from "zod";
export const bloodGroups = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
  "Unknown",
];
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{10,18}$/, "Enter a valid phone number");
const text = (max = 100) => z.string().trim().min(1).max(max);
export const applicationSchema = z.object({
  name: text(),
  email: z.string().trim().toLowerCase().email().max(254),
  phone,
  alternateMobile: z.union([phone, z.literal("")]).default(""),
  bloodGroup: z.enum(bloodGroups),
  address: text(500),
  city: text(),
  state: text(),
  pincode: z.string().regex(/^\d{6}$/, "Enter a six-digit PIN code"),
  desiredRole: text(),
  consent: z.literal(true),
  website: z.string().max(0).optional(),
});
export const subscriptionSchema = z
  .object({
    name: text(),
    email: z.string().trim().toLowerCase().email().max(254),
    phone,
    address: text(500),
    website: z.string().max(0).optional(),
  })
  .strict();
export const subscriptionTypeSchema = z
  .object({ type: z.enum(["unassigned", "monthly", "yearly"]) })
  .strict();
export const passwordSchema = z
  .string()
  .min(12, "Use at least 12 characters")
  .max(72)
  .refine(
    (v) => Buffer.byteLength(v, "utf8") <= 72,
    "Use at most 72 UTF-8 bytes for the password",
  )
  .refine(
    (v) =>
      !["password123456", "123456789012", "administrator"].includes(
        v.toLowerCase(),
      ),
    "Choose a less common password",
  );
export const loginSchema = z.object({
  identifier: text(254),
  password: z.string().min(1).max(128),
});
export const resetSchema = z.object({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: passwordSchema,
});
export const updateUserSchema = z
  .object({
    designation: text().optional(),
    showInHero: z.boolean().optional(),
    status: z.enum(["active", "inactive", "rejected"]).optional(),
  })
  .strict();
const safeUrl = z.union([
  z
    .string()
    .url()
    .max(500)
    .refine((v) => {
      try {
        const u = new URL(v);
        return u.protocol === "https:" && !u.username && !u.password;
      } catch {
        return false;
      }
    }, "Use an HTTPS URL without credentials"),
  z.literal(""),
]);
export const settingsSchema = z
  .object({
    name: text(),
    email: z.union([z.string().email(), z.literal("")]),
    phone: z.union([phone, z.literal("")]),
    chiefEditor: z.string().trim().max(100),
    registrationNumber: text(),
    officeLocation: text(1000),
    roles: z
      .array(text())
      .max(50, "Add no more than 50 roles")
      .superRefine((values, ctx) => {
        const normalized = values.map((value) => value.toLocaleLowerCase());
        if (new Set(normalized).size !== normalized.length)
          ctx.addIssue({
            code: "custom",
            message: "Role names must be unique",
          });
      }),
    governmentVerificationUrl: safeUrl,
    social: z.object({
      whatsapp: safeUrl,
      facebook: safeUrl,
      instagram: safeUrl,
      youtube: safeUrl,
      threads: safeUrl,
    }),
  })
  .strict();
export const newsSchema = z.object({
  title: text(180),
  excerpt: text(600),
  category: z.enum([
    "Tamil Nadu",
    "India",
    "World",
    "Culture",
    "Community",
    "Editorial",
  ]),
  published: z.enum(["true", "false"]).transform((v) => v === "true"),
});
// Verhoeff check digit, as used for Aadhaar. Never logged or returned to members.
export function validAadhaar(value) {
  if (!/^[2-9]\d{11}$/.test(value)) return false;
  const d = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
    [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
    [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
    [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
    [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
    [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
    [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
    [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
    [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
  ];
  const p = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
    [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
    [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
    [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
    [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
    [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
    [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
  ];
  return (
    [...value].reverse().reduce((c, n, i) => d[c][p[i % 8][Number(n)]], 0) === 0
  );
}
