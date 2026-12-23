<?php
declare(strict_types=1);

function normalize_mobile(string $mobile): string|false
{
    $mobile = trim($mobile);
    $mobile = str_replace([' ', '-', '_'], '', $mobile);
    if ($mobile !== '' && !str_starts_with($mobile, '0')) {
        $mobile = '0' . $mobile;
    }
    if (preg_match('/^09[0-9]{9}$/', $mobile)) {
        return $mobile;
    }
    return false;
}

function request_int_value(string $key, array $json = []): int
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

function fetch_group_row(int $id): ?array
{
    $stmt = db()->prepare('SELECT id, name, created_at FROM ati_contact_groups WHERE id = ? LIMIT 1');
    $stmt->bind_param('i', $id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return $row ?: null;
}

function fetch_contact_row(int $id): ?array
{
    $stmt = db()->prepare(
        'SELECT c.id, c.group_id, c.name, c.phone, c.title, c.description, c.created_at, g.name AS group_name
         FROM ati_contacts c
         INNER JOIN ati_contact_groups g ON g.id = c.group_id
         WHERE c.id = ?
         LIMIT 1'
    );
    $stmt->bind_param('i', $id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return $row ?: null;
}

function group_name_taken(string $name, int $exceptId = 0): bool
{
    if ($exceptId > 0) {
        $stmt = db()->prepare('SELECT id FROM ati_contact_groups WHERE name = ? AND id <> ? LIMIT 1');
        $stmt->bind_param('si', $name, $exceptId);
    } else {
        $stmt = db()->prepare('SELECT id FROM ati_contact_groups WHERE name = ? LIMIT 1');
        $stmt->bind_param('s', $name);
    }
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return (bool) $row;
}

function contact_name_exists_in_group(int $groupId, string $name): bool
{
    $stmt = db()->prepare(
        'SELECT id FROM ati_contacts WHERE group_id = ? AND name = ? LIMIT 1'
    );
    $stmt->bind_param('is', $groupId, $name);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return (bool) $row;
}

function public_group(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'name' => (string) $row['name'],
        'contact_count' => isset($row['contact_count']) ? (int) $row['contact_count'] : 0,
    ];
}

function public_contact(array $row): array
{
    return [
        'id' => (int) $row['id'],
        'group_id' => (int) $row['group_id'],
        'name' => (string) $row['name'],
        'phone' => (string) $row['phone'],
        'title' => (string) ($row['title'] ?? ''),
        'description' => (string) ($row['description'] ?? ''),
        'group_name' => (string) ($row['group_name'] ?? ''),
    ];
}

function validate_group_name(string $name): void
{
    if ($name === '') {
        json_error('نام گروه را وارد کنید.', 422, 'validation');
    }
    if (mb_strlen($name) > 80) {
        json_error('نام گروه طولانی است.', 422, 'validation');
    }
}

function validate_contact_fields(string $name, string $phone): string
{
    if ($name === '') {
        json_error('نام مخاطب را وارد کنید.', 422, 'validation');
    }
    if (mb_strlen($name) > 120) {
        json_error('نام مخاطب طولانی است.', 422, 'validation');
    }
    $normalized = normalize_mobile($phone);
    if ($normalized === false) {
        json_error('شماره موبایل معتبر نیست. شماره باید ۱۱ رقم و با ۰۹ شروع شود.', 422, 'validation');
    }
    return $normalized;
}

function validate_contact_title(string $title): string
{
    if (mb_strlen($title) > 120) {
        json_error('عنوان مخاطب طولانی است.', 422, 'validation');
    }
    return $title;
}

function validate_contact_description(string $description): string
{
    if (mb_strlen($description) > 2000) {
        json_error('توضیحات مخاطب طولانی است.', 422, 'validation');
    }
    return $description;
}

function list_groups(): array
{
    $result = db()->query(
        'SELECT g.id, g.name, COUNT(c.id) AS contact_count
         FROM ati_contact_groups g
         LEFT JOIN ati_contacts c ON c.group_id = g.id
         GROUP BY g.id, g.name
         ORDER BY g.name ASC, g.id ASC'
    );
    $rows = [];
    while ($row = $result->fetch_assoc()) {
        $rows[] = public_group($row);
    }
    return $rows;
}
