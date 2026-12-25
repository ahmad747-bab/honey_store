<?php

namespace Tests\Feature;

use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\Admin\AdminBoard;
use App\Services\Admin\AdminProducts;
use App\Support\ProductImage;
use Illuminate\Http\UploadedFile;
use Tests\Support\StoreFixtures;
use Tests\TestCase;

/** لوحة الإدارة: المنتجات، المخزون، الكلفة، المنتج الجديد، وتغيير الأسعار */
class AdminProductsTest extends TestCase
{
    use StoreFixtures;

    private User $admin;

    /** @var list<string> صور أنشأها الاختبار */
    private array $images = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->admin = $this->makeAdmin();
        $this->images = glob(public_path(ProductImage::DIR) . '/*.jpg');
    }

    protected function tearDown(): void
    {
        array_map('unlink', array_diff(glob(public_path(ProductImage::DIR) . '/*.jpg'), $this->images));
        parent::tearDown();
    }

    private function act(string $url, array $data = [])
    {
        return $this->actingAs($this->admin)->from('/admin/products')->post("/admin/products/{$url}", $data);
    }

    private function row(ProductVariant $v, array $change = []): array
    {
        return ['sizes' => [$v->id => $change + ['price' => (float) $v->base_price, 'stock' => $v->stock_quantity, 'was' => $v->stock_quantity, 'cost' => $v->cost_price, 'active' => (int) $v->is_active]]];
    }

    private function newProduct(array $change = []): array
    {
        return $change + [
            'name_ar' => 'عسل الكستناء', 'name_en' => 'Chestnut Honey', 'category' => Product::where('slug', 'sidr-honey')->value('category_id'),
            'image' => UploadedFile::fake()->image('big.png', 2400, 1200),
            'sizes' => [['grams' => 1000, 'price' => 3000, 'stock' => 7, 'cost' => 1800], ['grams' => 250, 'price' => 900, 'stock' => 4, 'cost' => '']],
            'pairs' => ['specs_ar' => [['label' => 'اللون', 'text' => 'كهرماني غامق'], ['label' => 'ناقص', 'text' => '']]],
        ];
    }

    public function test_admin_only(): void
    {
        $v = $this->variant('HONEY-05-500');
        $this->actingAs($this->makeCustomer());
        foreach (['', '/new', '/refill', '/prices', "/{$v->product_id}/edit"] as $url) {
            $this->get("/admin/products{$url}")->assertForbidden();
        }
        foreach (['new', 'refill', 'prices', "{$v->product_id}/sizes", "{$v->product_id}/size", "{$v->product_id}/show", "{$v->product_id}/edit"] as $url) {
            $this->post("/admin/products/{$url}", $this->row($v, ['price' => 1]))->assertForbidden();
        }
        $this->assertSame((float) $v->base_price, (float) $v->fresh()->base_price);
    }

    public function test_price_stock_and_cost_are_saved_and_reach_the_store(): void
    {
        $v = $this->variant('HONEY-05-500');
        $this->act("{$v->product_id}/sizes", $this->row($v, ['price' => 1950, 'stock' => 12, 'cost' => 1300]))->assertSessionHas('done');
        $fresh = $v->fresh();
        $this->assertSame([1950.0, 12, 1300.0, false], [(float) $fresh->base_price, $fresh->stock_quantity, $fresh->cost(), $fresh->costIsEstimated()]);
        $this->assertSame(1950.0, $fresh->priceFor($this->makeCustomer(), 1));

        $this->act("{$v->product_id}/sizes", $this->row($fresh, ['cost' => '']));
        $this->assertSame([1365.0, true], [$v->fresh()->cost(), $v->fresh()->costIsEstimated()]);   // 70% من السعر

        foreach ([['price' => -5], ['stock' => 1.5], ['stock' => -1], ['price' => 'abc'], ['cost' => -3]] as $wrong) {
            $this->act("{$v->product_id}/sizes", $this->row($fresh, $wrong))->assertSessionHasErrors();
        }
        $this->act("{$v->product_id}/sizes", $this->row($fresh, ['price' => 0]))->assertSessionHasErrors('product');
    }

    /** الأدمن فاتح الصفحة، وانباعت قطعتين قبل ما يحفظ: الحفظ ما بيرجّعهم للمخزون */
    public function test_saving_does_not_undo_sales_made_meanwhile(): void
    {
        $v = $this->variant('HONEY-05-500');
        $form = $this->row($v, ['price' => 1990]);
        $added = $this->row($v, ['stock' => $v->stock_quantity + 10]);
        $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 2]);

        $this->act("{$v->product_id}/sizes", $form);
        $this->assertSame([$v->stock_quantity - 2, 1990.0], [$v->fresh()->stock_quantity, (float) $v->fresh()->base_price]);
        $this->act("{$v->product_id}/sizes", $added);
        $this->assertSame($v->stock_quantity + 8, $v->fresh()->stock_quantity);
    }

    public function test_size_of_another_product_is_ignored(): void
    {
        $mine = $this->variant('HONEY-05-500');
        $other = $this->variant('HONEY-03-500');
        $this->act("{$mine->product_id}/sizes", $this->row($other, ['price' => 1]));
        $this->assertSame((float) $other->base_price, (float) $other->fresh()->base_price);
    }

    public function test_new_product_appears_on_the_site_and_can_be_ordered(): void
    {
        $this->act('new', $this->newProduct())->assertSessionHasNoErrors();
        $product = Product::where('slug', 'chestnut-honey')->with('variants')->firstOrFail();
        $this->assertSame([['label' => 'اللون', 'text' => 'كهرماني غامق']], $product->specs_ar);
        $this->assertSame([['٢٥٠ غرام', 1, null], ['١٠٠٠ غرام (كيلو)', 2, '1800.00']], $product->variants->map(fn ($v) => [$v->weight_label, $v->sort_order, $v->cost_price])->all());
        [$w, $h] = getimagesize(public_path($product->image_url));
        $this->assertSame([1000, 500], [$w, $h]);

        $this->get('/honey-types')->assertOk()->assertSee('عسل الكستناء');
        $this->getJson('/app/api/products?limit=100')->assertOk()->assertSee('Chestnut Honey');
        $order = $this->placeOrder($this->makeCustomer(), [$product->variants[1]->sku => 2]);
        $item = OrderItem::where('order_id', $order->id)->first();
        $this->assertSame(['1800.00', false], [$item->unit_cost, $item->cost_estimated]);

        // نفس الاسم مرة تانية: رابط مختلف
        $this->act('new', $this->newProduct());
        $this->assertTrue(Product::where('slug', 'chestnut-honey-2')->exists());
    }

    public function test_new_product_is_checked(): void
    {
        $before = Product::count();
        foreach ([['name_ar' => ''], ['name_en' => ''], ['category' => 9999], ['image' => null], ['image' => UploadedFile::fake()->create('x.pdf', 5)], ['sizes' => []],
            ['sizes' => [['grams' => 250, 'price' => 0, 'stock' => 1]]], ['sizes' => [['grams' => 250, 'price' => 5, 'stock' => 1], ['grams' => 250, 'price' => 6, 'stock' => 1]]]] as $wrong) {
            $this->act('new', $this->newProduct($wrong))->assertSessionHasErrors();
        }
        $this->assertSame($before, Product::count());
    }

    public function test_edit_keeps_prices_and_replaces_only_uploaded_images(): void
    {
        $this->act('new', $this->newProduct());
        $product = Product::where('slug', 'chestnut-honey')->firstOrFail();
        $first = $product->image_url;
        $edit = ['name_ar' => 'عسل الكستناء الجبلي', 'name_en' => 'Chestnut', 'category' => $product->category_id];

        $this->act("{$product->id}/edit", $edit)->assertSessionHasNoErrors();
        $this->assertSame([$first, 'chestnut-honey', 'عسل الكستناء الجبلي', 2], [$product->fresh()->image_url, $product->fresh()->slug, $product->fresh()->name_ar, $product->variants()->count()]);
        $this->act("{$product->id}/edit", $edit + ['image' => UploadedFile::fake()->image('n.jpg', 300, 300)]);
        $this->assertNotSame($first, $product->fresh()->image_url);
        $this->assertFileDoesNotExist(public_path($first));

        // صور الموقع الأصلية ما بتنحذف
        $old = Product::where('slug', 'sidr-honey')->firstOrFail();
        $this->act("{$old->id}/edit", ['name_ar' => $old->name_ar, 'name_en' => $old->name_en, 'category' => $old->category_id, 'image' => UploadedFile::fake()->image('n.jpg', 300, 300)]);
        $this->assertFileExists(public_path($old->image_url));
    }

    public function test_edit_page_keeps_existing_texts(): void
    {
        $product = Product::where('slug', 'sidr-honey')->firstOrFail();
        $form = app(AdminProducts::class)->form($product->id);
        $this->act("{$product->id}/edit", ['name_ar' => $product->name_ar, 'name_en' => $product->name_en, 'category' => $product->category_id, 'pairs' => $form['pairs']])->assertSessionHasNoErrors();
        foreach (['benefits_ar', 'benefits_en', 'specs_ar', 'specs_en'] as $field) {
            $this->assertEquals($product->$field, $product->fresh()->$field, $field);
        }
        $this->actingAs($this->admin)->get("/admin/products/{$product->id}/edit")->assertOk();
        $this->get('/admin/products/999999/edit')->assertNotFound();
    }

    public function test_add_size_and_hide_product(): void
    {
        $product = Product::where('slug', 'sidr-honey')->firstOrFail();
        $this->act("{$product->id}/size", ['grams' => 750, 'price' => 3000, 'stock' => 5])->assertSessionHas('done');
        $this->act("{$product->id}/size", ['grams' => 750, 'price' => 3000, 'stock' => 5])->assertSessionHasErrors('product');
        $this->assertSame([30, 250, 500, 750, 1000], $product->variants()->pluck('weight_grams')->all());

        $this->act("{$product->id}/show", ['visible' => 0])->assertSessionHas('done');
        $this->get('/honey-types')->assertDontSee('id="product-sidr-honey"', false)->assertSee('id="product-thorn-honey"', false);
        $this->assertFalse($product->fresh()->is_active);
        $this->actingAs($this->admin)->get('/admin/products?status=hidden')->assertSee($product->name_ar);
        $this->act("{$product->id}/show", ['visible' => 1]);
        $this->assertTrue($product->fresh()->is_active);

        $product->variants()->update(['is_active' => false]);
        $product->update(['is_active' => false]);
        $this->act("{$product->id}/show", ['visible' => 1])->assertSessionHasErrors('product');
    }

    public function test_refill_adds_to_what_is_there(): void
    {
        [$a, $b] = [$this->variant('HONEY-05-500'), $this->variant('HONEY-05-1000')];
        $a->update(['stock_quantity' => 0]);
        $b->update(['stock_quantity' => 3]);
        $this->actingAs($this->admin)->get('/admin/products/refill')->assertSee("add[{$a->id}]", false)->assertSee("add[{$b->id}]", false);
        $this->act('refill', ['add' => [$a->id => 20, $b->id => '']])->assertSessionHas('done', 'انضافت الكمية لـ حجم واحد.');
        $this->assertSame([20, 3], [$a->fresh()->stock_quantity, $b->fresh()->stock_quantity]);
        $this->act('refill', ['add' => [$a->id => '']])->assertSessionHasErrors('product');
    }

    public function test_percent_change_matches_the_preview(): void
    {
        $v = $this->variant('HONEY-05-500');
        $hive = $this->variant('HIVE-BREAD-250');
        $before = [(float) $v->base_price, (float) $hive->base_price];
        $category = $v->product->category_id;
        $preview = app(AdminProducts::class)->pricePreview(7, $category);
        $promised = collect($preview['rows'])->firstWhere('id', $v->id)['to'];
        $this->assertSame(0.0, fmod($promised, 5));

        $this->actingAs($this->admin)->get("/admin/products/prices?way=up&by=7&category={$category}")->assertOk()->assertSee(number_format($promised));
        $this->act('prices', ['by' => 7, 'category' => $category, 'seen' => 'old'])->assertSessionHasErrors('product');
        $this->assertSame($before[0], (float) $v->fresh()->base_price);
        $this->act('prices', ['by' => 7, 'category' => $category, 'seen' => $preview['seen']])->assertRedirect('/admin/products')->assertSessionHas('done');
        $this->assertSame([$promised, $before[1]], [(float) $v->fresh()->base_price, (float) $hive->fresh()->base_price]);
        $this->act('prices', ['by' => 0, 'seen' => 'x'])->assertSessionHasErrors('by');
        $this->act('prices', ['way' => 'down', 'by' => 80, 'seen' => 'x'])->assertSessionHasErrors('by');
    }

    public function test_list_filters_search_and_profit(): void
    {
        $v = $this->variant('HONEY-05-500');
        $v->update(['cost_price' => 1000]);
        $order = $this->placeOrder($this->makeCustomer(), ['HONEY-05-500' => 2]);
        $sold = app(AdminProducts::class)->find($v->product_id)['sold'];
        $this->assertSame([2, (float) $order->total_price, $order->total_price - 2000.0], [$sold['count'], $sold['sales'], $sold['profit']]);

        $names = fn (string $filter, string $q = '') => app(AdminProducts::class)->list($filter, $q)->pluck('id')->all();
        $this->assertSame([$v->product_id], $names('all', 'السدر'));
        $this->assertSame([$v->product_id], $names('all', 'sidr'));
        $this->assertNotContains($v->product_id, $names('out'));
        $v->update(['stock_quantity' => 0]);
        $this->assertContains($v->product_id, $names('out'));
        $v->update(['stock_quantity' => 2]);
        $this->assertContains($v->product_id, $names('low'));
        $this->actingAs($this->admin)->get("/admin/products?product={$v->product_id}")->assertOk()->assertSee('عسل السدر');
        $this->get('/admin/products?product=999999')->assertSee('هالمنتج مو موجود');
    }

    public function test_live_stamp_moves_with_prices(): void
    {
        $before = app(AdminBoard::class)->stamp();
        $this->variant('HONEY-05-500')->update(['base_price' => 1234]);
        $this->assertNotSame($before, app(AdminBoard::class)->stamp());
    }
}
