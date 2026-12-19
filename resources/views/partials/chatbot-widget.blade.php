<div id="honey-chatbot-root" dir="{{ app()->getLocale() === 'en' ? 'ltr' : 'rtl' }}" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
    {{-- نافذة المحادثة: تظهر فوق زر الفتح مباشرة --}}
    <section id="hc-window" role="dialog" aria-modal="false" aria-labelledby="hc-title" aria-hidden="true">
        <header class="hc-header">
            <div class="hc-identity">
                <span class="hc-avatar">
                    <img src="{{ asset('images/logo.jpg') }}" alt="">
                    <span class="hc-online" aria-hidden="true"></span>
                </span>
                <div class="hc-names">
                    <h2 id="hc-title" x-text="lang === 'ar' ? 'مساعد إسراء' : 'Esraa Assistant'">مساعد إسراء</h2>
                    <p><span class="hc-online-dot" aria-hidden="true"></span><span x-text="lang === 'ar' ? 'متصل الآن • عسل إسراء الملكي' : 'Online • Esraa Royal Honey'">متصل الآن • عسل إسراء الملكي</span></p>
                </div>
            </div>
            <div class="hc-actions">
                <button type="button" id="hc-reset" class="hc-icon-btn" :aria-label="lang === 'ar' ? 'محادثة جديدة' : 'New chat'" :title="lang === 'ar' ? 'محادثة جديدة' : 'New chat'">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>
                </button>
                <button type="button" id="hc-close" class="hc-icon-btn" :aria-label="lang === 'ar' ? 'إغلاق المحادثة' : 'Close chat'" :title="lang === 'ar' ? 'إغلاق' : 'Close'">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
                </button>
            </div>
        </header>

        <div id="hc-scroll" class="hc-scroll">
            {{-- شاشة الترحيب: تظهر فقط قبل أول رسالة --}}
            <div id="hc-welcome" class="hc-welcome">
                <div class="hc-welcome-badge">
                    <img src="{{ asset('images/logo.jpg') }}" alt="">
                    <span class="hc-bee" aria-hidden="true">🐝</span>
                </div>
                <h3 x-text="lang === 'ar' ? 'أهلاً بك في عسل إسراء الملكي' : 'Welcome to Esraa Royal Honey'">أهلاً بك في عسل إسراء الملكي</h3>
                <p x-text="lang === 'ar' ? 'أنا مساعدك الذكي، اسألني عن أنواع العسل والأسعار والأحجام، أو عن طريقة الطلب والتوصيل.' : 'I am your smart assistant. Ask me about honey types, prices and sizes, or how ordering and delivery work.'">أنا مساعدك الذكي، اسألني عن أنواع العسل والأسعار والأحجام، أو عن طريقة الطلب والتوصيل.</p>
                <div class="hc-cards">
                    <button type="button" class="hc-card" data-query="شو أنواع العسل المتوفرة؟" data-query-en="What honey types do you have?"><span>🍯</span><span x-text="lang === 'ar' ? 'أنواع العسل' : 'Honey types'">أنواع العسل</span></button>
                    <button type="button" class="hc-card" data-query="شو منتجات خلية النحل المتوفرة؟" data-query-en="What beehive products do you have?"><span>🐝</span><span x-text="lang === 'ar' ? 'منتجات الخلية' : 'Hive products'">منتجات الخلية</span></button>
                    <button type="button" class="hc-card" data-query="شو أرخص عسل عندكم بكل حجم؟" data-query-en="What is your cheapest honey in each size?"><span>💰</span><span x-text="lang === 'ar' ? 'أرخص الأسعار' : 'Best prices'">أرخص الأسعار</span></button>
                    <button type="button" class="hc-card" data-query="كيف بطلب، وشو طرق الدفع والتوصيل؟" data-query-en="How do I order, and what are the payment and delivery options?"><span>🚚</span><span x-text="lang === 'ar' ? 'الطلب والتوصيل' : 'Ordering & delivery'">الطلب والتوصيل</span></button>
                </div>
            </div>

            <div id="hc-list" class="hc-list" aria-live="polite"></div>
        </div>

        {{-- اقتراحات سريعة مختصرة بعد بدء المحادثة --}}
        <div id="hc-quick" class="hc-quick" hidden>
            <button type="button" class="hc-chip" data-query="شو أنواع العسل المتوفرة؟" data-query-en="What honey types do you have?">🍯 <span x-text="lang === 'ar' ? 'أنواع العسل' : 'Honey types'">أنواع العسل</span></button>
            <button type="button" class="hc-chip" data-query="شو منتجات خلية النحل المتوفرة؟" data-query-en="What beehive products do you have?">🐝 <span x-text="lang === 'ar' ? 'منتجات الخلية' : 'Hive products'">منتجات الخلية</span></button>
            <button type="button" class="hc-chip" data-query="شو أرخص عسل عندكم بكل حجم؟" data-query-en="What is your cheapest honey in each size?">💰 <span x-text="lang === 'ar' ? 'الأرخص' : 'Cheapest'">الأرخص</span></button>
            <button type="button" class="hc-chip" data-query="كيف بطلب، وشو طرق الدفع والتوصيل؟" data-query-en="How do I order, and what are the payment and delivery options?">🚚 <span x-text="lang === 'ar' ? 'الطلب والتوصيل' : 'Ordering & delivery'">الطلب والتوصيل</span></button>
        </div>

        <form id="hc-form" class="hc-form" autocomplete="off">
            <div class="hc-field">
                <input id="hc-input" type="text" maxlength="1000" :placeholder="lang === 'ar' ? 'اكتب سؤالك هنا...' : 'Type your question...'" :aria-label="lang === 'ar' ? 'اكتب سؤالك' : 'Type your question'">
                <button id="hc-send" type="submit" :aria-label="lang === 'ar' ? 'إرسال' : 'Send'" disabled>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4l17.45-7.48a1 1 0 0 0 0-1.84L3.4 3.6a.993.993 0 0 0-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z" transform="matrix(-1 0 0 1 24 0)"/></svg>
                </button>
            </div>
            <p class="hc-note" x-text="lang === 'ar' ? 'الإجابات من بيانات المتجر الحالية' : 'Answers come from the current store data'">الإجابات من بيانات المتجر الحالية</p>
        </form>
    </section>

    {{-- زر الفتح العائم: يتحول إلى ✕ عند فتح النافذة --}}
    <button id="hc-toggle" type="button" :aria-label="lang === 'ar' ? 'فتح مساعد المتجر' : 'Open store assistant'" aria-expanded="false" aria-controls="hc-window" :title="lang === 'ar' ? 'مساعد المتجر الذكي' : 'Smart store assistant'">
        <span class="hc-pulse" aria-hidden="true"></span>
        <svg class="hc-icon-chat" width="32" height="32" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <path d="M14 2.2L24.2 8.1V19.9L14 25.8L3.8 19.9V8.1L14 2.2Z" fill="rgba(255,255,255,0.16)" stroke="#FEF3C7" stroke-width="1.6" stroke-linejoin="round"/>
            <path d="M8.5 10.5C8.5 9.4 9.4 8.5 10.5 8.5H17.5C18.6 8.5 19.5 9.4 19.5 10.5V15C19.5 16.1 18.6 17 17.5 17H12.3L9.3 19.5V17H10.5C9.4 17 8.5 16.1 8.5 15V10.5Z" fill="#FFFFFF"/>
            <circle cx="11.5" cy="12.75" r="1.05" fill="#92400E"/>
            <circle cx="14" cy="12.75" r="1.05" fill="#92400E"/>
            <circle cx="16.5" cy="12.75" r="1.05" fill="#92400E"/>
        </svg>
        <svg class="hc-icon-close" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
    </button>
