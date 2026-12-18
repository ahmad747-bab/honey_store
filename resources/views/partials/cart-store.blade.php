{{--
    منطق السلة المشترك (Alpine store) + منطق اختيار الكميات في صفحات المنتجات.
    يُضمَّن داخل <head> (عبر head-assets) قبل تحميل Alpine.

    - عناصر السلة تُحفظ في localStorage وتحمل معرّف العبوة الحقيقي من قاعدة البيانات (variantId).
    - إتمام الطلب يرسل الطلب إلى POST /orders فيُحفظ في قاعدة البيانات باسم الحساب،
      ثم يُعرض رقم الطلب مع زر لإرسال ملخصه عبر واتساب.
--}}
@php
    $authUser = auth()->user();
    $defaultAddress = $authUser?->addresses()->orderByDesc('is_default')->orderByDesc('id')->first();
    $cartConfig = [
        'csrf'      => csrf_token(),
        'ordersUrl' => route('orders.store'),
        'loginUrl'  => route('auth.access'),
        'user'      => $authUser ? [
            'name'  => $authUser->full_name,
            'phone' => $authUser->phone,
            'city'  => $defaultAddress?->city ?? '',
            'street'=> $defaultAddress?->street_address ?? '',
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
            city: config.user?.city || '',
            street: config.user?.street || '',
            payment: 'cash_on_delivery',
        },

        get count() { return this.items.reduce((sum, item) => sum + Number(item.qty || 0), 0); },
        get total() { return this.items.reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.qty || 0)), 0); },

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
                Object.assign(existing, { price: item.price, maxQty: item.maxQty });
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
                if (item.price !== v.price || item.maxQty !== v.stock) changed = true;
                item.price = v.price;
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

        async submitOrder() {
            if (this.submitting || !this.items.length) return;

            this.errors = [];
            if (!this.customer.city.trim() || !this.customer.street.trim()) {
                this.errors = ['يرجى إدخال المدينة وعنوان التوصيل بالتفصيل.'];
                return;
            }

            this.submitting = true;
            try {
                const response = await fetch(config.ordersUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': config.csrf,
                    },
                    body: JSON.stringify({
                        city: this.customer.city.trim(),
                        street_address: this.customer.street.trim(),
                        payment_method: this.customer.payment,
                        items: this.items.map(item => ({ product_variant_id: item.variantId, quantity: Number(item.qty) })),
                    }),
                });

                let data = {};
                try { data = await response.json(); } catch (e) { data = {}; }

                if (response.ok) {
                    this.lastOrder = data.order;
                    this.clear();
                    this.checkout = false;
                    return;
                }

                if (response.status === 401) {
                    this.user = null;
                    this.errors = ['يرجى تسجيل الدخول لإتمام الطلب.'];
                } else if (response.status === 419) {
                    this.errors = ['انتهت صلاحية الجلسة. يرجى تحديث الصفحة ثم المحاولة مجدداً.'];
                } else if (response.status === 429) {
                    this.errors = ['طلبات كثيرة خلال وقت قصير. يرجى الانتظار دقيقة ثم المحاولة.'];
                } else if (data.errors) {
                    this.errors = [...new Set(Object.values(data.errors).flat())];
                } else {
                    this.errors = [data.message || 'تعذّر إرسال الطلب. يرجى المحاولة مرة أخرى.'];
                }
            } catch (error) {
                this.errors = ['تعذّر الاتصال بالخادم. تحقق من الاتصال ثم أعد المحاولة.'];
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
            alert(this.lang === 'ar' ? 'اختر كمية عبوة واحدة على الأقل أولاً.' : 'Please select at least one item first.');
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
                maxQty: variant.stock,
                image: variant.image || product.image,
            }, qty);
        });

        this.qty = {};
        Alpine.store('cart').open();
    },
});
</script>
