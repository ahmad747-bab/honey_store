<?php

namespace App\Services\Store\Database;

use App\Models\Address;

/**
 * تحويل بيانات العنوان القادمة من النماذج إلى أعمدة جدول addresses، وبالعكس للعرض.
 * المدينة تُحفظ برمز المحافظة (city_code — نفس رموز تطبيق HoneyFlow) واسمها العربي في city.
 */
trait NormalizesAddresses
{
    /**
     * @param array{city_code:string, area:string, street_address:string, details?:?string,
     *              latitude?:mixed, longitude?:mixed} $data
     */
    protected function addressAttributes(array $data): array
    {
        $code = (string) $data['city_code'];
        $lat = isset($data['latitude']) && $data['latitude'] !== '' ? round((float) $data['latitude'], 7) : null;
        $lng = isset($data['longitude']) && $data['longitude'] !== '' ? round((float) $data['longitude'], 7) : null;

        return [
            'city_code'      => $code,
            'city'           => (string) config("store.cities.{$code}.ar", $code),
            'area'           => trim((string) $data['area']),
            'street_address' => trim((string) $data['street_address']),
            'details'        => isset($data['details']) && trim((string) $data['details']) !== '' ? trim((string) $data['details']) : null,
            // الموقع على الخريطة اختياري؛ إن أُرسل يجب أن يكون الإحداثيان معاً
            'latitude'       => $lat !== null && $lng !== null ? $lat : null,
            'longitude'      => $lat !== null && $lng !== null ? $lng : null,
        ];
    }

    /** العنوان بصيغة العرض (نفس الشكل في طلباتي والعناوين والسلة) */
    protected function addressView(Address $a): array
    {
        $code = $a->city_code;

        return [
            'id'        => $a->id,
            'label'     => $a->label,
            'cityCode'  => $code,
            'cityAr'    => $code ? (string) config("store.cities.{$code}.ar", $a->city) : $a->city,
            'cityEn'    => $code ? (string) config("store.cities.{$code}.en", $a->city) : $a->city,
            'area'      => $a->area,
            'street'    => $a->street_address,
            'details'   => $a->details,
            'lat'       => $a->latitude,
            'lng'       => $a->longitude,
            'isDefault' => (bool) $a->is_default,
        ];
    }
}
