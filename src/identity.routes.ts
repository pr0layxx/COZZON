import { z } from "zod";
import { route, id, mobile, code, str, pin } from "./http.js";
import {
  login,
  register,
  rotate,
  member,
  consume,
  challenge,
  passwordHash,
} from "./auth.js";
import { db, atomic, requireThat, rules, emit } from "./core.js";
import { policy } from "./config.js";
const email = z.email().max(180).toLowerCase();
const password = z.string().min(12).max(128);
route(
  "post",
  "/auth/register",
  "public",
  { email, password, name: str },
  register,
);
route(
  "post",
  "/auth/login",
  "public",
  { identifier: z.union([email, mobile]), password, code: code.optional() },
  login,
);
route(
  "post",
  "/auth/refresh",
  "public",
  { refresh: z.string().length(64) },
  (x) => rotate(x.refresh),
);
route(
  "post",
  "/auth/challenge",
  "public",
  {
    target: z.union([email, mobile]),
    purpose: z.enum(["verify", "staff", "booking", "reset"]),
  },
  (x) => challenge(x.target, x.purpose),
);
route("post", "/auth/reset", "public", { email, code, password }, async (x) => {
  await consume(x.email, "reset", x.code);
  const password = await passwordHash(x.password);
  return atomic(async (t) => {
    const u = await t.user.update({
      where: { email: x.email, staff: false },
      data: { password },
      select: { id: true },
    });
    return t.session.updateMany({
      where: { userId: u.id },
      data: { revoked: true },
    });
  });
});
route(
  "post",
  "/auth/verify",
  "user",
  { code, mobile: mobile.optional() },
  async (x, userId) => {
    const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
    await consume(x.mobile ?? u.email, "verify", x.code);
    return db.user.update({
      where: { id: userId },
      data: x.mobile ? { mobile: x.mobile } : { verified: true },
      select: { id: true, verified: true, mobile: true },
    });
  },
);
route("get", "/sessions", "user", {}, (_, userId) =>
  db.session.findMany({
    where: { userId, revoked: false, expires: { gt: new Date() } },
    select: { id: true, createdAt: true, expires: true },
    take: 50,
  }),
);
route(
  "post",
  "/auth/logout",
  "user",
  { sessionId: id.optional() },
  (x, userId) =>
    db.session.updateMany({
      where: { userId, id: x.sessionId },
      data: { revoked: true },
    }),
);
route("get", "/me", "user", {}, (_, id) =>
  db.user.findUniqueOrThrow({
    where: { id },
    select: {
      id: true,
      staff: true,
      role: { select: { permissions: true } },
      name: true,
      email: true,
      mobile: true,
      verified: true,
      MemberuserRows: {
        include: {
          business: { select: { id: true, name: true, approved: true } },
        },
      },
    },
  }),
);
route(
  "post",
  "/businesses",
  "user",
  {
    name: str,
    gstin: z
      .string()
      .regex(/^[0-9A-Z]{15}$/)
      .optional(),
  },
  (x, userId) =>
    atomic(async (t) => {
      const b = await t.business.create({
        data: {
          ...x,
          approved: !(await rules(t)).approval,
          MemberbusinessRows: { create: { userId, owner: true } },
        },
      });
      await emit(t, "BusinessCreated", { userId, businessId: b.id });
      return b;
    }),
);
route("post", "/members", "user", { businessId: id, email }, (x, user) =>
  atomic(async (t) => {
    await member(t, user, x.businessId, true);
    const u = await t.user.findUniqueOrThrow({
      where: { email: x.email, verified: true, staff: false },
    });
    return t.member.create({
      data: { businessId: x.businessId, userId: u.id },
    });
  }),
);
route(
  "post",
  "/addresses",
  "user",
  {
    businessId: id,
    street: str,
    city: str,
    state: z.string().regex(/^\d{2}$/),
    pin,
  },
  (x, u) =>
    atomic(async (t) => {
      await member(t, u, x.businessId);
      return t.address.create({ data: x });
    }),
);
route(
  "post",
  "/admin/business",
  "customers",
  { businessId: id, approved: z.boolean(), segment: str.optional() },
  ({ businessId, ...data }) =>
    db.business.update({ where: { id: businessId }, data }),
);
route("post", "/admin/policy", "settings", policy.shape, async (x) => {
  const value = policy.parse(x);
  return db.setting.upsert({
    where: { key: "policy" },
    create: { key: "policy", value },
    update: { value },
  });
});
route(
  "post",
  "/admin/roles",
  "*",
  { name: str, permissions: z.array(str).max(50) },
  (x) => db.role.create({ data: x }),
);
route(
  "post",
  "/admin/users",
  "*",
  { userId: id, active: z.boolean(), roleId: id.optional() },
  async (x, user) => {
    requireThat(user !== x.userId, "SELF_MODIFICATION");
    return atomic(async (t) => {
      await t.session.updateMany({
        where: { userId: x.userId },
        data: { revoked: true },
      });
      return t.user.update({
        where: { id: x.userId },
        data: {
          active: x.active,
          ...(x.roleId ? { roleId: x.roleId, staff: true } : {}),
        },
        select: { id: true, active: true },
      });
    });
  },
);
import { verify } from "argon2";
route(
  "post",
  "/auth/password",
  "user",
  { current: z.string().max(128), password },
  async (x, userId) => {
    const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
    requireThat(
      await verify(u.password, x.current),
      "INVALID_CREDENTIALS",
      401,
    );
    const hash = await passwordHash(x.password);
    return atomic(async (t) => {
      await t.user.update({
        where: { id: userId, password: u.password },
        data: { password: hash },
      });
      return t.session.updateMany({
        where: { userId },
        data: { revoked: true },
      });
    });
  },
);
