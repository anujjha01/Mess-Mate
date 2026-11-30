# MessMate --- Product Requirements Document (PRD)

**Version:** 1.0\
**Status:** MVP scope\
**Working title:** MessMate\
**Product type:** Responsive web application\
**Primary users:** Students who track meals and food expenses at a
hotel/mess

------------------------------------------------------------------------

## 1. Product overview

MessMate is a simple personal meal-attendance and food-expense tracker.
A student can quickly record meals (veg or non-veg), add snack expenses,
and see how much money remains from an advance payment made to the
hotel/mess.

The application will support multiple students through individual
accounts. Each user's meal records, snack expenses, and advance-payment
balance must remain private to that account.

The MVP should prioritize speed and simplicity: recording a meal should
take only a few taps.

## 2. Goals

1.  Record when the user eats and what type of meal they had.
2.  Automatically apply the correct meal price.
3.  Record snacks using a manually entered amount.
4.  Deduct recorded spending from the user's advance balance.
5.  Display dates using the Nepali (Bikram Sambat / BS) calendar.
6.  Provide account registration, login, and a basic user profile.
7.  Keep the implementation straightforward and easy to extend later.

## 3. Out of scope for the MVP

The following are intentionally excluded from the first release:

-   Hotel/mess owner dashboard or staff accounts.
-   Online payments or direct bank integration.
-   Notifications and reminders.
-   Multiple hotels/messes per user.
-   Complex analytics, charts, or budgeting tools.
-   Meal-plan subscriptions and automatic recurring charges.
-   Social features or sharing expenses with other students.

These can be considered in future versions.

## 4. Users and authentication

### 4.1 Account features

A user must be able to:

-   Register with name, email, and password.
-   Log in and log out.
-   View and edit basic profile information.
-   Access only their own records and balance.

### 4.2 Security requirements

-   Hash passwords with bcrypt (never store plain-text passwords).
-   Authenticate protected API requests using a secure session or JWT
    approach.
-   Validate and sanitize all incoming data on the server.
-   Enforce ownership checks for every record read, updated, or deleted.
-   Store secrets only in environment variables; never commit `.env`
    files.
-   Use HTTPS in production and secure cookie settings if cookie-based
    authentication is selected.

## 5. Core requirements

### 5.1 Dashboard

After login, show a simple dashboard with:

-   Current available advance balance.
-   Total spending for the current month.
-   Number of meals recorded this month.
-   A prominent **Add Entry** action.
-   A recent-activity list.

The dashboard should be mobile-first and uncluttered.

### 5.2 Meal entry

The user can create a meal record with these fields:

  Field        Requirement
  ------------ ---------------------------------------------------
  Date         Nepali calendar date picker; defaults to today
  Time         Defaults to current Nepal time; editable
  Day          Automatically derived from the selected date
  Meal type    Lunch or Dinner
  Food type    Veg or Non-veg
  Quantity     Number of plates; defaults to 1
  Unit price   Automatically selected from food type
  Total        Automatically calculated as quantity × unit price
  Note         Optional

**Meal pricing:**

-   Veg: Rs. 80 per plate.
-   Non-veg: Rs. 100 per plate.

The user must be able to select the date and time manually when entering
a past or delayed record. The day of the week must update automatically
when the date changes.

**Example:** Two veg plates cost `2 × Rs. 80 = Rs. 160`.

The meal type (Lunch/Dinner) is a useful field because the user normally
eats twice a day. The system should not force exactly two entries per
day; users may add additional meals if needed.

### 5.3 Snack entry

The user can record a snack independently of lunch or dinner.

Fields:

  Field         Requirement
  ------------- ---------------------------------------------------
  Date          Nepali calendar date picker; defaults to today
  Time          Defaults to current Nepal time; editable
  Day           Automatically derived from selected date
  Description   Optional short text, e.g. tea, chowmein, biscuits
  Amount        Required; entered manually in NPR
  Note          Optional

Snack amount must be deducted from the same advance balance as meal
expenses.

### 5.4 Advance payment and balance

The user has paid **Rs. 1,000 in advance** to the hotel/mess.

