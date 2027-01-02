{{--
    نافذة السلة وإتمام الطلب (مشتركة بين كل الصفحات، تتطلب متجر السلة من head-assets).
    الطلب يُحفظ في قاعدة البيانات باسم الحساب عبر POST /orders، ثم يمكن إرسال ملخصه عبر واتساب.
--}}
@php
    $paymentMethods = config('store.payment_methods');
@endphp
<style>
    .cart-panel { animation: cartIn .45s var(--ease-out) both; }
    @keyframes cartIn { from { opacity: 0; transform: translateY(40px) scale(.98); } to { opacity: 1; transform: none; } }
    .cart-item { animation: cartItemIn .4s var(--ease-out) both; }
    @keyframes cartItemIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
    .cart-input {
        margin-top: .35rem; width: 100%; border: 1px solid #ffdc8f; border-radius: .9rem; padding: .75rem .9rem;
        background: #fffdf7; outline: none; transition: border-color .25s ease, box-shadow .25s ease, background .25s ease;
    }
    .cart-input:focus { border-color: #f2a516; background: #fff; box-shadow: 0 0 0 4px rgba(255, 211, 97, .35); }
    .cart-input[readonly] { background: #f7f1e6; color: #78716c; }
    /* بطاقات اختيار العنوان */
    .cart-address { display: flex; align-items: center; gap: .65rem; padding: .7rem .85rem; border-radius: 1rem; border: 1.5px solid #f3e3bd; background: #fff; cursor: pointer; transition: border-color .2s ease, background .2s ease, box-shadow .2s ease; }
    .cart-address:hover { border-color: #fcd34d; }
    .cart-address.is-selected { border-color: #f2a516; background: #fff8ec; box-shadow: 0 0 0 3px rgba(255, 211, 97, .35); }
    .cart-radio { width: 1.1rem; height: 1.1rem; border-radius: 999px; border: 2px solid #e7d3a6; flex-shrink: 0; transition: all .2s ease; }
    .cart-address.is-selected .cart-radio { border-color: #f2a516; background: radial-gradient(circle, #f2a516 0 45%, #fff 50%); }
    /* إخفاء زر الشات بوت ومنع تمرير الصفحة خلف السلة أثناء فتحها */
    body.cart-is-open #honey-chatbot-root { display: none; }
    body.cart-is-open { overflow: hidden; }
</style>

@auth @include('partials.notify-assets') @endauth
<div x-show="$store.cart.isOpen"
     x-cloak
     x-transition.opacity.duration.300ms
     @keydown.escape.window="$store.cart.isOpen = false"
     x-effect="document.body.classList.toggle('cart-is-open', $store.cart.isOpen)"
     class="fixed inset-0 z-[100] flex items-end sm:items-center justify-center"
     style="display:none"
     data-no-reveal>

    <div class="absolute inset-0 bg-honey-950/60 backdrop-blur-sm"
         @click="$store.cart.isOpen = false">
    </div>

    <section class="cart-panel relative w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl bg-[#fffaf0]"
             role="dialog" aria-modal="true"
             dir="auto">

        <!-- رأس النافذة -->
        <div style="position: sticky" class="honey-banner top-0 z-10 px-5 sm:px-6 py-4 flex items-center justify-between gap-3 text-white">
            <div class="flex items-center gap-3">
                <span class="text-2xl">🛒</span>
                <div>
                    <h2 class="font-display text-xl font-bold honey-text"
                        x-text="lang === 'ar' ? 'سلة المشتريات' : 'Shopping Cart'">
                    </h2>
                    <p class="text-[11px] text-honey-200/80" x-show="$store.cart.count > 0"
                       x-text="$store.cart.count + (lang === 'ar' ? ' قطعة' : ' items')"></p>
                </div>
            </div>

            <button type="button"
                    @click="$store.cart.isOpen = false"
                    class="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 hover:rotate-90 transition duration-300 text-white font-bold"
                    :aria-label="lang === 'ar' ? 'إغلاق' : 'Close'">
                ✕
            </button>
        </div>

        <div class="p-4 sm:p-6">

            <!-- تم تسجيل الطلب -->
            <template x-if="$store.cart.lastOrder">
                <div class="text-center py-6 space-y-4">
                    <div class="text-6xl">✅</div>
                    <h3 class="font-display text-2xl font-bold honey-text-dark"
                        x-text="lang === 'ar' ? 'تم تسجيل طلبك بنجاح' : 'Your order has been placed'"></h3>
                    <p class="text-honey-900 font-bold">
                        <span x-text="lang === 'ar' ? 'رقم الطلب:' : 'Order number:'"></span>
                        <span class="font-display text-xl inline-block" dir="ltr" x-text="'#' + $store.cart.lastOrder.id"></span>
                    </p>
                    <p class="text-sm text-gray-600">
                        <span x-text="$store.cart.lastOrder.total_items + (lang === 'ar' ? ' قطعة — ' : ' items — ')"></span>
                        <span class="font-bold text-honey-800"
                              x-text="formatPrice($store.cart.lastOrder.total_price) + (lang === 'ar' ? ' ليرة جديدة' : ' new SYP')"></span>
                    </p>
                    <p class="text-xs text-gray-500 max-w-sm mx-auto"
                       x-text="lang === 'ar' ? 'ستقوم الشركة بمراجعة الطلب وتأكيد التوفر وتفاصيل التوصيل. لتسريع التأكيد أرسل ملخص الطلب عبر واتساب.' : 'We will review your order and confirm availability and delivery. To speed things up, send the order summary via WhatsApp.'"></p>
                    <template x-if="$store.cart.lastOrder.pay_url">
                        <a :href="$store.cart.lastOrder.pay_url" class="btn-honey w-full justify-center !py-3.5"
                           x-text="lang === 'ar' ? 'ادفع الآن بشام كاش' : 'Pay now with Sham Cash'"></a>
                    </template>
                    <a :href="$store.cart.lastOrder.whatsapp_url" target="_blank" rel="noopener"
                       class="w-full rounded-full bg-gradient-to-br from-green-500 to-green-700 hover:brightness-110 active:scale-[.98] text-white font-extrabold py-3.5 shadow-lg shadow-green-700/30 transition flex items-center justify-center gap-2">
                        <span>💬</span>
                        <span x-text="lang === 'ar' ? 'إرسال ملخص الطلب عبر واتساب' : 'Send order summary via WhatsApp'"></span>
                    </a>
                    @auth
                        @include('partials.notify', ['for' => 'customer', 'url' => route('account.notify', [], false), 'who' => auth()->id(), 'trackJs' => '$store.cart.lastOrder.track_url'])
                    @endauth
                    <a href="{{ url('/account/orders') }}"
                       class="w-full rounded-full border-2 border-honey-300 hover:bg-honey-50 text-honey-900 font-extrabold py-3 transition flex items-center justify-center gap-2">
                        <span>📦</span>
                        <span x-text="lang === 'ar' ? 'متابعة الطلب في «طلباتي»' : 'Track it in “My orders”'"></span>
                    </a>
                    <button type="button" @click="$store.cart.lastOrder = null; $store.cart.isOpen = false"
                            class="text-honey-800 hover:text-honey-600 text-sm font-bold transition"
                            x-text="lang === 'ar' ? 'متابعة التسوق' : 'Continue shopping'"></button>
                </div>
            </template>

            <!-- السلة فارغة -->
            <template x-if="!$store.cart.lastOrder && $store.cart.items.length === 0">
                <div class="text-center py-10 space-y-3">
                    <div class="text-6xl float-slow">🍯</div>
                    <p class="font-bold text-honey-900"
                       x-text="lang === 'ar' ? 'السلة فارغة حالياً.' : 'Your cart is empty.'">
                    </p>
                    <a href="{{ url('/honey-types') }}" class="btn-honey !py-2.5 !px-5 text-sm"
                       x-text="lang === 'ar' ? 'تصفّح أنواع العسل' : 'Browse Honey Types'"></a>
                </div>
            </template>

            <!-- تفريغ السلة كلها: بكبستين حتى ما تنفضى بالغلط (الأولى بتجهّز 4 ثواني، التانية بتفضّي) -->
            <div class="flex items-center justify-between gap-2 mb-3"
                 x-show="$store.cart.items.length > 0"
                 x-data="{ armed: false, timer: null,
                           tap() {
                               clearTimeout(this.timer);
                               if (!this.armed) { this.armed = true; this.timer = setTimeout(() => { this.armed = false; }, 4000); return; }
                               this.armed = false;
                               Alpine.store('cart').clear();
                               Alpine.store('cart').checkout = false;
                           } }">
                <span class="text-xs font-bold text-honey-800"
                      x-text="lang === 'ar' ? ($store.cart.count + ' قطعة بالسلة') : ($store.cart.count + ($store.cart.count === 1 ? ' item' : ' items') + ' in your cart')"></span>
                <button type="button" @click="tap()" data-cart-clear
                        class="text-xs font-bold rounded-full px-3 py-1.5 border transition active:scale-95"
                        :class="armed ? 'bg-red-600 text-white border-red-600 shadow' : 'text-red-600 border-red-200 bg-white hover:bg-red-50'"
                        x-text="armed ? (lang === 'ar' ? 'اكبس مرة تانية للتأكيد' : 'Tap again to confirm') : (lang === 'ar' ? '🗑️ تفريغ السلة' : '🗑️ Empty cart')">🗑️ تفريغ السلة</button>
            </div>

            <!-- عناصر السلة -->
            <div class="space-y-3"
                 x-show="$store.cart.items.length > 0">

                <template x-for="item in $store.cart.items" :key="item.variantId">

                    <div class="cart-item bg-white border border-honey-200/70 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-honey-400 transition">

                        <div class="min-w-0 flex items-center gap-3">
                            <template x-if="item.image">
                                <img :src="item.image" alt="" class="w-12 h-12 rounded-xl object-cover border border-honey-200 shrink-0">
                            </template>
                            <template x-if="!item.image">
                                <span class="hex-badge !w-10 !h-11 !text-lg shrink-0">🍯</span>
                            </template>
                            <div class="min-w-0">
                                <p class="font-bold text-honey-900 truncate"
                                   x-text="lang === 'ar' ? (item.nameAr || item.nameEn) : (item.nameEn || item.nameAr)">
                                </p>
                                <p class="text-xs text-gray-500"
                                   x-text="lang === 'ar' ? (item.variantAr || '') : (item.variantEn || item.variantAr || '')">
                                </p>
                                <p class="text-sm font-extrabold text-honey-700">
                                    <span x-text="formatPrice(item.price * item.qty) + (lang === 'ar' ? ' ليرة جديدة' : ' new SYP')"></span>
                                    <template x-if="Number(item.basePrice) > Number(item.price)">
                                        <s class="trade-old ms-1" x-text="formatPrice(item.basePrice * item.qty)"></s>
                                    </template>
                                </p>
                            </div>
                        </div>

                        <div class="flex items-center gap-2 self-end sm:self-auto">
                            <div class="flex items-center gap-1 bg-honey-50 border border-honey-200 rounded-full p-1">
                                <button type="button"
                                        @click="$store.cart.decrease(item.variantId)"
                                        class="w-8 h-8 rounded-full bg-white text-honey-900 font-extrabold hover:bg-honey-100 active:scale-90 transition">
                                    −
                                </button>
                                <span class="w-7 text-center font-bold text-honey-900"
                                      x-text="item.qty">
                                </span>
                                <button type="button"
                                        @click="$store.cart.increase(item.variantId)"
                                        :disabled="item.maxQty && item.qty >= item.maxQty"
                                        class="w-8 h-8 rounded-full bg-gradient-to-br from-honey-400 to-honey-600 text-white font-extrabold active:scale-90 transition disabled:opacity-40 disabled:cursor-not-allowed">
                                    +
                                </button>
                            </div>

                            <button type="button"
                                    @click="$store.cart.remove(item.variantId)"
                                    class="text-red-600 hover:bg-red-50 rounded-full text-xs font-bold px-3 py-2 transition"
                                    x-text="lang === 'ar' ? 'حذف' : 'Remove'">
                            </button>
                        </div>

                    </div>

                </template>

            </div>

            <!-- المجموع -->
            <div class="mt-5 rounded-2xl bg-gradient-to-br from-honey-100 to-honey-50 border border-honey-200 px-4 py-3"
                 x-show="$store.cart.items.length > 0">
                <div class="flex items-center justify-between gap-3">
                    <span class="font-bold text-honey-900"
                          x-text="lang === 'ar' ? 'مجموع المنتجات' : 'Products total'">
                    </span>
                    <strong class="font-display text-2xl honey-text-dark"
                            x-text="formatPrice($store.cart.total) + (lang === 'ar' ? ' ليرة جديدة' : ' new SYP')">
                    </strong>
                </div>
                <div x-show="$store.cart.savings > 0" x-cloak class="trade-savings mt-2">
                    <span aria-hidden="true">🎉</span>
                    <span x-text="(lang === 'ar' ? 'وفّرت ' : 'You saved ') + formatPrice($store.cart.savings) + (lang === 'ar' ? ' ليرة جديدة على هذا الطلب' : ' new SYP on this order')"></span>
                </div>
                <p class="text-[11px] text-gray-500 mt-1"
                   x-text="lang === 'ar' ? 'رسوم التوصيل تظهر بعد اختيار العنوان.' : 'The delivery fee shows once you choose an address.'"></p>
            </div>

            <!-- رسائل الأخطاء -->
            <div x-show="$store.cart.errors.length && !($store.cart.checkout && $store.cart.user)" x-cloak
                 class="mt-4 rounded-2xl bg-red-50 border border-red-200 p-3 text-sm text-red-800 space-y-1">
                <template x-for="error in $store.cart.errors" :key="error">
                    <p x-text="'• ' + error"></p>
                </template>
            </div>

            <div class="mt-4"
                 x-show="$store.cart.items.length > 0 && !$store.cart.checkout">
                <button type="button"
                        @click="$store.cart.startCheckout()"
                        class="btn-honey w-full"
                        x-text="lang === 'ar' ? 'متابعة لإتمام الطلب' : 'Continue to Checkout'">
                </button>
            </div>

            <!-- إتمام الطلب -->
            <div x-show="$store.cart.checkout && $store.cart.items.length > 0"
                 x-cloak
                 x-transition
                 class="mt-5 border-t border-honey-200 pt-5 space-y-3">

                <!-- زائر: يجب تسجيل الدخول حتى يُحفظ الطلب في حسابه -->
                <template x-if="!$store.cart.user">
                    <div class="text-center space-y-3 py-2">
                        <div class="text-4xl">🔐</div>
                        <p class="font-bold text-honey-900"
                           x-text="lang === 'ar' ? 'سجّل دخولك لإتمام الطلب' : 'Sign in to complete your order'"></p>
                        <p class="text-xs text-gray-500"
                           x-text="lang === 'ar' ? 'يُحفظ الطلب في حسابك لتتابع حالته لاحقاً. محتويات السلة ستبقى كما هي بعد الدخول.' : 'Your order is saved to your account so you can track it. Your cart stays as it is after signing in.'"></p>
                        <a :href="$store.cart.loginUrl + '?return=' + encodeURIComponent(location.pathname)"
                           class="btn-honey w-full"
                           x-text="lang === 'ar' ? 'تسجيل الدخول / إنشاء حساب' : 'Sign in / Create account'"></a>
                    </div>
                </template>

                <!-- مستخدم مسجّل: بيانات التوصيل والدفع -->
                <template x-if="$store.cart.user">
                    <form class="space-y-3" @submit.prevent="$store.cart.submitOrder()">
                        <h3 class="font-display text-lg font-bold text-honey-900"
                            x-text="lang === 'ar' ? 'بيانات التوصيل والدفع' : 'Delivery & Payment Details'">
                        </h3>

                        <div class="grid sm:grid-cols-2 gap-3">
                            <label class="block text-sm font-bold text-gray-700">
                                <span x-text="lang === 'ar' ? 'الاسم' : 'Name'"></span>
                                <input type="text" :value="$store.cart.user.name" readonly class="cart-input">
                            </label>
                            <label class="block text-sm font-bold text-gray-700">
                                <span x-text="lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'"></span>
                                <input type="tel" :value="$store.cart.user.phone" readonly dir="ltr" class="cart-input">
                            </label>
                        </div>

                        <!-- عنوان التوصيل: عناوين الزبون المحفوظة جاهزة للاختيار، أو عنوان جديد -->
                        <div class="space-y-2">
                            <p class="text-sm font-bold text-gray-700" x-text="lang === 'ar' ? 'عنوان التوصيل' : 'Delivery address'"></p>

                            <template x-for="address in $store.cart.savedAddresses" :key="address.id">
                                <label class="cart-address" :class="$store.cart.customer.addressId === address.id ? 'is-selected' : ''">
                                    <input type="radio" class="sr-only" :value="address.id" x-model.number="$store.cart.customer.addressId">
                                    <span class="text-lg leading-none" x-text="address.isDefault ? '🏡' : '📍'"></span>
                                    <span class="flex-1 min-w-0">
                                        <span class="block font-bold text-honey-950 text-sm">
                                            <span x-text="address.label"></span>
                                            <span x-show="address.isDefault" class="ms-1 text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-honey-100 text-honey-800" x-text="lang === 'ar' ? 'الافتراضي' : 'Default'"></span>
                                        </span>
                                        <span class="block text-xs text-gray-600 truncate"
                                              x-text="[lang === 'ar' ? address.cityAr : address.cityEn, address.area, address.street].filter(Boolean).join(' — ')"></span>
                                        <span x-show="address.lat !== null" class="block text-[11px] font-bold text-emerald-700" x-text="lang === 'ar' ? '📍 محدد على الخريطة' : '📍 Pinned on the map'"></span>
                                    </span>
                                    <span class="cart-radio"></span>
                                </label>
                            </template>

                            <label class="cart-address" :class="$store.cart.customer.addressId === 'new' ? 'is-selected' : ''">
                                <input type="radio" class="sr-only" value="new" x-model="$store.cart.customer.addressId">
                                <span class="text-lg leading-none">➕</span>
                                <span class="flex-1 font-bold text-sm text-honey-900"
                                      x-text="$store.cart.savedAddresses.length ? (lang === 'ar' ? 'التوصيل إلى عنوان جديد' : 'Deliver to a new address') : (lang === 'ar' ? 'أدخل عنوان التوصيل' : 'Enter your delivery address')"></span>
                                <span class="cart-radio"></span>
                            </label>

                            <div x-show="$store.cart.customer.addressId === 'new'" x-cloak x-transition class="rounded-2xl border border-honey-200 bg-white p-3">
                                @include('partials.address-fields', ['prefix' => null, 'sync' => '$store.cart.newAddress', 'idp' => 'cart-addr', 'values' => []])
                                <p class="mt-2 text-[11px] text-gray-500" x-text="lang === 'ar' ? 'يُحفظ هذا العنوان في حسابك ليظهر جاهزاً في طلباتك القادمة.' : 'This address is saved to your account for your next orders.'"></p>
                            </div>
                        </div>

                        <label class="block text-sm font-bold text-gray-700">
                            <span x-text="lang === 'ar' ? 'ملاحظة للمندوب (اختياري)' : 'Note for the courier (optional)'"></span>
                            <input type="text" x-model="$store.cart.customer.notes" maxlength="300"
                                   :placeholder="lang === 'ar' ? 'مثال: اتصل قبل الوصول، الجرس لا يعمل' : 'e.g. Call before arriving, the bell is broken'"
                                   class="cart-input">
                        </label>


                        <label class="block text-sm font-bold text-gray-700">
                            <span x-text="lang === 'ar' ? 'طريقة الدفع' : 'Payment Method'"></span>
                            <select x-model="$store.cart.customer.payment" class="cart-input">
                                @foreach ($paymentMethods as $value => $labels)
                                    <option value="{{ $value }}" x-text="lang === 'ar' ? @js($labels['ar']) : @js($labels['en'])">{{ $labels['ar'] }}</option>
                                @endforeach
                            </select>
                        </label>

                        <!-- الفاتورة قبل التأكيد: المنتجات + التوصيل -->
                        <dl class="rounded-2xl bg-white border border-honey-200 px-4 py-3 space-y-1.5 text-sm" data-cart-bill>
                            <div class="flex items-center justify-between gap-3 text-gray-700">
                                <dt x-text="lang === 'ar' ? 'المنتجات' : 'Products'"></dt>
                                <dd class="font-bold" x-text="formatPrice($store.cart.total)"></dd>
                            </div>
                            <div class="flex items-center justify-between gap-3 text-gray-700">
                                <dt x-text="lang === 'ar' ? 'رسوم التوصيل' : 'Delivery fee'"></dt>
                                <dd class="font-bold" x-text="$store.cart.feeText($store.cart.city)"></dd>
                            </div>
                            <div class="flex items-center justify-between gap-3 border-t border-dashed border-honey-300 pt-2">
                                <dt class="font-bold text-honey-900" x-text="lang === 'ar' ? 'المجموع الكلي' : 'Grand Total'"></dt>
                                <dd class="font-display text-xl font-bold honey-text-dark" x-text="formatPrice($store.cart.grandTotal) + (lang === 'ar' ? ' ليرة جديدة' : ' new SYP')"></dd>
                            </div>
                        </dl>

                        <!-- نفس الرسائل قرب الزر: الزبون يكون نازل لآخر النموذج -->
                        <div x-show="$store.cart.errors.length" x-cloak role="alert" class="rounded-2xl bg-red-50 border border-red-200 p-3 text-sm text-red-800">
                            <template x-for="error in $store.cart.errors" :key="error"><p x-text="error"></p></template>
                        </div>

                        <button type="submit"
                                :disabled="$store.cart.submitting"
                                class="btn-honey w-full disabled:opacity-60 disabled:cursor-wait">
                            <span x-show="!$store.cart.submitting" x-text="lang === 'ar' ? 'تأكيد الطلب' : 'Place Order'"></span>
                            <span x-show="$store.cart.submitting" x-cloak x-text="lang === 'ar' ? 'جارٍ إرسال الطلب…' : 'Placing order…'"></span>
                        </button>

                        <p class="text-[11px] leading-relaxed text-gray-500 text-center"
                           x-text="lang === 'ar' ? 'يُحفظ الطلب في حسابك، وبعدها يمكنك إرسال ملخصه عبر واتساب لتسريع التأكيد.' : 'Your order is saved to your account; you can then send its summary via WhatsApp for faster confirmation.'">
                        </p>
                        <p class="text-[11px] leading-relaxed text-gray-500 text-center" data-policy-note>
                            <a href="{{ route('returns') }}" target="_blank" class="font-bold underline"><x-t ar="سياسة الإلغاء والإرجاع" en="Cancellation and returns policy" /></a>
                        </p>
                    </form>
                </template>

                <button type="button"
                        @click="$store.cart.checkout = false; $store.cart.errors = []"
                        class="block mx-auto text-honey-800 hover:text-honey-600 text-sm font-bold transition"
                        x-text="lang === 'ar' ? '← العودة إلى السلة' : '← Back to Cart'">
                </button>

            </div>
        </div>

    </section>
</div>
