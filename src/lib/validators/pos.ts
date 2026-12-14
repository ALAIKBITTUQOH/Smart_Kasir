import { z } from "zod";

export const loginSchema = z.object({
  username: z.string().trim().min(3, "Username minimal 3 karakter"),
  password: z.string().min(6, "Password minimal 6 karakter"),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Nama lengkap minimal 2 karakter")
      .max(100, "Nama lengkap maksimal 100 karakter"),
    username: z
      .string()
      .trim()
      .min(3, "Username minimal 3 karakter")
      .max(50, "Username maksimal 50 karakter")
      .regex(
        /^[a-zA-Z0-9._-]+$/,
        "Username hanya boleh huruf, angka, titik, garis bawah, atau hubung"
      ),
    password: z.string().min(6, "Password minimal 6 karakter"),
    confirmPassword: z
      .string()
      .min(6, "Konfirmasi password minimal 6 karakter"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirmPassword"],
  });

export const saleCheckoutSchema = z.object({
  idempotencyKey: z.string().uuid(),
  shiftId: z.string().uuid(),
  customerId: z.string().uuid().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  discountAmount: z.number().min(0).default(0),
  items: z
    .array(
      z.object({
        productUnitId: z.string().uuid(),
        qty: z.number().positive("Kuantitas harus lebih dari 0"),
        discountAmount: z.number().min(0).default(0),
      })
    )
    .min(1, "Keranjang tidak boleh kosong"),
  payments: z
    .array(
      z.object({
        method: z.enum(["CASH", "QRIS", "TRANSFER", "DEBIT", "CREDIT_TEMPO"]),
        amount: z.number().min(0),
        referenceNo: z.string().optional(),
      })
    )
    .min(1, "Metode pembayaran wajib dipilih"),
});

export const productFormSchema = z.object({
  sku: z.string().trim().min(2, "SKU wajib diisi"),
  name: z.string().trim().min(2, "Nama produk wajib diisi"),
  categoryId: z.string().min(1, "Kategori wajib dipilih"),
  baseUnitId: z.string().min(1, "Satuan dasar wajib dipilih"),
  minStock: z.number().min(0),
  isWeighable: z.boolean().default(false),
});
