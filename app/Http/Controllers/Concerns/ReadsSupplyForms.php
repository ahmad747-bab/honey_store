<?php

namespace App\Http\Controllers\Concerns;

use Illuminate\Http\Request;

/** نماذج التوريد المشتركة بين لوحة الإدارة وصفحة المورد: جواب الطلب وقائمة الأسعار */
trait ReadsSupplyForms
{
    private const PRICE = ['numeric', 'gt:0', 'max:100000000'];

    /** @return array<int, array{answer:string, price:?float}> */
    private function readAnswers(Request $request): array
    {
        $data = $request->validate(['answers' => ['required', 'array'], 'answers.*.answer' => ['required', 'in:agreed,other_price,unavailable'], 'answers.*.price' => ['nullable', ...self::PRICE]], $this->messages());

        return array_map(fn ($a) => ['answer' => $a['answer'], 'price' => isset($a['price']) ? (float) $a['price'] : null], $data['answers']);
    }

    /** @return array{size:int, price:float} */
    private function readPrice(Request $request): array
    {
        $data = $request->validate(['size' => ['required', 'integer'], 'price' => ['required', ...self::PRICE]], $this->messages());

        return ['size' => (int) $data['size'], 'price' => (float) $data['price']];
    }

    /** @return array<int, array{price:float, remove:bool}> */
    private function readPrices(Request $request): array
    {
        $data = $request->validate(['rows' => ['required', 'array'], 'rows.*.price' => ['required', ...self::PRICE], 'rows.*.remove' => ['nullable', 'boolean']], $this->messages());

        return array_map(fn ($r) => ['price' => (float) $r['price'], 'remove' => (bool) ($r['remove'] ?? false)], $data['rows']);
    }

    private function messages(): array
    {
        return [
            'size.*' => 'اختار الحجم.',
            'price.*' => 'سعر المرطبان لازم يكون رقم أكبر من صفر.', 'rows.*.price.*' => 'سعر المرطبان لازم يكون رقم أكبر من صفر.', 'lines.*.price.*' => 'سعر المرطبان لازم يكون رقم أكبر من صفر.', 'answers.*.price.*' => 'السعر الجديد لازم يكون رقم أكبر من صفر.',
            'answers.*.answer.*' => 'لازم جواب لكل صنف.', 'lines.*.quantity.*' => 'عدد المرطبانات لازم يكون رقم صحيح.', 'lines.*.arrived.*' => 'عدد المرطبانات لازم يكون رقم صحيح.', 'lines.*.good.*' => 'عدد السليم لازم يكون رقم صحيح.', 'shipping.*' => 'أجرة الشحن لازم تكون رقم.',
        ];
    }
}
