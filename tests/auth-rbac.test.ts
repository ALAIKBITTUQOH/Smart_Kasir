import assert from "node:assert/strict";
import test from "node:test";

const BASE_URL = process.env.TEST_BASE_URL ?? "http://localhost:3000";

function extractSessionCookie(setCookieHeader: string | null): string {
  assert.ok(setCookieHeader, "Header Set-Cookie harus ada setelah login");
  const match = setCookieHeader.match(/smartkasir_session=([^;]+)/);
  assert.ok(match, "Cookie smartkasir_session harus diset");
  return `smartkasir_session=${match[1]}`;
}

test("1. Proteksi endpoint & halaman tanpa login", async () => {
  const resHealth = await fetch(`${BASE_URL}/api/health`);
  assert.equal(resHealth.status, 200);
  const health = await resHealth.json();
  assert.equal(health.database, "connected");

  const resAdminApi = await fetch(`${BASE_URL}/api/admin/users`);
  assert.equal(resAdminApi.status, 401);

  const resPosApi = await fetch(`${BASE_URL}/api/pos/session`);
  assert.equal(resPosApi.status, 401);

  const resDashboard = await fetch(`${BASE_URL}/dashboard`, { redirect: "manual" });
  assert.equal(resDashboard.status, 307);
  assert.match(resDashboard.headers.get("location") ?? "", /\/login/);
});

test("2. Login salah password ditolak (401)", async () => {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "SalahPassword!" }),
  });
  assert.equal(res.status, 401);
});

test("3. Login ADMIN, akses API ADMIN & POS, lalu Logout", async () => {
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "Admin123!" }),
  });
  assert.equal(loginRes.status, 200);
  const loginBody = await loginRes.json();
  assert.equal(loginBody.user.role, "ADMIN");

  const cookie = extractSessionCookie(loginRes.headers.get("set-cookie"));

  const meRes = await fetch(`${BASE_URL}/api/auth/me`, { headers: { cookie } });
  assert.equal(meRes.status, 200);

  const usersRes = await fetch(`${BASE_URL}/api/admin/users`, { headers: { cookie } });
  assert.equal(usersRes.status, 200);
  const usersBody = await usersRes.json();
  assert.ok(Array.isArray(usersBody.users) && usersBody.users.length >= 2);
  assert.equal("passwordHash" in usersBody.users[0], false);

  const posRes = await fetch(`${BASE_URL}/api/pos/session`, { headers: { cookie } });
  assert.equal(posRes.status, 200);

  const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
    method: "POST",
    headers: { cookie },
  });
  assert.equal(logoutRes.status, 200);
  const clearedCookie = logoutRes.headers.get("set-cookie") ?? "";
  assert.match(clearedCookie, /smartkasir_session=;/);
});

test("4. Login CASHIER: boleh POS, ditolak (403 / /forbidden) pada modul ADMIN", async () => {
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "kasir1", password: "Kasir123!" }),
  });
  assert.equal(loginRes.status, 200);
  const loginBody = await loginRes.json();
  assert.equal(loginBody.user.role, "CASHIER");

  const cookie = extractSessionCookie(loginRes.headers.get("set-cookie"));

  const posRes = await fetch(`${BASE_URL}/api/pos/session`, { headers: { cookie } });
  assert.equal(posRes.status, 200);

  const adminApiRes = await fetch(`${BASE_URL}/api/admin/users`, { headers: { cookie } });
  assert.equal(adminApiRes.status, 403);

  const usersPageRes = await fetch(`${BASE_URL}/users`, {
    headers: { cookie },
    redirect: "manual",
  });
  assert.equal(usersPageRes.status, 307);
  assert.match(usersPageRes.headers.get("location") ?? "", /\/forbidden/);

  const posPageRes = await fetch(`${BASE_URL}/pos`, {
    headers: { cookie },
    redirect: "manual",
  });
  assert.equal(posPageRes.status, 200);
});

test("5. Keamanan API: token palsu ditolak & halaman login tidak membocorkan secret", async () => {
  const forgedCookie = "smartkasir_session=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmYWtlIiwicm9sZSI6IkFETUlOIn0.invalid";
  const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
    headers: { cookie: forgedCookie },
  });
  assert.equal(meRes.status, 401);

  const adminRes = await fetch(`${BASE_URL}/api/admin/users`, {
    headers: { cookie: forgedCookie },
  });
  assert.equal(adminRes.status, 401);

  const loginHtml = await fetch(`${BASE_URL}/login`).then((r) => r.text());
  assert.equal(loginHtml.includes("AUTH_SECRET"), false);
  assert.equal(loginHtml.includes("DATABASE_URL"), false);
  assert.equal(loginHtml.includes("Admin123!"), false);
});
