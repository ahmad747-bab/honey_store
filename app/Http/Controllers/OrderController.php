<?php

namespace App\Http\Controllers;

use App\Models\Address;
use App\Models\Delivery;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Payment;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * إنشاء طلب من السلة: يُحفظ في قاعدة البيانات باسم الحساب المسجّل (orders + order_items)
 * مع العنوان والدفع والتوصيل، ويُخصم من المخزون، ثم يُجهَّز ملخص واتساب.
 */
class OrderController extends Controller
{
    public function store(Request $request): JsonResponse|RedirectResponse
    {
        // المستخدم دائماً من الجلسة، وليس من بيانات الطلب
        $user = $request->user();
        $user->loadMissing('businessProfile');

        // عند تفعيل رموز التحقق: لا طلبات قبل تأكيد البريد
        if (config('store.auth_codes.enabled') && ! $user->email_verified_at) {
            $message = 'يرجى تأكيد بريدك الإلكتروني أولاً من صفحة رمز التحقق، ثم أعد إرسال الطلب.';

            return $request->expectsJson()
                ? response()->json(['message' => $message, 'verify_url' => route('verification.notice')], 403)
                : redirect()->route('verification.notice')->withErrors(['code' => $message]);
        }

        $validated = $request->validate([
            // إما عنوان محفوظ للمستخدم، أو مدينة + عنوان تفصيلي جديد
            'address_id' => [
                'nullable',
                'integer',
                Rule::exists('addresses', 'id')->where('user_id', $user->id),
            ],
            'city'           => ['required_without:address_id', 'nullable', 'string', 'max:100'],
            'street_address' => ['required_without:address_id', 'nullable', 'string', 'max:500'],
            'quote_id' => [
                'nullable',
                'integer',
                Rule::exists('wholesale_quotes', 'id')
                    ->where('user_id', $user->id)
                    ->where('status', 'accepted'),
            ],
            'payment_method' => ['nullable', 'string', Rule::in(array_keys(config('store.payment_methods')))],
            'items'                      => ['required', 'array', 'min:1', 'max:50'],
            'items.*.product_variant_id' => ['required', 'integer', 'exists:product_variants,id'],
            'items.*.quantity'           => ['required', 'integer', 'min:1', 'max:1000'],
        ], [
            'address_id.exists'               => 'عنوان التوصيل غير صالح.',
            'city.required_without'           => 'يرجى إدخال المدينة.',
            'street_address.required_without' => 'يرجى إدخال عنوان التوصيل بالتفصيل.',
            'quote_id.exists'                 => 'عرض السعر غير صالح أو غير مقبول.',
            'payment_method.in'               => 'طريقة الدفع غير مدعومة.',
            'items.required'                  => 'السلة فارغة.',
            'items.*.product_variant_id.exists' => 'أحد المنتجات في السلة لم يعد متوفراً. يرجى تحديث الصفحة.',
        ]);

        // دمج الأسطر المكررة لنفس العبوة
        $quantities = [];
        foreach ($validated['items'] as $item) {
            $id = (int) $item['product_variant_id'];
            $quantities[$id] = ($quantities[$id] ?? 0) + (int) $item['quantity'];
        }

        $paymentMethod = $validated['payment_method'] ?? 'cash_on_delivery';

        [$order, $address, $lines] = DB::transaction(function () use ($user, $validated, $quantities, $paymentMethod) {
            // قفل العبوات أثناء الطلب حتى لا يُباع نفس المخزون مرتين
            $variants = ProductVariant::with(['product', 'tierPrices'])
                ->whereIn('id', array_keys($quantities))
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $errors = [];
            foreach ($quantities as $variantId => $qty) {
                $variant = $variants[$variantId];
                $name = trim($variant->product->name_ar . ' ' . $variant->weight_label);

                if (! $variant->product->is_active || ! $variant->is_active || (float) $variant->base_price <= 0) {
                    $errors[] = "«{$name}» غير متوفر حالياً. يرجى حذفه من السلة.";
                } elseif ($variant->stock_quantity < $qty) {
                    $errors[] = $variant->stock_quantity > 0
                        ? "الكمية المطلوبة من «{$name}» غير متوفرة (المتوفر: {$variant->stock_quantity})."
                        : "«{$name}» نفدت كميته حالياً.";
                }
            }
            if ($errors) {
                throw ValidationException::withMessages(['items' => $errors]);
            }

            $address = $this->resolveAddress($user, $validated);

            $lines = [];
            $totalItems = 0;
            $totalPrice = 0.0;
            foreach ($quantities as $variantId => $qty) {
                $variant = $variants[$variantId];
                $unitPrice = $variant->priceFor($user, $qty);
                $subtotal = round($unitPrice * $qty, 2);

                $totalItems += $qty;
                $totalPrice += $subtotal;
                $lines[] = compact('variant', 'qty', 'unitPrice', 'subtotal');
            }

            $order = Order::create([
                'user_id'        => $user->id,
                'address_id'     => $address->id,
                'quote_id'       => $validated['quote_id'] ?? null,
                'total_items'    => $totalItems,
                'total_price'    => round($totalPrice, 2),
                'payment_method' => $paymentMethod,
                'order_status'   => 'pending',
            ]);

            foreach ($lines as $line) {
                OrderItem::create([
                    'order_id'           => $order->id,
                    'product_variant_id' => $line['variant']->id,
                    'quantity'           => $line['qty'],
                    'unit_price'         => $line['unitPrice'],
                    'subtotal'           => $line['subtotal'],
                ]);
                $line['variant']->decrement('stock_quantity', $line['qty']);
            }

            Payment::create([
                'order_id'       => $order->id,
                'payment_method' => $paymentMethod,
                'amount'         => $order->total_price,
                'status'         => 'pending',
            ]);

            Delivery::create([
                'order_id'        => $order->id,
                'delivery_status' => 'pending_assignment',
            ]);

            return [$order, $address, $lines];
        });

        $whatsappUrl = $this->whatsappUrl($user, $order, $address, $lines);

        if (! $request->expectsJson()) {
            return redirect()->away($whatsappUrl);
        }

        return response()->json([
            'order' => [
                'id'             => $order->id,
                'total_items'    => $order->total_items,
                'total_price'    => (float) $order->total_price,
                'payment_method' => $order->payment_method,
                'whatsapp_url'   => $whatsappUrl,
                'items'          => array_map(fn ($line) => [
                    'product_variant_id' => $line['variant']->id,
                    'name_ar'            => $line['variant']->product->name_ar,
                    'name_en'            => $line['variant']->product->name_en,
                    'quantity'           => $line['qty'],
                    'unit_price'         => $line['unitPrice'],
                    'subtotal'           => $line['subtotal'],
                ], $lines),
            ],
        ], 201);
    }