The application must support recording an advance payment (top-up). The
initial setup should let the user enter the opening advance amount; for
this user's initial account, that amount is Rs. 1,000.

The balance calculation is:

`Current balance = Total advance payments − Total meal expenses − Total snack expenses`

**Initial example:**

-   Opening advance: Rs. 1,000
-   Two veg plates: Rs. 160
-   Remaining balance: **Rs. 840**

Every successful meal or snack entry must update the displayed balance
automatically. Adding another advance payment must increase the balance.

The app should retain a transaction history so the user can understand
how the balance changed. Do not silently overwrite the opening advance
or past transactions.

If spending exceeds the available balance, the app should still allow
the user to record the meal/snack and show a negative balance or amount
due. It must not lose the record or block the user from tracking what
they consumed.

## 5.8 Monthly advance and payment tracking

The app must support advances paid for future months, not just one
opening balance.

A user can add an advance/payment record at any time and specify:

-   Payment date in Nepali BS (defaults to today).
-   Payment time (defaults to current Nepal time).
-   Day of week (derived automatically).
-   Amount received/paid in NPR.
-   The month the advance is intended to cover (a Nepali BS month).
-   Optional note/reference.

For example, a user may pay Rs. 1,000 today for the upcoming month. The
app must preserve both: 1. **When the money was paid** --- the actual
payment date and time. 2. **Which month it covers** --- the selected
Nepali BS billing month.

Do not assume that the payment date and the covered month are always the
same.

### Monthly account overview

Provide a month selector and a monthly account summary for each Nepali
BS month. For each month show:

-   Month name and BS year.
-   Advance/payment amount received for that month.
-   Total meal expenses.
-   Total snack expenses.
-   Total expenses.
-   Remaining advance / amount due.
-   Payment/account status.

Suggested statuses:

-   **Pending** --- no advance/payment has been recorded for the
    selected month.
-   **Partially paid** --- some payment has been received, but the user
    has an outstanding amount due (where a monthly amount due has been
    configured or established).
-   **Paid** --- the expected monthly payment/advance has been received,
    but the month is still in progress or expenses remain to be
    reconciled.
-   **Cleared** --- all expenses for that month have been accounted for
    and the month has no outstanding amount due.
-   **Credit remaining** --- the month has a positive unused advance
    balance.

The app must not label a month "Paid" or "Cleared" based only on an
arbitrary assumption. For MVP, let the user optionally enter an expected
monthly amount/target for a covered month. If no target is set, show
factual statuses such as **Advance received**, **Credit remaining**, or
**Amount due**, and allow the user to manually mark the month as
**Cleared** after confirming with the hotel/mess.

A month can be marked **Cleared** manually, with a confirmation prompt.
Store who/when marked it cleared and allow reopening it if the user made
a mistake. Clearing a month is an account reconciliation status; it must
not delete transactions or change historical meal/snack records.

### Month-to-month carry-forward

-   Keep each payment linked to the BS month it is intended to cover.
-   Keep all past months visible in history.
-   Show future-month advances separately from the current month's
    available spending balance.
-   Do not deduct a future-month advance from the current month's
    balance unless the user explicitly chooses to apply it to the
    current month.
-   If the user has unused credit at month end, provide a clear
    carry-forward option. Do not silently move credit between months.
-   If a payment covers more than one month, allow the user to split it
    into separate month allocations (or add separate payment
    allocations) so monthly reports remain accurate.

### Example

-   Payment made on BS `2083/08/14` at the recorded local time.
-   Amount: Rs. 1,000.
-   Covers: BS month `2083/09`.
-   The payment appears in the payment history under its actual payment
    date and in the BS `2083/09` monthly account as an advance received.
-   When meals/snacks are recorded for `2083/09`, their costs reduce
    that month's allocated credit.
-   The current month's spending balance must not be affected by a
    payment allocated to next month.

### 5.5 Nepali calendar and date/time

This is a key requirement.

-   All user-facing dates must be displayed in Nepali Bikram Sambat
    (BS), in `YYYY/MM/DD` format.
-   The date picker must use a clear Nepali calendar UI with month
    navigation.
-   The selected date should default to today's Nepali date.
-   Time should default to the current time in Nepal.
-   Day of week should be calculated automatically from the selected
    date.
