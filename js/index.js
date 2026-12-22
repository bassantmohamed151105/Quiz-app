import Quiz from './quiz.js';
import Question, { unlockAudio } from './question.js';
const quizOptionsForm = document.getElementById('quizOptions');
const playerNameInput = document.getElementById('playerName');
const categoryInput = document.getElementById('categoryMenu');
const difficultyOptions = document.getElementById('difficultyOptions');
const questionsNumber = document.getElementById('questionsNumber');
const startQuizBtn = document.getElementById('startQuiz');
const questionsContainer = document.querySelector('.questions-container');
let currentQuiz = null;
function getValue(element) {
  if (!element) return '';
  return element.value
    ?? element.dataset.value
    ?? element.parentElement.querySelector('input[type="hidden"]')?.value
    ?? '';
}
function showLoading() {
  questionsContainer.innerHTML = `
    <div class="loading-overlay">
      <div class="loading-spinner"></div>
      <p class="loading-text">LOADING QUESTIONS...</p>
    </div>`;
}
function hideLoading() {
  questionsContainer.querySelector('.loading-overlay')?.remove();
}
function showError(message) {
  questionsContainer.innerHTML = `
    <div class="game-card error-card">
      <div class="error-icon"><i class="fa-solid fa-triangle-exclamation"></i></div>
      <h3 class="error-title">Oops! Something went wrong</h3>
      <p class="error-message"></p>
      <button class="btn-play retry-btn" type="button"><i class="fa-solid fa-rotate-right"></i> Try Again</button>
    </div>`;
  questionsContainer.querySelector('.error-message').textContent = message;
  questionsContainer.querySelector('.retry-btn').addEventListener('click', resetToStart);
}
function validateForm() {
  const value = Number(questionsNumber.value);
  if (!questionsNumber.value) return { isValid: false, error: 'Enter the number of questions.' };
  if (!Number.isInteger(value) || value < 1 || value > 50) {
    return { isValid: false, error: 'Choose a number from 1 to 50.' };
  }
  return { isValid: true, error: null };
}
function showFormError(message) {
  document.querySelector('.form-error')?.remove();
  const error = document.createElement('div');
  error.className = 'form-error';
  error.innerHTML = `<i class="fa-solid fa-circle-exclamation"></i> ${message}`;
  startQuizBtn.before(error);
  setTimeout(() => {
    error.style.transition = 'opacity 0.3s';
    error.style.opacity = '0';
    setTimeout(() => error.remove(), 300);
  }, 3000);
}
function resetToStart() {
  questionsContainer.innerHTML = '';
  quizOptionsForm.reset();
  quizOptionsForm.querySelectorAll('.custom-select').forEach((select) => {
    const value = select.id === 'difficultySelect' ? 'easy' : '';
    select.querySelector(`.custom-select-option[data-value="${value}"]`)?.click();
  });
  quizOptionsForm.classList.remove('hidden');
  currentQuiz = null;
}
async function startQuiz() {
  unlockAudio();
  const { isValid, error } = validateForm();
  if (!isValid) {
    showFormError(error);
    return;
  }
  currentQuiz = new Quiz(
    getValue(categoryInput),
    getValue(difficultyOptions),
    questionsNumber.value,
    playerNameInput.value.trim() || 'Player'
  );
  quizOptionsForm.classList.add('hidden');
  showLoading();
  try {
    await currentQuiz.getQuestions();
    hideLoading();
    if (!currentQuiz.questions.length) throw new Error('No questions found.');
    new Question(currentQuiz, questionsContainer, resetToStart).displayQuestion();
  } catch (err) {
    hideLoading();
    showError(err.message);
  }
}
startQuizBtn.addEventListener('click', (e) => {
  e.preventDefault();
  startQuiz();
});
quizOptionsForm.addEventListener('submit', (e) => e.preventDefault());
questionsNumber.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    startQuiz();
  }
});