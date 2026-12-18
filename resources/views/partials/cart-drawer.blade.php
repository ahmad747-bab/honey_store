{{-- نافذة السلة وإتمام الطلب عبر واتساب (مشتركة بين كل الصفحات، تتطلب متجر السلة من head-assets) --}}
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
    /* إخفاء زر الشات بوت ومنع تمرير الصفحة خلف السلة أثناء فتحها */
    body.cart-is-open #honey-chatbot-root { display: none; }
    body.cart-is-open { overflow: hidden; }
</style>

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

            <!-- السلة فارغة -->
            <template x-if="$store.cart.items.length === 0">
                <div class="text-center py-10 space-y-3">
                    <div class="text-6xl float-slow">🍯</div>
                    <p class="font-bold text-honey-900"
                       x-text="lang === 'ar' ? 'السلة فارغة حالياً.' : 'Your cart is empty.'">
                    </p>
                    <a href="{{ url('/honey-types') }}" class="btn-honey !py-2.5 !px-5 text-sm"
                       x-text="lang === 'ar' ? 'تصفّح أنواع العسل' : 'Browse Honey Types'"></a>
                </div>
            </template>

            <!-- عناصر السلة -->
            <div class="space-y-3"
                 x-show="$store.cart.items.length > 0">

                <template x-for="item in $store.cart.items" :key="item.id">

                    <div class="cart-item bg-white border border-honey-200/70 rounded-2xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-honey-400 transition">

                        <div class="min-w-0 flex items-center gap-3">
                            <span class="hex-badge !w-10 !h-11 !text-lg shrink-0">🍯</span>
                            <div class="min-w-0">
                                <p class="font-bold text-honey-900 truncate"
                                   x-text="lang === 'ar' ? (item.nameAr || item.nameEn) : (item.nameEn || item.nameAr)">
                                </p>
                                <p class="text-xs text-gray-500"
                                   x-text="lang === 'ar' ? (item.variantAr || '') : (item.variantEn || item.variantAr || '')">
                                </p>
                                <p class="text-sm font-extrabold text-honey-700"
                                   x-text="(item.price * item.qty) + (lang === 'ar' ? ' ليرة جديدة' : ' new Syrian pounds')">
                                </p>
                            </div>
                        </div>

                        <div class="flex items-center gap-2 self-end sm:self-auto">
                            <div class="flex items-center gap-1 bg-honey-50 border border-honey-200 rounded-full p-1">
                                <button type="button"
                                        @click="$store.cart.decrease(item.id)"
                                        class="w-8 h-8 rounded-full bg-white text-honey-900 font-extrabold hover:bg-honey-100 active:scale-90 transition">
                                    −
                                </button>
                                <span class="w-7 text-center font-bold text-honey-900"
                                      x-text="item.qty">
                                </span>
                                <button type="button"
                                        @click="$store.cart.increase(item.id)"
                                        class="w-8 h-8 rounded-full bg-gradient-to-br from-honey-400 to-honey-600 text-white font-extrabold active:scale-90 transition">
                                    +
                                </button>
                            </div>

                            <button type="button"
                                    @click="$store.cart.remove(item.id)"
                                    class="text-red-600 hover:bg-red-50 rounded-full text-xs font-bold px-3 py-2 transition"
                                    x-text="lang === 'ar' ? 'حذف' : 'Remove'">
                            </button>
                        </div>

                    </div>

                </template>

            </div>

            <!-- المجموع -->
            <div class="mt-5 rounded-2xl bg-gradient-to-br from-honey-100 to-honey-50 border border-honey-200 px-4 py-3 flex items-center justify-between gap-3"
                 x-show="$store.cart.items.length > 0">
                <span class="font-bold text-honey-900"
                      x-text="lang === 'ar' ? 'المجموع الكلي' : 'Grand Total'">
                </span>
                <strong class="font-display text-2xl honey-text-dark"
                        x-text="$store.cart.total + (lang === 'ar' ? ' ليرة جديدة' : ' new Syrian pounds')">
                </strong>
            </div>

            <div class="mt-4"
                 x-show="$store.cart.items.length > 0 && !$store.cart.checkout">
                <button type="button"
                        @click="$store.cart.checkout = true"
                        class="btn-honey w-full"
                        x-text="lang === 'ar' ? 'متابعة لإتمام الطلب' : 'Continue to Checkout'">
                </button>
            </div>

            <!-- بيانات التوصيل -->
            <div x-show="$store.cart.checkout"
                 x-cloak
                 x-transition
                 class="mt-5 border-t border-honey-200 pt-5 space-y-3">

                <h3 class="font-display text-lg font-bold text-honey-900"
                    x-text="lang === 'ar' ? 'بيانات التوصيل والدفع' : 'Delivery & Payment Details'">
                </h3>

                <label class="block text-sm font-bold text-gray-700">
                    <span x-text="lang === 'ar' ? 'الاسم الكامل' : 'Full Name'"></span>
                    <input type="text"
                           x-model="$store.cart.customer.name"
                           required
                           class="cart-input">
                </label>

                <label class="block text-sm font-bold text-gray-700">
                    <span x-text="lang === 'ar' ? 'رقم الهاتف' : 'Phone Number'"></span>
                    <input type="tel"
                           x-model="$store.cart.customer.phone"
                           required
                           class="cart-input">
                </label>

                <label class="block text-sm font-bold text-gray-700">
                    <span x-text="lang === 'ar' ? 'عنوان التوصيل بالتفصيل' : 'Delivery Address'"></span>
                    <textarea x-model="$store.cart.customer.address"
                              required
                              rows="2"
                              class="cart-input"></textarea>
                </label>

                <label class="block text-sm font-bold text-gray-700">
                    <span x-text="lang === 'ar' ? 'طريقة الدفع' : 'Payment Method'"></span>
                    <select x-model="$store.cart.customer.payment"
                            class="cart-input">
                        <option value="shamcash">شام كاش</option>
                        <option value="cod">الدفع عند الاستلام</option>
                    </select>
                </label>

                <button type="button"
                        @click="$store.cart.sendToWhatsApp()"
                        class="w-full rounded-full bg-gradient-to-br from-green-500 to-green-700 hover:brightness-110 active:scale-[.98] text-white font-extrabold py-3.5 shadow-lg shadow-green-700/30 transition flex items-center justify-center gap-2">
                    <span>💬</span>
                    <span x-text="lang === 'ar' ? 'إرسال تفاصيل الطلب عبر واتساب' : 'Send Order Details via WhatsApp'"></span>
                </button>

                <p class="text-[11px] leading-relaxed text-gray-500 text-center"
                   x-text="lang === 'ar' ? 'سيُفتح واتساب برسالة جاهزة. راجع الرسالة ثم اضغط إرسال بنفسك لتأكيد الطلب.' : 'WhatsApp will open with a prepared message. Review it and press Send to confirm your order.'">
                </p>

                <button type="button"
                        @click="$store.cart.checkout = false"
                        class="block mx-auto text-honey-800 hover:text-honey-600 text-sm font-bold transition"
                        x-text="lang === 'ar' ? '← العودة إلى السلة' : '← Back to Cart'">
                </button>

            </div>
        </div>

    </section>
</div>
