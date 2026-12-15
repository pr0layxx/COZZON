import { SignJWT, jwtVerify } from "jose";
import { hash, verify, argon2id } from "argon2";
import { randomUUID } from "node:crypto";
import {
  db,
  requireThat,
  secret,
  atomic,
  digest,
  after,
  limit,
  emit,
  equal,
  type Tx,
} from "./core.js";
import { env } from "./config.js";
const key = Buffer.from(env.JWT_SECRET);
const issuer = "cozzno";
export const passwordHash = (password: string) =>
  hash(password, { type: argon2id });
export async function register(input: {
  email: string;
  name: string;
  password: string;
}) {
  const password = await passwordHash(input.password);
  await atomic(async (t) => {
    const u = await t.user.upsert({
      where: { email: input.email },
      create: { ...input, password },
      update: {},
    });
    if (u.password === password)
      await emit(t, "UserRegistered", { userId: u.id });
  });
  return { accepted: true };
}
async function issue(t: Tx, userId: string, family = randomUUID() as string) {
  const refresh = secret();
  const s = await t.session.create({
    data: { userId, family, digest: digest(refresh), expires: after(43200) },
  });
  const access = await new SignJWT({ sid: s.id })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuer(issuer)
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(key);
  return { access, refresh };
}
export async function rotate(token: string) {
  const result = await atomic(async (t) => {
    const s = await t.session.findUnique({
      where: { digest: digest(token) },
      include: { user: true },
    });
    requireThat(
      s && s.expires > new Date() && s.user.active,
      "INVALID_SESSION",
      401,
    );
    if (s.revoked) {
      await t.session.updateMany({
        where: { family: s.family },
        data: { revoked: true },
      });
      return null;
    }
    await t.session.update({ where: { id: s.id }, data: { revoked: true } });
    return issue(t, s.userId, s.family);
  });
  requireThat(result, "SESSION_REUSED", 401);
  return result;
}
export async function actor(header?: string, permission?: string) {
  const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
  const jwt = await jwtVerify(token, key, {
    issuer,
    algorithms: ["HS256"],
  }).catch(() => null);
  requireThat(jwt && typeof jwt.payload.sid === "string", "UNAUTHORIZED", 401);
  const s = await db.session.findUnique({
    where: { id: jwt.payload.sid },
    include: { user: { include: { role: true } } },
  });
  requireThat(
    s &&
      !s.revoked &&
      s.user.active &&
      s.expires > new Date() &&
      s.userId === jwt.payload.sub,
    "UNAUTHORIZED",
    401,
  );
  const grants = s.user.role?.permissions;
  if (permission)
    requireThat(
      s.user.staff &&
        Array.isArray(grants) &&
        (grants.includes("*") || grants.includes(permission)),
      "FORBIDDEN",
      403,
    );
  return s.userId;
}
export async function member(
  t: Tx,
  userId: string,
  businessId: string,
  owner = false,
) {
  const m = await t.member.findUnique({
    where: { userId_businessId: { userId, businessId } },
    include: { business: true },
  });
  requireThat(m && (!owner || m.owner), "FORBIDDEN", 403);
  return m.business;
}
export async function challenge(target: string, purpose: string) {
  await limit("otp" + target, 3, 900);
  const nonce = secret();

  await atomic(async (t) => {
    await t.challenge.updateMany({
      where: { target, purpose, used: false },
      data: { used: true },
    });
    const c = await t.challenge.create({
      data: { target, purpose, digest: digest(otp(nonce)), expires: after(5) },
    });
    // Derive delivery material from a secret and nonce so no clear OTP is persisted.
    await emit(t, "Challenge", { id: c.id, nonce });
  });
  return { accepted: true };
}
export const otp = (nonce: string) =>
  String(parseInt(digest("otp:" + nonce).slice(0, 12), 16) % 1000000).padStart(
    6,
    "0",
  );
export async function consume(target: string, purpose: string, code: string) {
  const valid = await atomic(async (t) => {
    const c = await t.challenge.findFirst({
      where: {
        target,
        purpose,
        used: false,
        expires: { gt: new Date() },
        attempts: { lt: 5 },
      },
    });
    if (!c) return false;
    const ok = equal(c.digest, digest(code));
    await t.challenge.update({
      where: { id: c.id },
      data: { used: ok, attempts: { increment: 1 } },
    });
    return ok;
  });
  requireThat(valid, "INVALID_CODE", 401);
}
const dummy = passwordHash(secret());
export async function login(input: {
  identifier: string;
  password: string;
  code?: string;
}) {
  const { identifier, password, code } = input;
  await limit("login" + identifier, 10, 900);
  const u = await db.user.findFirst({
    where: { OR: [{ email: identifier }, { mobile: identifier }] },
  });
  const ok = await verify(u?.password ?? (await dummy), password);
  requireThat(u?.active && ok, "INVALID_CREDENTIALS", 401);
  if (u.staff) await consume(u.email, "staff", code ?? "");
  return atomic(async (t) => {
    const now = new Date();
    await t.user.update({
      where: { id: u.id, active: true, staff: u.staff, password: u.password },
      data: { lastLogin: now, firstLogin: u.firstLogin ?? now },
    });
    return issue(t, u.id);
  });
}