</div>

<style>
    #honey-chatbot-root {
        --hc-gold-1: #fbbf24;
        --hc-gold-2: #f59e0b;
        --hc-amber: #d97706;
        --hc-brown: #92400e;
        --hc-dark: #451a03;
        --hc-cream: #fffaf0;
        --hc-line: #f3e3bd;
        position: fixed;
        bottom: 84px;
        left: 24px;
        z-index: 99999;
        font-family: inherit;
    }
    #honey-chatbot-root * { box-sizing: border-box; }
    #honey-chatbot-root button,
    #honey-chatbot-root input { font-family: inherit; }

    /* ===== زر الفتح ===== */
    #hc-toggle {
        position: relative;
        width: 64px;
        height: 64px;
        border-radius: 50%;
        border: 2px solid rgba(254, 243, 199, 0.8);
        background: linear-gradient(145deg, #e07b0c, #92400e);
        cursor: pointer;
        display: grid;
        place-items: center;
        box-shadow: 0 12px 28px rgba(120, 53, 15, 0.38), 0 0 0 6px rgba(217, 119, 6, 0.14);
        transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s ease;
    }
    #hc-toggle:hover { transform: translateY(-3px) scale(1.05); box-shadow: 0 16px 34px rgba(120, 53, 15, 0.45), 0 0 0 8px rgba(217, 119, 6, 0.2); }
    #hc-toggle:active { transform: scale(0.96); }
    #hc-toggle:focus-visible { outline: 3px solid #fde68a; outline-offset: 3px; }
    #hc-toggle svg {
        position: absolute;
        transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease;
    }
    #hc-toggle .hc-icon-close { opacity: 0; transform: rotate(-90deg) scale(0.6); }
    #honey-chatbot-root.is-open #hc-toggle .hc-icon-chat { opacity: 0; transform: rotate(90deg) scale(0.6); }
    #honey-chatbot-root.is-open #hc-toggle .hc-icon-close { opacity: 1; transform: rotate(0) scale(1); }
    .hc-pulse {
        position: absolute;
        inset: -5px;
        border-radius: 50%;
        border: 2px solid rgba(217, 119, 6, 0.45);
        animation: hcPulse 2.6s infinite;
        pointer-events: none;
    }
    #honey-chatbot-root.is-open .hc-pulse { display: none; }
    @keyframes hcPulse {
        0% { transform: scale(0.96); opacity: 0.75; }
        70%, 100% { transform: scale(1.2); opacity: 0; }
    }

    /* ===== النافذة ===== */
    #hc-window {
        position: absolute;
        left: 0;
        bottom: calc(100% + 14px);
        width: 392px;
        height: min(610px, calc(100vh - 190px));
        min-height: 380px;
        display: flex;
        flex-direction: column;
        background: var(--hc-cream);
        border-radius: 26px;
        overflow: hidden;
        border: 1px solid rgba(245, 158, 11, 0.25);
        box-shadow: 0 28px 70px -12px rgba(69, 26, 3, 0.38), 0 10px 24px -8px rgba(0, 0, 0, 0.12);
        transform-origin: bottom left;
        opacity: 0;
        visibility: hidden;
        transform: translateY(16px) scale(0.92);
        pointer-events: none;
        transition: opacity 0.28s ease, transform 0.38s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s linear 0.38s;
    }
    #honey-chatbot-root.is-open #hc-window {
        opacity: 1;
        visibility: visible;
        transform: none;
        pointer-events: auto;
        transition: opacity 0.28s ease, transform 0.38s cubic-bezier(0.22, 1, 0.36, 1), visibility 0s;
    }

    /* الهيدر: تدرج عسلي مع نقش خلايا سداسية خفيف */
    .hc-header {
        position: relative;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 16px 16px 16px 12px;
        color: #fff;
        background:
            url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='48' viewBox='0 0 28 48'%3E%3Cpath d='M14 0l14 8v16l-14 8L0 24V8z M14 32l14 8v16 M14 32L0 40v16' fill='none' stroke='%23ffffff' stroke-opacity='0.13' stroke-width='1.2'/%3E%3C/svg%3E"),
            linear-gradient(130deg, #f6b73c 0%, #e08a0b 45%, #b45309 100%);
        flex-shrink: 0;
    }
    .hc-header::after {
        content: "";
        position: absolute;
        inset: auto 0 0 0;
        height: 1px;
        background: rgba(255, 255, 255, 0.25);
    }
    .hc-identity { display: flex; align-items: center; gap: 12px; min-width: 0; }
    .hc-avatar { position: relative; flex-shrink: 0; }
    .hc-avatar img {
        width: 46px;
        height: 46px;
        border-radius: 50%;
        object-fit: cover;
        border: 2.5px solid rgba(255, 255, 255, 0.9);
        box-shadow: 0 4px 12px rgba(69, 26, 3, 0.3);
        display: block;
    }
    .hc-online {
        position: absolute;
        bottom: 1px;
        left: 1px;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: #22c55e;
        border: 2px solid #fff;
    }
    .hc-names h2 {
        margin: 0;
        font-size: 17px;
        font-weight: 800;
        line-height: 1.25;
        text-shadow: 0 1px 2px rgba(69, 26, 3, 0.35);
    }
    .hc-names p {
        margin: 2px 0 0;
        font-size: 12px;
        color: #fff7e0;
        display: flex;
        align-items: center;
        gap: 6px;
        white-space: nowrap;
    }
    .hc-online-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #86efac;
        box-shadow: 0 0 0 0 rgba(134, 239, 172, 0.7);
        animation: hcLive 2s infinite;
    }
    @keyframes hcLive {
        0% { box-shadow: 0 0 0 0 rgba(134, 239, 172, 0.7); }
        70%, 100% { box-shadow: 0 0 0 6px rgba(134, 239, 172, 0); }
    }
    .hc-actions { display: flex; gap: 6px; flex-shrink: 0; }
    .hc-icon-btn {
        width: 36px;
        height: 36px;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.28);
        background: rgba(255, 255, 255, 0.16);
        color: #fff;
        display: grid;
        place-items: center;
        cursor: pointer;
        backdrop-filter: blur(4px);
        transition: background 0.2s ease, transform 0.2s ease;
    }
    .hc-icon-btn:hover { background: rgba(255, 255, 255, 0.3); transform: translateY(-1px); }
    #hc-reset:hover svg { transform: rotate(-200deg); }
    #hc-reset svg { transition: transform 0.5s ease; }
    .hc-icon-btn:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }

    /* منطقة الرسائل */
    .hc-scroll {
        flex: 1;
        overflow-y: auto;
        padding: 18px 14px 10px;
        background:
            url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='28' height='48' viewBox='0 0 28 48'%3E%3Cpath d='M14 0l14 8v16l-14 8L0 24V8z M14 32l14 8v16 M14 32L0 40v16' fill='none' stroke='%23d97706' stroke-opacity='0.05' stroke-width='1'/%3E%3C/svg%3E"),
            linear-gradient(180deg, #fffbf0 0%, #fff6e3 100%);
        scrollbar-width: thin;
        scrollbar-color: rgba(217, 119, 6, 0.45) transparent;
        overscroll-behavior: contain;
    }

    /* شاشة الترحيب */
    .hc-welcome { text-align: center; padding: 8px 6px 4px; animation: hcRise 0.5s cubic-bezier(0.22, 1, 0.36, 1) both; }
    .hc-welcome[hidden] { display: none; }
    .hc-welcome-badge { position: relative; width: 70px; height: 70px; margin: 2px auto 10px; }
    .hc-welcome-badge img {
        width: 70px;
        height: 70px;
        border-radius: 50%;
        object-fit: cover;
        border: 3px solid #fff;
        box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.25), 0 12px 26px rgba(120, 53, 15, 0.25);
    }
    .hc-bee {
        position: absolute;
        top: -6px;
        right: -14px;
        font-size: 24px;
        animation: hcBee 4s ease-in-out infinite;
        filter: drop-shadow(0 3px 3px rgba(0, 0, 0, 0.15));
    }
    @keyframes hcBee {
        0%, 100% { transform: translate(0, 0) rotate(-8deg); }
        25% { transform: translate(-10px, -8px) rotate(6deg); }
        50% { transform: translate(-4px, 6px) rotate(-4deg); }
        75% { transform: translate(6px, -4px) rotate(8deg); }
    }
    .hc-welcome h3 { margin: 0 0 4px; font-size: 17px; font-weight: 800; color: var(--hc-dark); }
    .hc-welcome p { margin: 0 auto 14px; max-width: 300px; font-size: 13px; line-height: 1.7; color: #78350f; }
    .hc-cards { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .hc-card {
        display: flex;
        align-items: center;
        gap: 9px;
        padding: 10px 10px;
        border-radius: 16px;
        text-align: right;
        border: 1px solid var(--hc-line);
        background: rgba(255, 255, 255, 0.85);
        color: var(--hc-dark);
        font-size: 13.5px;
        font-weight: 700;
        cursor: pointer;
        box-shadow: 0 2px 8px rgba(120, 53, 15, 0.05);
        transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease, border-color 0.25s ease, background 0.25s ease;
    }
    .hc-card > span:first-child {
        width: 36px;
        height: 36px;
        flex-shrink: 0;
        border-radius: 12px;
        display: grid;
        place-items: center;
        font-size: 19px;
        background: linear-gradient(145deg, #fff3cf, #fde7a8);
    }
    .hc-card:hover { transform: translateY(-3px); border-color: var(--hc-gold-2); background: #fff; box-shadow: 0 10px 22px rgba(217, 119, 6, 0.16); }
    .hc-card:focus-visible, .hc-chip:focus-visible { outline: 2px solid var(--hc-amber); outline-offset: 2px; }

    /* الرسائل */
    .hc-list { display: flex; flex-direction: column; gap: 14px; }
    .hc-row { display: flex; align-items: flex-end; gap: 8px; max-width: 100%; animation: hcRise 0.35s cubic-bezier(0.22, 1, 0.36, 1) both; }
    .hc-row.no-anim { animation: none; }
    .hc-row-user { align-self: flex-start; }
    .hc-row-bot { align-self: flex-end; }
    @keyframes hcRise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
    .hc-row-avatar {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        object-fit: cover;
        flex-shrink: 0;
        border: 2px solid #fff;
        box-shadow: 0 2px 6px rgba(120, 53, 15, 0.2);
        margin-bottom: 18px;
    }
    .hc-stack { display: flex; flex-direction: column; min-width: 0; max-width: 290px; }
    .hc-row-user .hc-stack { align-items: flex-start; }
    .hc-row-bot .hc-stack { align-items: flex-end; }
    .hc-bubble {
        padding: 11px 14px;
        font-size: 14px;
        line-height: 1.75;
        word-wrap: break-word;
        overflow-wrap: anywhere;
    }
    .hc-row-user .hc-bubble {
        background: linear-gradient(135deg, var(--hc-gold-1), var(--hc-gold-2));
        color: var(--hc-dark);
        font-weight: 600;
        border-radius: 20px 20px 6px 20px;
        box-shadow: 0 6px 16px rgba(245, 158, 11, 0.28);
        white-space: pre-line;
    }
    .hc-row-bot .hc-bubble {
        background: #fff;
        color: #292524;
        border: 1px solid var(--hc-line);
        border-radius: 20px 20px 20px 6px;
        box-shadow: 0 4px 14px rgba(120, 53, 15, 0.07);
    }
    /* بالإنجليزي: رسالة الزبون يميناً والمساعد يساراً مع صورته على يسار الفقاعة */
    #honey-chatbot-root[dir="ltr"] .hc-row-user { align-self: flex-end; }
    #honey-chatbot-root[dir="ltr"] .hc-row-bot { align-self: flex-start; flex-direction: row-reverse; }
    #honey-chatbot-root[dir="ltr"] .hc-row-user .hc-stack { align-items: flex-end; }
    #honey-chatbot-root[dir="ltr"] .hc-row-bot .hc-stack { align-items: flex-start; }
    #honey-chatbot-root[dir="ltr"] .hc-card { text-align: left; }
    #honey-chatbot-root[dir="ltr"] #hc-send svg { transform: scaleX(-1); }
    .hc-row-bot.is-error .hc-bubble { border-color: #fecaca; background: #fff7f7; color: #7f1d1d; }
    .hc-bubble p { margin: 0; }
    .hc-bubble p + p, .hc-bubble p + ul, .hc-bubble p + ol, .hc-bubble ul + p, .hc-bubble ol + p { margin-top: 6px; }
    .hc-bubble .hc-gap { height: 4px; }
    .hc-bubble ul, .hc-bubble ol { margin: 4px 0; padding: 0 18px 0 0; }
    .hc-bubble li { margin: 3px 0; padding-right: 2px; }
    .hc-bubble ul li::marker { color: var(--hc-gold-2); }
    .hc-bubble ol li::marker { color: var(--hc-amber); font-weight: 700; }
    .hc-bubble strong { color: var(--hc-brown); font-weight: 800; }
    .hc-time { font-size: 10.5px; color: #a8a29e; margin-top: 4px; padding: 0 6px; }

    /* مؤشر الكتابة */
    .hc-typing { display: inline-flex; gap: 5px; padding: 15px 16px; }
    .hc-typing i {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--hc-gold-2);
        animation: hcDot 1.2s infinite ease-in-out;
    }
    .hc-typing i:nth-child(2) { animation-delay: 0.15s; }
    .hc-typing i:nth-child(3) { animation-delay: 0.3s; }
    @keyframes hcDot {
        0%, 60%, 100% { transform: translateY(0); opacity: 0.45; }
        30% { transform: translateY(-6px); opacity: 1; }
    }

    /* الاقتراحات السريعة */
    .hc-quick {
        display: flex;
        gap: 7px;
        padding: 8px 12px;
        overflow-x: auto;
        scrollbar-width: none;
        background: #fffaf0;
        border-top: 1px solid #f7e8c4;
        flex-shrink: 0;
    }
    .hc-quick::-webkit-scrollbar { display: none; }
    .hc-quick[hidden] { display: none; }
    .hc-chip {
        flex-shrink: 0;
        padding: 6px 12px;
        border-radius: 999px;
        border: 1px solid #f1d58f;
        background: #fff;
        color: var(--hc-brown);
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.2s ease;
    }
    .hc-chip:hover { background: var(--hc-gold-2); border-color: var(--hc-gold-2); color: #fff; }

    /* حقل الإدخال */
    .hc-form { padding: 10px 12px 8px; background: #fff; border-top: 1px solid #f5e6c4; flex-shrink: 0; }
    .hc-field {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 5px 5px 5px 5px;
        padding-right: 16px;
        border-radius: 999px;
        background: #fff8ea;
        border: 1.5px solid #f1dfb4;
        transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
    }
    .hc-field:focus-within { border-color: var(--hc-gold-2); background: #fff; box-shadow: 0 0 0 4px rgba(245, 158, 11, 0.15); }
    #hc-input {
        flex: 1;
        min-width: 0;
        border: 0;
        outline: 0;
        background: transparent;
        font-size: 14.5px;
        color: #292524;
        padding: 8px 0;
    }
    #hc-input::placeholder { color: #b8a27a; }
    #hc-send {
        width: 42px;
        height: 42px;
        border-radius: 50%;
        border: 0;
        flex-shrink: 0;
        display: grid;
        place-items: center;
        color: #fff;
        cursor: pointer;
        background: linear-gradient(145deg, #f59e0b, #b45309);
        box-shadow: 0 6px 14px rgba(217, 119, 6, 0.35);
        transition: transform 0.2s ease, opacity 0.2s ease, box-shadow 0.2s ease, filter 0.2s ease;
    }
    #hc-send:not(:disabled):hover { transform: scale(1.07); }
    #hc-send:disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; filter: grayscale(0.3); }
    .hc-note { margin: 6px 0 0; text-align: center; font-size: 10.5px; color: #b6a68a; }

    /* ===== الموبايل: النافذة شبه ملء الشاشة ===== */
    @media (max-width: 767px) {
        #honey-chatbot-root { bottom: 88px; left: 14px; }
        #hc-toggle { width: 58px; height: 58px; }
        #hc-window {
            position: fixed;
            inset: 10px;
            width: auto;
            height: auto;
            min-height: 0;
            border-radius: 22px;
            transform-origin: bottom center;
        }
        #honey-chatbot-root.is-open #hc-toggle { opacity: 0; pointer-events: none; }
        .hc-stack { max-width: 82vw; }
    }

    @media (prefers-reduced-motion: reduce) {
        #honey-chatbot-root *, #honey-chatbot-root *::before { animation: none !important; transition: none !important; }
    }
</style>

<script>
    (function () {
        const root = document.getElementById('honey-chatbot-root');
        const toggleBtn = document.getElementById('hc-toggle');
        const windowEl = document.getElementById('hc-window');
        const closeBtn = document.getElementById('hc-close');
        const resetBtn = document.getElementById('hc-reset');
        const scrollEl = document.getElementById('hc-scroll');
        const welcomeEl = document.getElementById('hc-welcome');
        const listEl = document.getElementById('hc-list');
        const quickEl = document.getElementById('hc-quick');
        const form = document.getElementById('hc-form');
        const input = document.getElementById('hc-input');
        const sendBtn = document.getElementById('hc-send');

        // لغة الواجهة الحالية (تتغير مع زر اللغة)
        const isEn = () => document.documentElement.lang === 'en';
        const tr = (ar, en) => (isEn() ? en : ar);

        const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '{{ csrf_token() }}';
        const endpointUrl = '{{ route('chatbot.message') }}';
        const avatarUrl = '{{ asset('images/logo.jpg') }}';

        // المحادثة محفوظة في المتصفح (مثل السلة) لتبقى عند التنقل بين الصفحات، وتُمسح بعد ٢٤ ساعة
        const STORE_KEY = 'esraa_royal_honey_chat_v1';
        const OPEN_KEY = 'esraa_royal_honey_chat_open';
        const MAX_MESSAGES = 50;
        const TTL_MS = 24 * 60 * 60 * 1000;

        let history = loadHistory();
        let busy = false;

        function loadHistory() {
            try {
                const data = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
                if (!data || !Array.isArray(data.messages) || Date.now() - data.saved > TTL_MS) return [];
                return data.messages.filter((m) => m && typeof m.text === 'string' && (m.role === 'user' || m.role === 'bot'));
            } catch (e) {
                return [];
            }
        }

        function saveHistory() {
            try {
                history = history.slice(-MAX_MESSAGES);
                localStorage.setItem(STORE_KEY, JSON.stringify({ saved: Date.now(), messages: history }));
            } catch (e) { /* التخزين غير متاح: نكمل بدون حفظ */ }
        }

        // ---------- تنسيق آمن لردود البوت (النص يُهرَّب أولاً ثم تُضاف القوائم والخط العريض) ----------
        function escapeHtml(s) {
            return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        }

        function inlineFormat(s) {
            return escapeHtml(s)
                .replace(/\*\*(.+?)\*\*/g, '$1')
                .replace(/(\d[\d,٬.]*\s*(?:ليرة(?:\s+(?:سورية|جديدة))?|ل\.س|new Syrian pounds?|SYP))/gi, '<strong>$1</strong>');
        }

        function formatBot(text) {
            let html = '';
            let listType = null;
            let lastWasGap = true;
            const closeList = () => { if (listType) { html += '</' + listType + '>'; listType = null; } };

            text.split(/\r?\n/).forEach((raw) => {
                const line = raw.trim();
                let m;
                if ((m = line.match(/^[-•*●▪]\s*(.+)$/))) {
                    if (listType !== 'ul') { closeList(); html += '<ul>'; listType = 'ul'; }
                    html += '<li>' + inlineFormat(m[1]) + '</li>';
                    lastWasGap = false;
                } else if ((m = line.match(/^(?:\d+|[٠-٩]+)\s*[.)\-]\s*(.+)$/))) {
                    if (listType !== 'ol') { closeList(); html += '<ol>'; listType = 'ol'; }
                    html += '<li>' + inlineFormat(m[1]) + '</li>';
                    lastWasGap = false;
                } else if (line === '') {
                    closeList();
                    if (!lastWasGap) { html += '<div class="hc-gap"></div>'; lastWasGap = true; }
                } else {
                    closeList();
                    html += '<p>' + inlineFormat(line) + '</p>';
                    lastWasGap = false;
                }
            });
            closeList();
            return html;
        }

        function formatTime(ts) {
            try {
                return new Date(ts).toLocaleTimeString(isEn() ? 'en' : 'ar', { hour: 'numeric', minute: '2-digit' });
            } catch (e) {
                return '';
            }
        }

        // ---------- بناء الرسائل ----------
        function buildRow(msg, animate) {
            const row = document.createElement('div');
            row.className = 'hc-row hc-row-' + msg.role + (msg.error ? ' is-error' : '') + (animate ? '' : ' no-anim');

            const stack = document.createElement('div');
            stack.className = 'hc-stack';

            const bubble = document.createElement('div');
            bubble.className = 'hc-bubble';
            if (msg.role === 'bot') {
                bubble.innerHTML = formatBot(msg.text);
            } else {
                bubble.textContent = msg.text;
            }
            stack.appendChild(bubble);

            const time = document.createElement('span');
            time.className = 'hc-time';
            time.textContent = formatTime(msg.t);
            stack.appendChild(time);

            row.appendChild(stack);
            if (msg.role === 'bot') {
                row.appendChild(makeAvatar());
            }
            return row;
        }

        function makeAvatar() {
            const img = document.createElement('img');
            img.className = 'hc-row-avatar';
            img.src = avatarUrl;
            img.alt = '';
            return img;
        }

        function scrollToBottom(smooth) {
            if (history.length === 0) { scrollEl.scrollTop = 0; return; }
            scrollEl.scrollTo({ top: scrollEl.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
        }

        function updateMode() {
            const started = history.length > 0;
            welcomeEl.hidden = started;
            quickEl.hidden = !started;
        }

        function renderAll() {
            listEl.innerHTML = '';
            history.forEach((msg) => listEl.appendChild(buildRow(msg, false)));
            updateMode();
            scrollToBottom(false);
        }

        function addMessage(role, text, extra = {}) {
            const msg = { role, text, t: Date.now(), ...extra };
            history.push(msg);
            saveHistory();
            updateMode();
            listEl.appendChild(buildRow(msg, true));
            scrollToBottom(true);
        }

        function showTyping() {
            const row = document.createElement('div');
            row.className = 'hc-row hc-row-bot';
            row.id = 'hc-typing-row';
            const stack = document.createElement('div');
            stack.className = 'hc-stack';
            const bubble = document.createElement('div');
            bubble.className = 'hc-bubble hc-typing';
            bubble.setAttribute('aria-label', tr('المساعد يكتب', 'Assistant is typing'));
            bubble.innerHTML = '<i></i><i></i><i></i>';
            stack.appendChild(bubble);
            row.appendChild(stack);
            row.appendChild(makeAvatar());
            listEl.appendChild(row);
            scrollToBottom(true);
        }

        function hideTyping() {
            document.getElementById('hc-typing-row')?.remove();
        }

        // ---------- فتح وإغلاق ----------
        function setOpen(open) {
            root.classList.toggle('is-open', open);
            windowEl.setAttribute('aria-hidden', open ? 'false' : 'true');
            toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
            toggleBtn.setAttribute('aria-label', open ? tr('إغلاق مساعد المتجر', 'Close store assistant') : tr('فتح مساعد المتجر', 'Open store assistant'));
            try { sessionStorage.setItem(OPEN_KEY, open ? '1' : '0'); } catch (e) {}
            if (open) {
                scrollToBottom(false);
                setTimeout(() => input.focus({ preventScroll: true }), 250);
            }
        }

        function resetChat() {
            history = [];
            saveHistory();
            renderAll();
            input.value = '';
            syncSend();
            input.focus();
        }

        function syncSend() {
            sendBtn.disabled = busy || input.value.trim() === '';
        }

        // ---------- الإرسال ----------
        async function submitQuestion(message) {
            const text = (message || '').trim();
            if (!text || busy) return;

            busy = true;
            addMessage('user', text);
            input.value = '';
            syncSend();
            showTyping();

            try {
                const response = await fetch(endpointUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': csrfToken,
                    },
                    body: JSON.stringify({ message: text }),
                });

                let data = {};
                try { data = await response.json(); } catch (e) { data = {}; }
                hideTyping();

                if (data.reply) {
                    addMessage('bot', data.reply);
                } else if (response.status === 419) {
                    addMessage('bot', tr('انتهت صلاحية الجلسة. يرجى تحديث الصفحة ثم إعادة إرسال سؤالك.', 'Your session expired. Please refresh the page and ask again.'), { error: true });
                } else if (response.status === 429) {
                    addMessage('bot', tr('أرسلت رسائل كثيرة خلال وقت قصير. انتظر قليلاً ثم حاول مجدداً.', 'You sent many messages in a short time. Please wait a moment and try again.'), { error: true });
                } else if (response.status === 422) {
                    addMessage('bot', tr('الرسالة طويلة جداً أو غير صالحة. يرجى كتابة سؤال أقصر (حتى 1000 حرف).', 'The message is too long or invalid. Please write a shorter question (up to 1000 characters).'), { error: true });
                } else {
                    addMessage('bot', tr('عذراً، حدث خطأ غير متوقع. يرجى المحاولة بعد قليل.', 'Sorry, something went wrong. Please try again shortly.'), { error: true });
                }
            } catch (e) {
                hideTyping();
                addMessage('bot', tr('تعذّر الاتصال بالخادم. تحقق من الإنترنت وحاول مرة أخرى.', 'Could not reach the server. Check your connection and try again.'), { error: true });
            } finally {
                busy = false;
                syncSend();
                input.focus({ preventScroll: true });
            }
        }

        // ---------- الأحداث ----------
        toggleBtn.addEventListener('click', () => setOpen(!root.classList.contains('is-open')));
        closeBtn.addEventListener('click', () => { setOpen(false); toggleBtn.focus(); });
        resetBtn.addEventListener('click', resetChat);
        input.addEventListener('input', syncSend);
        form.addEventListener('submit', (e) => { e.preventDefault(); submitQuestion(input.value); });
        root.querySelectorAll('[data-query]').forEach((btn) => {
            btn.addEventListener('click', () => submitQuestion(isEn() && btn.dataset.queryEn ? btn.dataset.queryEn : btn.getAttribute('data-query')));
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && root.classList.contains('is-open')) { setOpen(false); toggleBtn.focus(); }
        });

        renderAll();
        try { if (sessionStorage.getItem(OPEN_KEY) === '1') setOpen(true); } catch (e) {}
    })();
</script>
