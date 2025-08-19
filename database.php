<?php
// config/database.php
class Database {
    private $host = "localhost";
    private $db_name = "quiz_management_system";
    private $username = "root";
    private $password = "";
    private $conn;

    public function getConnection() {
        $this->conn = null;
        try {
            $this->conn = new PDO(
                "mysql:host=" . $this->host . ";dbname=" . $this->db_name,
                $this->username,
                $this->password
            );
            $this->conn->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        } catch(PDOException $exception) {
            echo "Connection error: " . $exception->getMessage();
        }
        return $this->conn;
    }
}

// api/create_quiz.php
<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

include_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

if (!isset($data['title']) || empty(trim($data['title']))) {
    echo json_encode(['success' => false, 'message' => 'Quiz title is required']);
    exit;
}

try {
    $database = new Database();
    $conn = $database->getConnection();
    
    $query = "INSERT INTO quizzes (title, description, created_by, time_limit) VALUES (?, ?, ?, ?)";
    $stmt = $conn->prepare($query);
    
    $title = trim($data['title']);
    $description = isset($data['description']) ? trim($data['description']) : '';
    $created_by = isset($data['user_id']) ? $data['user_id'] : 1;
    $time_limit = isset($data['time_limit']) ? (int)$data['time_limit'] : 10;
    
    if ($stmt->execute([$title, $description, $created_by, $time_limit])) {
        $quiz_id = $conn->lastInsertId();
        echo json_encode([
            'success' => true,
            'message' => 'Quiz created successfully',
            'quiz_id' => $quiz_id
        ]);
    } else {
        echo json_encode(['success' => false, 'message' => 'Failed to create quiz']);
    }
} catch (Exception $e) {
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}
?>

// api/save_questions.php
<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

include_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

if (!isset($data['questions']) || !is_array($data['questions']) || empty($data['questions'])) {
    echo json_encode(['success' => false, 'message' => 'No questions provided']);
    exit;
}

try {
    $database = new Database();
    $conn = $database->getConnection();
    
    $conn->beginTransaction();
    
    foreach ($data['questions'] as $questionData) {
        // Insert question
        $questionQuery = "INSERT INTO questions (quiz_id, question_text, question_type, image_path, hint, explanation, time_limit) VALUES (?, ?, ?, ?, ?, ?, ?)";
        $questionStmt = $conn->prepare($questionQuery);
        
        $questionStmt->execute([
            $questionData['quiz_id'],
            $questionData['question_text'],
            $questionData['question_type'],
            $questionData['image_path'] ?? null,
            $questionData['hint'] ?? null,
            $questionData['explanation'] ?? null,
            $questionData['time_limit']
        ]);
        
        $questionId = $conn->lastInsertId();
        
        // Insert options
        $optionQuery = "INSERT INTO options (question_id, option_text, is_correct) VALUES (?, ?, ?)";
        $optionStmt = $conn->prepare($optionQuery);
        
        foreach ($questionData['options'] as $option) {
            $optionStmt->execute([
                $questionId,
                $option['text'],
                $option['is_correct'] ? 1 : 0
            ]);
        }
    }
    
    $conn->commit();
    echo json_encode(['success' => true, 'message' => 'Questions saved successfully']);
    
} catch (Exception $e) {
    $conn->rollback();
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}
?>

// api/upload_image.php
<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

if (!isset($_FILES['image']) || $_FILES['image']['error'] !== UPLOAD_ERR_OK) {
    echo json_encode(['success' => false, 'message' => 'No valid image uploaded']);
    exit;
}

$allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
$maxSize = 5 * 1024 * 1024; // 5MB

$file = $_FILES['image'];

if (!in_array($file['type'], $allowedTypes)) {
    echo json_encode(['success' => false, 'message' => 'Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed']);
    exit;
}

if ($file['size'] > $maxSize) {
    echo json_encode(['success' => false, 'message' => 'File size too large. Maximum 5MB allowed']);
    exit;
}

