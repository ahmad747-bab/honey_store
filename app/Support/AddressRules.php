<?php

namespace App\Support;

use Illuminate\Validation\Rule;

/**
 * قواعد التحقق الموحّدة لحقول العنوان (السلة، حسابي، التسجيل).
 * المحافظة من قائمة ثابتة (نفس رموز تطبيق HoneyFlow)، والمنطقة إجبارية،
 * والموقع على الخريطة اختياري لكنه يجب أن يكون داخل سوريا تقريباً.
 */
final class AddressRules
{
    /**
     * @param string $prefix  بادئة أسماء الحقول (مثال: 'address_' في نموذج التسجيل)
     * @param string $requiredRule  'required' أو 'required_without:address_id' أو 'nullable'...
     */
    public static function rules(string $prefix = '', string $requiredRule = 'required'): array
    {
        return [
            "{$prefix}city_code"      => [$requiredRule, 'nullable', 'string', Rule::in(array_keys(config('store.cities')))],
            "{$prefix}area"           => [$requiredRule, 'nullable', 'string', 'max:160'],
            "{$prefix}street_address" => [$requiredRule, 'nullable', 'string', 'max:500'],
            "{$prefix}details"        => ['nullable', 'string', 'max:500'],
            "{$prefix}latitude"       => ['nullable', 'numeric', 'between:32,37.6', "required_with:{$prefix}longitude"],
            "{$prefix}longitude"      => ['nullable', 'numeric', 'between:35.5,42.5', "required_with:{$prefix}latitude"],
        ];
    }

    public static function messages(string $prefix = ''): array
    {
        $req = fn ($field) => [
            "{$prefix}{$field}.required"         => self::label($field) . ' ' . __('مطلوب.'),
            "{$prefix}{$field}.required_without" => self::label($field) . ' ' . __('مطلوب.'),
            "{$prefix}{$field}.required_with"    => self::label($field) . ' ' . __('مطلوب.'),
        ];

        return array_merge(
            $req('city_code'),
            $req('area'),
            $req('street_address'),
            [
                "{$prefix}city_code.in"      => __('يرجى اختيار المحافظة من القائمة.'),
                "{$prefix}latitude.between"  => __('الموقع المحدد على الخريطة خارج سوريا.'),
                "{$prefix}longitude.between" => __('الموقع المحدد على الخريطة خارج سوريا.'),
            ],
        );
    }

    /** يُرجع حقول العنوان بدون البادئة (لتمريرها للخدمة) */
    public static function extract(array $validated, string $prefix = ''): array
    {
        $out = [];
        foreach (['city_code', 'area', 'street_address', 'details', 'latitude', 'longitude'] as $field) {
            $out[$field] = $validated["{$prefix}{$field}"] ?? null;
        }

        return $out;
    }

    private static function label(string $field): string
    {
        return match ($field) {
            'city_code'      => __('المحافظة'),
            'area'           => __('المنطقة / الحي'),
            'street_address' => __('الشارع والعنوان'),
            default          => $field,
        };
    }
}
