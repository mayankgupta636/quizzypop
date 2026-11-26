import { STORAGE_KEYS } from "./config.js";
import { uid } from "./utils.js";

const readJson = (key, fallback) => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch (err) {
    console.error("Failed to parse storage", err);
    return fallback;
  }
};

const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error("Failed to write storage", err);
  }
};

const normalizeCustomQuiz = (quiz) => {
  const enriched = { ...quiz };
  enriched.isCustom = true;
  if (!enriched.shareCode) {
    enriched.shareCode = uid("share");
  }
  if (!enriched.owner) {
    enriched.owner = { username: "legacy", name: "Teacher" };
  }
  return enriched;
};

export const Storage = {
  readAttempts() {
    return readJson(STORAGE_KEYS.attempts, []);
  },
  appendAttempt(attempt) {
    const attempts = Storage.readAttempts();
    attempts.unshift(attempt);
    writeJson(STORAGE_KEYS.attempts, attempts);
  },
  clearAttempts() {
    writeJson(STORAGE_KEYS.attempts, []);
  },
  getActiveAttempt() {
    return readJson(STORAGE_KEYS.activeAttempt, null);
  },
  saveActiveAttempt(payload) {
    writeJson(STORAGE_KEYS.activeAttempt, payload);
  },
  clearActiveAttempt() {
    localStorage.removeItem(STORAGE_KEYS.activeAttempt);
  },
  saveTheme(theme) {
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  },
  readTheme() {
    return localStorage.getItem(STORAGE_KEYS.theme) || "dark";
  },
  exportAttempts() {
    const attempts = Storage.readAttempts();
    return JSON.stringify(attempts, null, 2);
  },
  readCustomQuizzes() {
    const raw = readJson(STORAGE_KEYS.customQuizzes, []);
    const normalized = raw.map(normalizeCustomQuiz);
    writeJson(STORAGE_KEYS.customQuizzes, normalized);
    return normalized;
  },
  saveCustomQuizzes(quizzes) {
    writeJson(STORAGE_KEYS.customQuizzes, quizzes.map(normalizeCustomQuiz));
  },
  addCustomQuiz(quiz) {
    const existing = Storage.readCustomQuizzes();
    existing.unshift(normalizeCustomQuiz(quiz));
    Storage.saveCustomQuizzes(existing);
  },
  removeCustomQuiz(quizId) {
    const filtered = Storage.readCustomQuizzes().filter((quiz) => quiz.id !== quizId);
    Storage.saveCustomQuizzes(filtered);
  }
};
