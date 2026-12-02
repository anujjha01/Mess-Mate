# MessMate

MessMate is a responsive React app for students to track mess meals, snack spending, and advances. It uses the Bikram Sambat (BS) calendar and keeps each account's records private.

## Live app

**Frontend:** [https://messmate-anuj.vercel.app](https://messmate-anuj.vercel.app)  
**Backend health check:** [https://mess-mate-0evo.onrender.com/health](https://mess-mate-0evo.onrender.com/health)

## Features

- Create an account, log in, and log out.
- Record lunch and dinner by date, time, food type, and plate quantity. Meal totals use the configured veg or non-veg price.
- Record snacks with an entered amount.
- Record advances and assign each one to the BS month it covers.
- Track your BS move-in date and the number of days you have lived in your room.
- Add room rent, electricity, internet, water, and drinking-water bills with BS due dates; mark bills paid and see monthly totals.
- Calculate electricity totals from units used multiplied by the price per unit.
- View recent activity, transaction history, monthly totals, and available balance.
- Store data in MongoDB and protect account passwords with bcrypt hashing. API access uses JWT authentication.

## Tech stack

- **Frontend:** React, Vite, Nepali date converter
- **Backend:** Node.js, Express, Mongoose, MongoDB
- **Hosting:** Vercel (frontend), Render (backend)

## Run locally

Requirements: Node.js and npm, plus a MongoDB connection string.

1. Install dependencies from the project root:

   ```bash
   npm install
   ```

2. Create `backend/.env` with the variables below.

3. Create `frontend/.env.local` and set the backend URL:

   ```env
   VITE_API_BASE_URL=http://localhost:5000
   ```

4. Start the frontend and backend from the project root:

   ```bash
   npm run dev
   ```

The Vite frontend and Express API run concurrently. The API listens on port `5000` by default.

## Environment variables

### Backend (`backend/.env`)

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
JWT_SECRET=<long-random-secret>
CLIENT_URL=http://localhost:5173
PORT=5000
NODE_ENV=development
```

`CLIENT_URL` may contain comma-separated frontend origins when more than one is needed. Render provides `PORT` for the hosted service. Do not commit `.env` files or share their values.

### Frontend (`frontend/.env.local`)

```env
VITE_API_BASE_URL=http://localhost:5000
```

Vite exposes variables prefixed with `VITE_` in the browser bundle, so only put public configuration such as the API base URL there. Never place secrets in frontend environment variables.

## Deployments

### Vercel frontend

- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL=https://mess-mate-0evo.onrender.com`

### Render backend

- Root directory: `backend`
- Build command: `npm install`
- Start command: `npm start`
- Health check path: `/health`
- Set `MONGODB_URI`, `JWT_SECRET`, and `CLIENT_URL` in the Render service environment.

The Render service is configured to allow the deployed Vercel frontend origin.

## Useful commands

Run from the project root:

```bash
npm run dev                 # Start frontend and backend for development
npm run build               # Build the frontend
npm run dev -w backend      # Start only the API
npm run dev -w frontend     # Start only the frontend
```

## API overview

- `GET /health` — service health check
- `POST /api/auth/register` — create an account
- `POST /api/auth/login` — log in
- `GET /api/profile` — get the signed-in user's profile
- `/api/transactions` — list, create, or delete the signed-in user's records
- `/api/dashboard/summary` — balance and summary data
- `/api/monthly-accounts` — monthly account totals and status

Protected routes require an `Authorization: Bearer <token>` header.
