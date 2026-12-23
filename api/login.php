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
        log_failed_login($username, null, 'ورود ناموفق: نام کاربری یا کلمه عبور وارد نشده است.');
        json_error('نام کاربری و کلمه عبور را وارد کنید.', 422, 'validation');
    }

    $stmt = db()->prepare(
        'SELECT id, username, password_hash, first_name, last_name, full_name, access_level, is_active
         FROM ati_users
         WHERE username = ?
         LIMIT 1'
    );
    $stmt->bind_param('s', $username);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$user || !password_verify($password, $user['password_hash'])) {
        log_failed_login($username, $user ?: null, 'ورود ناموفق: نام کاربری یا کلمه عبور اشتباه است.');
        json_error('نام کاربری یا کلمه عبور اشتباه است.', 401, 'invalid_credentials');
    }
    if ((int) $user['is_active'] !== 1) {
        log_failed_login($username, $user, 'ورود ناموفق: حساب کاربری غیرفعال است.');
        json_error('حساب کاربری شما غیرفعال است.', 403, 'inactive');
    }

    prune_expired_sessions();

    $token = bin2hex(random_bytes(32));
    $tokenHash = hash('sha256', $token);
    $userId = (int) $user['id'];
    $expires = (new DateTimeImmutable('+1 hour'))->format('Y-m-d H:i:s');
    $ipAddress = client_ip();
    $userAgent = client_user_agent();
    $now = (new DateTimeImmutable('now'))->format('Y-m-d H:i:s');

    $stmt = db()->prepare(
        'INSERT INTO ati_sessions (user_id, token_hash, ip_address, user_agent, expires_at, last_activity_at)
         VALUES (?, ?, ?, ?, ?, ?)'
    );
    $stmt->bind_param('isssss', $userId, $tokenHash, $ipAddress, $userAgent, $expires, $now);
    $stmt->execute();
    $sessionId = (int) $stmt->insert_id;
    $stmt->close();

    write_activity_log(
        $user,
        'login',
        'ورود موفق به سامانه',
        'session',
        $sessionId > 0 ? $sessionId : null,
        $ipAddress
    );

    json_ok([
        'token' => $token,
        'expires_at' => $expires,
        'user' => public_user($user),
    ]);
} catch (Throwable $e) {
    json_error('ورود به سامانه انجام نشد.', 500, 'server');
}