try {
    $uploadDir = '../uploads/';
    if (!file_exists($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }
    
    $fileExtension = pathinfo($file['name'], PATHINFO_EXTENSION);
    $fileName = uniqid() . '_' . time() . '.' . $fileExtension;
    $filePath = $uploadDir . $fileName;
    
    if (move_uploaded_file($file['tmp_name'], $filePath)) {
        echo json_encode([
            'success' => true,
            'message' => 'Image uploaded successfully',
            'image_path' => 'uploads/' . $fileName
        ]);
    } else {
        echo json_encode(['success' => false, 'message' => 'Failed to move uploaded file']);
    }
} catch (Exception $e) {
    echo json_encode(['success' => false, 'message' => 'Upload error: ' . $e->getMessage()]);
}
?>

// api/get_quizzes.php
<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

include_once '../config/database.php';

try {
    $database = new Database();
    $conn = $database->getConnection();
    
    $query = "SELECT q.*, COUNT(qu.id) as question_count, u.username as creator 
              FROM quizzes q 
              LEFT JOIN questions qu ON q.id = qu.quiz_id 
              LEFT JOIN users u ON q.created_by = u.id 
              GROUP BY q.id 
              ORDER BY q.created_at DESC";
    
    $stmt = $conn->prepare($query);
    $stmt->execute();
    
    $quizzes = [];
    while ($row = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $quizzes[] = [
            'id' => (int)$row['id'],
            'title' => $row['title'],
            'description' => $row['description'],
            'time_limit' => (int)$row['time_limit'],
            'question_count' => (int)$row['question_count'],
            'creator' => $row['creator'],
            'created_at' => $row['created_at']
        ];
    }
    
    echo json_encode($quizzes);
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}
?>

// api/get_quiz.php
<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');

include_once '../config/database.php';

if (!isset($_GET['id']) || !is_numeric($_GET['id'])) {
    echo json_encode(['success' => false, 'message' => 'Invalid quiz ID']);
    exit;
}

$quizId = (int)$_GET['id'];

try {
    $database = new Database();
    $conn = $database->getConnection();
    
    // Get quiz details
    $quizQuery = "SELECT * FROM quizzes WHERE id = ?";
    $quizStmt = $conn->prepare($quizQuery);
    $quizStmt->execute([$quizId]);
    $quiz = $quizStmt->fetch(PDO::FETCH_ASSOC);
    
    if (!$quiz) {
        echo json_encode(['success' => false, 'message' => 'Quiz not found']);
        exit;
    }
    
    // Get questions and options
    $questionsQuery = "SELECT q.*, o.id as option_id, o.option_text, o.is_correct 
                       FROM questions q 
                       LEFT JOIN options o ON q.id = o.question_id 
                       WHERE q.quiz_id = ? 
                       ORDER BY q.id, o.id";
    
    $questionsStmt = $conn->prepare($questionsQuery);
    $questionsStmt->execute([$quizId]);
    
    $questions = [];
    $currentQuestion = null;
    
    while ($row = $questionsStmt->fetch(PDO::FETCH_ASSOC)) {
        if ($currentQuestion === null || $currentQuestion['id'] !== $row['id']) {
            if ($currentQuestion !== null) {
                $questions[] = $currentQuestion;
            }
            
            $currentQuestion = [
                'id' => (int)$row['id'],
                'question_text' => $row['question_text'],
                'question_type' => $row['question_type'],
                'image_path' => $row['image_path'],
                'hint' => $row['hint'],
                'explanation' => $row['explanation'],
                'time_limit' => (int)$row['time_limit'],
                'options' => []
            ];
        }
        
        if ($row['option_id']) {
            $currentQuestion['options'][] = [
                'id' => (int)$row['option_id'],
                'option_text' => $row['option_text'],
                'is_correct' => (bool)$row['is_correct']
            ];
        }
    }
    
    if ($currentQuestion !== null) {
        $questions[] = $currentQuestion;
    }
    
    $quiz['questions'] = $questions;
    
    echo json_encode([
        'success' => true,
        'quiz' => [
            'id' => (int)$quiz['id'],
            'title' => $quiz['title'],
            'description' => $quiz['description'],
            'time_limit' => (int)$quiz['time_limit'],
            'questions' => $questions
        ]
    ]);
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}
?>

// api/login.php
<?php
session_start();
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

include_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

if (!isset($data['username']) || !isset($data['password'])) {
    echo json_encode(['success' => false, 'message' => 'Username and password required']);
    exit;
}

try {
    $database = new Database();
    $conn = $database->getConnection();
    
    $query = "SELECT id, username, email, password, role FROM users WHERE username = ? OR email = ?";
    $stmt = $conn->prepare($query);
    $stmt->execute([$data['username'], $data['username']]);
    
    $user = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if ($user && password_verify($data['password'], $user['password'])) {
        $_SESSION['user_id'] = $user['id'];
        $_SESSION['username'] = $user['username'];
        $_SESSION['role'] = $user['role'];
        
        unset($user['password']); // Don't send password back
        
        echo json_encode([
            'success' => true,
            'message' => 'Login successful',
            'user' => $user
        ]);
    } else {
        echo json_encode(['success' => false, 'message' => 'Invalid credentials']);
    }
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}
?>

// api/save_attempt.php
<?php
header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST');
header('Access-Control-Allow-Headers: Content-Type');

include_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

$data = json_decode(file_get_contents('php://input'), true);

$required_fields = ['user_id', 'quiz_id', 'score', 'total_questions', 'time_taken'];
foreach ($required_fields as $field) {
    if (!isset($data[$field])) {
        echo json_encode(['success' => false, 'message' => "Missing required field: $field"]);
        exit;
    }
}

try {
    $database = new Database();
    $conn = $database->getConnection();
    
    $query = "INSERT INTO quiz_attempts (user_id, quiz_id, score, total_questions, time_taken) VALUES (?, ?, ?, ?, ?)";
    $stmt = $conn->prepare($query);
    
    if ($stmt->execute([
        $data['user_id'],
        $data['quiz_id'],
        $data['score'],
        $data['total_questions'],
        $data['time_taken']
    ])) {
        echo json_encode(['success' => true, 'message' => 'Quiz attempt saved successfully']);
    } else {
        echo json_encode(['success' => false, 'message' => 'Failed to save quiz attempt']);
    }
    
} catch (Exception $e) {
    echo json_encode(['success' => false, 'message' => 'Database error: ' . $e->getMessage()]);
}
?>
