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
          {["Home", "History", "Monthly", "Living"].map((x) => (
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
        {page === "Living" && <Living api={api} />}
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

const billNames = {
  RENT: "Room rent",
  ELECTRICITY: "Electricity",
  INTERNET: "Internet",
  WATER: "Water",
  DRINKING_WATER: "Drinking water",
};
const pad2 = (n) => String(n).padStart(2, "0");
const bsMillis = (date) => {
  const ad = new NepaliDate(date).getAD();
  return Date.UTC(ad.year, ad.month, ad.date);
};
function bsMonthMeta(year, month) {
  const first = new NepaliDate(year + "/" + pad2(month) + "/01");
  const next = new NepaliDate(year + "/" + pad2(month) + "/01");
  next.setMonth(next.getMonth() + 1);
  const firstAd = first.getAD(), nextAd = next.getAD();
  const firstStamp = Date.UTC(firstAd.year, firstAd.month, firstAd.date);
  const nextStamp = Date.UTC(nextAd.year, nextAd.month, nextAd.date);
  return {
    weekday: new Date(firstStamp).getUTCDay(),
    days: Math.round((nextStamp - firstStamp) / 86400000),
  };
}
function Living({ api }) {
  const today = nowBS();
  const [moveIn, setMoveIn] = useState("");
  const [moveInInput, setMoveInInput] = useState(today);
  const [roomAdvance, setRoomAdvance] = useState(0);
  const [advanceInput, setAdvanceInput] = useState(0);
  const [bills, setBills] = useState([]);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(today);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState("RENT");
  const [units, setUnits] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [dueDate, setDueDate] = useState(today);
  const [note, setNote] = useState("");

  const load = async () => {
    try {
      const data = await api("/api/living");
      setMoveIn(data.moveInBsDate || "");
      setMoveInInput(data.moveInBsDate || today);
      setRoomAdvance(Number(data.roomAdvance || 0));
      setAdvanceInput(Number(data.roomAdvance || 0));
      setBills(data.bills || []);
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    load();
  }, []);

  const [year, monthNumber] = month.split("/").map(Number);
  const meta = bsMonthMeta(year, monthNumber);
  const monthBills = bills.filter((b) => b.dueDateBs?.startsWith(month + "/"));
  const total = monthBills.reduce((sum, b) => sum + b.amount, 0);
  const paidTotal = monthBills
    .filter((b) => b.paid)
    .reduce((sum, b) => sum + b.amount, 0);
  const remaining = total - paidTotal;
  const displayBills = selectedDate
    ? monthBills.filter((b) => b.dueDateBs === selectedDate)
    : monthBills;
  const livingDays = moveIn
    ? Math.max(0, Math.floor((bsMillis(today) - bsMillis(moveIn)) / 86400000) + 1)
    : 0;
  const shiftMonth = (amount) => {
    const next = new NepaliDate(month + "/01");
    next.setMonth(next.getMonth() + amount);
    const nextMonth = next.format("YYYY/MM");
    setMonth(nextMonth);
    setSelectedDate("");
  };
  const saveMoveIn = async (event) => {
    event.preventDefault();
    setError("");
    try {
      const date = new NepaliDate(moveInInput).format("YYYY/MM/DD");
      await api("/api/living/profile", {
        method: "PUT",
        body: JSON.stringify({ moveInBsDate: date, roomAdvance: Number(advanceInput || 0) }),
      });
      setMoveIn(date);
      setMoveInInput(date);
      setRoomAdvance(Number(advanceInput || 0));
    } catch (e) {
      setError(e.message || "Enter a valid BS date.");
    }
  };
  const saveBill = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const payload = {
      category,
      dueDateBs: dueDate,
      note: String(form.get("note") || ""),
    };
    if (category === "ELECTRICITY") {
      payload.units = Number(units);
      payload.unitPrice = Number(unitPrice);
    } else {
      payload.amount = Number(form.get("amount"));
    }
    try {
      await api("/api/living/bills", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      await load();
      setShowForm(false);
      setNote("");
      setUnits("");
      setUnitPrice("");
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const togglePaid = async (bill) => {
    setError("");
    try {
      await api("/api/living/bills/" + bill._id, {
        method: "PATCH",
        body: JSON.stringify({ paid: !bill.paid }),
      });
      await load();
    } catch (e) {
      setError(e.message);
    }
  };
  const deleteBill = async (id) => {
    if (!confirm("Remove this bill?")) return;
    try {
      await api("/api/living/bills/" + id, { method: "DELETE" });
      await load();
    } catch (e) {
      setError(e.message);
    }
  };
  const electricTotal = Number(units || 0) * Number(unitPrice || 0);

  return (
    <section className="living">
      <section className="panel stay-panel">
        <div>
          <small className="living-kicker">YOUR ROOM</small>
          <h2>{moveIn ? "Living here for " + livingDays + " days" : "When did you move in?"}</h2>
          <p className="soft">
            {moveIn ? "Since " + moveIn + " (Bikram Sambat)" : "Set your move-in date to start counting your days here."}
          </p>
        </div>
        <form className="stay-form" onSubmit={saveMoveIn}>
          <label>
            Move-in date (BS)
            <input
              value={moveInInput}
              onChange={(e) => setMoveInInput(e.target.value)}
              pattern="20[0-9]{2}/(0[1-9]|1[0-2])/(0[1-9]|[12][0-9]|3[01])"
              placeholder="2083/08/14"
              required
            />
          </label>
          <label>
            Room advance paid (Rs.)
            <input
              type="number"
              min="0"
              step="0.01"
              value={advanceInput}
              onChange={(e) => setAdvanceInput(e.target.value)}
            />
          </label>
          <button type="submit">Save room details</button>
        </form>
      </section>

      <div className="stats living-stats">
        <article><small>Total this month</small><b>Rs. {total.toLocaleString("en-IN")}</b></article>
        <article><small>Paid</small><b>Rs. {paidTotal.toLocaleString("en-IN")}</b></article>
        <article><small>Still due</small><b>Rs. {remaining.toLocaleString("en-IN")}</b></article>
        <article><small>Room advance paid</small><b>Rs. {roomAdvance.toLocaleString("en-IN")}</b></article>
      </div>
      <p className="living-advance-hint">Room advance is kept separate from this month’s rent and bills.</p>

      <section className="panel calendar-panel">
        <div className="calendar-heading">
          <div>
            <small className="living-kicker">BILL CALENDAR · BS</small>
            <h2>{monthNames[monthNumber - 1]} {year}</h2>
          </div>
          <div className="calendar-controls">
            <button type="button" className="step" onClick={() => shiftMonth(-1)} aria-label="Previous month">‹</button>
            <button type="button" className="step" onClick={() => shiftMonth(1)} aria-label="Next month">›</button>
            <button type="button" onClick={() => setShowForm(true)}>＋ Add bill</button>
          </div>
        </div>
        <div className="bs-calendar">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <span className="calendar-weekday" key={day}>{day}</span>
          ))}
          {Array.from({ length: meta.weekday }, (_, i) => <span className="calendar-blank" key={"blank-" + i} />)}
          {Array.from({ length: meta.days }, (_, i) => {
            const day = i + 1;
            const date = month + "/" + pad2(day);
            const count = monthBills.filter((b) => b.dueDateBs === date).length;
            return (
              <button
                type="button"
                key={date}
                className={"calendar-day" + (date === today ? " today" : "") + (date === selectedDate ? " chosen" : "")}
                onClick={() => setSelectedDate(date)}
                aria-label={date + (count ? ", " + count + " bill" + (count === 1 ? "" : "s") + " due" : "")}
              >
                <span>{day}</span>
                {count > 0 && <i>{count}</i>}
              </button>
            );
          })}
        </div>
        <p className="calendar-hint">Tap a date to see bills due that day. The marked number shows how many bills are due.</p>
      </section>

      <section className="bills-section">
        <div className="bills-title">
          <h2>{selectedDate ? "Bills due · " + selectedDate : monthNames[monthNumber - 1] + " bills"}</h2>
          {selectedDate && <button className="textbutton clear-date" onClick={() => setSelectedDate("")}>Show whole month</button>}
        </div>
        {error && <p className="error">{error}</p>}
        {!displayBills.length ? (
          <div className="empty">No bills due on this date. Add rent or a bill to put it on your calendar.</div>
        ) : (
          <div className="entries">
            {displayBills.map((bill) => (
              <article key={bill._id}>
                <span className="mark">{bill.category === "ELECTRICITY" ? "ϟ" : bill.category === "RENT" ? "⌂" : "◷"}</span>
                <div className="detail">
                  <b>{billNames[bill.category]}</b>
                  <small>
                    Due {bill.dueDateBs}
                    {bill.category === "ELECTRICITY" ? " · " + bill.units + " units × Rs. " + bill.unitPrice : ""}
                    {bill.note ? " · " + bill.note : ""}
                  </small>
                </div>
                <strong>Rs. {bill.amount.toLocaleString("en-IN")}</strong>
                <button className={"bill-status" + (bill.paid ? " paid" : "")} onClick={() => togglePaid(bill)}>
                  {bill.paid ? "Paid" : "Mark paid"}
                </button>
                <button className="del" aria-label="Delete bill" onClick={() => deleteBill(bill._id)}>×</button>
              </article>
            ))}
          </div>
        )}
      </section>

      {showForm && (
        <div className="shade" onClick={() => setShowForm(false)}>
          <section className="panel modal" onClick={(e) => e.stopPropagation()}>
            <button className="x" onClick={() => setShowForm(false)}>×</button>
            <small className="living-kicker">ROOM & HOUSEHOLD</small>
            <h2>Add rent or bill</h2>
            <form onSubmit={saveBill}>
              <label>
                Bill type
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {Object.entries(billNames).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label>
                Due date (BS)
                <input
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  pattern="20[0-9]{2}/(0[1-9]|1[0-2])/(0[1-9]|[12][0-9]|3[01])"
                  placeholder="2083/08/14"
                  required
                />
              </label>
              {category === "ELECTRICITY" ? (
                <>
                  <div className="cols">
                    <label>Units used<input type="number" min="0.01" step="0.01" value={units} onChange={(e) => setUnits(e.target.value)} required /></label>
                    <label>Price per unit (Rs.)<input type="number" min="0.01" step="0.01" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} required /></label>
                  </div>
                  <div className="bill-estimate">Electricity total <strong>Rs. {electricTotal.toLocaleString("en-IN")}</strong></div>
                </>
              ) : (
                <label>
                  Amount (Rs.)
                  <input name="amount" type="number" min="0.01" step="0.01" required />
                </label>
              )}
              <label>
                Note (optional)
                <input name="note" maxLength="300" value={note} onChange={(e) => setNote(e.target.value)} placeholder="For example, Poush room rent" />
              </label>
              <button disabled={busy}>{busy ? "Saving…" : "Save bill"}</button>
              {error && <p className="error">{error}</p>}
            </form>
          </section>
        </div>
      )}
    </section>
  );
}

createRoot(document.getElementById("root")).render(<App />);
