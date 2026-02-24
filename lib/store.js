import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, "..", "data");
const dataFile = path.join(dataDir, "store.json");

const defaultData = {
  nextUserId: 1,
  nextCompletionId: 1,
  users: [],
  completions: [],
};

let writeQueue = Promise.resolve();

function dateKey(input = new Date()) {
  const d = new Date(input);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function previousDateKey(key) {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() - 1);
  return dateKey(d);
}

function nextDateKey(key) {
  const d = new Date(`${key}T00:00:00`);
  d.setDate(d.getDate() + 1);
  return dateKey(d);
}

function buildDateKeySetForUserCompletions(state, userId) {
  return new Set(
    state.completions
      .filter((c) => c.user_id === Number(userId))
      .map((c) => dateKey(c.created_at))
  );
}

function applyMissPenalty(state, user) {
  const today = dateKey();
  const yesterday = previousDateKey(today);
  const completionDays = buildDateKeySetForUserCompletions(state, user.id);

  let cursor = user.last_penalty_check || dateKey(user.created_at);
  while (cursor < yesterday) {
    cursor = nextDateKey(cursor);
    if (!completionDays.has(cursor)) {
      user.confidence_points = Math.max(0, user.confidence_points - 1);
      user.current_streak = Math.max(0, user.current_streak - 1);
    }
  }

  user.last_penalty_check = today;
}

async function ensureStore() {
  await fs.mkdir(dataDir, { recursive: true });
  try {
    await fs.access(dataFile);
  } catch {
    await fs.writeFile(dataFile, JSON.stringify(defaultData, null, 2), "utf8");
  }
}

async function readData() {
  await ensureStore();
  const raw = await fs.readFile(dataFile, "utf8");
  return JSON.parse(raw);
}

function enqueueWrite(mutator) {
  writeQueue = writeQueue
    .catch(() => undefined)
    .then(async () => {
    const data = await readData();
    const next = await mutator(data);
    await fs.writeFile(dataFile, JSON.stringify(next, null, 2), "utf8");
    return next;
  });
  return writeQueue;
}

export async function findUserByEmail(email) {
  const data = await readData();
  return (
    data.users.find((u) => u.email.toLowerCase() === String(email).toLowerCase()) ||
    null
  );
}

export async function findUserById(id) {
  const data = await readData();
  return data.users.find((u) => u.id === Number(id)) || null;
}

export async function createUser({
  name,
  email,
  password_hash,
  grade_level,
  section,
  is_admin = false,
}) {
  const data = await enqueueWrite((state) => {
    const exists = state.users.some(
      (u) => u.email.toLowerCase() === String(email).toLowerCase()
    );
    if (exists) {
      const err = new Error("Email already exists");
      err.code = "DUPLICATE_EMAIL";
      throw err;
    }

    const user = {
      id: state.nextUserId++,
      name,
      email,
      password_hash,
      grade_level,
      section,
      is_admin: Boolean(is_admin),
      confidence_points: 0,
      current_streak: 0,
      created_at: new Date().toISOString(),
      last_penalty_check: dateKey(),
    };

    state.users.push(user);
    return state;
  });

  return data.users[data.users.length - 1];
}

export async function listCompletionsByUserId(userId) {
  const data = await readData();
  return data.completions.filter((c) => c.user_id === Number(userId));
}

export async function completeTask(userId, taskDayNumber) {
  return enqueueWrite((state) => {
    const user = state.users.find((u) => u.id === Number(userId));
    if (!user) {
      const err = new Error("User not found");
      err.code = "USER_NOT_FOUND";
      throw err;
    }

    applyMissPenalty(state, user);
    const today = dateKey();
    const alreadyCompletedToday = state.completions.some(
      (c) => c.user_id === Number(userId) && dateKey(c.created_at) === today
    );
    if (alreadyCompletedToday) {
      const err = new Error("Task already completed for today");
      err.code = "ALREADY_COMPLETED_TODAY";
      throw err;
    }

    state.completions.push({
      id: state.nextCompletionId++,
      user_id: Number(userId),
      task_day_number: Number(taskDayNumber),
      created_at: new Date().toISOString(),
    });

    user.confidence_points += 1;
    user.current_streak += 1;
    user.last_penalty_check = today;

    return state;
  });
}

export async function syncUserProgress(userId) {
  const data = await enqueueWrite((state) => {
    const user = state.users.find((u) => u.id === Number(userId));
    if (!user) {
      const err = new Error("User not found");
      err.code = "USER_NOT_FOUND";
      throw err;
    }
    applyMissPenalty(state, user);
    return state;
  });
  return data.users.find((u) => u.id === Number(userId)) || null;
}

export async function syncAllUsersProgress() {
  return enqueueWrite((state) => {
    for (const user of state.users) {
      applyMissPenalty(state, user);
    }
    return state;
  });
}

export async function listUsers() {
  const data = await readData();
  return data.users;
}
