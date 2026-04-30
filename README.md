# Fitness Tracker Web Application

Starter backend for a fitness tracker with:
- user registration and login (JWT auth)
- workout logging
- goal tracking
- analytics summary
- AI-generated fitness insights
- React frontend dashboard

## Current Architecture

- **Database:** local JSON file persistence (`backend/data/db.json`) for now
- **Backend:** Node.js + Express
- **Auth:** JWT + bcrypt password hashing
- **AI:** OpenAI endpoint with fallback local insight logic

## Quick Start

1. Install dependencies:
   - `cd backend`
   - `npm install`
2. Create env file:
   - copy `backend/.env.example` to `backend/.env`
3. Run API:
   - `npm run dev`

API base URL: `http://localhost:4000`

User/workout/goal data now persists between backend restarts via `backend/data/db.json`.

## Frontend Quick Start

1. In a new terminal:
   - `cd frontend`
   - `npm install`
   - `npm run dev`
2. Open the app at the Vite URL shown in terminal (usually `http://localhost:5173`).

Make sure backend is running first (`http://localhost:4000`), since frontend calls that API directly.

## Main Endpoints

- `POST /auth/register`
- `POST /auth/login`
- `GET /workouts` (auth)
- `POST /workouts` (auth)
- `PUT /workouts/:id` (auth)
- `DELETE /workouts/:id` (auth)
- `GET /goals` (auth)
- `POST /goals` (auth)
- `PUT /goals/:id` (auth)
- `DELETE /goals/:id` (auth)
- `GET /analytics/summary` (auth)
- `POST /ai/insights` (auth)

Use header: `Authorization: Bearer <token>`

## Frontend Features Added

- Login + register screen
- Workout entry form
- Goal entry form
- Summary dashboard cards
- Recent workouts + goals list
- Edit and delete actions for workouts and goals
- Goal completion toggle
- Protected routes (`/login`, `/dashboard`)
- Loading skeleton states
- Charts for workout trends and goal completion
- AI coach insights panel (calls `/ai/insights`)

## AI Features Added

- Personalized insight generation from user workout + goal history
- Works without OpenAI key using smart fallback suggestions
- If `OPENAI_API_KEY` is set, endpoint uses OpenAI for richer coaching feedback

## PostgreSQL Next Step (when you are ready)

1. Add Prisma or Sequelize
2. Create tables:
   - `users`
   - `workouts`
   - `goals`
3. Replace in-memory `store.js` with repository layer
4. Keep API routes unchanged to avoid frontend rewrites