<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * عسل المرّار: صياغة أخف لفائدتي السكري والأورام (بدون وعود طبية).
 * يُستبدل النص القديم فقط، فإذا عدّله الأدمن يبقى تعديله كما هو.
 */
return new class extends Migration
{
    /** [العمود، العنوان القديم، النص القديم، العنوان الجديد، النص الجديد] */
    private const CHANGES = [
        ['benefits_ar', 'مرضى السكري', 'يحتوي على نسب منخفضة جداً من السكروز، مما يجعله خياراً آمناً (باعتدال) لمرضى السكر.', 'قليل السكروز', 'نسبة السكروز فيه منخفضة. مرضى السكري يسألون طبيبهم أولاً.'],
        ['benefits_ar', 'الأورام', 'غني جداً بمضادات الأكسدة التي تحارب الخلايا السرطانية.', 'مضادات الأكسدة', 'غني بمضادات الأكسدة.'],
        ['benefits_en', 'Diabetics', 'Contains very low levels of sucrose, making it a safe choice (in moderation) for diabetics.', 'Low sucrose', 'Low in sucrose. People with diabetes should ask their doctor first.'],
        ['benefits_en', 'Tumors', 'Very rich in antioxidants that fight cancer cells.', 'Antioxidants', 'Rich in antioxidants.'],
    ];

    public function up(): void
    {
        $this->swap(fn ($c) => [$c[0], $c[1], $c[2], $c[3], $c[4]]);
    }

    public function down(): void
    {
        $this->swap(fn ($c) => [$c[0], $c[3], $c[4], $c[1], $c[2]]);
    }

    private function swap(callable $direction): void
    {
        $row = DB::table('products')->where('slug', 'bitter-murrar-honey')->first(['id', 'benefits_ar', 'benefits_en']);
        if (! $row) {
            return;
        }
        $data = ['benefits_ar' => json_decode($row->benefits_ar ?? '[]', true) ?: [], 'benefits_en' => json_decode($row->benefits_en ?? '[]', true) ?: []];
        foreach (array_map($direction, self::CHANGES) as [$column, $oldLabel, $oldText, $label, $text]) {
            foreach ($data[$column] as $i => $benefit) {
                if (($benefit['label'] ?? '') === $oldLabel && ($benefit['text'] ?? '') === $oldText) {
                    $data[$column][$i] = array_merge($benefit, ['label' => $label, 'text' => $text]);
                }
            }
        }
        DB::table('products')->where('id', $row->id)->update(array_map(fn ($v) => json_encode($v, JSON_UNESCAPED_UNICODE), $data));
    }
};
