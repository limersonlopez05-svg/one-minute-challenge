import express from "express";
import { protect, requireAdmin } from "../middleware/auth.js";
import {
  completeTask,
  listUsers,
  listCompletionsByUserId,
  syncAllUsersProgress,
  syncUserProgress,
} from "../lib/store.js";

const router = express.Router();

const tasks = [
  "Day 1 - Self-Talk Habit: Sabihin sa sarili bago ang klase: Handa ako at kaya kong matuto kahit magkamali.",
  "Day 2 - Participation Habit: Sumagot ng kahit isang beses sa klase.",
  "Day 3 - Preparation Habit: Mag-review ng 1 minuto bago magsimula ang subject.",
  "Day 4 - Calmness Habit: 5 malalim na paghinga bago ang quiz.",
  "Day 5 - Reflection Day: Naging consistent ba ako? Mas naging confident ba ako sa klase? Ano ang goal ko next week?",
];

function habitStrengthLabel(streak) {
  if (streak >= 30) return "Automatic Confidence Model";
  if (streak >= 15) return "Strong Habit";
  if (streak >= 6) return "Growing Habit";
  return "Beginner";
}

function weeklyConsistencyLabel(daysCompleted) {
  if (daysCompleted >= 6) return "Habit Champion";
  if (daysCompleted >= 4) return "Strong Builder";
  if (daysCompleted >= 2) return "Improving";
  return "Fresh Start";
}

function dateKey(input = new Date()) {
  const d = new Date(input);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function dayDiffFrom(dateA, dateB = new Date()) {
  const a = new Date(`${dateKey(dateA)}T00:00:00`);
  const b = new Date(`${dateKey(dateB)}T00:00:00`);
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.max(0, Math.floor((b - a) / msPerDay));
}

function weeklyUniqueCompletionCount(completions) {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - 6);
  const startKey = dateKey(start);
  const todayKey = dateKey(today);

  const uniqueDays = new Set(
    completions
      .map((c) => dateKey(c.created_at))
      .filter((key) => key >= startKey && key <= todayKey)
  );

  return uniqueDays.size;
}

router.get("/", protect, async (req, res) => {
  const user = await syncUserProgress(req.user.id);
  const completions = await listCompletionsByUserId(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });

  const daysSinceStart = dayDiffFrom(user.created_at);
  const dayIndex = daysSinceStart % 5;
  const weeklyScore = weeklyUniqueCompletionCount(completions);
  const habitStrength = habitStrengthLabel(user.current_streak);
  const weeklyRank = weeklyConsistencyLabel(weeklyScore);

  res.json({
    user,
    completions,
    todayTask: tasks[dayIndex],
    dayIndex,
    habitStrength,
    weeklyScore,
    weeklyRank,
  });
});

router.post("/complete", protect, async (req, res) => {
  try {
    await completeTask(req.user.id, req.body.dayIndex);
    res.json({ message: "Task completed" });
  } catch (error) {
    if (error.code === "ALREADY_COMPLETED_TODAY") {
      return res.status(400).json({ message: "Task already completed today" });
    }
    res.status(500).json({ message: error.message || "Failed to complete task" });
  }
});

router.get("/overview", protect, requireAdmin, async (_req, res) => {
  await syncAllUsersProgress();
  const users = await listUsers();

  const summaries = await Promise.all(
    users.map(async (user) => {
      const completions = await listCompletionsByUserId(user.id);
      const weeklyScore = weeklyUniqueCompletionCount(completions);
      return {
        id: user.id,
        name: user.name,
        grade_level: user.grade_level,
        section: user.section,
        confidence_points: user.confidence_points,
        current_streak: user.current_streak,
        habitStrength: habitStrengthLabel(user.current_streak),
        weeklyScore,
        weeklyRank: weeklyConsistencyLabel(weeklyScore),
      };
    })
  );

  res.json({ users: summaries });
});

export default router;
