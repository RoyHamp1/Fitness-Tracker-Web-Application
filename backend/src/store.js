import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isVercel = Boolean(process.env.VERCEL);
const dataDirectory = isVercel ? "/tmp/fitness-tracker-data" : path.resolve(__dirname, "../data");
const dataFilePath = path.join(dataDirectory, "db.json");
let canPersistToFile = true;

function ensureDataFile() {
  if (!canPersistToFile) {
    return;
  }

  try {
    if (!existsSync(dataDirectory)) {
      mkdirSync(dataDirectory, { recursive: true });
    }

    if (!existsSync(dataFilePath)) {
      writeFileSync(
        dataFilePath,
        JSON.stringify({ users: [], workouts: [], goals: [] }, null, 2),
        "utf-8"
      );
    }
  } catch {
    canPersistToFile = false;
  }
}

function loadDb() {
  ensureDataFile();

  try {
    const raw = readFileSync(dataFilePath, "utf-8");
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      workouts: Array.isArray(parsed.workouts) ? parsed.workouts : [],
      goals: Array.isArray(parsed.goals) ? parsed.goals : []
    };
  } catch {
    return { users: [], workouts: [], goals: [] };
  }
}

export const db = loadDb();

export function persistDb() {
  if (!canPersistToFile) {
    return;
  }
  ensureDataFile();
  try {
    writeFileSync(dataFilePath, JSON.stringify(db, null, 2), "utf-8");
  } catch {
    canPersistToFile = false;
  }
}

export function getUserByEmail(email) {
  return db.users.find((user) => user.email.toLowerCase() === email.toLowerCase());
}

export function getUserByLoginIdentifier(identifier) {
  const normalized = identifier.toLowerCase();
  return db.users.find(
    (user) => user.email.toLowerCase() === normalized || user.name.toLowerCase() === normalized
  );
}

export function sanitizeUser(user) {
  const { passwordHash, ...safeUser } = user;
  return safeUser;
}
