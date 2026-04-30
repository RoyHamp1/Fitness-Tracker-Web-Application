import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { FaBookmark, FaCheck, FaFire, FaMoon, FaRegBookmark, FaSun, FaXmark } from "react-icons/fa6";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import "./App.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:4000";
const WORKOUT_TYPES = [
  "Running",
  "Walking",
  "Cycling",
  "Swimming",
  "Jump Rope",
  "HIIT",
  "Yoga",
  "Pilates",
  "Strength Training",
  "Weightlifting",
  "Bodyweight Training",
  "CrossFit",
  "Rowing",
  "Elliptical",
  "Stair Climber",
  "Boxing",
  "Kickboxing",
  "Core Workout",
  "Push-ups",
  "Sit-ups",
  "Squats",
  "Lunges",
  "Plank",
  "Burpees",
  "Mountain Climbers",
  "Jumping Jacks",
  "Pull-ups",
  "Chin-ups",
  "Tricep Dips",
  "Bench Press",
  "Deadlift",
  "Leg Press",
  "Shoulder Press",
  "Bicep Curls",
  "Tricep Extensions",
  "Stretching",
  "Hiking"
].sort((a, b) => a.localeCompare(b));

const GOAL_TITLES = [
  "Build muscle and increase strength",
  "Lose body fat and improve definition",
  "Improve cardiovascular endurance",
  "Increase flexibility and mobility",
  "Boost overall energy levels",
  "Improve posture and core strength",
  "Train for a specific event (5K, marathon, sport)",
  "Gain healthy body weight",
  "Reduce stress and improve mental health",
  "Create a consistent workout routine",
  "Improve balance and coordination",
  "Increase daily activity and stamina"
].sort((a, b) => a.localeCompare(b));

const WEIGHT_SPECIFIC_GOAL_TITLES = new Set([
  "Gain healthy body weight",
  "Lose body fat and improve definition"
]);
const GOAL_UNITS = ["km", "reps", "sessions", "minutes", "hours", "days", "steps"];
const GOAL_TIMEFRAME_TEMPLATES = [
  "2-week jumpstart: complete this goal at least 2 times this week.",
  "4-week push: increase your effort by 10% each week.",
  "6-week consistency block: maintain progress with 4 sessions per week.",
  "8-week performance phase: track weekly progress and adjust intensity.",
  "12-week milestone: aim to hit a measurable checkpoint by the deadline."
];