    /**
     * العنوان المحفوظ المختار، أو عنوان جديد (يُعاد استخدامه إن كان مطابقاً لعنوان سابق).
     */
    private function resolveAddress(User $user, array $validated): Address
    {
        if (! empty($validated['address_id'])) {
            return Address::where('user_id', $user->id)->findOrFail($validated['address_id']);
        }

        $city = trim($validated['city']);
        $street = trim($validated['street_address']);

        $existing = Address::where('user_id', $user->id)
            ->where('city', $city)
            ->where('street_address', $street)
            ->first();

        if ($existing) {
            return $existing;
        }

        $isFirst = ! Address::where('user_id', $user->id)->exists();

        return Address::create([
            'user_id'        => $user->id,
            'label'          => $isFirst ? 'العنوان الأساسي' : 'عنوان توصيل',
            'city'           => $city,
            'street_address' => $street,
            'is_default'     => $isFirst,
        ]);
    }

    private function whatsappUrl(User $user, Order $order, Address $address, array $lines): string
    {
        $currency = config('store.currency.ar');
        $profile = $user->businessProfile;
        $customerType = $profile
            ? $profile->typeLabel() . ($profile->isApproved() ? '' : ' (بانتظار الاعتماد)')
            : 'زبون عادي';
        $payment = config("store.payment_methods.{$order->payment_method}.ar", $order->payment_method);

        $text = [
            "طلب جديد رقم: #{$order->id}",
            "الاسم: {$user->full_name}",
            "الهاتف: {$user->phone}",
            "نوع الزبون: {$customerType}",
            "العنوان: {$address->city} - {$address->street_address}",
            "طريقة الدفع: {$payment}",
            '--------------------',
        ];

        foreach ($lines as $line) {
            $variant = $line['variant'];
            $text[] = "- {$variant->product->name_ar} / {$variant->weight_label} × {$line['qty']} = "
                . number_format($line['subtotal']) . " {$currency}";
        }

        $text[] = '--------------------';
        $text[] = "عدد القطع: {$order->total_items}";
        $text[] = 'الإجمالي: ' . number_format((float) $order->total_price) . " {$currency}";

        return 'https://wa.me/' . config('services.whatsapp.phone') . '?text=' . rawurlencode(implode("\n", $text));
    }
}
