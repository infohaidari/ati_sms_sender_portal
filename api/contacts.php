<?php
declare(strict_types=1);

require __DIR__ . '/lib/bootstrap.php';
require __DIR__ . '/lib/phonebook.php';

try {
    $actor = current_user();
    $json = read_json_body();
    $action = request_value('action', $json);
    if ($action === '') {
        $action = $_SERVER['REQUEST_METHOD'] === 'GET' ? 'groups' : '';
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'groups') {
        json_ok(['groups' => list_groups()]);
    }

    if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'list') {
        $groupId = request_int_value('group_id', $json);
        $group = $groupId > 0 ? fetch_group_row($groupId) : null;
        if (!$group) {
            json_error('گروه مورد نظر یافت نشد.', 404, 'not_found');
        }

        $stmt = db()->prepare(
            'SELECT c.id, c.group_id, c.name, c.phone, c.title, c.description, c.created_at, g.name AS group_name
             FROM ati_contacts c
             INNER JOIN ati_contact_groups g ON g.id = c.group_id
             WHERE c.group_id = ?
             ORDER BY c.name ASC, c.id ASC'
        );
        $stmt->bind_param('i', $groupId);
        $stmt->execute();
        $result = $stmt->get_result();
        $rows = [];
        while ($row = $result->fetch_assoc()) {
            $rows[] = public_contact($row);
        }
        $stmt->close();

        json_ok([
            'group' => public_group($group),
            'contacts' => $rows,
        ]);
    }

    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        json_error('روش درخواست نامعتبر است.', 405, 'method');
    }

    if ($action === 'insert_group') {
        $name = request_value('name', $json);
        validate_group_name($name);
        if (group_name_taken($name)) {
            json_error('این نام گروه قبلاً ثبت شده است.', 422, 'duplicate');
        }
        $stmt = db()->prepare('INSERT INTO ati_contact_groups (name) VALUES (?)');
        $stmt->bind_param('s', $name);
        $stmt->execute();
        $id = (int) $stmt->insert_id;
        $stmt->close();
        write_activity_log(
            $actor,
            'group_insert',
            'گروه «' . $name . '» ثبت شد.',
            'group',
            $id
        );
        json_ok([
            'message' => 'گروه با موفقیت ثبت شد.',
            'group' => public_group(fetch_group_row($id) ?? ['id' => $id, 'name' => $name]),
            'groups' => list_groups(),
        ]);
    }

    if ($action === 'rename_group') {
        $id = request_int_value('id', $json);
        $group = $id > 0 ? fetch_group_row($id) : null;
        if (!$group) {
            json_error('گروه مورد نظر یافت نشد.', 404, 'not_found');
        }
        $name = request_value('name', $json);
        validate_group_name($name);
        if (group_name_taken($name, $id)) {
            json_error('این نام گروه قبلاً ثبت شده است.', 422, 'duplicate');
        }
        $oldName = (string) $group['name'];
        $stmt = db()->prepare('UPDATE ati_contact_groups SET name = ? WHERE id = ?');
        $stmt->bind_param('si', $name, $id);
        $stmt->execute();
        $stmt->close();
        write_activity_log(
            $actor,
            'group_rename',
            'نام گروه از «' . $oldName . '» به «' . $name . '» تغییر کرد.',
            'group',
            $id
        );
        json_ok([
            'message' => 'نام گروه ذخیره شد.',
            'group' => public_group(fetch_group_row($id) ?? ['id' => $id, 'name' => $name]),
            'groups' => list_groups(),
        ]);
    }

    if ($action === 'delete_group') {
        $id = request_int_value('id', $json);
        $group = $id > 0 ? fetch_group_row($id) : null;
        if (!$group) {
            json_error('گروه مورد نظر یافت نشد.', 404, 'not_found');
        }
        $countStmt = db()->prepare('SELECT COUNT(*) AS total FROM ati_contacts WHERE group_id = ?');
        $countStmt->bind_param('i', $id);
        $countStmt->execute();
        $contactCount = (int) ($countStmt->get_result()->fetch_assoc()['total'] ?? 0);
        $countStmt->close();

        $stmt = db()->prepare('DELETE FROM ati_contact_groups WHERE id = ?');
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $stmt->close();
        write_activity_log(
            $actor,
            'group_delete',
            'گروه «' . (string) $group['name'] . '» حذف شد' .
                ($contactCount > 0 ? ' و ' . $contactCount . ' مخاطب آن نیز پاک شد.' : '.'),
            'group',
            $id
        );
        json_ok([
            'message' => 'گروه حذف شد.',
            'groups' => list_groups(),
        ]);
    }

    if ($action === 'insert') {
        $groupId = request_int_value('group_id', $json);
        $group = $groupId > 0 ? fetch_group_row($groupId) : null;
        if (!$group) {
            json_error('گروه گیرندگان را انتخاب کنید.', 422, 'validation');
        }
        $name = request_value('name', $json);
        $phone = validate_contact_fields($name, request_value('phone', $json));
        $title = validate_contact_title(request_value('title', $json));
        $description = validate_contact_description(request_value('description', $json));

        $stmt = db()->prepare('INSERT INTO ati_contacts (group_id, name, phone, title, description) VALUES (?, ?, ?, ?, ?)');
        $stmt->bind_param('issss', $groupId, $name, $phone, $title, $description);
        $stmt->execute();
        $id = (int) $stmt->insert_id;
        $stmt->close();

        write_activity_log(
            $actor,
            'contact_insert',
            'مخاطب «' . $name . '» با شماره ' . $phone . ' در گروه «' . (string) $group['name'] . '» ثبت شد.',
            'contact',
            $id
        );

        json_ok([
            'message' => 'مخاطب در دفترچه تلفن ذخیره شد.',
            'contact' => public_contact(fetch_contact_row($id) ?? [
                'id' => $id,
                'group_id' => $groupId,
                'name' => $name,
                'phone' => $phone,
                'title' => $title,
                'description' => $description,
                'group_name' => (string) $group['name'],
            ]),
        ]);
    }

    if ($action === 'edit') {
        $id = request_int_value('id', $json);
        $row = $id > 0 ? fetch_contact_row($id) : null;
        if (!$row) {
            json_error('مخاطب مورد نظر یافت نشد.', 404, 'not_found');
        }
        $groupId = request_int_value('group_id', $json);
        if ($groupId <= 0) {
            $groupId = (int) $row['group_id'];
        }
        $group = fetch_group_row($groupId);
        if (!$group) {
            json_error('گروه مورد نظر یافت نشد.', 404, 'not_found');
        }
        $name = request_value('name', $json);
        $phone = validate_contact_fields($name, request_value('phone', $json));
        $title = validate_contact_title(request_value('title', $json));
        $description = validate_contact_description(request_value('description', $json));

        $stmt = db()->prepare('UPDATE ati_contacts SET group_id = ?, name = ?, phone = ?, title = ?, description = ? WHERE id = ?');
        $stmt->bind_param('issssi', $groupId, $name, $phone, $title, $description, $id);
        $stmt->execute();
        $stmt->close();

        write_activity_log(
            $actor,
            'contact_edit',
            'مخاطب «' . (string) $row['name'] . '» ویرایش شد: نام «' . $name . '»، شماره ' . $phone .
                '، گروه «' . (string) $group['name'] . '».',
            'contact',
            $id
        );

        json_ok([
            'message' => 'اطلاعات مخاطب ذخیره شد.',
            'contact' => public_contact(fetch_contact_row($id) ?? $row),
        ]);
    }

    if ($action === 'delete') {
        $id = request_int_value('id', $json);
        $row = $id > 0 ? fetch_contact_row($id) : null;
        if (!$row) {
            json_error('مخاطب مورد نظر یافت نشد.', 404, 'not_found');
        }
        $stmt = db()->prepare('DELETE FROM ati_contacts WHERE id = ?');
        $stmt->bind_param('i', $id);
        $stmt->execute();
        $stmt->close();
        write_activity_log(
            $actor,
            'contact_delete',
            'مخاطب «' . (string) $row['name'] . '» با شماره ' . (string) $row['phone'] .
                ' از گروه «' . (string) ($row['group_name'] ?? '') . '» حذف شد.',
            'contact',
            $id
        );
        json_ok([
            'message' => 'مخاطب حذف شد.',
            'deleted' => $id,
        ]);
    }

    json_error('عملیات درخواستی نامعتبر است.', 400, 'invalid_action');
} catch (Throwable $e) {
    json_error('انجام عملیات دفترچه تلفن ممکن نشد.', 500, 'server');
}
