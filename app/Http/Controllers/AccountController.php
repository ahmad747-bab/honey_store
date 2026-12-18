<?php

namespace App\Http\Controllers;

use App\Models\Address;
use App\Models\Order;
use App\Models\ProductVariant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Password;

/**
 * صفحات "حسابي": المعلومات الشخصية، العناوين، وطلباتي.
 * كل استعلام مقيّد بالمستخدم المسجّل (لا يمكن رؤية/تعديل بيانات حساب آخر).
 */
class AccountController extends Controller
{
    // ───────────────────────── المعلومات الشخصية ─────────────────────────

    public function profile(Request $request)
    {
        $user = $request->user()->loadMissing(['businessProfile', 'tier']);

        return view('account.profile', [
            'user'        => $user,
            'ordersCount' => $user->orders()->count(),
            'addressesCount' => $user->addresses()->count(),
        ]);
    }

    public function updateProfile(Request $request)
    {
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:100'],
            'last_name'  => ['required', 'string', 'max:100'],
            'phone'      => ['required', 'string', 'regex:/^09\d{8}$/'],
        ], [
            'first_name.required' => 'الاسم الأول مطلوب.',
            'last_name.required'  => 'الكنية / الاسم الأخير مطلوب.',
            'phone.required'      => 'رقم الهاتف مطلوب.',
            'phone.regex'         => 'رقم الهاتف يجب أن يتكون من 10 أرقام ويبدأ بـ 09.',
        ]);

        $request->user()->update($data);

        return back()->with('flash', ['ar' => 'تم حفظ معلوماتك الشخصية.', 'en' => 'Your personal details were saved.']);
    }

    public function updatePassword(Request $request)
    {
        $request->validateWithBag('password', [
            'current_password' => ['required', 'current_password'],
            'password'         => ['required', 'confirmed', Password::min(8), 'different:current_password'],
        ], [
            'current_password.required'         => 'يرجى إدخال كلمة المرور الحالية.',
            'current_password.current_password' => 'كلمة المرور الحالية غير صحيحة.',
            'password.required'                 => 'يرجى إدخال كلمة المرور الجديدة.',
            'password.min'                      => 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.',
            'password.confirmed'                => 'تأكيد كلمة المرور غير متطابق.',
            'password.different'                => 'كلمة المرور الجديدة يجب أن تختلف عن الحالية.',
        ]);

        $user = $request->user();
        $user->forceFill(['password' => $request->input('password')])->save();

        // إبقاء هذه الجلسة فعّالة بعد تغيير كلمة المرور
        $request->session()->regenerate();

        return back()->with('flash', ['ar' => 'تم تغيير كلمة المرور بنجاح.', 'en' => 'Your password was changed.']);
    }

    // ───────────────────────── العناوين ─────────────────────────

    public function addresses(Request $request)
    {
        $addresses = $request->user()->addresses()
            ->withCount('orders')
            ->orderByDesc('is_default')
            ->orderBy('id')
            ->get();

        return view('account.addresses', ['addresses' => $addresses]);
    }

    public function storeAddress(Request $request)
    {
        $user = $request->user();
        $data = $this->validateAddress($request);

        DB::transaction(function () use ($user, $data) {
            $makeDefault = $data['is_default'] || ! $user->addresses()->exists();
            if ($makeDefault) {
                $user->addresses()->update(['is_default' => false]);
            }
            $user->addresses()->create([
                'label'          => $data['label'],
                'city'           => $data['city'],
                'street_address' => $data['street_address'],
                'is_default'     => $makeDefault,
            ]);
        });

        return redirect()->route('account.addresses')->with('flash', ['ar' => 'تمت إضافة العنوان.', 'en' => 'Address added.']);
    }

    public function updateAddress(Request $request, Address $address)
    {
        $this->authorizeAddress($request, $address);
        $data = $this->validateAddress($request);

        DB::transaction(function () use ($request, $address, $data) {
            if ($data['is_default'] && ! $address->is_default) {
                $request->user()->addresses()->update(['is_default' => false]);
            }
            $address->update([
                'label'          => $data['label'],
                'city'           => $data['city'],
                'street_address' => $data['street_address'],
                'is_default'     => $data['is_default'] || $address->is_default,
            ]);
        });

        return redirect()->route('account.addresses')->with('flash', ['ar' => 'تم تعديل العنوان.', 'en' => 'Address updated.']);
    }

    public function makeDefaultAddress(Request $request, Address $address)
    {
        $this->authorizeAddress($request, $address);

        DB::transaction(function () use ($request, $address) {
            $request->user()->addresses()->update(['is_default' => false]);
            $address->update(['is_default' => true]);
        });

        return back()->with('flash', ['ar' => 'أصبح هذا عنوانك الافتراضي.', 'en' => 'This is now your default address.']);
    }

    public function destroyAddress(Request $request, Address $address)
    {
        $this->authorizeAddress($request, $address);

        // orders.address_id إلزامي: لا يُحذف عنوان مرتبط بطلبات سابقة حتى يبقى سجل الطلبات صحيحاً
        if ($address->orders()->exists()) {
            return back()->with('flash_error', [
                'ar' => 'لا يمكن حذف عنوان مستخدم في طلبات سابقة. يمكنك تعديله أو إضافة عنوان جديد.',
                'en' => 'This address is used by past orders and cannot be deleted. You can edit it or add a new one.',
            ]);
        }

        DB::transaction(function () use ($request, $address) {
            $wasDefault = $address->is_default;
            $address->delete();
            if ($wasDefault) {
                $request->user()->addresses()->orderBy('id')->first()?->update(['is_default' => true]);
            }
        });

        return back()->with('flash', ['ar' => 'تم حذف العنوان.', 'en' => 'Address deleted.']);
    }

    // ───────────────────────── طلباتي ─────────────────────────

    public function orders(Request $request)
    {
        $orders = $request->user()->orders()
            ->with(['items.variant.product', 'address', 'payment', 'delivery'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(10);

        return view('account.orders', ['orders' => $orders]);
    }

    public function cancelOrder(Request $request, Order $order)
    {
        abort_unless($order->user_id === $request->user()->id, 404);

        $cancelled = DB::transaction(function () use ($order) {
            // قفل الطلب لمنع إلغاء مزدوج أو تغيير حالته بالتزامن
            $locked = Order::whereKey($order->id)->lockForUpdate()->first();
            if (! $locked || $locked->order_status !== 'pending') {
                return false;
            }

            // إرجاع الكميات إلى المخزون
            foreach ($locked->items as $item) {
                ProductVariant::whereKey($item->product_variant_id)->lockForUpdate()->increment('stock_quantity', $item->quantity);
            }

            $locked->update(['order_status' => 'cancelled']);
            $locked->payment()->where('status', 'pending')->update(['status' => 'failed']);
            $locked->delivery()->where('delivery_status', 'pending_assignment')->update([
                'delivery_status' => 'failed',
                'delivery_notes'  => 'ألغى الزبون الطلب قبل التأكيد.',
            ]);

            return true;
        });

        if (! $cancelled) {
            return back()->with('flash_error', [
                'ar' => 'لا يمكن إلغاء هذا الطلب لأنه لم يعد قيد المراجعة. تواصل معنا عبر واتساب.',
                'en' => 'This order can no longer be cancelled. Please contact us on WhatsApp.',
            ]);
        }

        return back()->with('flash', ['ar' => "تم إلغاء الطلب #{$order->id}.", 'en' => "Order #{$order->id} was cancelled."]);
    }

    // ───────────────────────── مساعدات ─────────────────────────

    private function validateAddress(Request $request): array
    {
        $data = $request->validate([
            'label'          => ['required', 'string', 'max:50'],
            'city'           => ['required', 'string', 'max:100'],
            'street_address' => ['required', 'string', 'max:500'],
            'is_default'     => ['nullable', 'boolean'],
        ], [
            'label.required'          => 'يرجى إدخال اسم للعنوان (مثل: المنزل).',
            'city.required'           => 'يرجى إدخال المدينة.',
            'street_address.required' => 'يرجى إدخال العنوان بالتفصيل.',
        ]);

        $data['is_default'] = $request->boolean('is_default');

        return $data;
    }

    private function authorizeAddress(Request $request, Address $address): void
    {
        // 404 بدل 403 حتى لا يُعرف وجود عنوان لحساب آخر
        abort_unless($address->user_id === $request->user()->id, 404);
    }
}
