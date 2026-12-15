<?php
/**
 * Hastra Healthcare — MateRegen® Enquiry Mailer (Zero-Dependency Gmail SMTP)
 * Compatible with Hostinger PHP 7.4 / 8.x (SSL 465 with STARTTLS 587 fallback)
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=UTF-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Content-Type-Options: nosniff');

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

$configFile = __DIR__ . '/mail-config.php';
if (!is_file($configFile)) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Mail configuration missing']);
    exit;
}
require_once $configFile;

// Parse JSON or form-encoded payload
$raw = file_get_contents('php://input');
$data = json_decode($raw ?: '', true);
if (!is_array($data)) {
    $data = $_POST;
}

// Honeypot bot check
if (!empty($data['_honey'])) {
    echo json_encode(['success' => true, 'message' => 'Enquiry received']);
    exit;
}

function clean_line(string $value, int $maxLen = 200): string
{
    $value = str_replace(["\r", "\n", "\0"], ' ', trim($value));
    $value = preg_replace('/\s+/', ' ', $value) ?? $value;
    return mb_substr($value, 0, $maxLen, 'UTF-8');
}

$fullName    = clean_line((string) ($data['fullName'] ?? ''), 120);
$hospital    = clean_line((string) ($data['hospital'] ?? ''), 160);
$designation = clean_line((string) ($data['designation'] ?? ''), 120);
$phone       = clean_line((string) ($data['phone'] ?? ''), 40);
$email       = clean_line((string) ($data['email'] ?? ''), 160);
$city        = clean_line((string) ($data['city'] ?? ''), 100);
$enquiryType = clean_line((string) ($data['enquiryType'] ?? ''), 140);
$sourceUrl   = clean_line((string) ($data['sourceUrl'] ?? ''), 300);

if ($fullName === '' || $hospital === '' || $phone === '' || $email === '' || $city === '' || $enquiryType === '') {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Please complete all required fields.']);
    exit;
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Please enter a valid email address.']);
    exit;
}

function encode_mime_header(string $str): string
{
    return '=?UTF-8?B?' . base64_encode($str) . '?=';
}

function smtp_read($fp): string
{
    $response = '';
    while (($line = fgets($fp, 515)) !== false) {
        $response .= $line;
        if (strlen($line) >= 4 && $line[3] === ' ') {
            break;
        }
    }
    return $response;
}

function smtp_cmd($fp, string $command, array $expectedCodes): string
{
    fwrite($fp, $command . "\r\n");
    $resp = smtp_read($fp);
    $code = (int) substr($resp, 0, 3);
    if (!in_array($code, $expectedCodes, true)) {
        throw new RuntimeException('SMTP error (' . $code . '): ' . trim($resp));
    }
    return $resp;
}

function send_via_gmail_smtp(
    string $host,
    string $user,
    string $pass,
    string $fromName,
    string $to,
    string $cc,
    string $replyToEmail,
    string $replyToName,
    string $subject,
    string $htmlBody,
    string $textBody
): void {
    $attempts = [
        ['transport' => 'ssl://' . $host . ':465', 'starttls' => false],
        ['transport' => 'tcp://' . $host . ':587', 'starttls' => true],
    ];

    $lastError = 'Unable to connect to SMTP server.';

    foreach ($attempts as $attempt) {
        $context = stream_context_create([
            'ssl' => [
                'verify_peer'      => true,
                'verify_peer_name' => true,
                'allow_self_signed'=> false,
            ],
        ]);

        $errno = 0;
        $errstr = '';
        $fp = @stream_socket_client(
            $attempt['transport'],
            $errno,
            $errstr,
            12,
            STREAM_CLIENT_CONNECT,
            $context
        );

        if (!$fp) {
            $lastError = "Connection failed ({$attempt['transport']}): {$errstr} ({$errno})";
            continue;
        }

        try {
            stream_set_timeout($fp, 15);
            $banner = smtp_read($fp);
            if ((int) substr($banner, 0, 3) !== 220) {
                throw new RuntimeException('Unexpected SMTP banner: ' . trim($banner));
            }

            $ehloHost = preg_replace('/[^a-zA-Z0-9.-]/', '', $_SERVER['SERVER_NAME'] ?? 'hastrahealth.com') ?: 'hastrahealth.com';
            smtp_cmd($fp, 'EHLO ' . $ehloHost, [250]);

            if ($attempt['starttls']) {
                smtp_cmd($fp, 'STARTTLS', [220]);
                $cryptoOk = @stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
                if ($cryptoOk !== true) {
                    throw new RuntimeException('Failed to enable STARTTLS encryption.');
                }
                smtp_cmd($fp, 'EHLO ' . $ehloHost, [250]);
            }

            smtp_cmd($fp, 'AUTH LOGIN', [334]);
            smtp_cmd($fp, base64_encode($user), [334]);
            smtp_cmd($fp, base64_encode($pass), [235]);

            smtp_cmd($fp, 'MAIL FROM:<' . $user . '>', [250]);
            smtp_cmd($fp, 'RCPT TO:<' . $to . '>', [250, 251]);

            $ccClean = trim($cc);
            if ($ccClean !== '' && strcasecmp($ccClean, $to) !== 0 && filter_var($ccClean, FILTER_VALIDATE_EMAIL)) {
                smtp_cmd($fp, 'RCPT TO:<' . $ccClean . '>', [250, 251]);
            }

            smtp_cmd($fp, 'DATA', [354]);

            $boundary = 'hastra_' . bin2hex(random_bytes(12));
            $headers = [
                'Date: ' . date('r'),
                'From: ' . encode_mime_header($fromName) . ' <' . $user . '>',
                'To: <' . $to . '>',
            ];
            if ($ccClean !== '' && strcasecmp($ccClean, $to) !== 0 && filter_var($ccClean, FILTER_VALIDATE_EMAIL)) {
                $headers[] = 'Cc: <' . $ccClean . '>';
            }
            $headers[] = 'Reply-To: ' . encode_mime_header($replyToName) . ' <' . $replyToEmail . '>';
            $headers[] = 'Subject: ' . encode_mime_header($subject);
            $headers[] = 'MIME-Version: 1.0';
            $headers[] = 'Content-Type: multipart/alternative; boundary="' . $boundary . '"';
            $headers[] = 'X-Mailer: Hastra Healthcare Landing Page';

            $message  = implode("\r\n", $headers) . "\r\n\r\n";
            $message .= "--{$boundary}\r\n";
            $message .= "Content-Type: text/plain; charset=UTF-8\r\n";
            $message .= "Content-Transfer-Encoding: base64\r\n\r\n";
            $message .= chunk_split(base64_encode($textBody)) . "\r\n";
            $message .= "--{$boundary}\r\n";
            $message .= "Content-Type: text/html; charset=UTF-8\r\n";
            $message .= "Content-Transfer-Encoding: base64\r\n\r\n";
            $message .= chunk_split(base64_encode($htmlBody)) . "\r\n";
            $message .= "--{$boundary}--\r\n";

            // RFC 5321 dot-stuffing
            $message = preg_replace('/^\./m', '..', $message) ?? $message;

            fwrite($fp, $message . "\r\n.\r\n");
            $dataResp = smtp_read($fp);
            if ((int) substr($dataResp, 0, 3) !== 250) {
                throw new RuntimeException('SMTP DATA failed: ' . trim($dataResp));
            }

            @fwrite($fp, "QUIT\r\n");
            fclose($fp);
            return;
        } catch (Throwable $e) {
            $lastError = $e->getMessage();
            if (is_resource($fp)) {
                fclose($fp);
            }
        }
    }

    throw new RuntimeException($lastError);
}

$subject = "New MateRegen® Enquiry — {$enquiryType} ({$hospital})";
$submittedAt = gmdate('d M Y, h:i A', time() + 19800) . ' IST';

$h = static fn (string $v): string => htmlspecialchars($v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

$designationDisplay = $designation !== '' ? $designation : 'Not specified';

$textBody = implode("\n", [
    'New MateRegen® Landing Page Enquiry — Hastra Healthcare',
    '======================================================',
    "Full Name:        {$fullName}",
    "Hospital / Clinic: {$hospital}",
    "Designation:      {$designationDisplay}",
    "Phone Number:     {$phone}",
    "Email:            {$email}",
    "City:             {$city}",
    "Enquiry Type:     {$enquiryType}",
    "Submitted At:     {$submittedAt}",
    $sourceUrl !== '' ? "Page URL:         {$sourceUrl}" : '',
]);

$htmlBody = '<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#F2FAFB;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,Arial,sans-serif;color:#0B1F24;">'
    . '<div style="max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #DCEBEE;box-shadow:0 8px 24px rgba(8,51,58,0.08);">'
    . '<div style="background:#08333A;padding:22px 28px;color:#FFFFFF;">'
    . '<div style="font-size:12px;letter-spacing:1.4px;text-transform:uppercase;color:#5EEAD4;font-weight:700;margin-bottom:6px;">HASTRA HEALTHCARE · GOOGLE ADS LEAD</div>'
    . '<h2 style="margin:0;font-size:20px;font-weight:700;color:#FFFFFF;">New MateRegen&reg; Gel Enquiry</h2>'
    . '</div>'
    . '<div style="padding:24px 28px;">'
    . '<table style="width:100%;border-collapse:collapse;font-size:14px;">'
    . '<tr><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#5E777E;width:38%;font-weight:600;">Full Name</td><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#0B1F24;font-weight:700;">' . $h($fullName) . '</td></tr>'
    . '<tr><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#5E777E;font-weight:600;">Hospital / Clinic</td><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#0B1F24;font-weight:700;">' . $h($hospital) . '</td></tr>'
    . '<tr><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#5E777E;font-weight:600;">Designation</td><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#0B1F24;">' . $h($designationDisplay) . '</td></tr>'
    . '<tr><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#5E777E;font-weight:600;">Phone Number</td><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#0B1F24;"><a href="tel:' . $h(preg_replace('/[^+\d]/', '', $phone)) . '" style="color:#0E8A96;text-decoration:none;font-weight:700;">' . $h($phone) . '</a></td></tr>'
    . '<tr><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#5E777E;font-weight:600;">Email</td><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#0B1F24;"><a href="mailto:' . $h($email) . '" style="color:#0E8A96;text-decoration:none;">' . $h($email) . '</a></td></tr>'
    . '<tr><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#5E777E;font-weight:600;">City</td><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#0B1F24;">' . $h($city) . '</td></tr>'
    . '<tr><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#5E777E;font-weight:600;">Enquiry Type</td><td style="padding:10px 0;border-bottom:1px solid #E6F2F4;color:#EA580C;font-weight:700;">' . $h($enquiryType) . '</td></tr>'
    . '<tr><td style="padding:10px 0;color:#5E777E;font-weight:600;">Submitted At</td><td style="padding:10px 0;color:#5E777E;">' . $h($submittedAt) . '</td></tr>'
    . '</table>'
    . ($sourceUrl !== '' ? '<p style="margin:18px 0 0;font-size:12px;color:#5E777E;">Source: ' . $h($sourceUrl) . '</p>' : '')
    . '</div>'
    . '<div style="background:#F7FBFC;padding:14px 28px;font-size:12px;color:#5E777E;border-top:1px solid #E6F2F4;">Reply directly to this email to respond to ' . $h($fullName) . '.</div>'
    . '</div></body></html>';

try {
    send_via_gmail_smtp(
        SMTP_HOST,
        SMTP_USER,
        SMTP_PASS,
        MAIL_FROM_NAME,
        MAIL_TO,
        MAIL_CC,
        $email,
        $fullName,
        $subject,
        $htmlBody,
        $textBody
    );

    echo json_encode([
        'success' => true,
        'message' => 'Enquiry sent successfully to ' . MAIL_TO,
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Unable to send email at this moment.',
    ]);
}

