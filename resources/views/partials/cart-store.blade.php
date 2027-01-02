{{--
    منطق السلة المشترك (Alpine store) + منطق اختيار الكميات في صفحات المنتجات.
    يُضمَّن داخل <head> (عبر head-assets) قبل تحميل Alpine.

    - عناصر السلة تُحفظ في localStorage وتحمل معرّف العبوة الحقيقي من قاعدة البيانات (variantId).
    - إتمام الطلب يرسل الطلب إلى POST /orders فيُحفظ في قاعدة البيانات باسم الحساب،
      ثم يُعرض رقم الطلب مع زر لإرسال ملخصه عبر واتساب.
--}}
@php
    $authUser = auth()->user();
    // عناوين الزبون المحفوظة (الافتراضي أولاً) لاختيارها مباشرة في السلة بدل إعادة كتابتها
    $savedAddresses = $authUser ? app(\App\Services\Store\Contracts\AccountService::class)->addresses($authUser) : [];
    $cartConfig = [
        'csrf'      => csrf_token(),
        'ordersUrl' => route('orders.store'),
        'loginUrl'  => route('auth.access'),
        'user'      => $authUser ? [
            'name'  => $authUser->full_name,
            'phone' => $authUser->phone,
            // العناوين القديمة بدون محافظة من القائمة لا تُعرض للاختيار المباشر (يُطلب تعديلها)
            // رسوم التوصيل لكل محافظة. null: المتجر يخبر الزبون بها
            'fees'  => app(\App\Services\Store\DeliveryFees::class)->all(),
            'addresses' => array_values(array_filter($savedAddresses, fn ($a) => ! empty($a['cityCode']))),
        ] : null,
    ];
@endphp
<script>
window.HONEY_CART_CONFIG = @json($cartConfig);

