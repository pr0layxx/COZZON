export interface Me {
  id: string;
  name: string;
  email: string;
  mobile: string | null;
  verified: boolean;
  staff: boolean;
  role: { permissions: string[] } | null;
  MemberuserRows: {
    owner: boolean;
    business: { id: string; name: string; approved: boolean };
  }[];
}
export function selectBusiness(id: string) {
  localStorage.setItem("cozzno.business", id);
}
export function businessId(me: Me) {
  return (
    me.MemberuserRows.find(
      (m) => m.business.id === localStorage.getItem("cozzno.business"),
    )?.business.id ??
    me.MemberuserRows[0]?.business.id ??
    ""
  );
}
export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
async function request<T>(path: string, body?: unknown): Promise<T> {
  const response = await fetch("/api/v1" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "X-Storefront": "1",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000),
  });
  const json = await response.json().catch(() => null);
  if (!response.ok || !json?.success)
    throw new ApiError(
      json?.error?.code ?? "UNAVAILABLE",
      response.status,
      json?.error?.message ?? "Service unavailable. Please try again.",
    );
  return json.data;
}
export async function api<T = unknown>(
  path: string,
  body?: unknown,
): Promise<T> {
  try {
    return await request(path, body);
  } catch (e) {
    if (!(
      e instanceof ApiError &&
      e.status === 401 &&
      e.code === "UNAUTHORIZED"
    ))
      throw e;
    const renew = async () => {
      await request("/auth/refresh", {}).catch((err) => {
        if (err.status === 401) window.dispatchEvent(new Event("signed-out"));
        throw err;
      });
      return request<T>(path, body);
    };
    return navigator.locks
      ? navigator.locks.request("cozzno-session", renew)
      : renew();
  }
}
export async function signIn(
  identifier: string,
  password: string,
  code?: string,
) {
  await api("/auth/login", { identifier, password, ...(code ? { code } : {}) });
}
