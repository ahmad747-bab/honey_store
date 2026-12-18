{{-- متجر السلة المشترك (Alpine store) بين صفحتي أنواع العسل ومنتجات الخلية. يُضمَّن داخل <head> قبل تحميل Alpine --}}
    <script>
document.addEventListener('alpine:init', () => {
    const storageKey = 'esraa_royal_honey_cart_v1';
    let savedItems = [];
    try { savedItems = JSON.parse(localStorage.getItem(storageKey) || '[]'); } catch (error) { savedItems = []; }

    Alpine.store('cart', {
        items: Array.isArray(savedItems) ? savedItems : [],
        isOpen: false,
        checkout: false,
        customer: { name: '', phone: '', address: '', payment: 'cod' },

        get count() { return this.items.reduce((sum, item) => sum + Number(item.qty || 0), 0); },
        get total() { return this.items.reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.qty || 0)), 0); },

        save() { localStorage.setItem(storageKey, JSON.stringify(this.items)); },

        add(item, quantity = 1) {
            const amount = Number(quantity || 1);
            const existing = this.items.find(row => row.id === item.id);
            if (existing) existing.qty = Number(existing.qty || 0) + amount;
            else this.items.push({ ...item, qty: amount });
            this.save();
        },

        increase(id) {
            const item = this.items.find(row => row.id === id);
            if (item) { item.qty = Number(item.qty || 0) + 1; this.save(); }
        },

        decrease(id) {
            const index = this.items.findIndex(row => row.id === id);
            if (index === -1) return;
            this.items[index].qty = Number(this.items[index].qty || 0) - 1;
            if (this.items[index].qty <= 0) this.items.splice(index, 1);
            this.save();
        },

        remove(id) {
            this.items = this.items.filter(row => row.id !== id);
            this.save();
        },

        clear() {
            this.items = [];
            this.save();
        },

        sendToWhatsApp() {
            if (!this.items.length) {
                alert('السلة فارغة. أضف منتجات أولاً.');
                return;
            }

            if (!this.customer.name.trim() || !this.customer.phone.trim() || !this.customer.address.trim()) {
                alert('يرجى تعبئة الاسم ورقم الهاتف وعنوان التوصيل.');
                return;
            }

            const paymentText = this.customer.payment === 'shamcash' ? 'شام كاش' : 'الدفع عند الاستلام';

            const message = [
                'طلب جديد من عسل إسراء الملكي',
                'الاسم: ' + this.customer.name,
                'رقم الهاتف: ' + this.customer.phone,
                'عنوان التوصيل: ' + this.customer.address,
                'طريقة الدفع: ' + paymentText,
                '--------------------',
                'تفاصيل الطلب:'
            ];

            this.items.forEach(item => {
                message.push(
                    '- ' + (item.nameAr || item.nameEn || 'منتج') +
                    ' / ' + (item.variantAr || item.variantEn || '') +
                    ' × ' + item.qty +
                    ' = ' + (Number(item.price) * Number(item.qty)) +
                    ' ليرة جديدة'
                );
            });

            message.push('--------------------');
            message.push('عدد القطع: ' + this.count);
            message.push('المجموع الكلي: ' + this.total + ' ليرة جديدة');

            const url = 'https://wa.me/' + @json(config('services.whatsapp.phone')) + '?text=' + encodeURIComponent(message.join('\n'));
            window.open(url, '_blank');
        }
    });
});
</script>
