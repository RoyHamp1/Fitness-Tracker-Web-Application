import OpenAI from "openai";

function pickTopGoalTitles(goals) {
  const activeGoals = goals.filter((goal) => !goal.completed).slice(0, 3);
  if (!activeGoals.length) {
    return ["Create a consistent workout routine"];
  }
  return activeGoals.map((goal) => goal.title);
}

function buildFallbackInsights(workouts, goals) {
  const totalMinutes = workouts.reduce((sum, workout) => sum + workout.durationMinutes, 0);
  const totalCalories = workouts.reduce((sum, workout) => sum + workout.caloriesBurned, 0);
  const avgMinutes = workouts.length ? Math.round(totalMinutes / workouts.length) : 0;
  const activeGoals = goals.filter((goal) => !goal.completed).length;

  return [
    `You logged ${workouts.length} workouts with ${totalMinutes} total minutes.`,
    avgMinutes > 0
      ? `Average workout length is ${avgMinutes} minutes.`
      : "No workout duration data is available yet.",
    totalCalories > 0
      ? `You burned approximately ${totalCalories} calories in total.`
      : "Start tracking calories burned to unlock deeper energy trends.",
    activeGoals > 0
      ? `You currently have ${activeGoals} active goal(s). Prioritize one this week.`
      : "Create a goal to keep momentum and make progress measurable."
  ];
}

function buildFallbackCoachPlan(workouts, goals) {
  const minutesPerSession = workouts.length
    ? Math.max(
        Math.round(
          workouts.reduce((sum, workout) => sum + workout.durationMinutes, 0) / workouts.length
        ),
        20
      )
    : 30;

  return {
    insights: buildFallbackInsights(workouts, goals),
    recommendedExercises: [
      `Strength training 3x/week (${minutesPerSession}-${minutesPerSession + 15} min)`,
      "Cardio sessions 2x/week (running, cycling, or brisk walking)",
      "Core + mobility 2x/week (planks, stretching, yoga)"
    ],
    recommendedTimeframes: [
      "2-week focus: build consistency (at least 4 sessions/week).",
      "6-week focus: increase workout duration or intensity by 10-15%.",
      "12-week focus: reassess metrics and set next milestone."
    ],
    focusGoals: pickTopGoalTitles(goals)
  };
}

export async function generateInsights({ workouts, goals }) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return {
      source: "fallback",
      ...buildFallbackCoachPlan(workouts, goals)
    };
  }

  const client = new OpenAI({ apiKey });
  const prompt = `
You are a fitness coach assistant.
Given this user data, return JSON only with this exact schema:
{
  "insights": string[4],
  "recommendedExercises": string[3],
  "recommendedTimeframes": string[3],
  "focusGoals": string[3]
}
- Keep each item concise and actionable.
- "recommendedExercises" should include exercise type + frequency.
- "recommendedTimeframes" should include practical short and medium-term targets.
- "focusGoals" should name which goals the user should prioritize now.
- workouts: ${JSON.stringify(workouts)}
- goals: ${JSON.stringify(goals)}
  `.trim();

  const response = await client.responses.create({
    model: "gpt-4.1-mini",
    input: prompt
  });

  const text = response.output_text || "{}";
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {
      source: "fallback",
      ...buildFallbackCoachPlan(workouts, goals)
    };
  }

  const fallback = buildFallbackCoachPlan(workouts, goals);
  const safeArray = (value, count, defaultValue) =>
    Array.isArray(value) && value.length
      ? value.map((item) => String(item)).filter(Boolean).slice(0, count)
      : defaultValue;

  return {
    source: "openai",
    insights: safeArray(parsed.insights, 4, fallback.insights),
    recommendedExercises: safeArray(parsed.recommendedExercises, 3, fallback.recommendedExercises),
    recommendedTimeframes: safeArray(
      parsed.recommendedTimeframes,
      3,
      fallback.recommendedTimeframes
    ),
    focusGoals: safeArray(parsed.focusGoals, 3, fallback.focusGoals)
  };
}

