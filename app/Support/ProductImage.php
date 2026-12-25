<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** صورة منتج مرفوعة من لوحة الإدارة: تُصغَّر وتُحفظ JPG خفيفة في public/images/products */
class ProductImage
{
    public const DIR = 'images/products';
    private const MAX_SIDE = 1000;

    /** @return string المسار النسبي كما يُحفظ في products.image_url */
    public static function store(UploadedFile $file): string
    {
        $image = @imagecreatefromstring($file->getContent())
            ?: throw ValidationException::withMessages(['image' => 'ما قدرنا نقرأ الصورة. جرّب صورة JPG أو PNG تانية.']);

        // صور الموبايل: الاتجاه مكتوب داخل الملف لا في البكسلات
        $turn = [3 => 180, 6 => -90, 8 => 90][@exif_read_data($file->getRealPath())['Orientation'] ?? 1] ?? 0;
        if ($turn) {
            $image = imagerotate($image, $turn, 0);
        }

        [$w, $h] = [imagesx($image), imagesy($image)];
        $scale = min(1, self::MAX_SIDE / max($w, $h));
        [$nw, $nh] = [max(1, (int) round($w * $scale)), max(1, (int) round($h * $scale))];
        $out = imagecreatetruecolor($nw, $nh);
        imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));   // خلفية بيضاء للصور الشفافة
        imagecopyresampled($out, $image, 0, 0, 0, 0, $nw, $nh, $w, $h);

        $path = self::DIR . '/' . Str::lower(Str::random(16)) . '.jpg';
        if (! is_dir(public_path(self::DIR))) {
            mkdir(public_path(self::DIR), 0755, true);
        }
        imagejpeg($out, public_path($path), 84);

        return $path;
    }

    /** يحذف صورة رفعتها اللوحة فقط، لا صور الموقع الأصلية */
    public static function forget(?string $path): void
    {
        if ($path && str_starts_with($path, self::DIR . '/') && is_file(public_path($path))) {
            unlink(public_path($path));
        }
    }
}
