import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import bcrypt from "bcryptjs";
import { createApp } from "../app.js";
import { prisma } from "../test/setup.js";
import { signToken } from "../middleware/auth.js";
import { generateApiToken } from "../lib/api-token.js";

const app = createApp();
const ADMIN_EMAIL = "admin-users@test.de";
const newAccount = { email: "Neu@Test.de", password: "geheim123", name: "Neu" };

async function login(email: string) {
  const user = await prisma.user.create({ data: { email, password: "$2b$10$hash", name: email } });
  return { user, jwt: signToken({ userId: user.id, email: user.email }) };
}

describe("POST /admin/users", () => {
  const originalAdminEmails = process.env.ADMIN_EMAILS;

  beforeEach(() => {
    process.env.ADMIN_EMAILS = ADMIN_EMAIL;
  });

  afterEach(() => {
    if (originalAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
    else process.env.ADMIN_EMAILS = originalAdminEmails;
  });

  it("legt als Admin ein Konto an, ohne Token für das neue Konto", async () => {
    const { jwt } = await login(ADMIN_EMAIL);

    const res = await request(app).post("/admin/users").set("Authorization", `Bearer ${jwt}`).send(newAccount);

    expect(res.status).toBe(201);
    expect(res.body).toEqual({ user: { id: expect.any(String), email: "neu@test.de", name: "Neu" } });
    const stored = await prisma.user.findUniqueOrThrow({ where: { email: "neu@test.de" } });
    expect(await bcrypt.compare("geheim123", stored.password)).toBe(true);
  });

  it("verweigert normale Konten", async () => {
    const { jwt } = await login("normal-users@test.de");

    const res = await request(app).post("/admin/users").set("Authorization", `Bearer ${jwt}`).send(newAccount);

    expect(res.status).toBe(403);
    expect(await prisma.user.findUnique({ where: { email: "neu@test.de" } })).toBeNull();
  });

  it("verweigert den API-Token eines Admins (Erweiterung, Plugin)", async () => {
    const { user } = await login(ADMIN_EMAIL);
    const token = generateApiToken();
    await prisma.apiToken.create({
      data: {
        tokenHash: token.hash,
        tokenPrefix: token.prefix,
        name: "Extension",
        expiresAt: new Date(Date.now() + 86_400_000),
        userId: user.id,
      },
    });

    const res = await request(app).post("/admin/users").set("Authorization", `Bearer ${token.plaintext}`).send(newAccount);

    expect(res.status).toBe(403);
    expect(await prisma.user.findUnique({ where: { email: "neu@test.de" } })).toBeNull();
  });

  it("verlangt eine Anmeldung", async () => {
    const res = await request(app).post("/admin/users").send(newAccount);

    expect(res.status).toBe(401);
  });

  it("meldet doppelte E-Mails und fehlende Felder", async () => {
    const { jwt } = await login(ADMIN_EMAIL);
    const post = (body: object) => request(app).post("/admin/users").set("Authorization", `Bearer ${jwt}`).send(body);

    expect((await post({ ...newAccount, email: ADMIN_EMAIL })).status).toBe(409);
    expect((await post({ ...newAccount, password: "kurz" })).status).toBe(400);
    expect((await post({ ...newAccount, name: ["kein", "text"] })).status).toBe(400);
    expect((await post({ ...newAccount, name: "   " })).status).toBe(400);
  });

  it("antwortet 400 ohne JSON-Body", async () => {
    const { jwt } = await login(ADMIN_EMAIL);

    const res = await request(app).post("/admin/users").set("Authorization", `Bearer ${jwt}`);

    expect(res.status).toBe(400);
  });

  it("speichert E-Mail und Name ohne Leerzeichen am Rand", async () => {
    const { jwt } = await login(ADMIN_EMAIL);

    const res = await request(app)
      .post("/admin/users")
      .set("Authorization", `Bearer ${jwt}`)
      .send({ ...newAccount, email: "  Neu@Test.de ", name: " Neu " });

    expect(res.body.user).toMatchObject({ email: "neu@test.de", name: "Neu" });
  });
});
