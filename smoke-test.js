#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const dataPath = path.resolve("data/quizzes.json");
const payload = fs.readFileSync(dataPath, "utf-8");
const quizzes = JSON.parse(payload);

if (!Array.isArray(quizzes) || !quizzes.length) {
  throw new Error("quizzes.json must export a non-empty array");
}

let questionTotal = 0;

quizzes.forEach((quiz, quizIndex) => {
  if (!quiz.id || !quiz.title || !quiz.subject) {
    throw new Error(`Quiz at index ${quizIndex} must include id, title, and subject`);
  }
  if (!Number.isFinite(quiz.durationSeconds) || quiz.durationSeconds <= 0) {
    throw new Error(`Quiz '${quiz.id}' requires a positive durationSeconds`);
  }
  if (!Array.isArray(quiz.questions) || !quiz.questions.length) {
    throw new Error(`Quiz '${quiz.id}' must contain at least one question`);
  }
  quiz.questions.forEach((question, questionIndex) => {
    if (!question.id || !question.prompt) {
      throw new Error(`Question ${questionIndex} in quiz '${quiz.id}' lacks an id or prompt`);
    }
    if (!Array.isArray(question.options) || question.options.length < 2) {
      throw new Error(`Question '${question.id}' in quiz '${quiz.id}' needs at least two options`);
    }
    const correctOptions = question.options.filter((option) => option.isCorrect === true);
    if (correctOptions.length !== 1) {
      throw new Error(`Question '${question.id}' in quiz '${quiz.id}' must mark exactly one correct option`);
    }
    const optionIds = new Set(question.options.map((option) => option.id));
    if (optionIds.size !== question.options.length) {
      throw new Error(`Question '${question.id}' in quiz '${quiz.id}' contains duplicate option ids`);
    }
    questionTotal += 1;
  });
});

console.log(`✔ Quizzypop catalog OK (${quizzes.length} quizzes, ${questionTotal} questions).`);
