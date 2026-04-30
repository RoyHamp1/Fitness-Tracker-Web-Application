import "dotenv/config";
import express from "express";
import cors from "cors";
import bcrypt from "bcryptjs";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import {
  db,
  getUserByEmail,
  getUserByLoginIdentifier,
  persistDb,
  sanitizeUser
} from "./store.js";
import { generateToken, requireAuth } from "./auth.js";
import { askCoach, generateInsights, generatePrefill } from "./ai.js";

const app = express();
const port = Number(process.env.PORT || 4000);

app.use(cors());
app.use(express.json());

const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6)
});

const loginSchema = z.object({
  identifier: z.string().min(2),
  password: z.string().min(6)
});

const workoutSchema = z.object({
  type: z.string().min(2),
  durationMinutes: z.number().positive(),
  caloriesBurned: z.number().nonnegative(),
  date: z.string().min(4)
});

const goalSchema = z.object({
  title: z.string().min(3),
  targetValue: z.number().positive(),
  unit: z.string().min(1),
  dueDate: z.string().min(4),
  completed: z.boolean().optional().default(false)
});

const workoutUpdateSchema = workoutSchema.partial();
const goalUpdateSchema = goalSchema.partial();
const askCoachSchema = z.object({
  question: z.string().min(3)
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/", (_req, res) => {
  res.json({ status: "ok", message: "Fitness Tracker API is running." });
});

app.post("/auth/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { name, email, password } = parsed.data;
  if (getUserByEmail(email)) {
    return res.status(409).json({ error: "Email is already in use." });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = {
    id: uuidv4(),
    name,
    email,
    passwordHash,
    createdAt: new Date().toISOString()
  };

  db.users.push(user);
  persistDb();
  const token = generateToken(user);
  return res.status(201).json({ token, user: sanitizeUser(user) });
});

app.post("/auth/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const { identifier, password } = parsed.data;
  const user = getUserByLoginIdentifier(identifier);
  if (!user) {
    return res.status(401).json({ error: "Invalid username/email or password." });
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    return res.status(401).json({ error: "Invalid username/email or password." });
  }

  const token = generateToken(user);
  return res.json({ token, user: sanitizeUser(user) });
});

app.get("/workouts", requireAuth, (req, res) => {
  const workouts = db.workouts.filter((workout) => workout.userId === req.user.sub);
  res.json(workouts);
});

app.post("/workouts", requireAuth, (req, res) => {
  const parsed = workoutSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const workout = {
    id: uuidv4(),
    userId: req.user.sub,
    ...parsed.data,
    createdAt: new Date().toISOString()
  };

  db.workouts.push(workout);
  persistDb();
  res.status(201).json(workout);
});

app.put("/workouts/:id", requireAuth, (req, res) => {
  const parsed = workoutUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const workout = db.workouts.find(
    (item) => item.id === req.params.id && item.userId === req.user.sub
  );
  if (!workout) {
    return res.status(404).json({ error: "Workout not found." });
  }

  Object.assign(workout, parsed.data, { updatedAt: new Date().toISOString() });
  persistDb();
  return res.json(workout);
});

app.delete("/workouts/:id", requireAuth, (req, res) => {
  const workoutIndex = db.workouts.findIndex(
    (item) => item.id === req.params.id && item.userId === req.user.sub
  );
  if (workoutIndex === -1) {
    return res.status(404).json({ error: "Workout not found." });
  }

  db.workouts.splice(workoutIndex, 1);
  persistDb();
  return res.status(204).send();
});

app.get("/goals", requireAuth, (req, res) => {
  const goals = db.goals.filter((goal) => goal.userId === req.user.sub);
  res.json(goals);
});

app.post("/goals", requireAuth, (req, res) => {
  const parsed = goalSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const goal = {
    id: uuidv4(),
    userId: req.user.sub,
    ...parsed.data,
    createdAt: new Date().toISOString()
  };

  db.goals.push(goal);
  persistDb();
  res.status(201).json(goal);
});

app.put("/goals/:id", requireAuth, (req, res) => {
  const parsed = goalUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const goal = db.goals.find((item) => item.id === req.params.id && item.userId === req.user.sub);
  if (!goal) {
    return res.status(404).json({ error: "Goal not found." });
  }

  Object.assign(goal, parsed.data, { updatedAt: new Date().toISOString() });
  persistDb();
  return res.json(goal);
});

app.delete("/goals/:id", requireAuth, (req, res) => {
  const goalIndex = db.goals.findIndex(
    (item) => item.id === req.params.id && item.userId === req.user.sub
  );
  if (goalIndex === -1) {
    return res.status(404).json({ error: "Goal not found." });
  }

  db.goals.splice(goalIndex, 1);
  persistDb();
  return res.status(204).send();
});

app.get("/analytics/summary", requireAuth, (req, res) => {
  const workouts = db.workouts.filter((workout) => workout.userId === req.user.sub);
  const goals = db.goals.filter((goal) => goal.userId === req.user.sub);

  const totalWorkouts = workouts.length;
  const totalMinutes = workouts.reduce((sum, workout) => sum + workout.durationMinutes, 0);
  const totalCalories = workouts.reduce((sum, workout) => sum + workout.caloriesBurned, 0);
  const goalsCompleted = goals.filter((goal) => goal.completed).length;

  res.json({
    totalWorkouts,
    totalMinutes,
    totalCalories,
    goalsCreated: goals.length,
    goalsCompleted
  });
});

app.post("/ai/insights", requireAuth, async (req, res) => {
  try {
    const workouts = db.workouts.filter((workout) => workout.userId === req.user.sub);
    const goals = db.goals.filter((goal) => goal.userId === req.user.sub);
    const data = await generateInsights({ workouts, goals });
    return res.json(data);
  } catch {
    return res.status(500).json({ error: "Unable to generate AI insights right now." });
  }
});

app.post("/ai/ask", requireAuth, async (req, res) => {
  const parsed = askCoachSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  try {
    const workouts = db.workouts.filter((workout) => workout.userId === req.user.sub);
    const goals = db.goals.filter((goal) => goal.userId === req.user.sub);
    const data = await askCoach({ workouts, goals, question: parsed.data.question });
    return res.json(data);
  } catch {
    return res.status(500).json({ error: "Unable to get coach response right now." });
  }
});

app.post("/ai/prefill", requireAuth, async (_req, res) => {
  try {
    const workouts = db.workouts.filter((workout) => workout.userId === _req.user.sub);
    const goals = db.goals.filter((goal) => goal.userId === _req.user.sub);
    const data = await generatePrefill({ workouts, goals });
    return res.json(data);
  } catch {
    return res.status(500).json({ error: "Unable to prefill fields right now." });
  }
});

if (process.env.NODE_ENV !== "production") {
  app.listen(port, () => {
    console.log(`Fitness Tracker API running on http://localhost:${port}`);
  });
}

export default app;
