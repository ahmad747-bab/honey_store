<?php

namespace App\Http\Middleware;

use Illuminate\Foundation\Http\Middleware\TransformsRequest;

/** نص مكسور (بايتات ليست UTF-8، أو صفر بداخله) يوقف قاعدة البيانات بخطأ، فننظّفه قبل أن تقرأه أي صفحة */
class CleanText extends TransformsRequest
{
    protected function transform($key, $value)
    {
        return is_string($value) ? str_replace("\0", '', mb_scrub($value, 'UTF-8')) : $value;
    }
}
