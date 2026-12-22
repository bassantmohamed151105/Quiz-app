const TIME_PER_QUESTION = 15;
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const audioContext = AudioCtx ? new AudioCtx() : null;
export function unlockAudio() {
  audioContext?.resume().catch(() => {});
}
function playSound(isCorrect) {
  if (!audioContext) return;
  const notes = isCorrect ? [660, 880] : [220, 160];
  notes.forEach((frequency, i) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const start = audioContext.currentTime + i * 0.15;
    oscillator.type = isCorrect ? 'sine' : 'sawtooth';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.15, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(start);
    oscillator.stop(start + 0.15);
  });
}
export default class Question {
  constructor(quiz, container, onQuizEnd) {
    this.quiz = quiz;
    this.container = container;
    this.onQuizEnd = onQuizEnd;
    this.questionData = quiz.getCurrentQuestion();
    this.index = quiz.currentQuestionIndex;
    this.question = this.decodeHtml(this.questionData.question);
    this.correctAnswer = this.decodeHtml(this.questionData.correct_answer);
    this.category = this.decodeHtml(this.questionData.category);
    this.wrongAnswers = this.questionData.incorrect_answers.map((a) => this.decodeHtml(a));
    this.allAnswers = this.shuffleAnswers();
    this.answered = false;
    this.timerInterval = null;
    this.timeRemaining = TIME_PER_QUESTION;
    this.handleKey = (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
      const button = this.buttons[Number(e.key) - 1];
      if (button) this.checkAnswer(button);
    };
  }
  decodeHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.documentElement.textContent;
  }
  shuffleAnswers() {
    if (this.questionData.type === 'boolean') return ['True', 'False'];
    const answers = [...this.wrongAnswers, this.correctAnswer];
    for (let i = answers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [answers[i], answers[j]] = [answers[j], answers[i]];
    }
    return answers;
  }
  getProgress() {
    return Math.round(((this.index + 1) / this.quiz.numberOfQuestions) * 100);
  }
  displayQuestion() {
    const safe = (text) => this.quiz.escapeHtml(text);
    const answers = this.allAnswers
      .map((answer, i) => `
        <button class="answer-btn" type="button" data-answer="${safe(answer)}">
          <span class="answer-key">${i + 1}</span>
          <span class="answer-text">${safe(answer)}</span>
        </button>`)
      .join('');
    const { difficulty } = this.questionData;
    const icons = { easy: 'fa-face-smile', medium: 'fa-face-meh', hard: 'fa-skull' };
    const round = `${this.index + 1}/${this.quiz.numberOfQuestions}`;
    this.container.innerHTML = `
      <div class="game-card question-card">
        <div class="xp-bar-container">
          <div class="xp-bar-header">
            <span class="xp-label"><i class="fa-solid fa-bolt"></i> Progress</span>
            <span class="xp-value">Question ${round}</span>
          </div>
          <div class="xp-bar"><div class="xp-bar-fill" style="width: ${this.getProgress()}%"></div></div>
        </div>
        <div class="stats-row">
          <div class="stat-badge category"><i class="fa-solid fa-bookmark"></i><span>${safe(this.category)}</span></div>
          <div class="stat-badge difficulty ${safe(difficulty)}"><i class="fa-solid ${icons[difficulty] || 'fa-circle-question'}"></i><span>${safe(difficulty)}</span></div>
          <div class="stat-badge timer"><i class="fa-solid fa-stopwatch"></i><span class="timer-value">${this.timeRemaining}</span>s</div>
          <div class="stat-badge counter"><i class="fa-solid fa-gamepad"></i><span>${round}</span></div>
        </div>
        <h2 class="question-text">${safe(this.question)}</h2>
        <div class="answers-grid">${answers}</div>
        <p class="keyboard-hint"><i class="fa-regular fa-keyboard"></i> Press 1-${this.allAnswers.length} to select</p>
        <div class="score-panel">
          <div class="score-item">
            <div class="score-item-label">Score</div>
            <div class="score-item-value">${this.quiz.score}</div>
          </div>
        </div>
      </div>`;
    this.addEventListeners();
    this.startTimer();
  }
  addEventListeners() {
    this.buttons = [...this.container.querySelectorAll('.answer-btn')];
    this.buttons.forEach((button) => button.addEventListener('click', () => this.checkAnswer(button)));
    document.addEventListener('keydown', this.handleKey);
  }
  removeEventListeners() {
    document.removeEventListener('keydown', this.handleKey);
  }
  startTimer() {
    const badge = this.container.querySelector('.timer');
    const value = this.container.querySelector('.timer-value');
    this.timerInterval = setInterval(() => {
      this.timeRemaining--;
      value.textContent = this.timeRemaining;
      if (this.timeRemaining <= 5) badge.classList.add('warning');
      if (this.timeRemaining <= 0) {
        this.stopTimer();
        this.handleTimeUp();
      }
    }, 1000);
  }
  stopTimer() {
    clearInterval(this.timerInterval);
  }
  handleTimeUp() {
    this.answered = true;
    this.removeEventListeners();
    this.highlightCorrectAnswer();
    this.buttons.forEach((button) => button.classList.add('disabled'));
    this.container.querySelector('.question-card')
      .insertAdjacentHTML('beforeend', `<div class="time-up-message"><i class="fa-solid fa-clock"></i> TIME'S UP!</div>`);
    playSound(false);
    this.animateQuestion(500);
  }
  checkAnswer(choiceElement) {
    if (this.answered) return;
    this.answered = true;
    this.stopTimer();
    this.removeEventListeners();
    const isCorrect = choiceElement.dataset.answer.toLowerCase() === this.correctAnswer.toLowerCase();
    if (isCorrect) {
      choiceElement.classList.add('correct');
      this.quiz.incrementScore();
      this.container.querySelector('.score-item-value').textContent = this.quiz.score;
    } else {
      choiceElement.classList.add('wrong');
      this.highlightCorrectAnswer();
    }
    playSound(isCorrect);
    this.buttons.forEach((button) => {
      if (button !== choiceElement) button.classList.add('disabled');
    });
    this.animateQuestion(500);
  }
  highlightCorrectAnswer() {
    this.buttons
      .find((button) => button.dataset.answer === this.correctAnswer)
      ?.classList.add('correct-reveal');
  }
  getNextQuestion() {
    if (this.quiz.nextQuestion()) {
      new Question(this.quiz, this.container, this.onQuizEnd).displayQuestion();
    } else {
      this.container.innerHTML = this.quiz.endQuiz();
      this.container.querySelector('.btn-restart').addEventListener('click', this.onQuizEnd);
    }
  }
  animateQuestion(duration) {
    setTimeout(() => {
      this.container.querySelector('.question-card').classList.add('exit');
      setTimeout(() => this.getNextQuestion(), duration);
    }, 1500);
  }
}