-   Users must be able to select a different date and time for
    correcting or entering a missed record.
-   Use the `Asia/Kathmandu` timezone for displaying and interpreting
    local date/time.

**Example supplied for initial use:** `2083/08/14`.

**Implementation note:** Store timestamps in a consistent
machine-readable format (UTC) and retain the relevant local date/time
context. Convert to and from BS for display and date selection using a
tested Nepali-date conversion library. Do not treat a BS date string as
a JavaScript Gregorian `Date` value. Verify the chosen library supports
the required year range and date conversion accurately.

### 5.6 History

Provide a simple history screen showing entries newest first.

Each row/card should show:

-   Nepali date and time.
-   Day of week.
-   Entry category (Meal or Snack).
-   Meal details (Lunch/Dinner, Veg/Non-veg, plate quantity) or snack
    description.
-   Amount charged.
-   Optional edit and delete actions.

The user should be able to filter history by month and entry type.
Editing or deleting an entry must recalculate the balance correctly.

### 5.7 User profile

The profile page should show:

-   Name.
-   Email.
-   Account creation date.
-   Current advance balance.
-   Option to update name and password.
-   Log out action.

Do not expose one user's information or records to another user.

## 6. Main user flows

### Flow A --- First-time setup

1.  User opens the app.
2.  User registers or logs in.
3.  User enters the initial advance payment amount: Rs. 1,000.
4.  Dashboard displays the opening balance.
5.  User can immediately record their first meal.

### Flow B --- Record a meal

1.  User taps **Add Entry** and chooses **Meal**.
2.  Date and time are prefilled with the current Nepal date/time.
3.  User selects Lunch or Dinner.
4.  User selects Veg or Non-veg.
5.  User selects plate quantity (default 1).
6.  App calculates the total automatically.
7.  User taps **Save**.
8.  The record appears in history and the balance is reduced.

### Flow C --- Record a snack

1.  User taps **Add Entry** and chooses **Snack**.
2.  Date and time are prefilled.
3.  User optionally enters a description.
4.  User enters the amount in NPR.
5.  User taps **Save**.
6.  The snack appears in history and the balance is reduced.

### Flow D --- Add more advance

1.  User chooses **Add Advance**.
2.  User enters the amount received.
3.  User saves the payment.
4.  The amount is added to the available balance and shown in
    transaction history.

## 7. Suggested screens

1.  **Register / Login** --- simple account forms.
2.  **Dashboard** --- balance, monthly spending, meal count, recent
    entries, Add Entry.
3.  **Add Meal** --- Nepali date/time, meal period, food type, plate
    quantity, calculated cost.
4.  **Add Snack** --- Nepali date/time, description, amount.
5.  **History** --- dated list with month/category filters.
6.  **Profile** --- user details and account actions.

Keep navigation simple: Dashboard, History, Profile.

## 8. Recommended simple technology stack

Use a familiar JavaScript stack with MongoDB:

  ------------------------------------------------------------------------
  Layer                   Technology               Reason
  ----------------------- ------------------------ -----------------------
  Frontend                React + Vite             Simple client-side
                                                   application

  Styling                 Tailwind CSS             Fast, consistent
                                                   responsive UI

  Backend                 Node.js + Express        Small REST API

  Database                MongoDB Atlas            Requested database;
                                                   managed hosting

  ODM                     Mongoose                 Straightforward MongoDB
                                                   models and validation

  Authentication          bcrypt + JWT or secure   Account security
                          cookie session           

  Nepali date             A maintained, tested BS  Nepali calendar UI and
                          date-picker/conversion   conversion
                          library                  

  Deployment              Vercel (frontend) +      Straightforward
                          Render (API)             deployment
  ------------------------------------------------------------------------

Avoid adding Redux, microservices, Redis, Docker, or a complex
architecture for this MVP. React state and a small Express API are
sufficient.

## 9. Data model (MongoDB)

All user-owned documents must include `userId` and be queried with that
owner ID.

### User

-   `_id`
-   `name`
-   `email` (unique, normalized)
-   `passwordHash`
-   `createdAt`
-   `updatedAt`

### Transaction