export async function askCoach({ workouts, goals, question }) {
  const fallbackReply = [
    "Based on your current activity, focus on consistency first: 4 sessions this week.",
    "Prioritize one strength session, one cardio session, and one recovery-focused mobility session.",
    "Use your active goals to choose your next workout and review progress every 7 days."
  ].join(" ");

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return { source: "fallback", reply: fallbackReply };
  }

  const client = new OpenAI({ apiKey });
  const aboutMeContext = {
    name: "Roydon Hampton",
    class: "Program World Wide Web Server CPS*3500*02",
    projectReason:
      "The website was created to help users stay consistent with workouts, track measurable goals, and use AI guidance to improve over time.",
    github: "https://github.com/RoyHamp1"
  };

  const prompt = `
You are a personal fitness coach.
Answer the user's question using their workout and goal history.
If the user asks about the creator or project background, use this About Me context:
${JSON.stringify(aboutMeContext)}
Keep the response practical, concise, and action-oriented in 4-8 sentences.
- workouts: ${JSON.stringify(workouts)}
- goals: ${JSON.stringify(goals)}
- question: ${question}
  `.trim();

  try {
    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input: prompt
    });
    const reply = (response.output_text || "").trim();
    return { source: "openai", reply: reply || fallbackReply };
  } catch {
    return { source: "fallback", reply: fallbackReply };
  }
}

function buildFallbackPrefill(workouts, goals) {
  const latestWorkoutType = workouts[0]?.type || "Strength Training";
  const workoutDraft = {
    type: latestWorkoutType,
    durationMinutes: 35,
    caloriesBurned: 260,
    date: new Date().toISOString().slice(0, 10)
  };

  const activeGoal = goals.find((goal) => !goal.completed);
  const title = activeGoal?.title || "Create a consistent workout routine";
  const isWeightGoal =
    title === "Gain healthy body weight" || title === "Lose body fat and improve definition";
  const goalDraft = {
    title,
    targetValue: isWeightGoal ? 160 : 4,
    unit: isWeightGoal ? "lbs" : "sessions",
    dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString().slice(0, 10)
  };

  return {
    message:
      "I filled both Add Workout and Add Goal with suggested values. Review and edit anything before saving.",
    workoutDraft,
    goalDraft
  };
}

export async function generatePrefill({ workouts, goals }) {
  const fallback = buildFallbackPrefill(workouts, goals);
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return { source: "fallback", ...fallback };
  }

  const client = new OpenAI({ apiKey });
  const prompt = `
You are a fitness coach assistant.
Return JSON only with this schema:
{
  "message": string,
  "workoutDraft": {
    "type": string,
    "durationMinutes": number,
    "caloriesBurned": number,
    "date": "YYYY-MM-DD"
  },
  "goalDraft": {
    "title": string,
    "targetValue": number,
    "unit": string,
    "dueDate": "YYYY-MM-DD"
  }
}
The message must explicitly say that fields were auto-filled and not saved yet.
- workouts: ${JSON.stringify(workouts)}
- goals: ${JSON.stringify(goals)}
  `.trim();

  try {
    const response = await client.responses.create({
      model: "gpt-4.1-mini",
      input: prompt
    });
    const text = response.output_text || "{}";
    const parsed = JSON.parse(text);

    return {
      source: "openai",
      message: String(parsed.message || fallback.message),
      workoutDraft: {
        type: String(parsed.workoutDraft?.type || fallback.workoutDraft.type),
        durationMinutes: Number(
          parsed.workoutDraft?.durationMinutes || fallback.workoutDraft.durationMinutes
        ),
        caloriesBurned: Number(
          parsed.workoutDraft?.caloriesBurned || fallback.workoutDraft.caloriesBurned
        ),
        date: String(parsed.workoutDraft?.date || fallback.workoutDraft.date)
      },
      goalDraft: {
        title: String(parsed.goalDraft?.title || fallback.goalDraft.title),
        targetValue: Number(parsed.goalDraft?.targetValue || fallback.goalDraft.targetValue),
        unit: String(parsed.goalDraft?.unit || fallback.goalDraft.unit),
        dueDate: String(parsed.goalDraft?.dueDate || fallback.goalDraft.dueDate)
      }
    };
  } catch {
    return { source: "fallback", ...fallback };
  }
}
