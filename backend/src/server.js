import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
const app = express();
app.use(cors({ origin: process.env.CLIENT_URL?.split(",") ?? true }));
app.use(express.json({ limit: "32kb" }));
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true },
);
const txSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    type: { type: String, enum: ["ADVANCE", "MEAL", "SNACK"], required: true },
    amount: { type: Number, min: 0.01, required: true },
    occurredAt: { type: Date, required: true },
    bsDate: { type: String, required: true },
    coveredBsYear: Number,
    coveredBsMonth: Number,
    mealPeriod: String,
    foodType: String,
    quantity: Number,
    unitPrice: Number,
    description: String,
    note: String,
  },
  { timestamps: true },
);
txSchema.index({ userId: 1, occurredAt: -1 });
const accountSchema = new mongoose.Schema(
  {
    userId: mongoose.Schema.Types.ObjectId,
    bsYear: Number,
    bsMonth: Number,
    expectedAmount: Number,
    manualStatus: String,
    clearedAt: Date,
    clearedNote: String,
  },
  { timestamps: true },
);
accountSchema.index({ userId: 1, bsYear: 1, bsMonth: 1 }, { unique: true });
const residenceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true, index: true },
    moveInBsDate: { type: String, required: true },
    roomAdvance: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true },
);
const livingBillSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    category: {
      type: String,
      enum: ["RENT", "ELECTRICITY", "INTERNET", "WATER", "DRINKING_WATER"],
      required: true,
    },
    dueDateBs: { type: String, required: true },
    amount: { type: Number, min: 0.01, required: true },
    units: { type: Number, min: 0 },
    unitPrice: { type: Number, min: 0 },
    paid: { type: Boolean, default: false },
    note: { type: String, maxlength: 300 },
  },
  { timestamps: true },
);
livingBillSchema.index({ userId: 1, dueDateBs: 1 });
const User = mongoose.model("User", userSchema),
  Transaction = mongoose.model("Transaction", txSchema),
  MonthlyAccount = mongoose.model("MonthlyAccount", accountSchema),
  Residence = mongoose.model("Residence", residenceSchema),
  LivingBill = mongoose.model("LivingBill", livingBillSchema);
const auth = (q, r, n) => {
  try {
    q.user = jwt.verify(
      (q.headers.authorization || "").replace(/^Bearer /, ""),
      process.env.JWT_SECRET,
    );
    n();
  } catch {
    r.status(401).json({ error: "Please log in." });
  }
};
const bsParts = (s) => {
  const m = /^(20\d{2})\/(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])$/.exec(s || "");
  if (!m) throw Error("Use a BS date in YYYY/MM/DD format.");
  return { year: +m[1], month: +m[2] };
};
const makeToken = (u) =>
  jwt.sign({ id: u._id.toString() }, process.env.JWT_SECRET, {
    expiresIn: "14d",
  });
