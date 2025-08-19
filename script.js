class QuizManager {
    constructor() {
        this.currentQuiz = null;
        this.currentQuestionIndex = 0;
        this.userAnswers = [];
        this.score = 0;
        this.timeRemaining = 0;
        this.timer = null;
        this.quizStartTime = null;
        this.hintsUsed = [];
        this.isLoggedIn = false;
        this.currentUser = null;
        
        this.init();
    }
    
    init() {
        this.loadQuizzes();
        this.setupEventListeners();
    }
    
    setupEventListeners() {
        // Modal event listeners
        const modal = document.getElementById('login-modal');
        const closeBtn = document.querySelector('.close');
        
        closeBtn.onclick = () => {
            modal.style.display = 'none';
        };
        
        window.onclick = (event) => {
            if (event.target === modal) {
                modal.style.display = 'none';
            }
        };
        
        // Form submissions
        document.getElementById('login-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleLogin();
        });
    }
    
    showSection(sectionId) {
        // Hide all sections
        document.querySelectorAll('.section').forEach(section => {
            section.classList.remove('active');
        });
        
        // Show target section with animation
        const targetSection = document.getElementById(sectionId);
        targetSection.classList.add('active', 'fade-in');
        
        // Load section-specific data
        if (sectionId === 'take-quiz') {
            this.loadQuizzes();
        }
    }
    
    async loadQuizzes() {
        try {
            const response = await fetch('api/get_quizzes.php');
            const quizzes = await response.json();
            
            const quizList = document.getElementById('quiz-list');
            quizList.innerHTML = '';
            
            quizzes.forEach(quiz => {
                const quizCard = document.createElement('div');
                quizCard.className = 'quiz-card';
                quizCard.innerHTML = `
                    <h3>${quiz.title}</h3>
                    <p>${quiz.description}</p>
                    <div class="quiz-meta">
                        <span><i class="fas fa-clock"></i> ${quiz.time_limit} minutes</span>
                        <span><i class="fas fa-question-circle"></i> Questions: ${quiz.question_count}</span>
                    </div>
                    <button onclick="quizManager.startQuiz(${quiz.id})" class="btn-primary">Start Quiz</button>
                `;
                quizList.appendChild(quizCard);
            });
        } catch (error) {
            console.error('Error loading quizzes:', error);
        }
    }
    
    async createQuiz() {
        const title = document.getElementById('quiz-title').value;
        const description = document.getElementById('quiz-description').value;
        const timeLimit = document.getElementById('quiz-time-limit').value;
        
        if (!title.trim()) {
            alert('Please enter a quiz title');
            return;
        }
        
        try {
            const response = await fetch('api/create_quiz.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    title,
                    description,
                    time_limit: timeLimit,
                    user_id: this.currentUser?.id || 1
                })
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.currentQuiz = { id: result.quiz_id, questions: [] };
                document.getElementById('questions-container').style.display = 'block';
                document.getElementById('quiz-form').style.display = 'none';
                this.addQuestion();
            } else {
                alert('Error creating quiz: ' + result.message);
            }
        } catch (error) {
            console.error('Error creating quiz:', error);
            alert('Error creating quiz');
        }
    }
    
    addQuestion() {
        const questionsList = document.getElementById('questions-list');
        const questionNumber = questionsList.children.length + 1;
        
        const questionDiv = document.createElement('div');
        questionDiv.className = 'question-item fade-in';
        questionDiv.innerHTML = `
            <h4>Question ${questionNumber}</h4>
            <div class="form-group">
                <label>Question Text:</label>
                <textarea class="question-text" rows="3" required></textarea>
            </div>
            <div class="form-group">
                <label>Question Image (optional):</label>
                <input type="file" class="question-image" accept="image/*">
            </div>
            <div class="form-group">
                <label>Question Type:</label>
                <select class="question-type" onchange="quizManager.updateQuestionType(this)">
                    <option value="multiple_choice">Multiple Choice</option>
                    <option value="true_false">True/False</option>
                </select>
            </div>
            <div class="form-group">
                <label>Time Limit (seconds):</label>
                <input type="number" class="question-time" min="10" max="300" value="30">
            </div>
            <div class="options-container">
                <h5>Answer Options:</h5>
                <div class="option-inputs">
                    <div class="option-input">
                        <input type="radio" name="correct-${questionNumber}" value="0">
                        <input type="text" placeholder="Option 1" required>
                    </div>
                    <div class="option-input">
                        <input type="radio" name="correct-${questionNumber}" value="1">
                        <input type="text" placeholder="Option 2" required>
                    </div>
                    <div class="option-input">
                        <input type="radio" name="correct-${questionNumber}" value="2">
                        <input type="text" placeholder="Option 3">
                    </div>
                    <div class="option-input">
                        <input type="radio" name="correct-${questionNumber}" value="3">
                        <input type="text" placeholder="Option 4">
                    </div>
                </div>
            </div>
            <div class="form-group">
                <label>Hint (optional):</label>
                <textarea class="question-hint" rows="2"></textarea>
            </div>
            <div class="form-group">
                <label>Explanation (optional):</label>
                <textarea class="question-explanation" rows="3"></textarea>
            </div>
            <button type="button" onclick="this.parentElement.remove()" class="btn-danger">Remove Question</button>
        `;
        
        questionsList.appendChild(questionDiv);
    }
    
    updateQuestionType(selectElement) {
        const questionItem = selectElement.closest('.question-item');
        const optionsContainer = questionItem.querySelector('.option-inputs');
        const questionNumber = Array.from(questionItem.parentElement.children).indexOf(questionItem) + 1;
        
        if (selectElement.value === 'true_false') {
            optionsContainer.innerHTML = `
                <div class="option-input">
                    <input type="radio" name="correct-${questionNumber}" value="0">
                    <input type="text" value="True" readonly>
                </div>
                <div class="option-input">
                    <input type="radio" name="correct-${questionNumber}" value="1">
                    <input type="text" value="False" readonly>
                </div>
            `;
        } else {
            optionsContainer.innerHTML = `
                <div class="option-input">
                    <input type="radio" name="correct-${questionNumber}" value="0">
                    <input type="text" placeholder="Option 1" required>
                </div>
                <div class="option-input">
                    <input type="radio" name="correct-${questionNumber}" value="1">
                    <input type="text" placeholder="Option 2" required>
                </div>
                <div class="option-input">
                    <input type="radio" name="correct-${questionNumber}" value="2">
                    <input type="text" placeholder="Option 3">
                </div>
                <div class="option-input">
                    <input type="radio" name="correct-${questionNumber}" value="3">
                    <input type="text" placeholder="Option 4">
                </div>
            `;
        }
    }
    
    async saveQuiz() {
        const questionItems = document.querySelectorAll('.question-item');
        const questions = [];
        
        for (let i = 0; i < questionItems.length; i++) {
            const item = questionItems[i];
            const questionText = item.querySelector('.question-text').value;
            const questionType = item.querySelector('.question-type').value;
            const questionTime = item.querySelector('.question-time').value;
            const questionHint = item.querySelector('.question-hint').value;
            const questionExplanation = item.querySelector('.question-explanation').value;
            const imageFile = item.querySelector('.question-image').files[0];
            
            if (!questionText.trim()) {
                alert(`Please enter text for question ${i + 1}`);
                return;
            }
            
            const options = [];
            const optionInputs = item.querySelectorAll('.option-input');
            let correctAnswer = -1;
            
            optionInputs.forEach((optionDiv, index) => {
                const radio = optionDiv.querySelector('input[type="radio"]');
                const text = optionDiv.querySelector('input[type="text"]').value;
                
                if (text.trim()) {
                    options.push({
                        text: text.trim(),
                        is_correct: radio.checked
                    });
                    
                    if (radio.checked) {
                        correctAnswer = index;
                    }
                }
            });
            
            if (options.length < 2) {
                alert(`Please provide at least 2 options for question ${i + 1}`);
                return;
            }
            
            if (correctAnswer === -1) {
                alert(`Please select the correct answer for question ${i + 1}`);
                return;
            }
            
            // Handle image upload
            let imagePath = null;
            if (imageFile) {
                const formData = new FormData();
                formData.append('image', imageFile);
                formData.append('quiz_id', this.currentQuiz.id);
                
                try {
                    const uploadResponse = await fetch('api/upload_image.php', {
                        method: 'POST',
                        body: formData
                    });
                    const uploadResult = await uploadResponse.json();
                    if (uploadResult.success) {
                        imagePath = uploadResult.image_path;
                    }
                } catch (error) {
                    console.error('Error uploading image:', error);
                }
            }
            
            questions.push({
                quiz_id: this.currentQuiz.id,
                question_text: questionText,
                question_type: questionType,
                time_limit: parseInt(questionTime),
                hint: questionHint,
                explanation: questionExplanation,
                image_path: imagePath,
                options: options
            });
        }
        
        try {
            const response = await fetch('api/save_questions.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ questions })
            });
            
            const result = await response.json();
            
            if (result.success) {
                alert('Quiz saved successfully!');
                this.showSection('home');
                
                // Reset form
                document.getElementById('quiz-form').reset();
                document.getElementById('questions-container').style.display = 'none';
                document.getElementById('quiz-form').style.display = 'block';
                document.getElementById('questions-list').innerHTML = '';
            } else {
                alert('Error saving quiz: ' + result.message);
            }
        } catch (error) {
            console.error('Error saving quiz:', error);
            alert('Error saving quiz');
        }
    }
    
    async startQuiz(quizId) {
        try {
            const response = await fetch(`api/get_quiz.php?id=${quizId}`);
            const quizData = await response.json();
            
            if (!quizData.success) {
                alert('Error loading quiz');
                return;
            }
            
            this.currentQuiz = quizData.quiz;
            this.currentQuestionIndex = 0;
            this.userAnswers = [];
            this.score = 0;
            this.hintsUsed = [];
            this.quizStartTime = new Date();
            
            document.getElementById('quiz-selection').style.display = 'none';
            document.getElementById('quiz-interface').style.display = 'block';
            
            this.displayQuestion();
        } catch (error) {
            console.error('Error starting quiz:', error);
            alert('Error starting quiz');
        }
    }
    
    displayQuestion() {
        const question = this.currentQuiz.questions[this.currentQuestionIndex];
        const totalQuestions = this.currentQuiz.questions.length;
        
        // Update progress
        const progressFill = document.querySelector('.progress-fill');
        const progressPercent = ((this.currentQuestionIndex + 1) / totalQuestions) * 100;
        progressFill.style.width = `${progressPercent}%`;
        
        document.querySelector('.question-counter').textContent = 
            `Question ${this.currentQuestionIndex + 1} of ${totalQuestions}`;
        
        // Display question
        document.getElementById('current-question').textContent = question.question_text;
        
        // Display image if exists
        const imageContainer = document.getElementById('question-image');
        if (question.image_path) {
            imageContainer.innerHTML = `
                <div class="question-image">
                    <img src="${question.image_path}" alt="Question image" />
                </div>
            `;
        } else {
            imageContainer.innerHTML = '';
        }
        
        // Display options
        const optionsContainer = document.getElementById('options-container');
        optionsContainer.innerHTML = '';
        
        question.options.forEach((option, index) => {
            const optionDiv = document.createElement('div');
            optionDiv.className = 'option';
            optionDiv.innerHTML = `
                <input type="radio" name="answer" value="${index}" id="option-${index}">
                <label for="option-${index}">${option.option_text}</label>
            `;
            
            optionDiv.addEventListener('click', () => {
                document.getElementById(`option-${index}`).checked = true;
                this.selectAnswer(index);
            });
            
            optionsContainer.appendChild(optionDiv);
        });
        
        // Reset hint and next button
        document.getElementById('hint-container').style.display = 'none';
        document.getElementById('next-btn').disabled = true;
        
        // Show hint button if hint exists
        const hintBtn = document.getElementById('hint-btn');
        if (question.hint && question.hint.trim()) {
            hintBtn.style.display = 'inline-block';
        } else {
            hintBtn.style.display = 'none';
        }
        
        // Start timer
        this.startTimer(question.time_limit || 30);
        
        // Add animation
        document.querySelector('.question-container').classList.add('fade-in');
        setTimeout(() => {
            document.querySelector('.question-container').classList.remove('fade-in');
        }, 500);
    }
    
    selectAnswer(answerIndex) {
        // Remove previous selections
        document.querySelectorAll('.option').forEach(option => {
            option.classList.remove('selected');
        });
        
        // Mark current selection
        document.querySelectorAll('.option')[answerIndex].classList.add('selected');
        
        // Enable next button
        document.getElementById('next-btn').disabled = false;
        
        // Store answer
        this.userAnswers[this.currentQuestionIndex] = answerIndex;
    }
    
    showHint() {
        const question = this.currentQuiz.questions[this.currentQuestionIndex];
        if (question.hint && question.hint.trim()) {
            document.getElementById('hint-text').textContent = question.hint;
            document.getElementById('hint-container').style.display = 'block';
            document.getElementById('hint-btn').style.display = 'none';
            
            // Track hint usage
            this.hintsUsed[this.currentQuestionIndex] = true;
        }
    }
    
    startTimer(timeLimit) {
        this.timeRemaining = timeLimit;
        this.updateTimerDisplay();
        
        this.timer = setInterval(() => {
            this.timeRemaining--;
            this.updateTimerDisplay();
            
            if (this.timeRemaining <= 0) {
                this.timeUp();
            }
        }, 1000);
    }
    
    updateTimerDisplay() {
        const timerElement = document.getElementById('time-remaining');
        timerElement.textContent = this.timeRemaining;
        
        // Change color based on remaining time
        const timerContainer = timerElement.parentElement;
        if (this.timeRemaining <= 10) {
            timerContainer.style.background = 'var(--danger-color)';
            timerContainer.classList.add('pulse');
        } else if (this.timeRemaining <= 30) {
            timerContainer.style.background = 'var(--accent-color)';
            timerContainer.classList.remove('pulse');
        } else {
            timerContainer.style.background = 'var(--secondary-color)';
            timerContainer.classList.remove('pulse');
        }
    }
    
    timeUp() {
        clearInterval(this.timer);
        alert('Time\'s up!');
        this.nextQuestion();
    }
    
    nextQuestion() {
        clearInterval(this.timer);
        
        // Calculate score for current question
        const question = this.currentQuiz.questions[this.currentQuestionIndex];
        const userAnswer = this.userAnswers[this.currentQuestionIndex];
        
        if (userAnswer !== undefined) {
            const correctAnswer = question.options.findIndex(option => option.is_correct);
            if (userAnswer === correctAnswer) {
                this.score++;
            }
        }
        
        this.currentQuestionIndex++;
        
        if (this.currentQuestionIndex < this.currentQuiz.questions.length) {
            this.displayQuestion();
        } else {
            this.showResults();
        }
    }
    
    async showResults() {
        const totalQuestions = this.currentQuiz.questions.length;
        const percentage = Math.round((this.score / totalQuestions) * 100);
        const timeTaken = Math.round((new Date() - this.quizStartTime) / 1000 / 60);
        
        // Hide quiz interface and show results
        document.getElementById('quiz-interface').style.display = 'none';
        document.getElementById('quiz-results').style.display = 'block';
        
        // Update score display
        document.getElementById('score-percentage').textContent = `${percentage}%`;
        document.getElementById('final-score').textContent = this.score;
        document.getElementById('total-questions').textContent = totalQuestions;
        document.getElementById('time-taken').textContent = timeTaken;
        
        // Animate score circle
        const scoreCircle = document.querySelector('.score-circle');
        const degrees = (percentage / 100) * 360;
        scoreCircle.style.background = `conic-gradient(var(--secondary-color) ${degrees}deg, var(--border-color) ${degrees}deg)`;
        
        // Show explanations
        this.showExplanations();
        
        // Save results to database
        if (this.isLoggedIn) {
            await this.saveQuizAttempt(timeTaken);
        }
    }
    
    showExplanations() {
        const explanationsContainer = document.getElementById('explanations-container');
        explanationsContainer.innerHTML = '<h3>Question Review:</h3>';
        
        this.currentQuiz.questions.forEach((question, index) => {
            const userAnswer = this.userAnswers[index];
            const correctAnswer = question.options.findIndex(option => option.is_correct);
            const isCorrect = userAnswer === correctAnswer;
            
            const explanationDiv = document.createElement('div');
            explanationDiv.className = 'explanation-item';
            
            let userAnswerText = 'No answer selected';
            if (userAnswer !== undefined) {
                userAnswerText = question.options[userAnswer].option_text;
            }
            
            explanationDiv.innerHTML = `
                <h4>Question ${index + 1}: ${isCorrect ? '✓' : '✗'}</h4>
                <p><strong>Question:</strong> ${question.question_text}</p>
                <p><strong>Your Answer:</strong> <span class="${isCorrect ? 'correct' : 'incorrect'}">${userAnswerText}</span></p>
                <p><strong>Correct Answer:</strong> <span class="correct">${question.options[correctAnswer].option_text}</span></p>
                ${question.explanation ? `<p><strong>Explanation:</strong> ${question.explanation}</p>` : ''}
                ${this.hintsUsed[index] ? '<p><em>💡 Hint was used for this question</em></p>' : ''}
            `;
            
            explanationsContainer.appendChild(explanationDiv);
        });
    }
    
    async saveQuizAttempt(timeTaken) {
        try {
            await fetch('api/save_attempt.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    user_id: this.currentUser.id,
                    quiz_id: this.currentQuiz.id,
                    score: this.score,
                    total_questions: this.currentQuiz.questions.length,
                    time_taken: timeTaken
                })
            });
        } catch (error) {
            console.error('Error saving quiz attempt:', error);
        }
    }
    
    retakeQuiz() {
        this.currentQuestionIndex = 0;
        this.userAnswers = [];
        this.score = 0;
        this.hintsUsed = [];
        this.quizStartTime = new Date();
        
        document.getElementById('quiz-results').style.display = 'none';
        document.getElementById('quiz-interface').style.display = 'block';
        
        this.displayQuestion();
    }
    
    async handleLogin() {
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        
        try {
            const response = await fetch('api/login.php', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ username, password })
            });
            
            const result = await response.json();
            
            if (result.success) {
                this.isLoggedIn = true;
                this.currentUser = result.user;
                document.getElementById('login-modal').style.display = 'none';
                alert('Login successful!');
            } else {
                alert('Login failed: ' + result.message);
            }
        } catch (error) {
            console.error('Error during login:', error);
            alert('Login error');
        }
    }
    
    showLoginModal() {
        document.getElementById('login-modal').style.display = 'block';
    }
}

// Global functions for HTML onclick events
function showSection(sectionId) {
    quizManager.showSection(sectionId);
}

function createQuiz() {
    quizManager.createQuiz();
}

function addQuestion() {
    quizManager.addQuestion();
}

function saveQuiz() {
    quizManager.saveQuiz();
}

function showHint() {
    quizManager.showHint();
}

function nextQuestion() {
    quizManager.nextQuestion();
}

function retakeQuiz() {
    quizManager.retakeQuiz();
}

function showLoginModal() {
    quizManager.showLoginModal();
}

// Initialize the application
const quizManager = new QuizManager();
