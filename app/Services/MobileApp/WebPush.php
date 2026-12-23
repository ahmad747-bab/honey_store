<?php

namespace App\Services\MobileApp;

use OpenSSLAsymmetricKey;
use RuntimeException;

/**
 * إشعارات المتصفح (Web Push) بدون خدمات وسيطة: تشفير الرسالة RFC 8291 وتوقيع المتجر VAPID RFC 8292.
 * تعمل على أندرويد واللابتوب، وعلى الآيفون بعد إضافة التطبيق إلى الشاشة الرئيسية (iOS 16.4 وما بعد).
 */
class WebPush
{
    private const RECORD = 4096;

    /** زوج مفاتيح P-256 بصيغة base64url: العام 65 بايت، والخاص 32 بايت. @return array{public:string, private:string} */
    public static function keys(): array
    {
        $ec = openssl_pkey_get_details(self::newKey())['ec'];

        return [
            'public'  => self::encode("\x04" . self::pad($ec['x']) . self::pad($ec['y'])),
            'private' => self::encode(self::pad($ec['d'])),
        ];
    }

    /** @return array<string, string> ترويسات الطلب الموقّعة لخدمة المتصفح (Google أو Apple أو Mozilla) */
    public static function headers(string $endpoint, string $publicKey, string $privateKey, string $subject, int $ttl = 86400): array
    {
        $parts = parse_url($endpoint);
        $claims = ['aud' => "{$parts['scheme']}://{$parts['host']}" . (isset($parts['port']) ? ":{$parts['port']}" : ''), 'exp' => time() + 12 * 3600, 'sub' => $subject];
        $unsigned = self::encode('{"typ":"JWT","alg":"ES256"}') . '.' . self::encode(json_encode($claims, JSON_UNESCAPED_SLASHES));
        openssl_sign($unsigned, $der, self::privateKey($publicKey, $privateKey), OPENSSL_ALGO_SHA256) || throw new RuntimeException('VAPID signing failed');

        return [
            'Authorization'    => "vapid t={$unsigned}." . self::encode(self::rawSignature($der)) . ", k={$publicKey}",
            'Content-Encoding' => 'aes128gcm',
            'TTL'              => (string) $ttl,
            'Urgency'          => 'high',
        ];
    }

    /** الرسالة لا يقرؤها إلا جهاز الزبون. $salt و $sender للفحص بمثال RFC فقط */
    public static function encrypt(string $message, string $deviceKey, string $deviceSecret, ?string $salt = null, ?array $sender = null): string
    {
        $salt ??= random_bytes(16);
        $sender ??= self::keys();
        $device = self::decode($deviceKey);
        $own = self::decode($sender['public']);

        $shared = openssl_pkey_derive(self::publicKey($device), self::privateKey($sender['public'], $sender['private']), 32);
        if ($shared === false) {
            throw new RuntimeException('ECDH failed');
        }
        $material = hash_hkdf('sha256', $shared, 32, "WebPush: info\0{$device}{$own}", self::decode($deviceSecret));
        $key = hash_hkdf('sha256', $material, 16, "Content-Encoding: aes128gcm\0", $salt);
        $nonce = hash_hkdf('sha256', $material, 12, "Content-Encoding: nonce\0", $salt);
        $sealed = openssl_encrypt("{$message}\x02", 'aes-128-gcm', $key, OPENSSL_RAW_DATA, $nonce, $tag);

        return $salt . pack('N', self::RECORD) . chr(strlen($own)) . $own . $sealed . $tag;
    }

    public static function encode(string $bytes): string
    {
        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }

    public static function decode(string $text): string
    {
        return (string) base64_decode(strtr($text, '-_', '+/'));
    }

    private static function newKey(): OpenSSLAsymmetricKey
    {
        // على ويندوز لا يوجد openssl.cnf بالمكان الافتراضي، فنستعمل ملفاً صغيراً من المشروع (وطول 384 يطلبه PHP مع أن المنحنى هو الذي يحدده)
        return openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1', 'private_key_bits' => 384, 'config' => resource_path('openssl.cnf')])
            ?: throw new RuntimeException('Cannot create an EC key: ' . openssl_error_string());
    }

    private static function publicKey(string $point): OpenSSLAsymmetricKey
    {
        return self::pem('PUBLIC KEY', hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $point, openssl_pkey_get_public(...));
    }

    private static function privateKey(string $public, string $private): OpenSSLAsymmetricKey
    {
        $der = hex2bin('30770201010420') . self::pad(self::decode($private)) . hex2bin('a00a06082a8648ce3d030107a144034200') . self::decode($public);

        return self::pem('EC PRIVATE KEY', $der, openssl_pkey_get_private(...));
    }

    private static function pem(string $label, string $der, callable $load): OpenSSLAsymmetricKey
    {
        return $load("-----BEGIN {$label}-----\n" . chunk_split(base64_encode($der), 64, "\n") . "-----END {$label}-----\n")
            ?: throw new RuntimeException("Invalid {$label}");
    }

    /** OpenSSL يوقّع بصيغة DER، والتوقيع المطلوب رقمان متجاوران طول كل واحد 32 بايت */
    private static function rawSignature(string $der): string
    {
        $r = substr($der, 4, ord($der[3]));
        $s = substr($der, 6 + strlen($r));

        return self::pad(ltrim($r, "\0")) . self::pad(ltrim($s, "\0"));
    }

    private static function pad(string $number): string
    {
        return str_pad($number, 32, "\0", STR_PAD_LEFT);
    }
}
