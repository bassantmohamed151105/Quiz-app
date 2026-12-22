/**
 * ============================================
 * QUIZ CLASS
 * ============================================
 * 
 * This class manages the entire quiz game state.
 * 
 * PROPERTIES TO CREATE:
 * - category (string) - The selected category ID
 * - difficulty (string) - easy, medium, or hard
 * - numberOfQuestions (number) - How many questions
 * - playerName (string) - The player's name
 * - score (number) - Current score, starts at 0
 * - questions (array) - Questions from API, starts empty
 * - currentQuestionIndex (number) - Which question we're on, starts at 0
 * 
 * METHODS TO IMPLEMENT:
 * - constructor(category, difficulty, numberOfQuestions, playerName)
 * - async getQuestions() - Fetch questions from API
 * - buildApiUrl() - Create the API URL with parameters
 * - incrementScore() - Add 1 to score
 * - getCurrentQuestion() - Get the current question object
 * - nextQuestion() - Move to next question, return true/false
 * - isComplete() - Check if quiz is finished
 * - getScorePercentage() - Calculate percentage (0-100)
 * - saveHighScore() - Save to localStorage
 * - getHighScores() - Load from localStorage
 * - isHighScore() - Check if current score qualifies
 * - endQuiz() - Generate results screen HTML
 * 
 */


export default class Quiz {
  constructor(category, difficulty, numberOfQuestions, playerName) {
    this.category = category;
    this.difficulty = difficulty;
    this.numberOfQuestions = Number(numberOfQuestions);
    this.playerName = playerName;
    this.score = 0;
    this.questions = [];
    this.currentQuestionIndex = 0;
  }

  buildApiUrl() {
    const params = new URLSearchParams();
    params.set("amount", String(this.numberOfQuestions));

    if (this.category && this.category !== "all" && this.category !== "any") {
      params.set("category", this.category);
    }

    if (this.difficulty && this.difficulty !== "all" && this.difficulty !== "any") {
      params.set("difficulty", this.difficulty);
    }

    return `https://opentdb.com/api.php?${params.toString()}`;
  }

  async getQuestions() {
    const url = this.buildApiUrl();
    const response = await fetch(url);

    if (response.status === 429) {
      throw new Error("Too many requests. Please wait 5 seconds and try again.");
    }

    if (!response.ok) {
      throw new Error("Failed to fetch questions. Please check your connection.");
    }

    const data = await response.json();

    if (data.response_code === 1) {
      throw new Error("Not enough questions for these settings. Try a smaller number or different category.");
    }

    if (data.response_code === 5) {
      throw new Error("Rate limit reached. Please wait 5 seconds and try again.");
    }

    if (data.response_code !== 0 || !Array.isArray(data.results)) {
      throw new Error("Could not load questions. Please try again.");
    }

    this.questions = data.results;
    this.currentQuestionIndex = 0;
    this.score = 0;
    return this.questions;
  }

  incrementScore() {
    this.score += 1;
  }

  getCurrentQuestion() {
    if (this.currentQuestionIndex < 0 || this.currentQuestionIndex >= this.questions.length) {
      return null;
    }
    return this.questions[this.currentQuestionIndex];
  }

  nextQuestion() {
    this.currentQuestionIndex += 1;
    return !this.isComplete();
  }

  isComplete() {
    return this.currentQuestionIndex >= this.questions.length;
  }

  getScorePercentage() {
    if (!this.numberOfQuestions) {
      return 0;
    }
    return Math.round((this.score / this.numberOfQuestions) * 100);
  }

  getHighScores() {
    try {
      const stored = localStorage.getItem("quizHighScores");
      if (!stored) {
        return [];
      }
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  isHighScore() {
    const highScores = this.getHighScores();
    const currentPercentage = this.getScorePercentage();

    if (currentPercentage === 0) {
      return false;
    }

    if (highScores.length < 10) {
      return true;
    }

    const lowestPercentage = Math.min(...highScores.map((item) => item.percentage));
    return currentPercentage > lowestPercentage;
  }

  saveHighScore() {
    try {
      const highScores = this.getHighScores();
      const newEntry = {
        name: this.playerName,
        score: this.score,
        total: this.numberOfQuestions,
        percentage: this.getScorePercentage(),
        difficulty: this.difficulty || "any",
        date: new Date().toISOString()
      };

      highScores.push(newEntry);
      highScores.sort((a, b) => b.percentage - a.percentage || b.score - a.score);

      const topScores = highScores.slice(0, 10);
      localStorage.setItem("quizHighScores", JSON.stringify(topScores));
    } catch {
      return;
    }
  }

  escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  endQuiz() {
    const percentage = this.getScorePercentage();
    const newHighScore = this.isHighScore();

    if (newHighScore) {
      this.saveHighScore();
    }

    const highScores = this.getHighScores();

    const highScoreBadge = newHighScore
      ? `<div class="new-record-badge"><i class="fa-solid fa-star"></i> NEW HIGH SCORE!</div>`
      : "";

    const leaderboardItems = highScores
      .map(
        (entry, index) => `
          <li class="leaderboard-item ${["gold", "silver", "bronze"][index] || ""}">
            <span class="leaderboard-rank">#${index + 1}</span>
            <span class="leaderboard-name">${this.escapeHtml(entry.name)}</span>
            <span class="leaderboard-score">${entry.percentage}%</span>
          </li>
        `
      )
      .join("");

    const leaderboardSection = highScores.length
      ? `
        <div class="leaderboard">
          <h4 class="leaderboard-title"><i class="fa-solid fa-trophy"></i> Leaderboard</h4>
          <ul class="leaderboard-list">
            ${leaderboardItems}
          </ul>
        </div>
      `
      : "";

    return `
      <div class="game-card results-card">
        <h2 class="results-title">QUIZ COMPLETE!</h2>
        <div class="results-score-display">${this.score}/${this.numberOfQuestions}</div>
        <p class="results-percentage">${percentage}% Accuracy</p>
        ${highScoreBadge}
        ${leaderboardSection}
        <div class="action-buttons">
          <button class="btn-restart" type="button"><i class="fa-solid fa-rotate-right"></i> Play Again</button>
        </div>
      </div>
    `;
  }
}