function uniqueItems(items) {
  const seen = new Set();
  return items.filter((item) => {
    const key = String(item).trim().toLowerCase();
    if (!key || seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function normalizeByAllowedList(items, allowedList) {
  const allowedByLower = new Map(allowedList.map((item) => [item.toLowerCase(), item]));
  const normalized = [];

  for (const rawItem of items || []) {
    const text = String(rawItem || "").trim().toLowerCase();
    if (!text) continue;

    let matched = allowedByLower.get(text);
    if (!matched) {
      matched = allowedList.find((option) => {
        const lowerOption = option.toLowerCase();
        return text.includes(lowerOption) || lowerOption.includes(text);
      });
    }
    if (matched) {
      normalized.push(matched);
    }
  }

  return uniqueItems(normalized);
}

function defaultGoalDraftFromTitle(title) {
  const isWeightGoal =
    title === "Gain healthy body weight" || title === "Lose body fat and improve definition";
  return {
    title,
    targetValue: isWeightGoal ? 160 : 4,
    unit: isWeightGoal ? "lbs" : "sessions",
    dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10)
  };
}

function pickRandomDifferentGoals(currentGoals, allGoals, count = 3) {
  const currentSet = new Set((currentGoals || []).map((item) => item.toLowerCase()));
  const shuffled = [...allGoals].sort(() => Math.random() - 0.5);
  const candidates = shuffled.filter((goal) => !currentSet.has(goal.toLowerCase()));
  const chosen = candidates.slice(0, count);

  if (chosen.length < count) {
    const fallback = shuffled.filter((goal) => !chosen.includes(goal)).slice(0, count - chosen.length);
    return [...chosen, ...fallback];
  }
  return chosen;
}

function buildGoalReason(goalTitle) {
  const lower = goalTitle.toLowerCase();
  if (lower.includes("body fat") || lower.includes("weight")) {
    return "Improving body composition can boost health markers and long-term consistency.";
  }
  if (lower.includes("strength") || lower.includes("muscle")) {
    return "Building strength improves performance and makes other workouts more effective.";
  }
  if (lower.includes("endurance") || lower.includes("stamina")) {
    return "Cardio endurance helps you sustain longer sessions and recover faster.";
  }
  if (lower.includes("flexibility") || lower.includes("mobility")) {
    return "Mobility lowers injury risk and improves movement quality in every workout.";
  }
  if (lower.includes("routine") || lower.includes("daily activity")) {
    return "A consistent routine creates momentum and makes progress easier to maintain.";
  }
  if (lower.includes("stress") || lower.includes("mental")) {
    return "Reducing stress supports better recovery, sleep, and workout adherence.";
  }
  return "This goal supports steady progress and helps keep your training focused.";
}

function toLocalDateKey(dateInput) {
  const date = new Date(dateInput);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function AuthSection({ onAuthSuccess, loading, setLoading }) {
  const navigate = useNavigate();
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState("");
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const endpoint = isLogin ? "/auth/login" : "/auth/register";
    const payload = isLogin
      ? { identifier: loginIdentifier, password }
      : { name, email, password };

    try {
      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Authentication failed.");
      }
      onAuthSuccess(data.token, data.user);
      navigate("/dashboard");
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card auth-card glass-card">
      <h2 className="gradient-text">{isLogin ? "Login" : "Create account"}</h2>
      <form onSubmit={handleSubmit} className="form-grid">
        {!isLogin && (
          <label>
            Name
            <input value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
        )}
        {isLogin ? (
          <label>
            Username or email
            <input
              value={loginIdentifier}
              onChange={(event) => setLoginIdentifier(event.target.value)}
              placeholder="Enter username or email"
              required
            />
          </label>
        ) : (
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
        )}
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={6}
            required
          />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button type="submit" disabled={loading}>
          {loading ? "Please wait..." : isLogin ? "Login to dashboard" : "Create account"}
        </button>
      </form>
      <p>
        {isLogin ? "Need an account?" : "Already have an account?"}{" "}
        <button type="button" className="text-button" onClick={() => setIsLogin((value) => !value)}>
          {isLogin ? "Register now" : "Login here"}
        </button>
      </p>
    </section>
  );
}

function SkeletonCards() {
  return (
    <section className="summary-grid">
      {[0, 1, 2, 3].map((item) => (
        <article className="card skeleton-card" key={item}>
          <div className="skeleton-line"></div>
          <div className="skeleton-line wide"></div>
        </article>
      ))}
    </section>
  );
}

function Dashboard({ token, userName, onLogout, theme, onToggleTheme }) {
  const addWorkoutSectionRef = useRef(null);
  const [loading, setLoading] = useState(false);
  const [isWorkoutTypeOpen, setIsWorkoutTypeOpen] = useState(false);
  const [isGoalTitleOpen, setIsGoalTitleOpen] = useState(false);
  const [workouts, setWorkouts] = useState([]);
  const [goals, setGoals] = useState([]);
  const [summary, setSummary] = useState(null);
  const [coachPlan, setCoachPlan] = useState({
    insights: [],
    recommendedExercises: [],
    recommendedTimeframes: [],
    focusGoals: []
  });
  const [favoriteExercises, setFavoriteExercises] = useState([]);
  const [favoriteGoals, setFavoriteGoals] = useState([]);
  const [coachQuestion, setCoachQuestion] = useState("");
  const [coachChat, setCoachChat] = useState([]);
  const [message, setMessage] = useState("");
  const [workoutForm, setWorkoutForm] = useState({
    type: "",
    durationMinutes: "",
    caloriesBurned: "",
    date: ""
  });
  const [goalForm, setGoalForm] = useState({
    title: "",
    targetValue: "",
    unit: "",
    dueDate: ""
  });

  const authHeaders = useMemo(
    () => ({
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    }),
    [token]
  );

  async function apiGet(path) {
    const response = await fetch(`${API_BASE_URL}${path}`, { headers: authHeaders });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Request failed.");
    }
    return data;
  }

  async function fetchDashboardData() {
    if (!token) {
      return;
    }
    setLoading(true);
    setMessage("");
    try {
      const [nextWorkouts, nextGoals, nextSummary] = await Promise.all([
        apiGet("/workouts"),
        apiGet("/goals"),
        apiGet("/analytics/summary")
      ]);
      setWorkouts(nextWorkouts);
      setGoals(nextGoals);
      setSummary(nextSummary);
    } catch (requestError) {
      setMessage(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function apiRequest(path, method, payload) {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: authHeaders,
      body: payload ? JSON.stringify(payload) : undefined
    });
    if (response.status === 204) {
      return null;
    }
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "Request failed.");
    }
    return data;
  }

  useEffect(() => {
    fetchDashboardData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    const storageKey = `favorite-exercises-${userName || "default-user"}`;
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      setFavoriteExercises([]);
      return;
    }

    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        setFavoriteExercises([]);
        return;
      }
      const normalized = parsed
        .map((item) => {
          if (typeof item === "string") {
            return { name: item, durationMinutes: 30, caloriesBurned: 200 };
          }
          return {
            name: String(item?.name || ""),
            durationMinutes: Number(item?.durationMinutes || 30),
            caloriesBurned: Number(item?.caloriesBurned || 200)
          };
        })
        .filter((item) => item.name);
      setFavoriteExercises(normalized);
    } catch {
      setFavoriteExercises([]);
    }
  }, [userName]);

  useEffect(() => {
    const storageKey = `favorite-goals-${userName || "default-user"}`;
    const raw = localStorage.getItem(storageKey);
    if (!raw) {
      setFavoriteGoals([]);
      return;
    }

    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        setFavoriteGoals([]);
        return;
      }
      const normalized = parsed
        .map((item) => {
          if (typeof item === "string") {
            return defaultGoalDraftFromTitle(item);
          }
          return {
            title: String(item?.title || ""),
            targetValue: Number(item?.targetValue || 4),
            unit: String(item?.unit || "sessions"),
            dueDate:
              String(item?.dueDate || new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10))
          };
        })
        .filter((item) => item.title);
      setFavoriteGoals(normalized);
    } catch {
      setFavoriteGoals([]);
    }
  }, [userName]);

  async function handleWorkoutSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const payload = {
        type: workoutForm.type,
        durationMinutes: Number(workoutForm.durationMinutes),
        caloriesBurned: Number(workoutForm.caloriesBurned),
        date: workoutForm.date
      };
      await apiRequest("/workouts", "POST", payload);
      setWorkoutForm({ type: "", durationMinutes: "", caloriesBurned: "", date: "" });
      await fetchDashboardData();
    } catch (submitError) {
      setMessage(submitError.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleGoalSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    try {
      const payload = {
        title: goalForm.title,
        targetValue: Number(goalForm.targetValue),
        unit: goalForm.unit,
        dueDate: goalForm.dueDate
      };
      await apiRequest("/goals", "POST", payload);
      setGoalForm({ title: "", targetValue: "", unit: "", dueDate: "" });
      await fetchDashboardData();
    } catch (submitError) {
      setMessage(submitError.message);
    } finally {
      setLoading(false);
    }
  }

  async function fetchAiInsights() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/ai/insights`, {
        method: "POST",
        headers: authHeaders
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not generate insights.");
      }
      setCoachPlan({
        insights: data.insights || [],
        recommendedExercises: normalizeByAllowedList(data.recommendedExercises || [], WORKOUT_TYPES),
        recommendedTimeframes: data.recommendedTimeframes || [],
        focusGoals:
          normalizeByAllowedList(data.focusGoals || [], GOAL_TITLES).length > 0
            ? normalizeByAllowedList(data.focusGoals || [], GOAL_TITLES)
            : GOAL_TITLES.slice(0, 3)
      });
    } catch (insightError) {
      setMessage(insightError.message);
    } finally {
      setLoading(false);
    }
  }

  async function refreshRecommendedExercises() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/ai/insights`, {
        method: "POST",
        headers: authHeaders
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not refresh recommended exercises.");
      }
      setCoachPlan((previous) => ({
        ...previous,
        recommendedExercises: normalizeByAllowedList(data.recommendedExercises || [], WORKOUT_TYPES)
      }));
    } catch (requestError) {
      setMessage(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function refreshRecommendedGoalsAndTimeframes() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/ai/insights`, {
        method: "POST",
        headers: authHeaders
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not refresh recommended goals and timeframes.");
      }

      const normalizedGoals = normalizeByAllowedList(data.focusGoals || [], GOAL_TITLES);
      const currentGoals = coachPlan.focusGoals || [];
      const aiGoals = normalizedGoals.length > 0 ? normalizedGoals : GOAL_TITLES.slice(0, 3);
      const sameAsCurrent =
        aiGoals.length === currentGoals.length &&
        aiGoals.every((goal, index) => goal === currentGoals[index]);

      const nextGoals = sameAsCurrent
        ? pickRandomDifferentGoals(currentGoals, GOAL_TITLES, 3)
        : aiGoals;

      const nextTimeframes = (data.recommendedTimeframes || [])
        .filter(Boolean)
        .slice(0, 3);
      while (nextTimeframes.length < 3) {
        const randomTemplate =
          GOAL_TIMEFRAME_TEMPLATES[Math.floor(Math.random() * GOAL_TIMEFRAME_TEMPLATES.length)];
        if (!nextTimeframes.includes(randomTemplate)) {
          nextTimeframes.push(randomTemplate);
        }
      }

      setCoachPlan((previous) => ({
        ...previous,
        focusGoals: nextGoals,
        recommendedTimeframes: nextTimeframes
      }));
    } catch (requestError) {
      setMessage(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAskCoach(event) {
    event.preventDefault();
    const question = coachQuestion.trim();
    if (!question) return;

    setLoading(true);
    setMessage("");
    setCoachChat((previous) => [...previous, { role: "user", text: question }]);
    setCoachQuestion("");

    try {
      const response = await fetch(`${API_BASE_URL}/ai/ask`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ question })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not get coach response.");
      }
      setCoachChat((previous) => [...previous, { role: "coach", text: data.reply || "" }]);
    } catch (requestError) {
      setMessage(requestError.message);
      setCoachChat((previous) => [
        ...previous,
        { role: "coach", text: "I couldn't respond right now. Please try again." }
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleAiPrefill() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch(`${API_BASE_URL}/ai/prefill`, {
        method: "POST",
        headers: authHeaders
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not prefill forms.");
      }

      setWorkoutForm({
        type: data.workoutDraft?.type || "",
        durationMinutes: String(data.workoutDraft?.durationMinutes || ""),
        caloriesBurned: String(data.workoutDraft?.caloriesBurned || ""),
        date: data.workoutDraft?.date || ""
      });

      const focusedGoalTitle =
        normalizeByAllowedList(coachPlan.focusGoals || [], GOAL_TITLES)[0] || data.goalDraft?.title || "";
      const focusedGoalDefaults = focusedGoalTitle
        ? defaultGoalDraftFromTitle(focusedGoalTitle)
        : null;

      setGoalForm({
        title: focusedGoalTitle,
        targetValue: String(
          data.goalDraft?.targetValue || focusedGoalDefaults?.targetValue || ""
        ),
        unit: data.goalDraft?.unit || focusedGoalDefaults?.unit || "",
        dueDate: data.goalDraft?.dueDate || focusedGoalDefaults?.dueDate || ""
      });

      const note =
        data.message ||
        "I filled Add Workout and Add Goal for you. Review the values before saving.";
      setMessage(note);
      setCoachChat((previous) => [...previous, { role: "coach", text: note }]);
      addWorkoutSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (requestError) {
      setMessage(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function deleteWorkout(id) {
    setLoading(true);
    setMessage("");
    try {
      await apiRequest(`/workouts/${id}`, "DELETE");
      await fetchDashboardData();
    } catch (requestError) {
      setMessage(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function updateWorkout(workout) {
    const nextType = window.prompt("Workout type:", workout.type);
    if (!nextType) return;
    const nextMinutes = window.prompt("Duration in minutes:", String(workout.durationMinutes));
    const nextCalories = window.prompt("Calories burned:", String(workout.caloriesBurned));
    const nextDate = window.prompt("Date (YYYY-MM-DD):", workout.date);
    if (!nextMinutes || !nextCalories || !nextDate) return;

    setLoading(true);
    setMessage("");
    try {
      await apiRequest(`/workouts/${workout.id}`, "PUT", {
        type: nextType,
        durationMinutes: Number(nextMinutes),
        caloriesBurned: Number(nextCalories),
        date: nextDate
      });
      await fetchDashboardData();
    } catch (requestError) {
      setMessage(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function deleteGoal(id) {
    setLoading(true);
    setMessage("");
    try {
      await apiRequest(`/goals/${id}`, "DELETE");
      await fetchDashboardData();
    } catch (requestError) {
      setMessage(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  async function toggleGoalCompletion(goal) {
    setLoading(true);
    setMessage("");
    try {
      await apiRequest(`/goals/${goal.id}`, "PUT", { completed: !goal.completed });
      await fetchDashboardData();
    } catch (requestError) {
      setMessage(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  const workoutChartData = useMemo(
    () =>
      [...workouts]
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .slice(-8)
        .map((workout) => ({
          date: workout.date,
          minutes: workout.durationMinutes,
          calories: workout.caloriesBurned
        })),
    [workouts]
  );

  const hasWorkoutToday = useMemo(() => {
    const today = toLocalDateKey(new Date());
    return workouts.some((workout) => String(workout.date || "").slice(0, 10) === today);
  }, [workouts]);

  const currentStreak = useMemo(() => {
    const workoutDates = new Set(workouts.map((workout) => String(workout.date || "").slice(0, 10)));
    if (!workoutDates.size) {
      return 0;
    }

    // Build the streak ending yesterday, then add +1 if today is completed.
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    let cursor = yesterday;
    let streakBeforeToday = 0;

    while (workoutDates.has(toLocalDateKey(cursor))) {
      streakBeforeToday += 1;
      cursor = new Date(cursor);
      cursor.setDate(cursor.getDate() - 1);
    }

    return hasWorkoutToday ? streakBeforeToday + 1 : streakBeforeToday;
  }, [workouts, hasWorkoutToday]);

  const goalChartData = useMemo(() => {
    const completed = goals.filter((item) => item.completed).length;
    return [
      { name: "Completed", count: completed },
      { name: "Open", count: Math.max(goals.length - completed, 0) }
    ];
  }, [goals]);

  const filteredWorkoutTypes = useMemo(() => {
    const query = workoutForm.type.trim().toLowerCase();
    if (!query) {
      return WORKOUT_TYPES;
    }

    return WORKOUT_TYPES.filter((workoutType) =>
      workoutType.toLowerCase().startsWith(query)
    );
  }, [workoutForm.type]);

  const filteredGoalTitles = useMemo(() => {
    const query = goalForm.title.trim().toLowerCase();
    if (!query) {
      return GOAL_TITLES;
    }

    return GOAL_TITLES.filter((goalTitle) => goalTitle.toLowerCase().startsWith(query));
  }, [goalForm.title]);

  const isWeightSpecificGoal = useMemo(() => {
    return WEIGHT_SPECIFIC_GOAL_TITLES.has(goalForm.title);
  }, [goalForm.title]);

  useEffect(() => {
    if (isWeightSpecificGoal && goalForm.unit !== "lbs") {
      setGoalForm((previous) => ({ ...previous, unit: "lbs" }));
    }
  }, [isWeightSpecificGoal, goalForm.unit]);

  function addFavoriteExercise(exercise) {
    setFavoriteExercises((previous) => {
      if (previous.some((item) => item.name.toLowerCase() === exercise.toLowerCase())) {
        return previous;
      }
      const next = [...previous, { name: exercise, durationMinutes: 30, caloriesBurned: 200 }];
      localStorage.setItem(`favorite-exercises-${userName || "default-user"}`, JSON.stringify(next));
      return next;
    });
  }

  async function markFavoriteAsCompleted(favoriteExercise) {
    setLoading(true);
    setMessage("");
    try {
      await apiRequest("/workouts", "POST", {
        type: favoriteExercise.name,
        durationMinutes: favoriteExercise.durationMinutes,
        caloriesBurned: favoriteExercise.caloriesBurned,
        date: new Date().toISOString().slice(0, 10)
      });
      await fetchDashboardData();
      setMessage(`Added "${favoriteExercise.name}" to recent workouts.`);
    } catch (requestError) {
      setMessage(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  function removeFavoriteExercise(exerciseName) {
    setFavoriteExercises((previous) => {
      const next = previous.filter((item) => item.name !== exerciseName);
      localStorage.setItem(`favorite-exercises-${userName || "default-user"}`, JSON.stringify(next));
      return next;
    });
  }

  function editFavoriteExercise(exercise) {
    const nextDuration = window.prompt(
      `Edit duration (minutes) for "${exercise.name}":`,
      String(exercise.durationMinutes)
    );
    if (!nextDuration) return;
    const nextCalories = window.prompt(
      `Edit calories burned for "${exercise.name}":`,
      String(exercise.caloriesBurned)
    );
    if (!nextCalories) return;
    const durationMinutes = Number(nextDuration);
    const caloriesBurned = Number(nextCalories);
    if (!Number.isFinite(durationMinutes) || durationMinutes <= 0) {
      setMessage("Duration must be a number greater than 0.");
      return;
    }
    if (!Number.isFinite(caloriesBurned) || caloriesBurned < 0) {
      setMessage("Calories must be a number 0 or greater.");
      return;
    }
    setFavoriteExercises((previous) => {
      const next = previous.map((item) =>
        item.name === exercise.name ? { ...item, durationMinutes, caloriesBurned } : item
      );
      localStorage.setItem(`favorite-exercises-${userName || "default-user"}`, JSON.stringify(next));
      return next;
    });
  }

  function addFavoriteGoal(goalTitle) {
    setFavoriteGoals((previous) => {
      if (previous.some((item) => item.title.toLowerCase() === goalTitle.toLowerCase())) {
        return previous;
      }
      const next = [...previous, defaultGoalDraftFromTitle(goalTitle)];
      localStorage.setItem(`favorite-goals-${userName || "default-user"}`, JSON.stringify(next));
      return next;
    });
  }

  function removeFavoriteGoal(goalTitle) {
    setFavoriteGoals((previous) => {
      const next = previous.filter((item) => item.title !== goalTitle);
      localStorage.setItem(`favorite-goals-${userName || "default-user"}`, JSON.stringify(next));
      return next;
    });
  }

  function editFavoriteGoal(goalItem) {
    const nextTarget = window.prompt(
      `Edit target value/weight for "${goalItem.title}":`,
      String(goalItem.targetValue)
    );
    if (!nextTarget) return;
    const nextDueDate = window.prompt(
      `Edit due date (YYYY-MM-DD) for "${goalItem.title}":`,
      goalItem.dueDate
    );
    if (!nextDueDate) return;
    const targetValue = Number(nextTarget);
    if (!Number.isFinite(targetValue) || targetValue <= 0) {
      setMessage("Target value/weight must be a number greater than 0.");
      return;
    }
    setFavoriteGoals((previous) => {
      const next = previous.map((item) =>
        item.title === goalItem.title ? { ...item, targetValue, dueDate: nextDueDate } : item
      );
      localStorage.setItem(`favorite-goals-${userName || "default-user"}`, JSON.stringify(next));
      return next;
    });
  }

  async function addFavoriteGoalToForm(goalItem) {
    setLoading(true);
    setMessage("");
    try {
      await apiRequest("/goals", "POST", {
        title: goalItem.title,
        targetValue: Number(goalItem.targetValue),
        unit: goalItem.unit,
        dueDate: goalItem.dueDate
      });
      await fetchDashboardData();
      setMessage(`Added "${goalItem.title}" to your Goals section.`);
    } catch (requestError) {
      setMessage(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  const recommendedGoalsWithTimeframes = useMemo(() => {
    const normalizedGoals = normalizeByAllowedList(coachPlan.focusGoals || [], GOAL_TITLES);
    const goalsToUse = normalizedGoals.length ? normalizedGoals : GOAL_TITLES.slice(0, 3);
    return goalsToUse.map((goalTitle, index) => ({
      goalTitle,
      timeframe:
        coachPlan.recommendedTimeframes[index] || coachPlan.recommendedTimeframes[0] || "Set a 4-week target."
    }));
  }, [coachPlan.focusGoals, coachPlan.recommendedTimeframes]);

  const prioritizedFocusGoals = useMemo(() => {
    const normalized = normalizeByAllowedList(coachPlan.focusGoals || [], GOAL_TITLES);
    const goalsToUse = normalized.length ? normalized : GOAL_TITLES.slice(0, 3);
    return goalsToUse.map((goalTitle, index) => ({
      goalTitle,
      isTopPriority: index === 0,
      reason: buildGoalReason(goalTitle)
    }));
  }, [coachPlan.focusGoals]);

  return (
    <main className="page">
      <header className="topbar card glass-card">
        <div>
          <h1 className="gradient-text">Fitness Tracker Dashboard</h1>
          <p>Welcome back, {userName || "Athlete"}.</p>
        </div>
        <div className="topbar-actions">
          <div
            className={`streak-indicator ${hasWorkoutToday ? "active" : ""}`}
            title={
              hasWorkoutToday
                ? `Workout streak active: ${currentStreak} day(s).`
                : `No workout logged today. Current streak: ${currentStreak} day(s).`
            }
            aria-label={hasWorkoutToday ? "Workout completed today" : "No workout completed today"}
          >
            <FaFire />
            <span>{currentStreak}</span>
          </div>
          <Link to="/about" className="ghost-btn nav-link-btn">
            About Me
          </Link>
          <button
            type="button"
            className="ghost-btn icon-btn"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            {theme === "dark" ? <FaSun /> : <FaMoon />}
          </button>
          <button onClick={onLogout}>Logout</button>
        </div>
      </header>

      {message ? <p className="error">{message}</p> : null}

      {loading && !summary ? (
        <SkeletonCards />
      ) : (
        <section className="summary-grid">
          <article className="card stat-card">
            <h3>Workouts</h3>
            <p>{summary?.totalWorkouts ?? 0}</p>
          </article>
          <article className="card stat-card">
            <h3>Total Minutes</h3>
            <p>{summary?.totalMinutes ?? 0}</p>
          </article>
          <article className="card stat-card">
            <h3>Total Calories</h3>
            <p>{summary?.totalCalories ?? 0}</p>
          </article>
          <article className="card stat-card">
            <h3>Goals Completed</h3>
            <p>{summary?.goalsCompleted ?? 0}</p>
          </article>
        </section>
      )}

      <section className="grid-2">
        <article className="card glass-card" ref={addWorkoutSectionRef}>
          <h2>Add Workout</h2>
          <form className="form-grid" onSubmit={handleWorkoutSubmit}>
            <label>
              Type
              <div className="combo-box">
                <input
                  value={workoutForm.type}
                  onChange={(event) => {
                    setWorkoutForm({ ...workoutForm, type: event.target.value });
                    setIsWorkoutTypeOpen(true);
                  }}
                  onFocus={() => setIsWorkoutTypeOpen(true)}
                  onBlur={() => {
                    setTimeout(() => setIsWorkoutTypeOpen(false), 120);
                  }}
                  placeholder="Start typing workout type..."
                  autoComplete="off"
                  required
                />
                {isWorkoutTypeOpen ? (
                  <ul className="combo-list">
                    {filteredWorkoutTypes.length ? (
                      filteredWorkoutTypes.map((workoutType) => (
                        <li key={workoutType}>
                          <button
                            type="button"
                            className="combo-item"
                            onClick={() => {
                              setWorkoutForm({ ...workoutForm, type: workoutType });
                              setIsWorkoutTypeOpen(false);
                            }}
                          >
                            {workoutType}
                          </button>
                        </li>
                      ))
                    ) : (
                      <li className="combo-empty">No workouts match your search.</li>
                    )}
                  </ul>
                ) : null}
              </div>
            </label>
            <label>
              Duration (minutes)
              <input
                type="number"
                min="1"
                value={workoutForm.durationMinutes}
                onChange={(event) =>
                  setWorkoutForm({ ...workoutForm, durationMinutes: event.target.value })
                }
                required
              />
            </label>
            <label>
              Calories burned
              <input
                type="number"
                min="0"
                value={workoutForm.caloriesBurned}
                onChange={(event) =>
                  setWorkoutForm({ ...workoutForm, caloriesBurned: event.target.value })
                }
                required
              />
            </label>
            <label>
              Date
              <input
                type="date"
                value={workoutForm.date}
                onChange={(event) => setWorkoutForm({ ...workoutForm, date: event.target.value })}
                required
              />
            </label>
            <button type="submit" disabled={loading}>
              Save Workout
            </button>
          </form>
        </article>

        <article className="card glass-card">
          <h2>Add Goal</h2>
          <form className="form-grid" onSubmit={handleGoalSubmit}>
            <label>
              Goal title
              <div className="combo-box">
                <input
                  value={goalForm.title}
                  onChange={(event) => {
                    setGoalForm({ ...goalForm, title: event.target.value });
                    setIsGoalTitleOpen(true);
                  }}
                  onFocus={() => setIsGoalTitleOpen(true)}
                  onBlur={() => {
                    setTimeout(() => setIsGoalTitleOpen(false), 120);
                  }}
                  placeholder="Start typing goal title..."
                  autoComplete="off"
                  required
                />
                {isGoalTitleOpen ? (
                  <ul className="combo-list">
                    {filteredGoalTitles.length ? (
                      filteredGoalTitles.map((goalTitle) => (
                        <li key={goalTitle}>
                          <button
                            type="button"
                            className="combo-item"
                            onClick={() => {
                              setGoalForm({ ...goalForm, title: goalTitle });
                              setIsGoalTitleOpen(false);
                            }}
                          >
                            {goalTitle}
                          </button>
                        </li>
                      ))
                    ) : (
                      <li className="combo-empty">No goals match your search.</li>
                    )}
                  </ul>
                ) : null}
              </div>
            </label>
            <label>
              {isWeightSpecificGoal ? "Target weight" : "Target value"}
              <div className="target-input-group">
                <input
                  type="number"
                  min="1"
                  value={goalForm.targetValue}
                  onChange={(event) => setGoalForm({ ...goalForm, targetValue: event.target.value })}
                  required
                />
                <select
                  value={isWeightSpecificGoal ? "lbs" : goalForm.unit}
                  onChange={(event) => setGoalForm({ ...goalForm, unit: event.target.value })}
                  disabled={isWeightSpecificGoal}
                  required
                >
                  {!isWeightSpecificGoal ? <option value="">Unit</option> : null}
                  {(isWeightSpecificGoal ? ["lbs"] : GOAL_UNITS).map((unitOption) => (
                    <option key={unitOption} value={unitOption}>
                      {unitOption}
                    </option>
                  ))}
                </select>
              </div>
            </label>
            <label>
              Due date
              <input
                type="date"
                value={goalForm.dueDate}
                onChange={(event) => setGoalForm({ ...goalForm, dueDate: event.target.value })}
                required
              />
            </label>
            <button type="submit" disabled={loading}>
              Save Goal
            </button>
          </form>
        </article>
      </section>

      <section className="grid-2">
        <article className="card glass-card">
          <h2>Recent Workouts</h2>
          <ul className="list">
            {workouts.length ? (
              workouts.map((workout) => (
                <li key={workout.id} className="row-item">
                  <div>
                    <strong>{workout.type}</strong> - {workout.durationMinutes} min - {workout.caloriesBurned} cal - {workout.date}
                  </div>
                  <div className="row-actions">
                    <button type="button" className="ghost-btn" onClick={() => updateWorkout(workout)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="danger-btn icon-btn"
                      onClick={() => deleteWorkout(workout.id)}
                      aria-label="Delete workout"
                      title="Delete workout"
                    >
                      <FaXmark />
                    </button>
                  </div>
                </li>
              ))
            ) : (
              <li>No workouts yet.</li>
            )}
          </ul>
        </article>

        <article className="card glass-card">
          <h2>Goals</h2>
          <ul className="list">
            {goals.length ? (
              goals.map((goal) => (
                <li key={goal.id} className="row-item">
                  <div>
                    <strong>{goal.title}</strong> - Target {goal.targetValue} {goal.unit} by {goal.dueDate}
                    <span className={goal.completed ? "badge success" : "badge warning"}>
                      {goal.completed ? "Completed" : "In Progress"}
                    </span>
                  </div>
                  <div className="row-actions">
                    <button type="button" className="ghost-btn" onClick={() => toggleGoalCompletion(goal)}>
                      {goal.completed ? "↺" : <FaCheck />}
                    </button>
                    <button
                      type="button"
                      className="danger-btn icon-btn"
                      onClick={() => deleteGoal(goal.id)}
                      aria-label="Delete goal"
                      title="Delete goal"
                    >
                      <FaXmark />
                    </button>
                  </div>
                </li>
              ))
            ) : (
              <li>No goals yet.</li>
            )}
          </ul>
        </article>
      </section>

      <section className="grid-2">
        <article className="card glass-card chart-card">
          <h2>Workout Trend</h2>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={workoutChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="minutes" stroke="#5a67ff" strokeWidth={2} />
                <Line type="monotone" dataKey="calories" stroke="#14b8a6" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>
        <article className="card glass-card chart-card">
          <h2>Goal Completion</h2>
          <div className="chart-wrap">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={goalChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#7c3aed" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>

      <section className="card glass-card">
        <div className="favorites-header">
          <h2>Favorited Exercises</h2>
        </div>
        <ul className="list">
          {favoriteExercises.length ? (
            favoriteExercises.map((exercise) => (
              <li key={exercise.name} className="row-item">
                <span>
                  {exercise.name} - {exercise.durationMinutes} min - {exercise.caloriesBurned} cal
                </span>
                <div className="row-actions">
                  <button
                    type="button"
                    className="ghost-btn small-btn"
                    onClick={() => editFavoriteExercise(exercise)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="ghost-btn small-btn"
                    onClick={() => markFavoriteAsCompleted(exercise)}
                  >
                    Recently Completed
                  </button>
                  <button
                    type="button"
                    className="danger-btn small-btn icon-btn"
                    onClick={() => removeFavoriteExercise(exercise.name)}
                    aria-label="Remove favorited exercise"
                    title="Remove"
                  >
                    <FaXmark />
                  </button>
                </div>
              </li>
            ))
          ) : (
            <li>No favorites yet. Add from AI recommended exercises.</li>
          )}
        </ul>
        <div className="favorites-subsection">
          <h3>Favorite Goals</h3>
          <ul className="list">
            {favoriteGoals.length ? (
              favoriteGoals.map((goalItem) => (
                <li key={goalItem.title} className="row-item">
                  <span>
                    {goalItem.title} - Target {goalItem.targetValue} {goalItem.unit} by {goalItem.dueDate}
                  </span>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="ghost-btn small-btn"
                      onClick={() => addFavoriteGoalToForm(goalItem)}
                    >
                      Add to Goals
                    </button>
                    <button
                      type="button"
                      className="ghost-btn small-btn"
                      onClick={() => editFavoriteGoal(goalItem)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="danger-btn small-btn"
                      onClick={() => removeFavoriteGoal(goalItem.title)}
                      aria-label="Remove favorite goal"
                      title="Remove"
                    >
                      <FaXmark />
                    </button>
                  </div>
                </li>
              ))
            ) : (
              <li>No favorite goals yet. Add from recommended goals.</li>
            )}
          </ul>
        </div>
      </section>

      <section className="card glass-card">
        <div className="ai-header">
          <h2>AI Coach Insights</h2>
          <div className="row-actions">
            <button type="button" className="ghost-btn" onClick={handleAiPrefill} disabled={loading}>
              AI Fill Forms
            </button>
            <button onClick={fetchAiInsights} disabled={loading}>
              Generate Insights
            </button>
          </div>
        </div>
        <div className="ai-grid">
          <article>
            <h3>Insights</h3>
            <ul className="list">
              {coachPlan.insights.length ? (
                coachPlan.insights.map((item, index) => <li key={`${item}-${index}`}>{item}</li>)
              ) : (
                <li>No insights yet. Click the button above.</li>
              )}
            </ul>
          </article>
          <article>
            <div className="ai-section-header">
              <h3>Recommended Exercises</h3>
              <button
                type="button"
                className="ghost-btn small-btn"
                onClick={refreshRecommendedExercises}
              >
                Refresh
              </button>
            </div>
            <ul className="list">
              {coachPlan.recommendedExercises.length ? (
                uniqueItems(coachPlan.recommendedExercises).map((item, index) => (
                  <li key={`${item}-${index}`} className="row-item">
                    <span>{item}</span>
                    <button
                      type="button"
                      className="ghost-btn small-btn icon-btn"
                      onClick={() => addFavoriteExercise(item)}
                      aria-label="Favorite exercise"
                      title="Favorite"
                    >
                      <FaRegBookmark />
                    </button>
                  </li>
                ))
              ) : (
                <li>Generate AI insights to see exercise recommendations.</li>
              )}
            </ul>
          </article>
          <article>
            <div className="ai-section-header">
              <h3>Recommended Goals & Timeframes</h3>
              <button
                type="button"
                className="ghost-btn small-btn"
                onClick={refreshRecommendedGoalsAndTimeframes}
              >
                Refresh
              </button>
            </div>
            <ul className="list">
              {recommendedGoalsWithTimeframes.length ? (
                recommendedGoalsWithTimeframes.map((item, index) => (
                  <li key={`${item.goalTitle}-${index}`} className="row-item">
                    <span>
                      <strong>{item.goalTitle}</strong> - {item.timeframe}
                    </span>
                    <button
                      type="button"
                      className="ghost-btn small-btn icon-btn"
                      onClick={() => addFavoriteGoal(item.goalTitle)}
                      aria-label="Favorite goal"
                      title="Favorite"
                    >
                      <FaBookmark />
                    </button>
                  </li>
                ))
              ) : (
                <li>Generate AI insights to see recommended goals and target timelines.</li>
              )}
            </ul>
          </article>
          <article>
            <h3>Goals to Focus On</h3>
            <ul className="list">
              {prioritizedFocusGoals.length ? (
                prioritizedFocusGoals.map((item, index) => (
                  <li key={`${item.goalTitle}-${index}`} className="focus-goal-item">
                    <div className="focus-goal-title">
                      {item.isTopPriority ? "⭐ " : ""}
                      <strong>{item.goalTitle}</strong>
                    </div>
                    <div className="focus-goal-reason">{item.reason}</div>
                  </li>
                ))
              ) : (
                <li>Generate AI insights to see priority goals.</li>
              )}
            </ul>
          </article>
        </div>

        <div className="ask-coach">
          <h3>Ask Coach</h3>
          <div className="chat-window">
            {coachChat.length ? (
              coachChat.map((entry, index) => (
                <div
                  key={`${entry.role}-${index}`}
                  className={`chat-bubble ${entry.role === "user" ? "user" : "coach"}`}
                >
                  <strong>{entry.role === "user" ? "You" : "Coach"}:</strong> {entry.text}
                </div>
              ))
            ) : (
              <p className="chat-placeholder">
                Ask a question like: "What should I do this week to improve endurance?"
              </p>
            )}
          </div>
          <form className="ask-form" onSubmit={handleAskCoach}>
            <input
              value={coachQuestion}
              onChange={(event) => setCoachQuestion(event.target.value)}
              placeholder="Ask the coach anything about your training..."
              required
            />
            <button type="submit" disabled={loading}>
              Send
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}

function LoginPage({ onAuthSuccess, loading, setLoading }) {
  return (
    <main className="page auth-page">
      <header className="hero">
        <h1 className="gradient-text">Fitness Tracker</h1>
        <p>Track workouts, manage goals, and use AI coaching to stay consistent.</p>
      </header>
      <AuthSection onAuthSuccess={onAuthSuccess} loading={loading} setLoading={setLoading} />
    </main>
  );
}

function AboutPage({ token }) {
  return (
    <main className="page auth-page">
      <section className="card glass-card about-card">
        <h1 className="gradient-text">About Me</h1>
        <p>
          <strong>Name:</strong> Roydon Hampton
        </p>
        <p>
          <strong>Class:</strong> Program World Wide Web Server CPS*3500*02
        </p>
        <p>
          <strong>Why the website was created:</strong> This project was built to solve a common
          challenge in fitness: people start strong, but lose consistency without clear structure
          and feedback. The website gives users one place to log workouts, track measurable goals,
          visualize progress, and receive practical AI coaching suggestions that adapt to their
          activity. The goal is to turn fitness planning into a simple daily system that helps
          users stay accountable, improve gradually, and make smarter training decisions over time.
        </p>
        <p>
          <strong>GitHub:</strong>{" "}
          <a href="https://github.com/RoyHamp1" target="_blank" rel="noreferrer">
            https://github.com/RoyHamp1
          </a>
        </p>
        <div className="row-actions">
          <Link to={token ? "/dashboard" : "/login"} className="nav-link-btn back-nav-btn">
            Back
          </Link>
        </div>
      </section>
    </main>
  );
}

function ProtectedRoute({ token, children }) {
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function App() {
  const [token, setToken] = useState(localStorage.getItem("fitness-token") || "");
  const [userName, setUserName] = useState(localStorage.getItem("fitness-user-name") || "");
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useState(localStorage.getItem("fitness-theme") || "light");

  useEffect(() => {
    document.body.setAttribute("data-theme", theme);
    localStorage.setItem("fitness-theme", theme);
  }, [theme]);

  function onAuthSuccess(nextToken, user) {
    setToken(nextToken);
    setUserName(user.name);
    localStorage.setItem("fitness-token", nextToken);
    localStorage.setItem("fitness-user-name", user.name);
  }

  function handleLogout() {
    setToken("");
    setUserName("");
    localStorage.removeItem("fitness-token");
    localStorage.removeItem("fitness-user-name");
  }

  function handleToggleTheme() {
    setTheme((previous) => (previous === "light" ? "dark" : "light"));
  }

  return (
    <Routes>
      <Route
        path="/login"
        element={<LoginPage onAuthSuccess={onAuthSuccess} loading={loading} setLoading={setLoading} />}
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute token={token}>
            <Dashboard
              token={token}
              userName={userName}
              onLogout={handleLogout}
              theme={theme}
              onToggleTheme={handleToggleTheme}
            />
          </ProtectedRoute>
        }
      />
      <Route path="/about" element={<AboutPage token={token} />} />
      <Route path="/" element={<Navigate to={token ? "/dashboard" : "/login"} replace />} />
      <Route path="*" element={<Navigate to={token ? "/dashboard" : "/login"} replace />} />
    </Routes>
  );
}

export default App;
