<?php
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';

function request_int(string $key, array $json = []): int
{
    if (isset($_POST[$key])) {
        return (int) $_POST[$key];
    }
    if (isset($json[$key])) {
        return (int) $json[$key];
    }
    if (isset($_GET[$key])) {
        return (int) $_GET[$key];
    }
    return 0;
}

function request_ids(array $json): array
{
    $raw = $json['ids'] ?? $_POST['ids'] ?? [];
    if (is_string($raw) && $raw !== '') {
        $decoded = json_decode($raw, true);
        $raw = is_array($decoded) ? $decoded : explode(',', $raw);
    }
    if (!is_array($raw)) {
        return [];
    }

    $ids = [];
    foreach ($raw as $value) {
        $id = (int) $value;
        if ($id > 0) {
            $ids[$id] = $id;
        }
    }
    return array_values($ids);
}

function normalize_access_level(string $value): string
{
    return $value === 'admin' ? 'admin' : ($value === 'operator' ? 'operator' : '');
}

function fetch_user_row(int $id): ?array
{
    $stmt = db()->prepare(
        'SELECT id, username, first_name, last_name, full_name, access_level, is_active
         FROM ati_users
         WHERE id = ?
         LIMIT 1'
    );
    $stmt->bind_param('i', $id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return $row ?: null;
}

function username_taken(string $username, int $exceptId = 0): bool
{
    if ($exceptId > 0) {
        $stmt = db()->prepare('SELECT id FROM ati_users WHERE username = ? AND id <> ? LIMIT 1');
        $stmt->bind_param('si', $username, $exceptId);
    } else {
        $stmt = db()->prepare('SELECT id FROM ati_users WHERE username = ? LIMIT 1');
        $stmt->bind_param('s', $username);
    }
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return (bool) $row;
}

function admin_count(): int
{
    $result = db()->query("SELECT COUNT(*) AS total FROM ati_users WHERE access_level = 'admin' AND is_active = 1");
    $row = $result->fetch_assoc();
    return (int) ($row['total'] ?? 0);
}

function validate_user_fields(
    string $firstName,
    string $lastName,
    string $username,
    string $password,
    string $accessLevel,
    bool $passwordRequired
): void {
    if ($firstName === '' || $lastName === '' || $username === '') {
        json_error('نام، نام خانوادگی و نام کاربری را وارد کنید.', 422, 'validation');
    }
    if (mb_strlen($firstName) > 60 || mb_strlen($lastName) > 60) {
        json_error('نام یا نام خانوادگی طولانی است.', 422, 'validation');
    }
    if (mb_strlen($username) > 64) {
        json_error('نام کاربری طولانی است.', 422, 'validation');
    }
    if (!preg_match('/^[A-Za-z0-9._-]+$/', $username)) {
        json_error('نام کاربری فقط می‌تواند شامل حروف انگلیسی، عدد، نقطه، خط تیره و زیرخط باشد.', 422, 'validation');
    }
    if ($passwordRequired && $password === '') {
        json_error('رمز عبور را وارد کنید.', 422, 'validation');
    }
    if ($password !== '' && mb_strlen($password) < 4) {
        json_error('رمز عبور باید حداقل ۴ کاراکتر باشد.', 422, 'validation');
    }
    if ($password !== '' && mb_strlen($password) > 72) {
        json_error('رمز عبور طولانی است.', 422, 'validation');
    }
    if ($accessLevel === '') {
        json_error('سطح دسترسی را انتخاب کنید.', 422, 'validation');
    }
}

try {
    $actor = require_admin();
    $json = read_json_body();
    $action = request_value('action', $json);
    if ($action === '') {
        $action = $_SERVER['REQUEST_METHOD'] === 'GET' ? 'list' : '';
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'list') {
        $result = db()->query(
            'SELECT id, username, first_name, last_name, full_name, access_level
             FROM ati_users
             ORDER BY last_name ASC, first_name ASC, id ASC'
        );
        $rows = [];
        while ($row = $result->fetch_assoc()) {
            $rows[] = public_user($row);
        }
        json_ok(['Rows' => $rows]);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get') {
        $id = request_int('id', $json);
        if ($id <= 0) {
            json_error('کاربر مورد نظر یافت نشد.', 404, 'not_found');
        }
        $row = fetch_user_row($id);
        if (!$row) {
            json_error('کاربر مورد نظر یافت نشد.', 404, 'not_found');
        }
        json_ok(['user' => public_user($row)]);
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        json_error('روش درخواست نامعتبر است.', 405, 'method');
    }

    if ($action === 'insert') {
        $firstName = request_value('first_name', $json);
        $lastName = request_value('last_name', $json);
        $username = request_value('username', $json);
        $password = request_value('password', $json);
        $accessLevel = normalize_access_level(request_value('access_level', $json));

        validate_user_fields($firstName, $lastName, $username, $password, $accessLevel, true);

        if (username_taken($username)) {
            json_error('این نام کاربری قبلاً ثبت شده است.', 422, 'duplicate');
        }

        $fullName = compose_full_name($firstName, $lastName);
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = db()->prepare(
            'INSERT INTO ati_users (username, password_hash, first_name, last_name, full_name, access_level, is_active)
             VALUES (?, ?, ?, ?, ?, ?, 1)'
        );
        $stmt->bind_param('ssssss', $username, $hash, $firstName, $lastName, $fullName, $accessLevel);
        $stmt->execute();
        $id = (int) $stmt->insert_id;
        $stmt->close();

        write_activity_log(
            $actor,
            'user_insert',
            'کاربر «' . $fullName . '» با نام کاربری ' . $username .
                ' و سطح ' . ($accessLevel === 'admin' ? 'مدیر' : 'اپراتور') . ' ثبت شد.',
            'user',
            $id
        );

        json_ok([
            'message' => 'کاربر با موفقیت ثبت شد.',
            'user' => public_user(fetch_user_row($id) ?? [
                'id' => $id,
                'username' => $username,
                'first_name' => $firstName,
                'last_name' => $lastName,
                'full_name' => $fullName,
                'access_level' => $accessLevel,
            ]),
        ]);
    }

    if ($action === 'edit') {
        $id = request_int('id', $json);
        $row = $id > 0 ? fetch_user_row($id) : null;
        if (!$row) {
            json_error('کاربر مورد نظر یافت نشد.', 404, 'not_found');
        }

        $firstName = request_value('first_name', $json);
        $lastName = request_value('last_name', $json);
        $username = request_value('username', $json);
        $password = request_value('password', $json);
        $accessLevel = normalize_access_level(request_value('access_level', $json));

        validate_user_fields($firstName, $lastName, $username, $password, $accessLevel, false);

        if (username_taken($username, $id)) {
            json_error('این نام کاربری قبلاً ثبت شده است.', 422, 'duplicate');
        }

        $currentLevel = (string) $row['access_level'];
        if ($currentLevel === 'admin' && $accessLevel !== 'admin' && admin_count() <= 1) {
            json_error('امکان تغییر سطح دسترسی آخرین مدیر وجود ندارد.', 422, 'last_admin');
        }

        $fullName = compose_full_name($firstName, $lastName);

        if ($password !== '') {
            $hash = password_hash($password, PASSWORD_DEFAULT);
            $stmt = db()->prepare(
                'UPDATE ati_users
                 SET username = ?, password_hash = ?, first_name = ?, last_name = ?, full_name = ?, access_level = ?
                 WHERE id = ?'
            );
            $stmt->bind_param('ssssssi', $username, $hash, $firstName, $lastName, $fullName, $accessLevel, $id);
        } else {
            $stmt = db()->prepare(
                'UPDATE ati_users
                 SET username = ?, first_name = ?, last_name = ?, full_name = ?, access_level = ?
                 WHERE id = ?'
            );
            $stmt->bind_param('sssssi', $username, $firstName, $lastName, $fullName, $accessLevel, $id);
        }
        $stmt->execute();
        $stmt->close();

        $editNote = 'اطلاعات کاربر «' . $fullName . '» (' . $username . ') ویرایش شد.';
        if ($password !== '') {
            $editNote .= ' رمز عبور تغییر کرد.';
        }
        if ((string) $row['access_level'] !== $accessLevel) {
            $editNote .= ' سطح دسترسی به ' . ($accessLevel === 'admin' ? 'مدیر' : 'اپراتور') . ' تغییر کرد.';
        }
        write_activity_log(
            $actor,
            'user_edit',
            $editNote,
            'user',
            $id
        );

        json_ok([
            'message' => 'اطلاعات کاربر ذخیره شد.',
            'user' => public_user(fetch_user_row($id) ?? $row),
        ]);
    }

    if ($action === 'delete') {
        $ids = request_ids($json);
        if ($ids === []) {
            json_error('جهت حذف کاربر لطفا یک کاربر را انتخاب نمایید', 422, 'validation');
        }

        $names = [];
        $adminIds = [];
        foreach ($ids as $id) {
            if ($id === (int) $actor['id']) {
                json_error('حذف حساب کاربری خودتان ممکن نیست.', 422, 'self_delete');
            }
            $row = fetch_user_row($id);
            if (!$row) {
                json_error('یکی از کاربران انتخاب‌شده یافت نشد.', 404, 'not_found');
            }
            $names[] = compose_full_name((string) $row['first_name'], (string) $row['last_name']);
            if ((string) $row['access_level'] === 'admin') {
                $adminIds[] = $id;
            }
        }

        if ($adminIds !== [] && admin_count() - count($adminIds) < 1) {
            json_error('حذف آخرین مدیر سامانه ممکن نیست.', 422, 'last_admin');
        }

        $deletedUsers = [];
        foreach ($ids as $id) {
            $deletedUsers[] = fetch_user_row($id);
        }

        $stmt = db()->prepare('DELETE FROM ati_users WHERE id = ?');
        foreach ($ids as $id) {
            $stmt->bind_param('i', $id);
            $stmt->execute();
        }
        $stmt->close();

        foreach ($deletedUsers as $deleted) {
            if (!$deleted) {
                continue;
            }
            $deletedName = compose_full_name((string) $deleted['first_name'], (string) $deleted['last_name']);
            write_activity_log(
                $actor,
                'user_delete',
                'کاربر «' . $deletedName . '» با نام کاربری ' . (string) $deleted['username'] . ' حذف شد.',
                'user',
                (int) $deleted['id']
            );
        }

        json_ok([
            'message' => 'کاربر انتخاب‌شده حذف شد.',
            'deleted' => $ids,
            'names' => $names,
        ]);
    }

    json_error('عملیات درخواستی نامعتبر است.', 400, 'invalid_action');
} catch (Throwable $e) {
    json_error('انجام عملیات کاربران ممکن نشد.', 500, 'server');
}
