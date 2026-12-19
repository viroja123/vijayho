<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=UTF-8');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode([
        'ok' => false,
        'message' => 'Method not allowed. Please submit via POST.'
    ]);
    exit;
}

$rawBody = file_get_contents('php://input');
$data = [];
if (!empty($rawBody) && stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== false) {
    $decoded = json_decode($rawBody, true);
    if (is_array($decoded)) {
        $data = $decoded;
    }
}
if (empty($data)) {
    $data = $_POST;
}

$cleanSingleLine = static function ($value): string {
    $str = strip_tags(trim((string) $value));
    return str_replace(["\r", "\n"], [' ', ' '], $str);
};

$name    = $cleanSingleLine($data['name'] ?? '');
$company = $cleanSingleLine($data['company'] ?? '');
$phone   = $cleanSingleLine($data['phone'] ?? '');
$email   = filter_var(trim((string) ($data['email'] ?? '')), FILTER_SANITIZE_EMAIL);
$service = $cleanSingleLine($data['service'] ?? '');
$message = trim(strip_tags((string) ($data['message'] ?? '')));
$leadId  = $cleanSingleLine($data['leadId'] ?? ('VJ-' . date('Y') . '-' . random_int(1000, 9999)));

if ($name === '' || $phone === '' || $message === '') {
    http_response_code(400);
    echo json_encode([
        'ok' => false,
        'message' => 'Please fill in Name, Phone/WhatsApp, and Message.'
    ]);
    exit;
}

if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode([
        'ok' => false,
        'message' => 'Please provide a valid email address.'
    ]);
    exit;
}

$recipient = 'info.vijayho@gmail.com';
$subject   = "New Vijayho Inquiry [$leadId] - $name" . ($company !== '' ? " ($company)" : '');

$lines = [
    "=== VIJAYHO GROWTH DESK INQUIRY ===",
    "Lead ID:       $leadId",
    "Name:          $name",
    "Company:       " . ($company !== '' ? $company : 'Not specified'),
    "Phone/WA:      $phone",
    "Email:         " . ($email !== '' ? $email : 'Not provided'),
    "Service:       " . ($service !== '' ? $service : 'Not specified'),
    "Submitted At:  " . date('Y-m-d H:i:s T'),
    "",
    "Project Brief / Message:",
    $message,
];
$emailContent = implode("\n", $lines);

$replyTo = $email !== '' ? $email : $recipient;
$headers = [
    "From: Vijayho Website <no-reply@vijayho.com>",
    "Reply-To: $name <$replyTo>",
    "Content-Type: text/plain; charset=UTF-8",
    "X-Mailer: PHP/" . phpversion(),
];

$sent = @mail($recipient, $subject, $emailContent, implode("\r\n", $headers));

if ($sent) {
    http_response_code(200);
    echo json_encode([
        'ok' => true,
        'leadId' => $leadId,
        'message' => 'Thank you! Your inquiry has been received.'
    ]);
} else {
    http_response_code(500);
    echo json_encode([
        'ok' => false,
        'leadId' => $leadId,
        'message' => 'Email relay unavailable on this server. Please continue via WhatsApp.'
    ]);
}