app.get("/health", (_q, r) => r.json({ ok: true, service: "MessMate API" }));
app.post("/api/auth/register", async (q, r) => {
  try {
    const { name, email, password } = q.body;
    if (
      !name?.trim() ||
      !/^\S+@\S+\.\S+$/.test(email || "") ||
      (password || "").length < 8
    )
      return r
        .status(400)
        .json({
          error:
            "Enter a name, valid email, and password of at least 8 characters.",
        });
    const u = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
    });
    r.status(201).json({
      token: makeToken(u),
      user: { id: u.id, name: u.name, email: u.email },
    });
  } catch (e) {
    r.status(e.code === 11000 ? 409 : 400).json({
      error:
        e.code === 11000
          ? "Email already registered."
          : "Could not create account.",
    });
  }
});
app.post("/api/auth/login", async (q, r) => {
  const u = await User.findOne({
    email: String(q.body.email || "").toLowerCase(),
  });
  if (!u || !(await bcrypt.compare(q.body.password || "", u.passwordHash)))
    return r.status(401).json({ error: "Email or password is incorrect." });
  r.json({
    token: makeToken(u),
    user: { id: u.id, name: u.name, email: u.email },
  });
});
app.get("/api/auth/me", auth, async (q, r) =>
  r.json(await User.findById(q.user.id).select("name email createdAt")),
);
app.get("/api/profile", auth, async (q, r) =>
  r.json(await User.findById(q.user.id).select("name email createdAt")),
);
app.patch("/api/profile", auth, async (q, r) => {
  const u = {};
  if (q.body.name?.trim()) u.name = q.body.name.trim().slice(0, 80);
  if (q.body.password) {
    if (q.body.password.length < 8)
      return r
        .status(400)
        .json({ error: "Password must be at least 8 characters." });
    u.passwordHash = await bcrypt.hash(q.body.password, 12);
  }
  r.json(
    await User.findByIdAndUpdate(q.user.id, u, { new: true }).select(
      "name email createdAt",
    ),
  );
});
app.get("/api/transactions", auth, async (q, r) => {
  const f = { userId: q.user.id };
  if (q.query.type) f.type = q.query.type;
  r.json(await Transaction.find(f).sort({ occurredAt: -1 }).limit(500));
});
app.post("/api/transactions/:kind", auth, async (q, r) => {
  try {
    const { bsDate, occurredAt, note } = q.body,
      parts = bsParts(bsDate),
      base = {
        userId: q.user.id,
        bsDate,
        occurredAt: new Date(occurredAt),
        note: String(note || "").slice(0, 300),
      };
    if (isNaN(+base.occurredAt))
      return r.status(400).json({ error: "Enter a valid date and time." });
    let tx;
    if (q.params.kind === "meal") {
      const { mealPeriod, foodType, quantity } = q.body;
      if (
        !["LUNCH", "DINNER"].includes(mealPeriod) ||
        !["VEG", "NON_VEG"].includes(foodType) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 30
      )
        return r
          .status(400)
          .json({ error: "Check meal details and quantity." });
      const unitPrice = foodType === "VEG" ? 80 : 100;
      tx = await Transaction.create({
        ...base,
        type: "MEAL",
        ...parts,
        amount: quantity * unitPrice,
        mealPeriod,
        foodType,
        quantity,
        unitPrice,
      });
    } else if (q.params.kind === "snack") {
      const amount = Number(q.body.amount);
      if (!Number.isFinite(amount) || amount <= 0)
        return r
          .status(400)
          .json({ error: "Amount must be greater than zero." });
      tx = await Transaction.create({
        ...base,
        type: "SNACK",
        ...parts,
        amount,
        description: String(q.body.description || "").slice(0, 100),
      });
    } else if (q.params.kind === "advance") {
      const amount = Number(q.body.amount),
        coveredBsYear = Number(q.body.coveredBsYear),
        coveredBsMonth = Number(q.body.coveredBsMonth);
      if (
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !Number.isInteger(coveredBsYear) ||
        coveredBsYear < 2000 ||
        !Number.isInteger(coveredBsMonth) ||
        coveredBsMonth < 1 ||
        coveredBsMonth > 12
      )
        return r
          .status(400)
          .json({ error: "Enter amount and valid covered BS month." });
      tx = await Transaction.create({
        ...base,
        type: "ADVANCE",
        amount,
        coveredBsYear,
        coveredBsMonth,
      });
    } else return r.status(404).json({ error: "Unknown transaction type." });
    r.status(201).json(tx);
  } catch (e) {
    r.status(400).json({ error: e.message || "Could not save entry." });
  }
});
app.delete("/api/transactions/:id", auth, async (q, r) => {
  const t = await Transaction.findOneAndDelete({
    _id: q.params.id,
    userId: q.user.id,
  });
  if (!t) return r.status(404).json({ error: "Entry not found." });
  r.json({ ok: true });
});
app.get("/api/dashboard/summary", auth, async (q, r) => {
  const t = await Transaction.find({ userId: q.user.id }),
    spent = t
      .filter((x) => x.type !== "ADVANCE")
      .reduce((s, x) => s + x.amount, 0),
    adv = t
      .filter((x) => x.type === "ADVANCE")
      .reduce((s, x) => s + x.amount, 0);
  r.json({
    balance: adv - spent,
    monthlySpend: spent,
    mealCount: t.filter((x) => x.type === "MEAL").length,
    recent: t.slice(-8).reverse(),
  });
});
app.get("/api/monthly-accounts", auth, async (q, r) => {
  const [t, a] = await Promise.all([
    Transaction.find({ userId: q.user.id }),
    MonthlyAccount.find({ userId: q.user.id }),
  ]);
  const keys = new Set([
    ...t.map((x) =>
      x.type === "ADVANCE" && x.coveredBsYear
        ? String(x.coveredBsYear) +
          "/" +
          String(x.coveredBsMonth).padStart(2, "0")
        : String(x.bsDate.slice(0, 4)) + "/" + String(x.bsDate.slice(5, 7)),
    ),
    ...a.map(
      (x) => String(x.bsYear) + "/" + String(x.bsMonth).padStart(2, "0"),
    ),
  ]);
  r.json(
    [...keys]
      .sort()
      .reverse()
      .map((k) => {
        const [y, m] = k.split("/").map(Number),
          list = t.filter((x) =>
            x.type === "ADVANCE"
              ? x.coveredBsYear === y && x.coveredBsMonth === m
              : x.bsDate.startsWith(k),
          ),
          ac = a.find((x) => x.bsYear === y && x.bsMonth === m),
          advance = list
            .filter((x) => x.type === "ADVANCE")
            .reduce((s, x) => s + x.amount, 0),
          expenses = list
            .filter((x) => x.type !== "ADVANCE")
            .reduce((s, x) => s + x.amount, 0);
        return {
          bsYear: y,
          bsMonth: m,
          advance,
          expenses,
          balance: advance - expenses,
          expectedAmount: ac?.expectedAmount,
          status:
            ac?.manualStatus === "CLEARED"
              ? "Cleared"
              : advance - expenses < 0
                ? "Amount due"
                : advance - expenses > 0
                  ? "Credit remaining"
                  : advance
                    ? "Advance received"
                    : "Pending",
        };
      }),
  );
});
app.patch("/api/monthly-accounts/:year/:month", auth, async (q, r) => {
  const y = Number(q.params.year),
    m = Number(q.params.month),
    v =
      q.body.expectedAmount === "" ? undefined : Number(q.body.expectedAmount);
  if (
    y < 2000 ||
    m < 1 ||
    m > 12 ||
    (v !== undefined && (!Number.isFinite(v) || v < 0))
  )
    return r.status(400).json({ error: "Invalid month or target amount." });
  r.json(
    await MonthlyAccount.findOneAndUpdate(
      { userId: q.user.id, bsYear: y, bsMonth: m },
      { expectedAmount: v },
      { upsert: true, new: true },
    ),
  );
});
app.post("/api/monthly-accounts/:year/:month/:action", auth, async (q, r) => {
  const y = Number(q.params.year),
    m = Number(q.params.month),
    clear = q.params.action === "clear";
  if (
    y < 2000 ||
    m < 1 ||
    m > 12 ||
    !["clear", "reopen"].includes(q.params.action)
  )
    return r.status(400).json({ error: "Invalid month action." });
  r.json(
    await MonthlyAccount.findOneAndUpdate(
      { userId: q.user.id, bsYear: y, bsMonth: m },
      {
        manualStatus: clear ? "CLEARED" : null,
        clearedAt: clear ? new Date() : null,
        clearedNote: String(q.body.note || "").slice(0, 300),
      },
      { upsert: true, new: true },
    ),
  );
});
app.get("/api/living", auth, async (q, r) => {
  const [residence, bills] = await Promise.all([
    Residence.findOne({ userId: q.user.id }),
    LivingBill.find({ userId: q.user.id }).sort({ dueDateBs: 1, createdAt: 1 }),
  ]);
  r.json({ moveInBsDate: residence?.moveInBsDate || "", roomAdvance: residence?.roomAdvance || 0, bills });
});
app.put("/api/living/profile", auth, async (q, r) => {
  const moveInBsDate = String(q.body.moveInBsDate || "");
  const roomAdvance = Number(q.body.roomAdvance ?? 0);
  try {
    bsParts(moveInBsDate);
  } catch {
    return r.status(400).json({ error: "Enter a valid BS move-in date (YYYY/MM/DD)." });
  }
  if (!Number.isFinite(roomAdvance) || roomAdvance < 0)
    return r.status(400).json({ error: "Room advance must be zero or greater." });
  r.json(
    await Residence.findOneAndUpdate(
      { userId: q.user.id },
      { moveInBsDate, roomAdvance },
      { upsert: true, new: true, runValidators: true },
    ),
  );
});
app.post("/api/living/bills", auth, async (q, r) => {
  const category = String(q.body.category || "");
  const dueDateBs = String(q.body.dueDateBs || "");
  const allowed = ["RENT", "ELECTRICITY", "INTERNET", "WATER", "DRINKING_WATER"];
  try {
    bsParts(dueDateBs);
  } catch {
    return r.status(400).json({ error: "Enter a valid BS due date (YYYY/MM/DD)." });
  }
  if (!allowed.includes(category))
    return r.status(400).json({ error: "Choose a valid bill type." });
  const units = Number(q.body.units);
  const unitPrice = Number(q.body.unitPrice);
  const amount =
    category === "ELECTRICITY" ? units * unitPrice : Number(q.body.amount);
  if (
    !Number.isFinite(amount) ||
    amount <= 0 ||
    (category === "ELECTRICITY" &&
      (!Number.isFinite(units) ||
        units <= 0 ||
        !Number.isFinite(unitPrice) ||
        unitPrice <= 0))
  )
    return r.status(400).json({
      error:
        category === "ELECTRICITY"
          ? "Enter valid electricity units and price per unit."
          : "Enter an amount greater than zero.",
    });
  const bill = await LivingBill.create({
    userId: q.user.id,
    category,
    dueDateBs,
    amount,
    ...(category === "ELECTRICITY" ? { units, unitPrice } : {}),
    note: String(q.body.note || "").slice(0, 300),
  });
  r.status(201).json(bill);
});
app.patch("/api/living/bills/:id", auth, async (q, r) => {
  if (typeof q.body.paid !== "boolean")
    return r.status(400).json({ error: "Choose whether the bill is paid." });
  const bill = await LivingBill.findOneAndUpdate(
    { _id: q.params.id, userId: q.user.id },
    { paid: q.body.paid },
    { new: true },
  );
  if (!bill) return r.status(404).json({ error: "Bill not found." });
  r.json(bill);
});
app.delete("/api/living/bills/:id", auth, async (q, r) => {
  const bill = await LivingBill.findOneAndDelete({
    _id: q.params.id,
    userId: q.user.id,
  });
  if (!bill) return r.status(404).json({ error: "Bill not found." });
  r.json({ ok: true });
});
const port = process.env.PORT || 5000;
if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
  console.error("MONGODB_URI and JWT_SECRET are required.");
  process.exit(1);
}
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() =>
    app.listen(port, () => console.log("MessMate API listening on " + port)),
  )
  .catch((e) => {
    console.error("Database connection failed", e);
    process.exit(1);
  });