Use one transaction collection for advance payments, meals, and snacks.
This keeps balance calculation and history consistent.

Common fields:

-   `_id`
-   `userId`
-   `type`: `ADVANCE`, `MEAL`, or `SNACK`
-   `amount` (positive NPR amount)
-   `occurredAt` (timestamp)
-   `bsDate` (display/search date in `YYYY/MM/DD`)
-   `dayOfWeek` (derived display value; may be computed instead of
    stored)
-   `note` (optional)
-   `createdAt`
-   `updatedAt`

Meal-specific fields:

-   `mealPeriod`: `LUNCH` or `DINNER`
-   `foodType`: `VEG` or `NON_VEG`
-   `quantity`: positive integer
-   `unitPrice`: 80 or 100

Snack-specific fields:

-   `description` (optional)

For advance transactions, `amount` represents money added. For meal and
snack transactions, `amount` represents money spent. Calculate the
balance as the sum of advance amounts minus the sum of meal and snack
amounts.

Add database indexes for `userId` and `occurredAt` to support each
user's history.

## 10. API outline

Suggested REST endpoints:

### Authentication

-   `POST /api/auth/register`
-   `POST /api/auth/login`
-   `POST /api/auth/logout`
-   `GET /api/auth/me`

### Transactions

-   `GET /api/transactions`
-   `POST /api/transactions/meal`
-   `POST /api/transactions/snack`
-   `POST /api/transactions/advance`
-   `PATCH /api/transactions/:id`
-   `DELETE /api/transactions/:id`

### Dashboard / Profile

-   `GET /api/dashboard/summary`
-   `GET /api/profile`
-   `PATCH /api/profile`

Every transaction endpoint must authenticate the user and enforce
ownership. The server, not just the frontend, must validate prices and
calculate totals. The server should use the submitted food type and
quantity to determine the meal total rather than trusting a
client-supplied total.

## 11. Business rules and validation

-   Currency is Nepalese rupees (NPR); display as `Rs.`.
-   Veg meal unit price is Rs. 80.
-   Non-veg meal unit price is Rs. 100.
-   Meal quantity must be a positive whole number.
-   Snack amount must be greater than zero.
-   Advance amount must be greater than zero.
-   Date/time defaults to current `Asia/Kathmandu` date/time.
-   User may edit date/time before saving.
-   Day of week is derived from the selected date.
-   Each record belongs to exactly one user.
-   Balance is derived from transactions, not maintained as an
    independently editable number.
-   Editing/deleting a transaction must be reflected in the calculated
    balance.
-   Prevent accidental duplicate submissions (e.g. disable Save while a
    request is in progress).
-   Do not prohibit multiple entries on the same day.

## 12. UI / UX direction

-   Clean, minimal, mobile-first interface.
-   Use a readable Nepali calendar picker with previous/next month
    navigation.
-   Make Veg and Non-veg obvious selectable options.
-   Show the calculated price before saving.
-   Keep Add Meal and Add Snack actions easy to reach.
-   Display the remaining advance balance prominently.
-   Use clear confirmation before deleting a transaction.
-   Provide helpful empty states, validation messages, and save/error
    feedback.
-   Ensure the app works on mobile browsers and desktop.

## 13. Environment variables

The developer will request actual environment values during setup. Never
put real secrets in this PRD or source control.

Expected backend variables:

``` env
PORT=5000
MONGODB_URI=
JWT_SECRET=
CLIENT_URL=
NODE_ENV=development
```

If cookie-based authentication is selected, configure the required
cookie settings and production domain. If email verification or
password-reset email is added in a future version, email-provider
credentials can be introduced then; they are not required for this MVP.

Expected frontend variable:

``` env
VITE_API_BASE_URL=
```

Only public configuration belongs in frontend environment variables.
Never expose `MONGODB_URI`, `JWT_SECRET`, or other server secrets
through a `VITE_` variable.

## 14. Acceptance criteria

The MVP is ready when all of the following work:

-   [ ] A student can register, log in, and log out.
-   [ ] A logged-in student can see and edit their own profile.
-   [ ] The dashboard shows the correct available advance balance.
-   [ ] The first-use setup can record Rs. 1,000 as an opening advance.
-   [ ] The date picker displays and selects Nepali BS dates.
-   [ ] The date defaults to today's BS date and time defaults to Nepal
    local time.
