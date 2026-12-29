<?php

namespace Tests\Feature;

use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** سرعة أول فتحة على نت الجوال: أنماط جاهزة بدل بنائها داخل المتصفح، وصفحات مضغوطة */
class PageSpeedTest extends TestCase
{
    use StoreFixtures;

    public function test_pages_use_the_ready_styles_after_their_own(): void
    {
        foreach (['/', '/honey-types', '/bee-products', '/offers', '/assistant', '/access', '/about', '/forgot-password'] as $page) {
            $head = strstr($this->get($page)->assertOk()->getContent(), '</head>', true);
            $this->assertStringNotContainsString('vendor/tailwind', $head, $page);
            $this->assertMatchesRegularExpression('~css/site\.css\?v=\d+">\s*$~', $head, "{$page}: أنماط الموقع آخر سطر في head");
        }
    }

    /** كلاس Tailwind جديد في صفحة لا يعمل قبل بناء الملف من جديد */
    public function test_every_tailwind_class_in_the_pages_is_in_the_ready_file(): void
    {
        $css = file_get_contents(public_path('css/site.css'));
        $utility = '~^(?:(?:sm|md|lg|xl|2xl|hover|focus|focus-within|active|disabled|group-hover|even|odd|first|last|rtl|ltr|print|placeholder):)*'
            . '-?(?:(?:[mp][xytrbse]?|gap(?:-[xy])?|space-[xy]|inset(?:-[xy])?|top|bottom|left|right|start|end|w|h|min-[wh]|max-[wh]|z|opacity|duration|scale|rotate|translate-[xy]|leading|tracking|order|line-clamp|grid-cols|col-span|row-span|basis)-(?:\d[\d./]*|\[[^\]]+\]|auto|full|screen|px|xs|sm|md|lg|xl|\dxl|none|tight|wide|wider|widest|relaxed|snug|loose)'
            . '|(?:bg|text|border|ring|from|via|to|fill|stroke|divide|accent)-(?:honey|gray|red|green|emerald|amber|blue|sky|yellow|orange|stone|white|black)(?:-\d+)?(?:/\d+)?'
            . '|rounded(?:-[a-z]{1,2})?-(?:sm|md|lg|xl|\dxl|full|\[[^\]]+\])|text-(?:xs|sm|base|lg|xl|\dxl|center|start|end|\[[^\]]+\])|font-(?:normal|medium|semibold|bold|extrabold|black)|shadow-(?:sm|md|lg|xl|2xl|inner)|(?:items|justify|self|content)-(?:start|end|center|between|stretch)|inline-flex|flex-(?:col|row|wrap|1)|grid|hidden)$~';

        $missing = [];
        foreach (\Illuminate\Support\Facades\File::allFiles(resource_path('views')) as $file) {
            if (preg_match('~^(admin|courier|supplier|track)\b~', $file->getRelativePathname())) {
                continue;
            }
            foreach (preg_split('~[\s"\'`<>{}=]+~', $file->getContents()) as $word) {
                $selector = '.' . str_replace('\\,', '\\2c ', preg_replace('~[^\w-]~', '\\\\$0', $word));   // الفاصلة تُكتب برقمها في CSS
                if (preg_match($utility, $word) && ! str_contains($css, $selector)) {
                    $missing[$word] = $file->getRelativePathname();
                }
            }
        }
        $this->assertSame([], $missing, 'شغّل: node resources/css/build.mjs');
    }

    public function test_the_compressed_copies_match_their_files(): void
    {
        foreach (['css/site.css', 'vendor/alpine-3.14.1.min.js', 'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css'] as $file) {
            $plain = str_replace("\r\n", "\n", file_get_contents(public_path($file)));
            $this->assertTrue($plain === gzdecode(file_get_contents(public_path("{$file}.gz"))), "{$file}: شغّل node resources/css/build.mjs");
        }
    }

    public function test_pages_and_data_are_compressed_for_who_accepts_it(): void
    {
        foreach (['/honey-types', '/app/api/products'] as $path) {
            $plain = $this->get($path)->assertOk()->assertHeaderMissing('Content-Encoding');
            $this->assertStringContainsString('Accept-Encoding', implode(',', $plain->baseResponse->getVary()));

            $small = $this->get($path, ['Accept-Encoding' => 'gzip, deflate, br'])->assertOk()->assertHeader('Content-Encoding', 'gzip');
            $this->assertLessThan(strlen($plain->getContent()) / 2, strlen($small->getContent()), $path);
            $this->assertNotFalse(gzdecode($small->getContent()));
        }
        $this->get('/up', ['Accept-Encoding' => 'gzip'])->assertOk();
        $this->getJson('/app/api/nothing-here', ['Accept-Encoding' => 'gzip'])->assertNotFound()->assertHeaderMissing('Content-Encoding');   // قصير
    }

    /** شبكة أنواع العسل أطول من شاشة الجوال بأكثر من 12 مرة: شرط "نسبة ظاهرة" يتركها مخفية إلى الأبد */
    public function test_tall_sections_are_not_revealed_by_a_visible_share(): void
    {
        $page = $this->get('/honey-types')->assertOk()->getContent();
        $this->assertMatchesRegularExpression('~new IntersectionObserver\(.*?\{ threshold: 0, ~s', $page);
    }
}
