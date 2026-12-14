import assert from "node:assert/strict";
import test from "node:test";
import { canAccessRoute } from "../src/lib/permissions";
import { registerSchema } from "../src/lib/validators/pos";

test("1. registerSchema menerima input valid", () => {
  const res = registerSchema.safeParse({
    name: "Budi Santoso",
    username: "kasir.budi_1",
    password: "Password123",
    confirmPassword: "Password123",
  });
  assert.equal(res.success, true);
});

test("2. registerSchema menolak konfirmasi password tidak cocok", () => {
  const res = registerSchema.safeParse({
    name: "Budi Santoso",
    username: "kasir_budi",
    password: "Password123",
    confirmPassword: "Password456",
  });
  assert.equal(res.success, false);
});

test("3. registerSchema menolak username tidak valid atau password terlalu pendek", () => {
  const badUsername = registerSchema.safeParse({
    name: "Budi",
    username: "kasir budi!",
    password: "Password123",
    confirmPassword: "Password123",
  });
  assert.equal(badUsername.success, false);

  const shortPass = registerSchema.safeParse({
    name: "Budi",
    username: "kasirbudi",
    password: "123",
    confirmPassword: "123",
  });
  assert.equal(shortPass.success, false);
});

test("4. RBAC CASHIER tetap tidak dapat mengakses /users", () => {
  assert.equal(canAccessRoute("CASHIER", "/users"), false);
  assert.equal(canAccessRoute("CASHIER", "/pos"), true);
  assert.equal(canAccessRoute("ADMIN", "/users"), true);
});
