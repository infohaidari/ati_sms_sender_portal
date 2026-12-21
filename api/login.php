<?php
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_error('روش درخواست نامعتبر است.', 405, 'method');
}

try {
    $json = read_json_body();
    $username = request_value('username', $json);
    $password = request_value('password', $json);

    if ($username === '' || $password === '') {
        json_error('نام کاربری و کلمه عبور را وارد کنید.', 422, 'validation');
    }

    $stmt = db()->prepare(
        'SELECT id, username, password_hash, full_name, is_active
         FROM users
         WHERE username = ?
         LIMIT 1'
    );
    $stmt->bind_param('s', $username);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        json_error('نام کاربری یا کلمه عبور اشتباه است.', 401, 'invalid_credentials');
    }
    if ((int) $user['is_active'] !== 1) {
        json_error('حساب کاربری شما غیرفعال است.', 403, 'inactive');
    }

    $token = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $token);
    $userId = (int) $user['id'];
    $expires = (new DateTimeImmutable('+7 days'))->format('Y-m-d H:i:s');

    $stmt = db()->prepare(
        'INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)'
    );
    $stmt->bind_param('iss', $userId, $tokenHash, $expires);
    $stmt->execute();
    $stmt->close();

    json_ok([
        'token' => $token,
        'expires_at' => $expires,
        'user' => [
            'id' => $userId,
            'username' => $user['username'],
            'full_name' => $user['full_name'],
        ],
    ]);
} catch (Throwable $e) {
    json_error('ورود به سامانه انجام نشد.', 500, 'server');
}