/** تنسيق السعر بفواصل الآلاف */
window.formatPrice = (value) => Number(value || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

document.addEventListener('alpine:init', () => {
    const config = window.HONEY_CART_CONFIG;
    // v2: العناصر تحمل variantId من قاعدة البيانات؛ سلال النسخة القديمة (v1) لا تُستخدم
    const storageKey = 'esraa_royal_honey_cart_v2';
    localStorage.removeItem('esraa_royal_honey_cart_v1');
    const tryKey = 'esraa_royal_honey_order_try';

    let savedItems = [];
    try { savedItems = JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch (error) { savedItems = []; }
    savedItems = Array.isArray(savedItems) ? savedItems.filter(item => Number(item.variantId) > 0 && Number(item.qty) > 0) : [];

    Alpine.store('cart', {
        items: savedItems,
        isOpen: false,
        checkout: false,
        submitting: false,
        errors: [],
        lastOrder: null,
        user: config.user,
        loginUrl: config.loginUrl,
        customer: {
            // id عنوان محفوظ، أو 'new' لعنوان جديد
            addressId: config.user?.addresses?.[0]?.id ?? 'new',
            payment: 'cash_on_delivery',
            notes: '',
        },
        newAddress: { city_code: '', area: '', street_address: '', details: '', latitude: null, longitude: null },

        // نص بلغة الواجهة الحالية
        t(ar, en) { return document.documentElement.lang === 'en' ? en : ar; },

        get savedAddresses() { return this.user?.addresses || []; },

        get count() { return this.items.reduce((sum, item) => sum + Number(item.qty || 0), 0); },
        get total() { return this.items.reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.qty || 0)), 0); },
        /** محافظة العنوان المختار، ورسوم التوصيل إليها (null: غير محددة، المتجر يخبر الزبون) */
        get city() {
            if (this.customer.addressId === 'new') return this.newAddress.city_code || '';
            return this.savedAddresses.find(a => a.id === Number(this.customer.addressId))?.cityCode || '';
        },
        feeTo(city) {
            const fee = this.user?.fees?.[city];
            return fee === undefined || fee === null ? null : Number(fee);
        },
        get deliveryFee() { return this.feeTo(this.city); },
        get grandTotal() { return this.total + (this.deliveryFee || 0); },
        feeText(city) {
            const fee = this.feeTo(city);
            if (!city) return this.t('اختر العنوان أولاً', 'Choose an address first');
            if (fee === null) return this.t('يحددها المتجر', 'Set by the store');
            return fee > 0 ? formatPrice(fee) : this.t('مجاني', 'Free');
        },
        /** توفير الحساب التجاري المعتمد: (السعر الأساسي − سعره) × الكمية. للعرض فقط؛ الخادم يحسب السعر الفعلي */
        get savings() {
            return this.items.reduce((sum, item) => {
                const diff = Number(item.basePrice || 0) - Number(item.price || 0);
                return sum + (diff > 0 ? diff * Number(item.qty || 0) : 0);
            }, 0);
        },

        save() { localStorage.setItem(storageKey, JSON.stringify(this.items)); },

        open() {
            this.isOpen = true;
            this.checkout = false;
            this.errors = [];
        },

        add(item, quantity = 1) {
            const amount = Number(quantity || 1);
            const existing = this.items.find(row => row.variantId === item.variantId);
            if (existing) {
                existing.qty = Math.min(Number(existing.qty || 0) + amount, Number(item.maxQty || Infinity));
                Object.assign(existing, { price: item.price, basePrice: item.basePrice, maxQty: item.maxQty });
            } else {
                this.items.push({ ...item, qty: Math.min(amount, Number(item.maxQty || Infinity)) });
            }
            this.lastOrder = null;
            this.save();
        },

        increase(variantId) {
            const item = this.items.find(row => row.variantId === variantId);
            if (item && Number(item.qty) < Number(item.maxQty || Infinity)) { item.qty = Number(item.qty || 0) + 1; this.save(); }
        },

        decrease(variantId) {
            const index = this.items.findIndex(row => row.variantId === variantId);
            if (index === -1) return;
            this.items[index].qty = Number(this.items[index].qty || 0) - 1;
            if (this.items[index].qty <= 0) this.items.splice(index, 1);
            this.save();
        },

        remove(variantId) {
            this.items = this.items.filter(row => row.variantId !== variantId);
            this.save();
        },

        clear() {
            this.items = [];
            this.save();
        },

        /** تحديث أسعار ومخزون عناصر السلة من بيانات الصفحة الحالية (قد يكون الأدمن غيّرها) */
        syncFromCatalog(products) {
            const variants = new Map();
            products.forEach(p => p.variants.forEach(v => variants.set(v.id, v)));
            let changed = false;
            this.items = this.items.filter(item => {
                const v = variants.get(item.variantId);
                if (!v) return true; // منتج من صفحة أخرى
                if (v.status !== 'available') { changed = true; return false; }
                if (item.price !== v.price || item.basePrice !== v.basePrice || item.maxQty !== v.stock) changed = true;
                item.price = v.price;
                item.basePrice = v.basePrice;
                item.maxQty = v.stock;
                item.qty = Math.min(Number(item.qty), v.stock);
                return item.qty > 0;
            });
            if (changed) this.save();
        },

        startCheckout() {
            this.errors = [];
            this.checkout = true;
        },

        /** رقم هذه المحاولة: يبقى نفسه إذا أُعيد إرسال الطلب ذاته بعد انقطاع النت، فلا يصير طلبان */
        requestKey(order) {
            const content = JSON.stringify(order);
            let last = {};
            try { last = JSON.parse(sessionStorage.getItem(tryKey) || '{}'); } catch (error) { last = {}; }
            if (last.content !== content) {
                last = { content, key: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) };
                sessionStorage.setItem(tryKey, JSON.stringify(last));
            }
            return last.key;
        },

        /** السعر تغيّر والسلة مفتوحة: نعرض الجديد، والزبون يؤكد مرة ثانية إذا وافق */
        takeNewPrices(change) {
            this.items.forEach(item => {
                const now = change.prices?.[item.variantId];
                if (now) Object.assign(item, { price: now.price, basePrice: now.base });
            });
            if (this.user?.fees && this.city) this.user.fees[this.city] = change.delivery_fee;
            this.save();
            this.errors = [change.message];
        },

        async submitOrder() {
            if (this.submitting || !this.items.length) return;

            this.errors = [];
            const useNew = this.customer.addressId === 'new';
            const a = this.newAddress;
            if (useNew && (!a.city_code || !String(a.area).trim() || !String(a.street_address).trim())) {
                this.errors = [this.t('يرجى اختيار المحافظة وكتابة المنطقة والشارع.', 'Please choose the governorate and enter the area and street.')];
                return;
            }

            this.submitting = true;
            const order = {
                ...(useNew
                    ? { city_code: a.city_code, area: a.area.trim(), street_address: a.street_address.trim(), details: (a.details || '').trim() || null, latitude: a.latitude, longitude: a.longitude }
                    : { address_id: this.customer.addressId }),
                delivery_notes: this.customer.notes.trim() || null,
                payment_method: this.customer.payment,
                expected_total: Number(this.grandTotal.toFixed(2)),
                items: this.items.map(item => ({ product_variant_id: item.variantId, quantity: Number(item.qty) })),
            };
            try {
                const response = await fetch(config.ordersUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': config.csrf,
                    },
                    body: JSON.stringify({ ...order, request_key: this.requestKey(order) }),
                });

                let data = {};
                try { data = await response.json(); } catch (e) { data = {}; }

                if (response.ok) {
                    sessionStorage.removeItem(tryKey);
                    this.lastOrder = data.order;
                    // العنوان الجديد صار محفوظاً في الحساب: نضيفه للقائمة ليظهر في الطلب القادم
                    if (useNew && data.order.address && this.user) {
                        this.user.addresses = [...this.savedAddresses.filter(x => x.id !== data.order.address.id), data.order.address];
                        this.customer.addressId = data.order.address.id;
                        this.newAddress = { city_code: '', area: '', street_address: '', details: '', latitude: null, longitude: null };
                    }
                    this.customer.notes = '';
                    this.clear();
                    this.checkout = false;
                    return;
                }

                if (data.code === 'PRICE_CHANGED') {
                    this.takeNewPrices(data);
                } else if (response.status === 401) {
                    this.user = null;
                    this.errors = [this.t('يرجى تسجيل الدخول لإتمام الطلب.', 'Please sign in to complete your order.')];
                } else if (response.status === 419) {
                    this.errors = [this.t('انتهت صلاحية الجلسة. يرجى تحديث الصفحة ثم المحاولة مجدداً.', 'Your session expired. Please refresh the page and try again.')];
                } else if (response.status === 429) {
                    this.errors = [this.t('طلبات كثيرة خلال وقت قصير. يرجى الانتظار دقيقة ثم المحاولة.', 'Too many requests. Please wait a minute and try again.')];
                } else if (data.errors) {
                    this.errors = [...new Set(Object.values(data.errors).flat())];
                } else {
                    this.errors = [data.message || this.t('تعذّر إرسال الطلب. يرجى المحاولة مرة أخرى.', 'Could not place the order. Please try again.')];
                }
            } catch (error) {
                this.errors = [this.t('تعذّر الاتصال بالخادم. تحقق من الاتصال ثم أعد المحاولة.', 'Could not reach the server. Check your connection and try again.')];
            } finally {
                this.submitting = false;
            }
        },
    });
});

