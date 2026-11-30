import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import NepaliDate from "nepali-date-converter";
import "./style.css";
const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000";
const nowBS = () => {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .formatToParts(new Date())
    .reduce((a, x) => ((a[x.type] = x.value), a), {});
  return NepaliDate.fromAD(
    new Date(p.year + "-" + p.month + "-" + p.day + "T12:00:00Z"),
  ).format("YYYY/MM/DD");
};
const monthNames = [
  "Baisakh",
  "Jestha",
  "Asar",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
];
function App() {
  const [token, setToken] = useState(localStorage.getItem("token") || ""),
    [user, setUser] = useState(null),
    [entries, setEntries] = useState([]),
    [summary, setSummary] = useState({}),
    [page, setPage] = useState("Home"),
    [kind, setKind] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const api = async (path, opt) => {
    const res = await fetch(API + path, {
      ...opt,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(opt?.headers || {}),
      },
    });
    const d = await res.json();
    if (!res.ok) throw Error(d.error || "Something went wrong");
    return d;
  };
  const refresh = async () => {
    if (!token) return;
    try {
      const d = await Promise.all([
        api("/api/profile"),
        api("/api/transactions"),
        api("/api/dashboard/summary"),
      ]);
      setUser(d[0]);
      setEntries(d[1]);
      setSummary(d[2]);
    } catch {
      setToken("");
      localStorage.removeItem("token");
    }
  };
  useEffect(() => {
    refresh();
  }, [token]);
  const authSubmit = async (e, mode) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const d = await api("/api/auth/" + mode, {
        method: "POST",
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      localStorage.setItem("token", d.token);
      setToken(d.token);
    } catch (x) {
      setError(x.message);
    } finally {
      setBusy(false);
    }
  };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const date = new NepaliDate(data.bsDate),
        ad = date.getAD(),
        time = data.time || "12:00",
        stamp = new Date(
          Date.UTC(
            ad.year,
            ad.month,
            ad.date,
            Number(time.slice(0, 2)) - 5,
            Number(time.slice(3, 5)) - 45,
          ),
        ).toISOString();
      data.occurredAt = stamp;
      data.bsDate = date.format("YYYY/MM/DD");
      if (data.kind === "Meal") {
        data.quantity = Number(data.quantity);
        data.mealPeriod = data.mealPeriod.toUpperCase();
        data.foodType = data.foodType === "Veg" ? "VEG" : "NON_VEG";
        await api("/api/transactions/meal", {
          method: "POST",
          body: JSON.stringify(data),
        });
      } else if (data.kind === "Snack") {
        data.amount = Number(data.amount);
        await api("/api/transactions/snack", {
          method: "POST",
          body: JSON.stringify(data),
        });
      } else {
        data.amount = Number(data.amount);
        data.coveredBsYear = Number(data.coveredBsYear);
        data.coveredBsMonth = Number(data.coveredBsMonth);
        await api("/api/transactions/advance", {
          method: "POST",
          body: JSON.stringify(data),
        });
      }
      setKind("");
      await refresh();
    } catch (x) {
      setError(x.message);
    } finally {
      setBusy(false);
    }
  };
  if (!token) return <Auth submit={authSubmit} error={error} busy={busy} />;
  const remove = async (id) => {
    if (!confirm("Delete this entry?")) return;
    await api("/api/transactions/" + id, { method: "DELETE" });
    refresh();
  };
  return (
    <div className="app">
      <header>
        <a className="logo">
          MessMate<span>✳</span>
        </a>
        <nav>
          {["Home", "History", "Monthly"].map((x) => (
            <button
              className={page === x ? "selected" : ""}
              onClick={() => setPage(x)}
            >
              {x}
            </button>
          ))}
        </nav>
        <button
          className="avatar"
          onClick={() => setPage(page === "Profile" ? "Home" : "Profile")}
        >
          {user?.name?.[0] || "U"}
        </button>
      </header>
      <main>
        <div className="intro">
          <div>
            <small>YOUR MESS, IN BALANCE</small>
            <h1>
              {page === "Home" ? "Namaste, " + (user?.name || "friend") : page}
            </h1>
          </div>
          <span>All dates use Bikram Sambat</span>
        </div>
        {page === "Home" && (
          <>
            <section className="hero">
              <small>AVAILABLE BALANCE</small>
              <strong>
                Rs. {Number(summary.balance || 0).toLocaleString("en-IN")}
              </strong>
              <span>Across your recorded activity</span>
            </section>
            <div className="stats">
              <article>
                <small>Total spending</small>
                <b>Rs. {summary.monthlySpend || 0}</b>
              </article>
              <article>
                <small>Meals logged</small>
                <b>{summary.mealCount || 0}</b>
              </article>
            </div>
            <div className="actions">
              <button onClick={() => setKind("Meal")}>＋ Add meal</button>
              <button className="pale" onClick={() => setKind("Snack")}>
                ＋ Add snack
              </button>
              <button className="pale" onClick={() => setKind("Advance")}>
                ＋ Add advance
              </button>
            </div>
            <h2>Recent activity</h2>
            <Entries items={entries.slice(0, 8)} remove={remove} />
          </>
        )}
        {page === "History" && <Entries items={entries} remove={remove} />}
        {page === "Monthly" && <Monthly api={api} />}
        {page === "Profile" && (
          <section className="panel">
            <h2>{user?.name}</h2>
            <p>{user?.email}</p>
            <p className="soft">Current balance: Rs. {summary.balance || 0}</p>
            <button
              onClick={() => {
                localStorage.removeItem("token");
                setToken("");
              }}
            >
              Log out
            </button>
          </section>
        )}
      </main>
      <footer>
        Simple records for everyday mess life <span>✳</span>
      </footer>
      {kind && (
        <TransactionForm
          kind={kind}
          close={() => setKind("")}
          save={save}
          error={error}
          busy={busy}
        />
      )}
    </div>
  );
}
function Auth({ submit, error, busy }) {
  const [mode, setMode] = useState("login");
  return (
    <main className="auth">
      <section className="panel">
        <a className="logo">
          MessMate<span>✳</span>
        </a>
        <small>YOUR MESS, IN BALANCE</small>
        <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="soft">Meals, snacks and your advance in one place.</p>
        <form onSubmit={(e) => submit(e, mode)}>
          {mode === "register" && (
            <label>
              Name
              <input name="name" required />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" required />
          </label>
          <label>
            Password
            <input name="password" type="password" minLength="8" required />
          </label>
          <button disabled={busy}>
            {busy
              ? "Please wait…"
              : mode === "login"
                ? "Log in"
                : "Create account"}
          </button>
          {error && <p className="error">{error}</p>}
        </form>
        <button
          className="textbutton"
          onClick={() => setMode(mode === "login" ? "register" : "login")}
        >
          {mode === "login" ? "Create an account" : "I have an account"}
        </button>
      </section>
    </main>
  );
}
function TransactionForm({ kind, close, save, error, busy }) {
  const [date, setDate] = useState(nowBS()),
    [time, setTime] = useState(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Kathmandu",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date()),
    );
  let nd;
  try {
    nd = new NepaliDate(date);
  } catch {}
  const shift = (n) => {
    try {
      const d = new NepaliDate(date);
      d.setMonth(d.getMonth() + n);
      setDate(d.format("YYYY/MM/DD"));
    } catch {}
  };
  return (
    <div className="shade" onClick={close}>
      <section className="panel modal" onClick={(e) => e.stopPropagation()}>
        <button className="x" onClick={close}>
          ×
        </button>
        <small>NEW TRANSACTION</small>
        <h2>Add {kind.toLowerCase()}</h2>
        <form onSubmit={save}>
          <input type="hidden" name="kind" value={kind} />
          <div className="datehead">
            <b>
              {nd
                ? monthNames[nd.getMonth()] + " " + nd.getYear()
                : "Choose a BS date"}
            </b>
            <span>
              <button type="button" className="step" onClick={() => shift(-1)}>
                ‹
              </button>
              <button type="button" className="step" onClick={() => shift(1)}>
                ›
              </button>
            </span>
          </div>
          <label>
            Date (BS)
            <input
              name="bsDate"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              pattern="20[0-9]{2}/(0[1-9]|1[0-2])/(0[1-9]|[12][0-9]|3[01])"
              required
            />
          </label>
          <div className="weekday">
            {nd
              ? new NepaliDate(date).format("dddd") + " · selected Nepali date"
              : ""}
          </div>
          <label>
            Time (Nepal)
            <input
              name="time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              required
            />
          </label>
          {kind === "Meal" ? (
            <>
              <label>
                Meal
                <select name="mealPeriod">
                  <option>Lunch</option>
                  <option>Dinner</option>
                </select>
              </label>
              <label>
                Food
                <select name="foodType">
                  <option>Veg</option>
                  <option>Non-veg</option>
                </select>
              </label>
              <label>
                Plates
                <input
                  type="number"
                  name="quantity"
                  min="1"
                  defaultValue="1"
                  required
                />
              </label>
            </>
          ) : kind === "Snack" ? (
            <>
              <label>
                Description
                <input name="description" placeholder="Tea, momo…" />
              </label>
              <label>
                Amount (Rs.)
                <input
                  name="amount"
                  type="number"
                  min=".01"
                  step=".01"
                  required
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Amount (Rs.)
                <input
                  name="amount"
                  type="number"
                  min=".01"
                  step=".01"
                  required
                />
              </label>
              <div className="cols">
                <label>
                  Covered BS year
                  <input name="coveredBsYear" required placeholder="2083" />
                </label>
                <label>
                  BS month
                  <input
                    name="coveredBsMonth"
                    type="number"
                    min="1"
                    max="12"
                    required
                    placeholder="9"
                  />
                </label>
              </div>
            </>
          )}
          <label>
            Note (optional)
            <input name="note" maxLength="300" />
          </label>
          <button disabled={busy}>{busy ? "Saving…" : "Save entry"}</button>
          {error && <p className="error">{error}</p>}
        </form>
      </section>
    </div>
  );
}
function Entries({ items, remove }) {
  if (!items?.length)
    return <div className="empty">Nothing here yet. Add your first entry.</div>;
  return (
    <div className="entries">
      {items.map((x) => (
        <article key={x._id}>
          <span className="mark">
            {x.type === "MEAL" ? "◒" : x.type === "SNACK" ? "✳" : "＋"}
          </span>
          <div className="detail">
            <b>
              {x.type === "MEAL"
                ? x.mealPeriod +
                  " · " +
                  x.foodType.replace("_", " ") +
                  " × " +
                  x.quantity
                : x.type === "SNACK"
                  ? x.description || "Snack"
                  : "Advance payment"}
            </b>
            <small>
              {x.bsDate} · {x.type}
            </small>
          </div>
          <strong className={x.type === "ADVANCE" ? "green" : ""}>
            {x.type === "ADVANCE" ? "+" : "−"}Rs. {x.amount}
          </strong>
          {remove && (
            <button className="del" onClick={() => remove(x._id)}>
              ×
            </button>
          )}
        </article>
      ))}
    </div>
  );
}
function Monthly({ api }) {
  const [data, setData] = useState([]);
  useEffect(() => {
    api("/api/monthly-accounts")
      .then(setData)
      .catch(() => {});
  }, []);
  return (
    <div className="entries">
      {data.map((x) => (
        <article key={x.bsYear + "-" + x.bsMonth}>
          <span className="mark">◷</span>
          <div className="detail">
            <b>
              BS {x.bsYear}/{String(x.bsMonth).padStart(2, "0")}
            </b>
            <small>
              {x.status} · Advance Rs. {x.advance} · Expenses Rs. {x.expenses}
            </small>
          </div>
          <strong>Rs. {x.balance}</strong>
        </article>
      ))}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