-   [ ] Day of week updates automatically when the selected date
    changes.
-   [ ] A veg meal costs Rs. 80 per plate.
-   [ ] A non-veg meal costs Rs. 100 per plate.
-   [ ] Quantity is supported; two veg plates total Rs. 160.
-   [ ] A snack can be saved with a manually entered amount.
-   [ ] Meal and snack entries deduct from the advance balance.
-   [ ] Additional advance payments increase the balance.
-   [ ] History displays date, time, day, details, and amount.
-   [ ] Editing or deleting an entry recalculates the balance.
-   [ ] A negative balance is displayed correctly if spending exceeds
    advance.
-   [ ] One user's records cannot be accessed by another user.
-   [ ] The interface is usable on a mobile screen.

## 15. Initial example data for development/testing

Use this scenario to verify the calculations:

  Transaction                         Amount
  ---------------------------- -------------
  Opening advance                 +Rs. 1,000
  Two veg plates                    -Rs. 160
  Expected remaining balance     **Rs. 840**

The meal record should contain quantity `2`, food type `VEG`, unit price
`80`, and total amount `160`. Use the user's supplied BS date
`2083/08/14` as the example date for this initial test scenario.

------------------------------------------------------------------------

## 16. Future enhancements (not part of MVP)

Potential later additions:

-   Monthly reports and expense charts.
-   Export history to CSV or PDF.
-   Search and advanced filters.
-   Multiple mess/hotel accounts.
-   Monthly subscription tracking.
-   Meal reminders.
-   Optional admin or hotel-side dashboard.
-   Custom meal prices per hotel.
-   Installable Progressive Web App (PWA).

**MVP principle:** Build the smallest reliable version that records
meals, snacks, and advances accurately. Keep the code organized so new
features can be added without rebuilding the core.

## 9.1 Additional data model for monthly accounts

Add a `MonthlyAccount` collection:

-   `_id`
-   `userId`
-   `bsYear` (integer)
-   `bsMonth` (integer, 1--12)
-   `expectedAmount` (optional NPR amount)
-   `manualStatus` (optional: `CLEARED`; otherwise status is derived)
-   `clearedAt` (optional timestamp)
-   `clearedNote` (optional)
-   `createdAt`
-   `updatedAt`

Extend the `ADVANCE` transaction with:

-   `coveredBsYear`
-   `coveredBsMonth`
-   `paymentMethod` (optional; e.g. cash, bank transfer)
-   `paymentNote` (optional)

Meal and snack transactions should also be assigned to the BS month in
which the expense occurred. The monthly account summary should aggregate
only transactions assigned to that user's selected BS month.

If the user explicitly applies an old credit to another month, record
that as a traceable credit allocation/transfer rather than editing or
deleting the original payment. \## 10.1 Additional API endpoints

-   `GET /api/monthly-accounts` --- list month summaries.

-   `GET /api/monthly-accounts/:bsYear/:bsMonth` --- get one month's
    account summary.

-   `PATCH /api/monthly-accounts/:bsYear/:bsMonth` --- set optional
    expected amount or reconciliation note.

-   `POST /api/monthly-accounts/:bsYear/:bsMonth/clear` --- mark the
    month cleared after confirmation.

-   `POST /api/monthly-accounts/:bsYear/:bsMonth/reopen` --- reopen a
    previously cleared month.

-   `POST /api/transactions/advance` --- must accept the covered BS year
    and month as well as the actual payment date/time. \## 11.1
    Additional business rules

-   A payment has an actual paid date/time and a separate covered BS
    month.

-   The covered month is required for advance payments.

-   Future-month advances must not inflate the current month's spendable
    balance.

-   Monthly summaries must be calculated from the user's own
    transactions and allocations.

-   A month marked cleared remains auditable; clearing never deletes or
    rewrites transactions.

-   The UI must distinguish **payment received** from **month account
    cleared**.

-   Never automatically claim a month is fully paid when there is no
    expected amount or confirmed reconciliation.