/**
 * منطق صفحات المنتجات (أنواع العسل / منتجات الخلية):
 * كميات مختارة لكل عبوة ثم إضافتها للسلة.
 * products: [{ id, nameAr, nameEn, image, variants: [{ id, labelAr, labelEn, price, stock, status, image }] }]
 */
window.catalogPage = (products) => ({
    products,
    qty: {},

    init() {
        Alpine.store('cart').syncFromCatalog(this.products);
    },

    variantById(id) {
        for (const p of this.products) {
            const v = p.variants.find(x => x.id === id);
            if (v) return { product: p, variant: v };
        }
        return null;
    },

    q(id) { return Number(this.qty[id] || 0); },

    inc(id) {
        const found = this.variantById(id);
        if (!found || found.variant.status !== 'available') return;
        const inCart = Alpine.store('cart').items.find(i => i.variantId === id)?.qty || 0;
        if (this.q(id) + inCart < found.variant.stock) this.qty[id] = this.q(id) + 1;
    },

    dec(id) { if (this.q(id) > 0) this.qty[id] = this.q(id) - 1; },

    get selectedRows() {
        return Object.keys(this.qty)
            .map(Number)
            .filter(id => this.q(id) > 0)
            .map(id => ({ ...this.variantById(id), qty: this.q(id) }))
            .filter(row => row.variant);
    },

    get selectedCount() { return this.selectedRows.reduce((sum, row) => sum + row.qty, 0); },
    get selectedTotal() { return this.selectedRows.reduce((sum, row) => sum + row.qty * row.variant.price, 0); },

    addSelectedToCart() {
        const rows = this.selectedRows;
        if (!rows.length) {
            alert(document.documentElement.lang === 'en' ? 'Please select at least one item first.' : 'اختر كمية عبوة واحدة على الأقل أولاً.');
            return;
        }

        rows.forEach(({ product, variant, qty }) => {
            Alpine.store('cart').add({
                variantId: variant.id,
                nameAr: product.nameAr,
                nameEn: product.nameEn,
                variantAr: variant.labelAr,
                variantEn: variant.labelEn,
                price: variant.price,
                basePrice: variant.basePrice,
                maxQty: variant.stock,
                image: variant.image || product.image,
            }, qty);
        });

        this.qty = {};
        Alpine.store('cart').open();
    },
});
</script>
