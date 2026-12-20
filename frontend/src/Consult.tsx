import { useEffect, useState } from "react";
import { ArrowRight, Clock3, Phone, CalendarDays } from "lucide-react";
import { api } from "./api";
import { read } from "./catalog";
function nextDays(zone: string) {
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: zone });
  return Array.from({ length: 30 }, (_, i) =>
    new Date(Date.parse(today) + i * 86400000).toISOString().slice(0, 10),
  );
}
export default function Consult() {
  const manage = location.hash === "#manage";
  const [policy, setPolicy] = useState({ zone: "Asia/Kolkata", duration: 15 });
  const days = nextDays(policy.zone);
  const [day, setDay] = useState(days[1]);
  const [slots, load] = useState<string[]>();
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [token, save] = useState(read("cz.booking", ""));
  const [code, update] = useState("");
  const [sent, send] = useState(false);
  const [slot, select] = useState("");
  const [error, warn] = useState("");
  const [done, finish] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, cancel] = useState(false);
  useEffect(() => {
    api<typeof policy>("/consultation-policy")
      .then(setPolicy)
      .catch((e) => warn(e.message));
  }, []);
  useEffect(() => {
    let active = true;
    load(undefined);
    select("");
    api<string[]>("/slots?day=" + day)
      .then((ss) => {
        if (active) load(ss);
      })
      .catch((e) => warn(e.message));
    return () => {
      active = false;
    };
  }, [day]);
  const format = (s: string) =>
    new Date(s).toLocaleTimeString("en-IN", {
      timeZone: policy.zone,
      hour: "numeric",
      minute: "2-digit",
    });
  async function submit(remove = false) {
    warn("");
    setBusy(true);
    try {
      const number = "+91" + mobile;
      if (!manage && !sent) {
        await api("/auth/challenge", { purpose: "booking", target: number });
        send(true);
        return;
      }
      const res = manage
        ? await api<{ token?: string }>("/appointments/manage", {
            token,
            ...(remove ? {} : { start: slot }),
          })
        : await api<{ token: string }>("/appointments", {
            name,
            mobile: number,
            code,
            start: slot,
            source: "Storefront",
            productId:
              new URLSearchParams(location.search).get("product") || undefined,
          });
      if (remove) {
        localStorage.removeItem("cz.booking");
        finish("Booking cancelled");
        return;
      }
      if (res.token) {
        save(res.token);
        localStorage.setItem("cz.booking", JSON.stringify(res.token));
      }
      finish(manage ? "Consultation rescheduled" : "Consultation booked");
    } catch (e) {
      warn((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="wrap subpage consult">
      <div>
        <div className="eyebrow">Cozzno consultations</div>
        <h1>{manage ? "Manage booking" : "Talk to our team"}</h1>
        <p>
          Get help choosing fabrics, quantities and white-label options for your
          collection.
        </p>
        <p>
          <Clock3 size={19} />
          {policy.duration} minutes · Free
        </p>
        <p>
          <Phone size={19} />
          Telephone consultation
        </p>
        <p>
          <CalendarDays size={19} />
          {policy.zone.replace("_", " ")} time
        </p>
        <a
          className="text-link"
          href={manage ? "/consultation" : "/consultation#manage"}
          onClick={() => setTimeout(() => location.reload(), 0)}
        >
          {manage ? "Make a new booking" : "Manage an existing booking"}{" "}
          <ArrowRight />
        </a>
      </div>
      {done ? (
        <div className="form-card">
          <h2>{done}</h2>
          {!done.includes("cancelled") && (
            <>
              <p>
                {day} · {format(slot)}
              </p>
              <p>Keep this private booking code to reschedule or cancel.</p>
              <code>{token}</code>
            </>
          )}
          <a className="btn" href="/">
            Back to home
          </a>
        </div>
      ) : (
        <form
          className="form-card"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {manage ? (
            <label>
              Private booking code
              <input
                required
                value={token}
                onChange={(e) => save(e.target.value.trim())}
                minLength={64}
                maxLength={64}
              />
            </label>
          ) : (
            <>
              <label>
                Your name
                <input
                  required
                  maxLength={150}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </label>
              <label>
                Mobile number (+91)
                <input
                  required
                  pattern="[0-9]{10}"
                  inputMode="numeric"
                  placeholder="10-digit number"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value);
                    send(false);
                  }}
                />
              </label>
            </>
          )}
          <label>
            Consultation date
            <select value={day} onChange={(e) => setDay(e.target.value)}>
              {days.map((d) => (
                <option key={d} value={d}>
                  {new Date(d).toLocaleDateString("en-IN", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    timeZone: "UTC",
                  })}
                </option>
              ))}
            </select>
          </label>
          <span>Available times</span>
          <div className="tabs">
            {!slots
              ? "Loading…"
              : !slots.length
                ? "No slots available. Select another date."
                : slots.map((s) => (
                    <button
                      type="button"
                      aria-pressed={s === slot}
                      key={s}
                      onClick={() => select(s)}
                    >
                      {format(s)}
                    </button>
                  ))}
          </div>
          {sent && (
            <>
              <label>
                Six-digit verification code
                <input
                  autoComplete="one-time-code"
                  required
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={code}
                  inputMode="numeric"
                  onChange={(e) => update(e.target.value)}
                />
              </label>
              <button
                className="text-link"
                type="button"
                onClick={() => {
                  send(false);
                  update("");
                }}
              >
                Request another code
              </button>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button className="btn" disabled={!slot || busy}>
            {busy
              ? "Please wait…"
              : manage
                ? "Reschedule"
                : sent
                  ? "Confirm booking"
                  : "Send verification code"}
          </button>
          {manage && (
            <button
              type="button"
              disabled={!token || busy}
              onClick={() => (confirming ? submit(true) : cancel(true))}
            >
              {confirming ? "Confirm cancellation" : "Cancel booking"}
            </button>
          )}
        </form>
      )}
    </section>
  );
}
export function Info({ white }: { white: boolean }) {
  const steps = white
    ? [
        [
          "Labels & hang tags",
          "Add your own neck label or a hang tag to a blank garment.",
        ],
        [
          "Print & embroidery",
          "Discuss logo size, placement and artwork with our team.",
        ],
        [
          "Packaging",
          "Request custom packaging specifications and lead times.",
        ],
      ]
    : [
        [
          "Select a style",
          "Choose the fabric, weight and fit that match your collection.",
        ],
        [
          "Build a size run",
          "Mix eligible sizes and colours to meet the minimum shown for each style.",
        ],
        [
          "Review & order",
          "Sign in, add your business, then check volume pricing and taxes before reserving stock.",
        ],
      ];
  return (
    <section className="wrap subpage consult">
      <div>
        <div className="eyebrow">Cozzno wholesale</div>
        <h1>{white ? "White label" : "How it works"}</h1>
        <p>
          {white
            ? "Personalise your collection. Our team confirms minimums, setup costs and production times before work begins."
            : "Order directly for your business or discuss custom requirements with a specialist."}
        </p>
        {steps.map(([title, desc], i) => (
          <div className="info-line" key={title}>
            <b>
              0{i + 1} &nbsp; {title}
            </b>
            <p>{desc}</p>
          </div>
        ))}
        <div className="hero-actions">
          <a className="btn" href={white ? "/account#quotes" : "/shop"}>
            {white ? "Request a quote" : "Shop collection"}{" "}
            <ArrowRight size={18} />
          </a>
          <a href="/consultation" className="text-link">
            Free consultation
          </a>
        </div>
      </div>
      <img
        src={white ? "/label-sm.webp" : "/hero-sm.webp"}
        alt={white ? "Unbranded tags and labels" : "Wholesale clothing"}
      />
    </section>
  );
}
