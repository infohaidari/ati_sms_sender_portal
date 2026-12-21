# پورتال ارسال پیامک

مرحله اول: ورود، صفحه اصلی، و تنظیم نام/آرم موسسه.

## پیش‌نیاز

- XAMPP با Apache و MariaDB
- PHP 8+
- Node.js و npm

## نصب

1. MariaDB و Apache را روشن کنید.
2. دیتابیس و کاربر اولیه را بسازید:

```bat
C:\xampp\php\php.exe api\install.php
```

3. وابستگی‌های فرانت را نصب کنید و خروجی را بسازید:

```bat
cd frontend
npm install
npm run build
```

4. در مرورگر باز کنید:

`http://localhost/ati_sms_sender_portal/ati_sms_sender_portal/`

ورود اولیه:

- نام کاربری: `admin`
- کلمه عبور: `Admin@123`

پس از ورود، نام و آرم موسسه را از بخش تنظیمات تغییر دهید.

## توسعه فرانت

```bat
cd frontend
npm run dev
```

سپس `http://localhost:5173` را باز کنید. درخواست‌های `/api` و `/uploads` به Apache پروکسی می‌شوند.
