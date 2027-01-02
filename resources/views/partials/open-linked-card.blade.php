{{--
    الوصول لمنتج برابطه (مثل /honey-types#product-sidr-honey من صفحة العروض): البطاقة مفتوحة أصلاً (open بالـ x-data)،
    وهون بننزل عليها وبتلمع لحظة حتى تلفت النظر.
--}}
<style>
    .is-linked { animation: linkedGlow 1.5s ease-out 2; }
    @keyframes linkedGlow { 0%, 100% { box-shadow: 0 0 0 0 rgba(242, 165, 22, 0); } 30% { box-shadow: 0 0 0 5px rgba(242, 165, 22, .75), 0 18px 50px -12px rgba(200, 110, 8, .6); } }
</style>
<script>
    (() => {
        const linked = () => location.hash.startsWith('#product-') ? document.getElementById(location.hash.slice(1)) : null;
        let touched = false;
        ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((type) => addEventListener(type, () => { touched = true; }, { once: true, passive: true }));
        const show = () => {
            const card = linked();
            if (!card || touched) return;
            card.classList.remove('reveal');
            card.scrollIntoView({ behavior: 'instant', block: 'start' });
        };
        // مرة عند الجهوزية ومرة بعدها، لأن الصور والتنسيق ممكن يحرّكوا البطاقات
        addEventListener('load', () => {
            show();
            setTimeout(show, 350);
            setTimeout(() => { show(); linked()?.classList.add('is-linked'); }, 800);
        });
    })();
</script>
