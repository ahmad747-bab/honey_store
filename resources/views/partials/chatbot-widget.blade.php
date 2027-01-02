{{--
    مساعد إسراء: نافذة عائمة في كل الصفحات، أو "صفحة كاملة" في /assistant ($chatMode = 'page').
    الوضعان نفس المحادثة (محفوظة في المتصفح)، والانتقال بينهما بزر توسيع/تصغير مع حركة View Transitions.
--}}
@php
    $pageMode = ($chatMode ?? 'float') === 'page';
@endphp
<div id="honey-chatbot-root" class="{{ $pageMode ? 'hc-page-mode is-open' : '' }}"
     data-assistant-url="{{ route('assistant') }}"
     dir="{{ app()->getLocale() === 'en' ? 'ltr' : 'rtl' }}" :dir="lang === 'ar' ? 'rtl' : 'ltr'">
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
                @if ($pageMode)
                    <button type="button" id="hc-shrink" class="hc-icon-btn" :aria-label="lang === 'ar' ? 'تصغير إلى نافذة' : 'Shrink to window'" :title="lang === 'ar' ? 'تصغير إلى نافذة' : 'Shrink to window'">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/></svg>
                    </button>
                @else
                    <button type="button" id="hc-expand" class="hc-icon-btn" :aria-label="lang === 'ar' ? 'فتح بشاشة كاملة' : 'Open full screen'" :title="lang === 'ar' ? 'فتح بشاشة كاملة' : 'Open full screen'">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></svg>
                    </button>
                    <button type="button" id="hc-close" class="hc-icon-btn" :aria-label="lang === 'ar' ? 'إغلاق المحادثة' : 'Close chat'" :title="lang === 'ar' ? 'إغلاق' : 'Close'">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
                    </button>
                @endif
            </div>
        </header>

        <div id="hc-scroll" class="hc-scroll">
            {{-- شاشة الترحيب: تظهر فقط قبل أول رسالة --}}
            <div id="hc-welcome" class="hc-welcome">
                <div class="hc-welcome-badge">
                    <img src="{{ asset('images/logo.jpg') }}" alt="">
                    <span class="hc-bee" aria-hidden="true">🐝</span>
                </div>
                @php($hcName = auth()->user()?->first_name)
                @if ($hcName)
                    {{-- ترحيب شخصي للزبون المسجّل --}}
                    <h3 x-text="lang === 'ar' ? 'أهلين ' + {{ \Illuminate\Support\Js::from($hcName) }} + ' 👋 نوّرت' : 'Hi ' + {{ \Illuminate\Support\Js::from($hcName) }} + ' 👋 Welcome back'">أهلين {{ $hcName }} 👋 نوّرت</h3>
                @else
                    <h3 x-text="lang === 'ar' ? 'أهلاً بك في عسل إسراء الملكي' : 'Welcome to Esraa Royal Honey'">أهلاً بك في عسل إسراء الملكي</h3>
                @endif
                <p x-text="lang === 'ar' ? 'أنا مساعدك الذكي، اسألني عن أنواع العسل والأسعار والأحجام، أو عن طريقة الطلب والتوصيل.' : 'I am your smart assistant. Ask me about honey types, prices and sizes, or how ordering and delivery work.'">أنا مساعدك الذكي، اسألني عن أنواع العسل والأسعار والأحجام، أو عن طريقة الطلب والتوصيل.</p>
                <div class="hc-cards">
                    <button type="button" class="hc-card" data-query="شو أنواع العسل المتوفرة؟" data-query-en="What honey types do you have?"><span>🍯</span><span x-text="lang === 'ar' ? 'أنواع العسل' : 'Honey types'">أنواع العسل</span></button>
                    <button type="button" class="hc-card" data-query="شو منتجات خلية النحل المتوفرة؟" data-query-en="What beehive products do you have?"><span>🐝</span><span x-text="lang === 'ar' ? 'منتجات الخلية' : 'Hive products'">منتجات الخلية</span></button>
                    <button type="button" class="hc-card" data-query="شو أرخص عسل عندكم بكل حجم؟" data-query-en="What is your cheapest honey in each size?"><span>💰</span><span x-text="lang === 'ar' ? 'أرخص الأسعار' : 'Best prices'">أرخص الأسعار</span></button>
                    @if ($hcName)
                        <button type="button" class="hc-card" data-query="وين طلبي؟" data-query-en="Where is my order?"><span>📦</span><span x-text="lang === 'ar' ? 'وين طلبي؟' : 'Track my order'">وين طلبي؟</span></button>
                    @else
                        <button type="button" class="hc-card" data-query="كيف بطلب، وشو طرق الدفع والتوصيل؟" data-query-en="How do I order, and what are the payment and delivery options?"><span>🚚</span><span x-text="lang === 'ar' ? 'الطلب والتوصيل' : 'Ordering & delivery'">الطلب والتوصيل</span></button>
                    @endif
                </div>
            </div>

            <div id="hc-list" class="hc-list" aria-live="polite"></div>
        </div>

        <form id="hc-form" class="hc-form" autocomplete="off">
            <div class="hc-field">
                <input id="hc-input" type="text" maxlength="1000" :placeholder="lang === 'ar' ? 'اكتب سؤالك هنا...' : 'Type your question...'" :aria-label="lang === 'ar' ? 'اكتب سؤالك' : 'Type your question'">
                {{-- الإدخال الصوتي (Web Speech API): إن لم يدعمه المتصفح يشرح السبب عند الضغط --}}
                <button id="hc-mic" type="button" :aria-label="lang === 'ar' ? 'تحدّث بدل الكتابة' : 'Speak instead of typing'" :title="lang === 'ar' ? 'تحدّث بدل الكتابة' : 'Speak instead of typing'">
                    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/><path d="M8 21h8"/></svg>
                </button>
                <button id="hc-send" type="submit" :aria-label="lang === 'ar' ? 'إرسال' : 'Send'" disabled>
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4l17.45-7.48a1 1 0 0 0 0-1.84L3.4 3.6a.993.993 0 0 0-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z" transform="matrix(-1 0 0 1 24 0)"/></svg>
                </button>
            </div>
            <p class="hc-note" x-text="lang === 'ar' ? 'الإجابات من بيانات المتجر الحالية' : 'Answers come from the current store data'">الإجابات من بيانات المتجر الحالية</p>
        </form>
    </section>

    {{-- زر الفتح العائم: يتحول إلى ✕ عند فتح النافذة (غير موجود في الصفحة الكاملة) --}}
    @unless ($pageMode)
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
    @endunless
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

    /* ===== البائع: بطاقات المنتجات والأزرار داخل الرد ===== */
    .hc-row.has-blocks { width: 100%; }
    .hc-row.has-blocks .hc-stack { max-width: calc(100% - 40px); width: 100%; }
    .hc-blocks { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; width: 100%; }
    .hc-pcard { background: #fff; border: 1px solid var(--hc-line); border-radius: 16px; padding: 10px; box-shadow: 0 4px 14px rgba(120, 53, 15, 0.07); animation: hcRise 0.35s cubic-bezier(0.22, 1, 0.36, 1) both; }
    .hc-pcard-head { display: flex; align-items: center; gap: 10px; }
    .hc-pcard-head img { width: 46px; height: 46px; border-radius: 12px; object-fit: cover; flex-shrink: 0; border: 1px solid var(--hc-line); }
    .hc-pcard-name { display: block; font-weight: 800; font-size: 14px; color: var(--hc-dark); text-decoration: none; line-height: 1.35; }
    .hc-pcard-name:hover { text-decoration: underline; }
    .hc-badge-offer { display: inline-block; margin-top: 2px; padding: 1px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 800; color: #fff; background: linear-gradient(135deg, #ef4444, #b91c1c); }
    .hc-badge-trade { display: inline-block; margin-top: 2px; padding: 1px 7px; border-radius: 999px; font-size: 10.5px; font-weight: 800; color: #fff; background: linear-gradient(135deg, #f2a516, #d97706); }
    .hc-sizes { display: flex; flex-wrap: wrap; gap: 6px; margin: 9px 0; }
    .hc-size { display: flex; flex-direction: column; align-items: center; gap: 1px; min-width: 62px; padding: 5px 8px; border-radius: 11px; border: 1.5px solid var(--hc-line); background: #fffaf0; color: var(--hc-dark); font-size: 12px; font-weight: 800; line-height: 1.25; cursor: pointer; transition: border-color .15s, background .15s, transform .15s; }
    .hc-size small { font-weight: 700; color: #92400e; font-size: 11px; }
    .hc-size s { color: #a8a29e; font-size: 10px; font-weight: 600; }
    .hc-size:hover:not(:disabled) { transform: translateY(-1px); border-color: var(--hc-gold-2); }
    .hc-size.is-selected { border-color: var(--hc-gold-2); background: linear-gradient(145deg, #fff3cf, #fde7a8); box-shadow: 0 3px 10px rgba(217, 119, 6, .22); }
    .hc-size:disabled { opacity: .45; cursor: not-allowed; }
    .hc-pcard-foot { display: flex; align-items: center; gap: 8px; }
    .hc-qty { display: inline-flex; align-items: center; border: 1px solid var(--hc-line); border-radius: 999px; background: #fffaf0; flex-shrink: 0; }
    .hc-qty button { width: 28px; height: 28px; border-radius: 999px; font-weight: 900; font-size: 15px; color: var(--hc-dark); cursor: pointer; }
    .hc-qty button:disabled { opacity: .35; cursor: not-allowed; }
    .hc-qty span { min-width: 22px; text-align: center; font-weight: 800; font-size: 13px; }
    .hc-add { flex: 1; min-width: 0; padding: 7px 10px; border-radius: 999px; font-size: 12.5px; font-weight: 800; color: var(--hc-dark); background: linear-gradient(135deg, var(--hc-gold-1), var(--hc-gold-2)); box-shadow: 0 5px 12px rgba(245, 158, 11, .3); cursor: pointer; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: filter .15s, transform .15s; }
    .hc-add:hover:not(:disabled) { filter: brightness(1.05); transform: translateY(-1px); }
    .hc-add:disabled { opacity: .5; cursor: not-allowed; box-shadow: none; }
    .hc-add.is-done { background: linear-gradient(135deg, #22c55e, #16a34a); color: #fff; }
    .hc-acts { display: flex; flex-wrap: wrap; gap: 6px; }
    .hc-act { padding: 6px 11px; border-radius: 999px; font-size: 12px; font-weight: 800; color: var(--hc-dark); background: #fff; border: 1px solid var(--hc-line); cursor: pointer; transition: background .15s, border-color .15s, color .15s; }
    .hc-act:hover { background: var(--hc-gold-2); border-color: var(--hc-gold-2); color: #fff; }
    .hc-act.is-primary { background: linear-gradient(135deg, var(--hc-gold-1), var(--hc-gold-2)); border-color: transparent; }
    .hc-act.is-danger { color: #b91c1c; border-color: #fecaca; }
    .hc-act.is-nav { border-color: #fcd34d; background: #fffbeb; }
    .hc-act.is-armed { background: #dc2626; border-color: #dc2626; color: #fff; }
    .hc-act:disabled { opacity: .5; cursor: default; }
    .hc-order { background: #fff; border: 1px solid var(--hc-line); border-radius: 16px; padding: 11px 12px; box-shadow: 0 4px 14px rgba(120, 53, 15, 0.07); }
    .hc-order-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .hc-order-head b { font-size: 14px; color: var(--hc-dark); }
    .hc-order-pill { padding: 2px 9px; border-radius: 999px; font-size: 11px; font-weight: 800; background: #fff4d6; color: #8a4a12; }
    .hc-order-pill.is-done { background: #dcfce7; color: #166534; }
    .hc-order-pill.is-cancelled { background: #fee2e2; color: #991b1b; }
    .hc-order-items { margin: 6px 0 8px; font-size: 12px; color: #57534e; line-height: 1.5; }
    .hc-steps { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0; }
    .hc-step { position: relative; display: flex; align-items: center; gap: 8px; padding: 3px 0; font-size: 12px; color: #a8a29e; }
    .hc-step i { width: 18px; height: 18px; flex-shrink: 0; border-radius: 999px; border: 2px solid #e7d9b8; background: #fff; display: grid; place-items: center; font-style: normal; font-size: 10px; color: #fff; z-index: 1; }
    .hc-step:not(:last-child)::after { content: ''; position: absolute; inset-inline-start: 8px; top: 21px; height: calc(100% - 12px); width: 2px; background: #efe3c4; }
    .hc-step.is-done { color: #44403c; font-weight: 700; }
    .hc-step.is-done i { background: #16a34a; border-color: #16a34a; }
    .hc-step.is-done:not(:last-child)::after { background: #86efac; }
    .hc-step.is-current { color: var(--hc-dark); font-weight: 900; }
    .hc-step.is-current i { background: var(--hc-gold-2); border-color: var(--hc-gold-2); box-shadow: 0 0 0 4px rgba(245, 158, 11, .2); }
    .hc-step time { margin-inline-start: auto; font-size: 10.5px; font-weight: 600; color: #a8a29e; }
    .hc-order-total { display: flex; justify-content: space-between; margin-top: 8px; padding-top: 7px; border-top: 1px dashed #f3e3bd; font-size: 12.5px; font-weight: 900; color: var(--hc-dark); }
    .hc-compare { background: #fff; border: 1px solid var(--hc-line); border-radius: 16px; overflow-x: auto; box-shadow: 0 4px 14px rgba(120, 53, 15, 0.07); }
    .hc-compare table { width: 100%; border-collapse: collapse; font-size: 12px; min-width: 300px; }
    .hc-compare th, .hc-compare td { padding: 7px 8px; text-align: start; vertical-align: top; border-bottom: 1px dashed #f3e3bd; }
    .hc-compare tr:last-child td { border-bottom: 0; }
    .hc-compare thead th { background: linear-gradient(180deg, #fff8e6, #fff1cf); font-size: 12.5px; font-weight: 900; color: var(--hc-dark); }
    .hc-compare thead th img { width: 30px; height: 30px; border-radius: 9px; object-fit: cover; display: block; margin-bottom: 4px; }
    .hc-compare tbody th { color: #92400e; font-weight: 800; white-space: nowrap; width: 1%; }
    .hc-compare td { color: #44403c; line-height: 1.5; }
    .hc-page-mode .hc-blocks > .hc-compare { grid-column: 1 / -1; }
    .hc-cartsum { background: #fff; border: 1px solid var(--hc-line); border-radius: 16px; padding: 10px 12px; font-size: 12.5px; }
    .hc-cartsum li { display: flex; justify-content: space-between; gap: 8px; padding: 4px 0; border-bottom: 1px dashed #f3e3bd; }
    .hc-cartsum li:last-child { border-bottom: 0; }
    .hc-cartsum .hc-cart-total { display: flex; justify-content: space-between; margin-top: 6px; font-weight: 900; color: var(--hc-dark); }
    .hc-cartsum .hc-cart-save { margin-top: 4px; color: #065f46; font-weight: 800; }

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
    /* ✅ إتمام الطلب جوّا الشات */
    .hc-checkout { background: #fff; border: 1px solid #f5d58f; border-radius: 18px; padding: 12px; display: grid; gap: 8px; box-shadow: 0 8px 22px -16px rgba(120, 53, 15, .45); }
    .hc-co-title { font-size: 12.5px; font-weight: 800; color: var(--hc-brown); margin-top: 2px; }
    .hc-co-lines { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; font-size: 12.5px; color: #57534e; }
    .hc-co-lines li { display: flex; justify-content: space-between; gap: 8px; }
    .hc-co-lines b { color: var(--hc-brown); white-space: nowrap; }
    .hc-co-total { display: flex; justify-content: space-between; padding-top: 6px; border-top: 1px dashed #f3e3bd; font-weight: 900; color: var(--hc-dark); font-size: 13.5px; }
    .hc-co-opts { display: grid; gap: 6px; }
    .hc-co-opts.is-row { grid-template-columns: 1fr 1fr; }
    .hc-co-opt { text-align: start; padding: 8px 10px; border-radius: 12px; border: 1.5px solid #f3e3bd; background: #fffaf0; cursor: pointer; font: inherit; font-size: 12.5px; font-weight: 700; color: #57311a; display: grid; gap: 2px; transition: border-color .2s, background .2s, box-shadow .2s; }
    .hc-co-opt small { font-size: 11px; font-weight: 600; color: #78716c; }
    .hc-co-opt.is-selected { border-color: #f2a516; background: #fff3cf; box-shadow: 0 0 0 3px rgba(242, 165, 22, .15); }
    .hc-co-link { justify-self: start; background: none; border: 0; padding: 2px 0; font: inherit; font-size: 12px; font-weight: 800; color: #b45309; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
    .hc-co-errors:empty { display: none; }
    .hc-co-errors { font-size: 12px; font-weight: 700; color: #b91c1c; background: #fef2f2; border: 1px solid #fecaca; border-radius: 10px; padding: 6px 8px; white-space: pre-line; }
    .hc-co-confirm { margin-top: 4px; padding: 11px 12px; border: 0; border-radius: 14px; font: inherit; font-weight: 900; font-size: 13.5px; color: #3a1a06; background: linear-gradient(135deg, #ffd361, #f2a516); box-shadow: 0 10px 22px -12px rgba(226, 138, 11, .9); cursor: pointer; transition: transform .2s, filter .2s, background .2s; }
    .hc-co-confirm:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.04); }
    .hc-co-confirm.is-armed { background: linear-gradient(135deg, #16a34a, #15803d); color: #fff; }
    .hc-co-confirm:disabled { opacity: .55; cursor: not-allowed; }
    .hc-co-note { margin: 0; font-size: 12.5px; color: #57534e; }
    .hc-checkout.is-done { background: #ecfdf5; border-color: #a7f3d0; }
    .hc-co-done { margin: 0; font-weight: 900; color: #065f46; font-size: 13px; }
    /* ✍️ الرد بينكتب كلمة كلمة، والبطاقات والأزرار بتطلع بعده */
    .hc-w { opacity: 0; animation: hcWord .3s ease-out forwards; }
    @keyframes hcWord { to { opacity: 1; } }
    .hc-after-type { opacity: 0; animation: hcAfter .4s cubic-bezier(.22, 1, .36, 1) forwards; }
    @keyframes hcAfter { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .hc-w, .hc-after-type { animation: none; opacity: 1; } }
    /* 🔊 اسمع الجواب: جنب وقت رد المساعد */
    .hc-meta { display: flex; align-items: center; gap: 6px; margin-top: 4px; padding: 0 6px; }
    .hc-meta .hc-time { margin: 0; padding: 0; }
    .hc-speak {
        display: inline-grid; place-items: center; width: 26px; height: 26px; padding: 0; border-radius: 999px;
        border: 1px solid #f5d58f; background: #fff; color: #b45309; cursor: pointer;
        transition: background .2s, color .2s, transform .2s, border-color .2s;
    }
    .hc-speak:hover { background: #fff3cf; transform: translateY(-1px); }
    .hc-speak:focus-visible { outline: 2px solid var(--hc-gold-2); outline-offset: 2px; }
    .hc-speak { position: relative; }
    .hc-speak .hc-ico-stop { display: none; }
    /* عم يتجهز الصوت: حلقة صغيرة بتدور */
    .hc-speak.is-loading { color: transparent; }
    .hc-speak.is-loading::after { content: ''; position: absolute; inset: 5px; border-radius: 50%; border: 2px solid #f5d58f; border-top-color: #b45309; animation: hcSpin .8s linear infinite; }
    @keyframes hcSpin { to { transform: rotate(360deg); } }
    .hc-speak.is-speaking { background: linear-gradient(135deg, #ffd361, #f2a516); border-color: transparent; color: #3a1a06; animation: hcSpeakPulse 1.3s ease-in-out infinite; }
    .hc-speak.is-speaking .hc-ico-play { display: none; }
    .hc-speak.is-speaking .hc-ico-stop { display: block; }
    @keyframes hcSpeakPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(242, 165, 22, .55); } 60% { box-shadow: 0 0 0 7px rgba(242, 165, 22, 0); } }
    @media (prefers-reduced-motion: reduce) { .hc-speak.is-speaking { animation: none; } }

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

    /* ===== الإدخال الصوتي ===== */
    #hc-mic {
        width: 38px; height: 38px; border-radius: 50%; flex-shrink: 0; display: grid; place-items: center; cursor: pointer;
        color: var(--hc-brown); background: #fff; border: 1.5px solid #f1dfb4; transition: transform .2s ease, background .2s ease, color .2s ease;
    }
    #hc-mic[hidden] { display: none; }
    #hc-mic:hover { transform: scale(1.06); background: #fff3cf; }
    #hc-mic.is-unsupported { opacity: .55; }
    #hc-mic.is-listening { color: #fff; background: #dc2626; border-color: #dc2626; animation: hcMic 1.2s ease-in-out infinite; }
    @keyframes hcMic { 0%, 100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, .55); } 50% { box-shadow: 0 0 0 9px rgba(220, 38, 38, 0); } }

    /* ===== الانتقال بين النافذة والصفحة الكاملة =====
       حركة من صنعنا: المحادثة "تكبر" لتملأ الشاشة (أو تصغر لمكان النافذة) ،
       وأول إطار في الصفحة الجديدة مطابق لآخر إطار في القديمة (انظر head-assets). */
    /* قبل أن يعمل السكربت: النافذة التي كانت مفتوحة تظهر من أول إطار (لا وميض) */
    html.hc-boot-open #honey-chatbot-root:not(.hc-page-mode) #hc-window { opacity: 1; visibility: visible; transform: none; pointer-events: auto; transition: none; }
    /* طبقة بلور زجاجي فوق الصفحة أثناء الانتقال (المحادثة فوقها وواضحة) */
    .hc-blur {
        position: fixed; inset: 0; z-index: 99990; pointer-events: none;
        background: rgba(255, 246, 228, .26);
        -webkit-backdrop-filter: blur(14px) saturate(1.15); backdrop-filter: blur(14px) saturate(1.15);
    }
    #honey-chatbot-root.is-morphing #hc-window { will-change: top, left, width, height; box-shadow: 0 40px 100px -30px rgba(69, 26, 3, .55); }
    #honey-chatbot-root.is-morphing .hc-scroll, #honey-chatbot-root.is-morphing .hc-form { transition: opacity .2s ease; }
    #honey-chatbot-root.is-morphing #hc-toggle { opacity: 0; transform: scale(.6); transition: opacity .18s ease, transform .18s ease; }

    /* ===== التلميح الذكي بصفحات المنتجات: بطاقة زجاجية تنط من زر المساعد ===== */
    .hc-hint {
        position: absolute; left: 0; bottom: calc(100% + 18px); width: min(310px, calc(100vw - 32px)); z-index: 2;
        padding: 14px 14px 12px; border-radius: 22px; color: var(--hc-dark);
        background: linear-gradient(160deg, rgba(255, 255, 255, .97), rgba(255, 246, 226, .97));
        border: 1px solid rgba(245, 158, 11, .38);
        box-shadow: 0 24px 54px -20px rgba(69, 26, 3, .5), 0 0 0 5px rgba(245, 158, 11, .07);
        -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
        transform-origin: 24px calc(100% + 18px);
        animation: hcHintIn .62s cubic-bezier(.34, 1.56, .64, 1) both;
    }
    .hc-hint.is-leaving { animation: hcHintOut .32s cubic-bezier(.55, 0, .7, .2) both; }
    @keyframes hcHintIn { from { opacity: 0; transform: translateY(18px) scale(.6) rotate(-4deg); } to { opacity: 1; transform: none; } }
    @keyframes hcHintOut { to { opacity: 0; transform: translateY(12px) scale(.85); } }
    .hc-hint::after {   /* ذيل البطاقة يشير إلى زر المساعد */
        content: ''; position: absolute; left: 24px; bottom: -8px; width: 16px; height: 16px; transform: rotate(45deg);
        background: rgba(255, 247, 229, .98); border-right: 1px solid rgba(245, 158, 11, .38); border-bottom: 1px solid rgba(245, 158, 11, .38); border-radius: 0 0 4px 0;
    }
    .hc-hint-head { display: flex; align-items: flex-start; gap: 10px; padding-inline-end: 22px; }
    .hc-hint-avatar { position: relative; flex-shrink: 0; width: 38px; height: 38px; }
    .hc-hint-avatar img { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; border: 2px solid #fff; box-shadow: 0 0 0 3px rgba(245, 158, 11, .3); }
    .hc-hint-bee { position: absolute; top: -16px; right: -12px; font-size: 18px; animation: hcHintBee 1.4s cubic-bezier(.22, 1, .36, 1) .15s both, hcHintBob 2.4s ease-in-out 1.6s infinite; }
    @keyframes hcHintBee { from { opacity: 0; transform: translate(-90px, 60px) rotate(-30deg) scale(.6); } 60% { opacity: 1; } to { opacity: 1; transform: none; } }
    @keyframes hcHintBob { 0%, 100% { transform: translateY(0) rotate(0); } 50% { transform: translateY(-4px) rotate(8deg); } }
    .hc-hint-title { margin: 0; font-size: 14px; font-weight: 800; line-height: 1.5; }
    .hc-hint-sub { margin: 2px 0 0; font-size: 11.5px; font-weight: 700; color: #a16207; }
    .hc-hint-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 11px; }
    .hc-hint-chips button {
        padding: 6px 11px; border-radius: 999px; font-size: 12px; font-weight: 800; color: var(--hc-dark); cursor: pointer;
        background: #fff; border: 1px solid #f5d58f; transition: background .18s, color .18s, transform .18s, border-color .18s;
        animation: hcRise .4s cubic-bezier(.22, 1, .36, 1) both;
    }
    .hc-hint-chips button:nth-child(2) { animation-delay: .08s; }
    .hc-hint-chips button:nth-child(3) { animation-delay: .16s; }
    .hc-hint-chips button:hover { background: linear-gradient(135deg, var(--hc-gold-1), var(--hc-gold-2)); border-color: transparent; transform: translateY(-1px); }
    .hc-hint-close {
        position: absolute; top: 9px; inset-inline-end: 9px; width: 24px; height: 24px; border-radius: 999px; display: grid; place-items: center;
        font-size: 11px; color: #92400e; background: rgba(245, 158, 11, .1); cursor: pointer; transition: background .18s;
    }
    .hc-hint-close:hover { background: rgba(245, 158, 11, .25); }
    .hc-hint-timer { position: absolute; inset-inline: 16px; bottom: 6px; height: 2px; border-radius: 2px; overflow: hidden; background: rgba(245, 158, 11, .15); }
    .hc-hint-timer i { display: block; height: 100%; background: linear-gradient(90deg, var(--hc-gold-1), var(--hc-amber)); transform-origin: left; animation: hcHintTimer 10s linear forwards; }
    [dir="rtl"] .hc-hint-timer i { transform-origin: right; }
    .hc-hint:hover .hc-hint-timer i { animation-play-state: paused; }
    @keyframes hcHintTimer { from { transform: scaleX(1); } to { transform: scaleX(0); } }
    #hc-toggle.is-nudging { animation: hcWiggle .7s ease-in-out 2; }
    @keyframes hcWiggle { 0%, 100% { transform: rotate(0); } 20% { transform: rotate(-12deg) scale(1.06); } 40% { transform: rotate(10deg) scale(1.06); } 60% { transform: rotate(-6deg); } 80% { transform: rotate(4deg); } }
    #honey-chatbot-root.is-open .hc-hint { display: none; }
    @media (max-width: 767px) { .hc-hint { width: min(300px, calc(100vw - 28px)); } }

    /* ===== وضع الصفحة الكاملة (/assistant) ===== */
    #honey-chatbot-root.hc-page-mode { position: relative; inset: auto; bottom: auto; left: auto; z-index: 1; height: 100%; }
    .hc-page-mode #hc-window {
        position: relative; inset: auto; bottom: auto; left: auto; width: 100%; height: 100%; min-height: 0;
        opacity: 1; visibility: visible; transform: none; pointer-events: auto; transition: none;
        border-radius: 30px; border: 1px solid rgba(245, 158, 11, .35);
        box-shadow: 0 40px 90px -30px rgba(69, 26, 3, .55), 0 0 0 1px rgba(255, 255, 255, .6) inset, 0 0 60px -20px rgba(245, 158, 11, .45);
    }
    .hc-page-mode .hc-header { padding: 18px 22px; }
    .hc-page-mode .hc-avatar img { width: 52px; height: 52px; }
    .hc-page-mode .hc-names h2 { font-size: 19px; }
    .hc-page-mode .hc-scroll { padding: 26px clamp(14px, 3vw, 34px) 14px; }
    .hc-page-mode .hc-row .hc-stack { max-width: min(620px, 70vw); }
    .hc-page-mode .hc-row.has-blocks .hc-stack { max-width: calc(100% - 44px); }
    .hc-page-mode .hc-bubble { font-size: 15px; }
    .hc-page-mode .hc-blocks { display: grid; grid-template-columns: repeat(auto-fill, minmax(255px, 1fr)); gap: 10px; }
    .hc-page-mode .hc-blocks > .hc-acts, .hc-page-mode .hc-blocks > .hc-order, .hc-page-mode .hc-blocks > .hc-cartsum { grid-column: 1 / -1; }
    .hc-page-mode .hc-blocks > .hc-order, .hc-page-mode .hc-blocks > .hc-cartsum { max-width: 460px; }
    .hc-page-mode .hc-welcome { padding: clamp(10px, 4vh, 44px) 10px 10px; }
    .hc-page-mode .hc-welcome-badge, .hc-page-mode .hc-welcome-badge img { width: 92px; height: 92px; }
    .hc-page-mode .hc-welcome h3 { font-size: 24px; }
    .hc-page-mode .hc-welcome p { font-size: 15px; max-width: 520px; margin-inline: auto; }
    .hc-page-mode .hc-cards { grid-template-columns: repeat(auto-fit, minmax(148px, 1fr)); max-width: 780px; margin-inline: auto; }
    .hc-page-mode .hc-form { padding: 14px clamp(14px, 3vw, 30px) 16px; }
    .hc-page-mode .hc-field { padding: 6px; padding-inline-start: 20px; }
    .hc-page-mode #hc-input { font-size: 15.5px; padding: 10px 0; }
    .hc-page-mode #hc-send { width: 48px; height: 48px; }
    .hc-page-mode #hc-mic { width: 44px; height: 44px; }

    /* ===== الموبايل: النافذة شبه ملء الشاشة ===== */
    @media (max-width: 767px) {
        #honey-chatbot-root:not(.hc-page-mode) { bottom: 88px; left: 14px; }
        #hc-toggle { width: 58px; height: 58px; }
        #honey-chatbot-root:not(.hc-page-mode) #hc-window {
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
        .hc-page-mode #hc-window { border-radius: 22px; }
        .hc-page-mode .hc-blocks { grid-template-columns: 1fr; }
        .hc-page-mode .hc-scroll { padding: 16px 12px 10px; }
    }

    @media (prefers-reduced-motion: reduce) {
        #honey-chatbot-root *, #honey-chatbot-root *::before { animation: none !important; transition: none !important; }
    }
</style>
{{-- علامة: انتهت أنماط المساعد (head-assets ينتظرها قبل أول رسم) --}}
<span id="hc-ready" hidden></span>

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
        const form = document.getElementById('hc-form');
        const input = document.getElementById('hc-input');
        const sendBtn = document.getElementById('hc-send');
        const micBtn = document.getElementById('hc-mic');
        const expandBtn = document.getElementById('hc-expand');
        const shrinkBtn = document.getElementById('hc-shrink');
        const pageMode = root.classList.contains('hc-page-mode');
        const assistantUrl = root.dataset.assistantUrl;
        const RETURN_KEY = 'hc-return';   // الصفحة التي جاء منها الزبون إلى الصفحة الكاملة
        const VT_KEY = 'hc-vt';           // انتقال جارٍ بين النافذة والصفحة (expand | shrink)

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

        // ---------- قراءة الجواب بصوت ----------
        // أولاً صوت طبيعي من السيرفر (/chatbot/voice: أماني السوري من مايكروسوفت، واحتياطاً Gemini) بأي متصفح، وإلا صوت المتصفح
        // (أحسن صوت عربي موجود: السوري أولاً، والطبيعي Natural/Online قبل العادي).
        // إذا سأل الزبون بالمايك 🎙️ الرد بينقرأ لحاله (autoSpeak)، وإلا بزر 🔊 تحت كل رد.
        let autoSpeak = false;
        const SPEAK_ICON = '<svg class="hc-ico-play" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>'
            + '<svg class="hc-ico-stop" viewBox="0 0 24 24" width="11" height="11" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2.5" fill="currentColor"/></svg>';
        const speech = (() => {
            const voiceUrl = '{{ route('chatbot.voice') }}';
            const synth = window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null;
            let voices = [];
            let current = null;   // زر الرد اللي عم ينقرأ هلق
            let session = null;   // القراءة الحالية: { cancelled, controller, audio }
            let warnedAuto = false;
            const wait = (ms) => new Promise((r) => setTimeout(r, ms));
            const load = () => { try { voices = synth ? synth.getVoices() || [] : []; } catch (e) { voices = []; } };
            if (synth) {
                load();
                try { synth.addEventListener('voiceschanged', load); } catch (e) { synth.onvoiceschanged = load; }
            }
            // كروم بيحمّل أصوات المتصفح متأخر شوي
            const ready = async () => { for (let i = 0; i < 12 && synth && !voices.length; i++) { await wait(100); load(); } };
            const isArabicText = (t) => (t.match(/[\u0600-\u06FF]/g) || []).length >= (t.match(/[A-Za-z]/g) || []).length;

            function pickVoice(arabic) {
                const rank = (v) => (/natural|online|neural/i.test(v.name) ? 20 : 0)
                    + (arabic
                        ? (/^ar[-_]SY/i.test(v.lang) ? 100 : /^ar[-_](LB|JO|PS)/i.test(v.lang) ? 40 : /^ar[-_]SA/i.test(v.lang) ? 10 : 0)
                        : (/^en[-_]US/i.test(v.lang) ? 5 : 0));
                return voices.filter((v) => (arabic ? /^ar([-_]|$)/i : /^en([-_]|$)/i).test(v.lang || '')).sort((a, b) => rank(b) - rank(a))[0] || null;
            }

            // النص بس: بلا إيموجي ورموز، والأسطر بتصير جمل
            function clean(text, arabic) {
                return text
                    .replace(/#(\d+)/g, (_, n) => (arabic ? ' رقم ' : ' number ') + n)
                    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{FE0F}\u{200D}]/gu, ' ')
                    .replace(/ل\.ج/g, 'ليرة')
                    .replace(/[•*_`>|~]+/g, ' ')
                    .replace(/\s*\n+\s*/g, '. ')
                    .replace(/\s{2,}/g, ' ')
                    .trim();
            }

            // تقسيم لجمل: أول قطعة قصيرة (حتى تبلّش القراءة بسرعة)، والباقي أطول
            function chunks(text, firstMax, restMax) {
                const out = [];
                let cur = '';
                text.split(/(?<=[.!?؟؛،,])\s+/u).forEach((p) => {
                    const max = out.length ? restMax : firstMax;
                    if (cur && (cur + ' ' + p).length > max) { out.push(cur); cur = p; } else { cur = cur ? cur + ' ' + p : p; }
                });
                if (cur) out.push(cur);
                return out;
            }

            const setState = (btn, state) => {   // '' | 'loading' | 'speaking'
                if (!btn) return;
                btn.classList.toggle('is-loading', state === 'loading');
                btn.classList.toggle('is-speaking', state === 'speaking');
                btn.setAttribute('aria-pressed', state ? 'true' : 'false');
                btn.title = state ? tr('إيقاف القراءة', 'Stop') : tr('اسمع الجواب', 'Listen');
            };
            const finish = (s) => { if (session === s) { setState(current, ''); current = null; session = null; } };

            function stop() {
                if (session) {
                    session.cancelled = true;
                    try { session.controller.abort(); } catch (e) {}
                    if (session.audio) session.audio.pause();
                    session = null;
                }
                try { synth && synth.cancel(); } catch (e) {}
                setState(current, '');
                current = null;
            }

            function play(blob, s) {
                return new Promise((resolve) => {
                    const url = URL.createObjectURL(blob);
                    const audio = new Audio(url);
                    s.audio = audio;
                    const done = () => { URL.revokeObjectURL(url); resolve(); };
                    audio.onended = done;
                    audio.onerror = done;
                    audio.onpause = () => { if (s.cancelled) done(); };
                    audio.play().catch(done);
                });
            }

            // 1) صوت السيرفر (طبيعي، بأي متصفح): الجملة الجاية بتتجهز وهي عم تنقرأ اللي قبلها
            async function speakServer(text, btn, s) {
                const pieces = chunks(text, 120, 260);
                const get = (p) => {
                    const req = fetch(voiceUrl, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Accept': 'audio/*', 'X-CSRF-TOKEN': csrfToken },
                        body: JSON.stringify({ text: p }),
                        signal: s.controller.signal,
                    }).then((r) => (r.ok ? r.blob() : Promise.reject(new Error('voice ' + r.status))));
                    req.catch(() => {});
                    return req;
                };
                let next = get(pieces[0]);
                for (let i = 0; i < pieces.length; i++) {
                    let blob;
                    try { blob = await next; } catch (e) { if (i === 0) throw e; return; }   // أول جملة فشلت → صوت المتصفح؛ بالنص → منوقف بهدوء
                    if (s.cancelled) return;
                    if (i + 1 < pieces.length) next = get(pieces[i + 1]);
                    if (i === 0) setState(btn, 'speaking');
                    await play(blob, s);
                    if (s.cancelled) return;
                }
            }

            // 2) احتياط: صوت المتصفح (إذا فيه صوت باللغة المطلوبة)
            async function speakBrowser(text, arabic, btn, s, auto) {
                await ready();
                const voice = synth ? pickVoice(arabic) : null;
                if (!synth || (arabic && !voice)) {
                    finish(s);
                    if (!auto || !warnedAuto) {
                        warnedAuto = warnedAuto || auto;
                        addMessage('bot', tr('🔊 ما قدرت جيب الصوت هلق (ممكن النت مقطوع أو خلصت حصة الصوت لليوم). جرّب بعد شوي.',
                            "🔊 I couldn't get the voice right now (the internet may be down or today's voice quota is used up). Please try again later."), { error: true });
                    }
                    return;
                }
                const pieces = chunks(text, 180, 180);
                await wait(60);   // كروم أحياناً بيضيّع أول جملة إذا انحكت فوراً بعد الإيقاف
                if (s.cancelled) return;
                setState(btn, 'speaking');
                try { synth.resume(); } catch (e) {}
                pieces.forEach((piece, i) => {
                    const u = new SpeechSynthesisUtterance(piece);
                    if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = arabic ? 'ar-SA' : 'en-US'; }
                    u.rate = arabic ? 0.95 : 1;
                    if (i === pieces.length - 1) u.onend = () => finish(s);
                    u.onerror = (e) => { if (e.error !== 'interrupted' && e.error !== 'canceled') finish(s); };
                    synth.speak(u);
                });
            }

            async function speak(text, btn, auto = false) {
                stop();
                const arabic = isArabicText(text);
                const cleaned = clean(text, arabic);
                if (!cleaned) return;
                const s = { cancelled: false, controller: new AbortController(), audio: null };
                session = s;
                current = btn;
                setState(btn, 'loading');
                try {
                    await speakServer(cleaned, btn, s);
                    finish(s);
                    return;
                } catch (e) {
                    if (s.cancelled) return;
                }
                await speakBrowser(cleaned, arabic, btn, s, auto);
            }

            // تجهيز مسبق: أول ما يوصل الرد، السيرفر بيحضّر صوته بالخلفية (أماني بس، بلا حصة)، فلما تكبس 🔊 بيطلع فوراً
            function prefetch(text) {
                const pieces = chunks(clean(text, isArabicText(text)), 120, 260).slice(0, 4);
                (async () => {
                    for (const p of pieces) {
                        try {
                            const r = await fetch(voiceUrl, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken },
                                body: JSON.stringify({ text: p, prefetch: true }),
                            });
                            if (!r.ok) return;
                        } catch (e) { return; }
                    }
                })();
            }

            return { speak, stop, prefetch, toggle: (text, btn) => (current === btn ? stop() : speak(text, btn)) };
        })();

        function loadHistory() {
            try {
                const data = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
                if (!data || !Array.isArray(data.messages) || Date.now() - data.saved > TTL_MS) return [];
                return data.messages.filter((m) => m && typeof m.text === 'string' && (m.role === 'user' || m.role === 'bot'))
                    .map((m) => ({ ...m, blocks: Array.isArray(m.blocks) ? m.blocks : undefined }));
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

            if (msg.role === 'bot' && Array.isArray(msg.blocks) && msg.blocks.length) {
                row.classList.add('has-blocks');
                stack.classList.add('has-blocks');
                stack.appendChild(renderBlocks(msg.blocks));
            }

            const time = document.createElement('span');
            time.className = 'hc-time';
            time.textContent = formatTime(msg.t);
            if (msg.role === 'bot' && !msg.error && speech && msg.text.trim()) {
                // 🔊 جنب الوقت: اكبس ليقرأ الرد، واكبس مرة تانية ليوقف
                const meta = document.createElement('div');
                meta.className = 'hc-meta';
                const speakBtn = document.createElement('button');
                speakBtn.type = 'button';
                speakBtn.className = 'hc-speak';
                speakBtn.title = tr('اسمع الجواب', 'Listen');
                speakBtn.setAttribute('aria-label', tr('اسمع الجواب', 'Listen to the reply'));
                speakBtn.setAttribute('aria-pressed', 'false');
                speakBtn.innerHTML = SPEAK_ICON;
                speakBtn.addEventListener('click', () => speech.toggle(msg.text, speakBtn));
                meta.append(time, speakBtn);
                stack.appendChild(meta);
            } else {
                stack.appendChild(time);
            }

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
        }

        function renderAll() {
            listEl.innerHTML = '';
            history.forEach((msg) => listEl.appendChild(buildRow(msg, false)));
            updateMode();
            scrollToBottom(false);
        }

        /** اقتراح لطيف (زر، لا انتقال تلقائي): كمّل بشاشة كاملة عند محادثة طويلة أو بطاقات كثيرة */
        function maybeNudge(msg) {
            if (pageMode || msg.role !== 'bot') return;
            const cards = (msg.blocks || []).filter((b) => b.type === 'products').reduce((n, b) => n + (b.items || []).length, 0);
            let nudged = false;
            try { nudged = sessionStorage.getItem('hc-nudged') === '1'; } catch (e) {}
            if (nudged || (history.length < 10 && cards < 3)) return;
            msg.blocks = [...(msg.blocks || []), { type: 'actions', nudge: true, items: [{ type: 'expand', labelAr: '⤢ كمّل بشاشة كاملة', labelEn: '⤢ Continue full screen' }] }];
            try { sessionStorage.setItem('hc-nudged', '1'); } catch (e) {}
        }

        function addMessage(role, text, extra = {}) {
            const msg = { role, text, t: Date.now(), ...extra };
            maybeNudge(msg);
            history.push(msg);
            saveHistory();
            updateMode();
            const row = buildRow(msg, true);
            listEl.appendChild(row);
            if (msg.role === 'bot' && !msg.error) typeIn(row);
            if (msg.role === 'bot' && msg.blocks && msg.blocks.some((b) => b.type !== 'actions')) {
                // رد فيه بطاقات: نُظهر بدايته (النص ثم البطاقات) بدل القفز لآخره
                requestAnimationFrame(() => scrollEl.scrollTo({ top: Math.max(0, row.getBoundingClientRect().top - scrollEl.getBoundingClientRect().top + scrollEl.scrollTop - 12), behavior: 'smooth' }));
            } else {
                scrollToBottom(true);
            }
            return row;
        }

        /** ✍️ الرد بينكتب كلمة كلمة (تأخير CSS لكل كلمة، الرد كله بثانية ونص كحد أقصى)، والبطاقات والأزرار بتطلع بعده */
        function typeIn(row) {
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const bubble = row.querySelector('.hc-bubble');
            if (!bubble) return;
            const walker = document.createTreeWalker(bubble, NodeFilter.SHOW_TEXT);
            const nodes = [];
            while (walker.nextNode()) nodes.push(walker.currentNode);
            const words = [];
            nodes.forEach((node) => {
                const frag = document.createDocumentFragment();
                node.textContent.split(/(\s+)/).forEach((part) => {
                    if (!part) return;
                    if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
                    const w = document.createElement('span');
                    w.className = 'hc-w';
                    w.textContent = part;   // الكلمة كاملة بنفس العنصر: الحروف العربية بتضل موصولة
                    frag.appendChild(w);
                    words.push(w);
                });
                node.parentNode.replaceChild(frag, node);
            });
            if (!words.length) return;
            const step = Math.max(14, Math.min(55, 1500 / words.length));
            words.forEach((w, i) => { w.style.animationDelay = Math.round(i * step) + 'ms'; });
            const total = Math.round(words.length * step);
            row.querySelectorAll('.hc-stack > .hc-blocks, .hc-stack > .hc-meta, .hc-stack > .hc-time').forEach((n) => {
                n.classList.add('hc-after-type');
                n.style.animationDelay = total + 'ms';
            });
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

        // ---------- البائع: بطاقات المنتجات والأزرار ----------
        // الذكاء الاصطناعي يقترح فقط: الإضافة والحذف والانتقال تتم بزر يضغطه الزبون
        const cartStore = () => (window.Alpine && Alpine.store('cart')) || null;
        const money = (v) => (window.formatPrice ? window.formatPrice(v) : String(v));
        const cur = () => tr('ل.ج', 'SYP');
        const pick = (obj, ar, en) => (isEn() ? (obj[en] || obj[ar]) : (obj[ar] || obj[en])) || '';
        const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };

        function renderBlocks(blocks) {
            const wrap = el('div', 'hc-blocks');
            blocks.forEach((block) => {
                if (block.type === 'products') (block.items || []).forEach((card) => wrap.appendChild(productCard(card)));
                else if (block.type === 'cart') wrap.appendChild(cartSummary(block));
                else if (block.type === 'order') wrap.appendChild(orderCard(block));
                else if (block.type === 'compare') wrap.appendChild(compareTable(block));
                else if (block.type === 'checkout') wrap.appendChild(checkoutCard(block));
                else if (block.type === 'actions') wrap.appendChild(actionsRow(block.items || [], wrap));
            });
            return wrap;
        }

        function productCard(card) {
            const box = el('div', 'hc-pcard');
            const variants = card.variants || [];
            const available = variants.filter((v) => v.status === 'available');
            let selected = (card.preselect && available.find((v) => v.id === card.preselect.variantId)) || available[0] || null;
            let qty = Math.max(1, Number(card.preselect?.qty || 1));

            const head = el('div', 'hc-pcard-head');
            if (card.image) { const img = el('img'); img.src = card.image; img.alt = ''; img.loading = 'lazy'; head.appendChild(img); }
            const titles = el('div');
            const name = el('a', 'hc-pcard-name', pick(card, 'nameAr', 'nameEn'));
            name.href = card.url || '#';
            titles.appendChild(name);
            if (card.offer) titles.appendChild(el('span', 'hc-badge-offer', tr('🔥 عرض ' + card.offer.maxPercent + '%', '🔥 ' + card.offer.maxPercent + '% off')));
            else if (variants.some((v) => v.priceSource === 'business')) titles.appendChild(el('span', 'hc-badge-trade', tr('💼 سعرك التجاري', '💼 Your trade price')));
            head.appendChild(titles);
            box.appendChild(head);

            const sizes = el('div', 'hc-sizes');
            const sizeButtons = variants.map((v) => {
                const b = el('button', 'hc-size');
                b.type = 'button';
                b.appendChild(el('span', '', pick(v, 'labelAr', 'labelEn')));
                if (v.status === 'available') {
                    b.appendChild(el('small', '', money(v.price) + ' ' + cur()));
                    if (Number(v.basePrice) > Number(v.price)) b.appendChild(el('s', '', money(v.basePrice)));
                } else {
                    b.disabled = true;
                    b.appendChild(el('small', '', v.status === 'out_of_stock' ? tr('نفد', 'Sold out') : tr('غير متوفر', 'Unavailable')));
                }
                b.addEventListener('click', () => { selected = v; qty = Math.min(qty, Number(v.stock) || 1); refresh(); });
                sizes.appendChild(b);
                return [v, b];
            });
            box.appendChild(sizes);

            const foot = el('div', 'hc-pcard-foot');
            const qtyBox = el('div', 'hc-qty');
            const minus = el('button', '', '−'); minus.type = 'button'; minus.setAttribute('aria-label', tr('إنقاص', 'Decrease'));
            const qtyText = el('span');
            const plus = el('button', '', '+'); plus.type = 'button'; plus.setAttribute('aria-label', tr('زيادة', 'Increase'));
            qtyBox.append(minus, qtyText, plus);
            const add = el('button', 'hc-add'); add.type = 'button';
            foot.append(qtyBox, add);
            box.appendChild(foot);

            minus.addEventListener('click', () => { qty = Math.max(1, qty - 1); refresh(); });
            plus.addEventListener('click', () => { qty = Math.min(Number(selected?.stock || 1), qty + 1); refresh(); });
            add.addEventListener('click', () => {
                const line = currentLine();
                if (!line) return;
                addLines([line]);
                add.classList.add('is-done');
                add.textContent = tr('✓ أُضيف للسلة', '✓ Added to cart');
                setTimeout(() => { add.classList.remove('is-done'); refresh(); }, 2200);
            });

            function currentLine() { return selected ? { card, variant: selected, qty } : null; }
            function refresh() {
                sizeButtons.forEach(([v, b]) => b.classList.toggle('is-selected', selected && v.id === selected.id));
                qtyText.textContent = String(qty);
                minus.disabled = qty <= 1;
                plus.disabled = !selected || qty >= Number(selected.stock || 1);
                add.disabled = !selected;
                if (!add.classList.contains('is-done')) {
                    add.textContent = selected
                        ? tr('🛒 أضف · ', '🛒 Add · ') + money(selected.price * qty) + ' ' + cur()
                        : tr('غير متوفر حالياً', 'Currently unavailable');
                }
            }
            box._line = currentLine;
            refresh();
            return box;
        }

        /** إضافة للسلة (بزر من الزبون) + رسالة تأكيد صغيرة مع الخطوات التالية */
        function addLines(lines) {
            const store = cartStore();
            if (!store || !lines.length) return;
            lines.forEach(({ card, variant, qty }) => store.add({
                variantId: variant.id,
                nameAr: card.nameAr, nameEn: card.nameEn,
                variantAr: variant.labelAr, variantEn: variant.labelEn,
                price: variant.price, basePrice: variant.basePrice,
                maxQty: variant.stock,
                image: variant.image || card.image,
            }, qty));

            const listAr = lines.map((l) => l.qty + ' × ' + l.card.nameAr + ' (' + l.variant.labelAr + ')').join('، ');
            const listEn = lines.map((l) => l.qty + ' × ' + (l.card.nameEn || l.card.nameAr) + ' (' + (l.variant.labelEn || l.variant.labelAr) + ')').join(', ');
            // مرة وحدة بالمحادثة: زر "شو بيمشي معه؟" (اقتراح بزر، مو تلقائي)
            const steps = nextSteps();
            let paired = false;
            try { paired = sessionStorage.getItem('hc-paired') === '1'; } catch (e) {}
            if (!paired && lines.length === 1) {
                const c = lines[0].card;
                steps.unshift({ type: 'ask', labelAr: '💡 شو بيمشي معه؟', labelEn: '💡 What goes well with it?', text: 'شو بيمشي مع ' + c.nameAr + '؟', textEn: 'What goes well with ' + (c.nameEn || c.nameAr) + '?' });
                try { sessionStorage.setItem('hc-paired', '1'); } catch (e) {}
            }
            addMessage('bot', tr('✅ أضفت للسلة: ' + listAr, '✅ Added to your cart: ' + listEn), {
                blocks: [{ type: 'actions', items: steps }],
            });
        }

        /** ✅ إتمام الطلب جوّا الشات: نفس نظام طلب السلة (submitOrder) بالأسعار والمخزون الحقيقية */
        function startChatCheckout() {
            addMessage('bot', tr('🧾 راجع طلبك، واختار العنوان وطريقة الدفع، وأكّد 👇', '🧾 Review your order, choose the address and payment, then confirm 👇'), { blocks: [{ type: 'checkout' }] });
        }

        function checkoutCard(block) {
            const box = el('div', 'hc-checkout');
            const store = cartStore();
            if (block.done) {
                box.classList.add('is-done');
                box.appendChild(el('p', 'hc-co-done', tr('✅ تم الطلب #' + block.orderId, '✅ Order #' + block.orderId + ' placed')));
                return box;
            }
            if (!store) return box;
            if (!store.user) {
                box.appendChild(el('p', 'hc-co-note', tr('لتكمّل الطلب لازم تسجّل دخول أول، وبترجع لهون والسلة متل ما هي.', 'Please log in to place the order; you will come back here with the same cart.')));
                box.appendChild(actionsRow([{ type: 'navigate', url: store.loginUrl + '?return=' + encodeURIComponent(location.pathname), labelAr: '🔑 سجّل دخول', labelEn: '🔑 Log in' }], box));
                return box;
            }
            if (!store.items.length) {
                box.appendChild(el('p', 'hc-co-note', tr('سلتك فاضية لسا 🍯', 'Your cart is empty for now 🍯')));
                box.appendChild(actionsRow([{ type: 'ask', labelAr: '🎯 ساعدني اختار', labelEn: '🎯 Help me choose', text: 'ساعدني اختار', textEn: 'Help me choose' }], box));
                return box;
            }

            // 1) ملخص الطلب
            box.appendChild(el('div', 'hc-co-title', tr('🧾 ملخص طلبك', '🧾 Your order')));
            const lines = el('ul', 'hc-co-lines');
            const totalRow = el('div', 'hc-co-total');
            box.append(lines, totalRow);
            let shownTotal = 0;
            function paintSummary() {
                lines.replaceChildren(...store.items.map((i) => {
                    const li = el('li');
                    li.append(
                        el('span', '', i.qty + ' × ' + (isEn() ? (i.nameEn || i.nameAr) : i.nameAr) + ' (' + (isEn() ? (i.variantEn || i.variantAr) : i.variantAr) + ')'),
                        el('b', '', money(i.price * i.qty)),
                    );
                    return li;
                }));
                const city = store.savedAddresses.find((a) => a.id === addressId)?.cityCode;
                if (city) {
                    const fee = el('li');
                    fee.append(el('span', '', tr('🚚 التوصيل', '🚚 Delivery')), el('b', '', store.feeText(city)));
                    lines.appendChild(fee);
                }
                shownTotal = totalNow();
                totalRow.replaceChildren(el('span', '', tr('المجموع', 'Total')), el('span', '', money(shownTotal) + ' ' + cur()));
            }
            // المنتجات + رسوم التوصيل إلى العنوان المختار
            function totalNow() {
                return store.total + (store.feeTo(store.savedAddresses.find((a) => a.id === addressId)?.cityCode) || 0);
            }

            // 2) عنوان التوصيل: العناوين المحفوظة (الجديد من فورم السلة لأنه فيه خريطة وGPS)
            box.appendChild(el('div', 'hc-co-title', tr('📍 عنوان التوصيل', '📍 Delivery address')));
            const addrs = store.savedAddresses;
            let addressId = (addrs.find((a) => a.id === store.customer.addressId) || addrs.find((a) => a.isDefault) || addrs[0] || {}).id ?? null;
            paintSummary();
            const addrBox = el('div', 'hc-co-opts');
            box.appendChild(addrBox);
            const addrButtons = addrs.map((a) => {
                const b = el('button', 'hc-co-opt');
                b.type = 'button';
                b.append(el('b', '', (a.isDefault ? '🏡 ' : '📍 ') + a.label), el('small', '', [isEn() ? a.cityEn : a.cityAr, a.area, a.street].filter(Boolean).join(' — ')));
                b.addEventListener('click', () => { addressId = a.id; paintSummary(); disarm(); });
                addrBox.appendChild(b);
                return [a, b];
            });
            const newAddress = el('button', 'hc-co-link', addrs.length
                ? tr('➕ عنوان جديد (من السلة)', '➕ New address (in the cart)')
                : tr('➕ أضف عنوان التوصيل (من السلة)', '➕ Add your delivery address (in the cart)'));
            newAddress.type = 'button';
            newAddress.addEventListener('click', () => { setOpen(false); store.open(); store.customer.addressId = 'new'; store.startCheckout(); });
            addrBox.appendChild(newAddress);

            // 3) طريقة الدفع
            box.appendChild(el('div', 'hc-co-title', tr('💳 طريقة الدفع', '💳 Payment')));
            let payment = store.customer.payment || 'cash_on_delivery';
            const payBox = el('div', 'hc-co-opts is-row');
            box.appendChild(payBox);
            const payButtons = [['cash_on_delivery', '💵 الدفع عند الاستلام', '💵 Cash on delivery'], ['sham_cash', '📱 شام كاش', '📱 Sham Cash']].map(([value, ar, en]) => {
                const b = el('button', 'hc-co-opt', tr(ar, en));
                b.type = 'button';
                b.addEventListener('click', () => { payment = value; disarm(); });
                payBox.appendChild(b);
                return [value, b];
            });

            // 4) التأكيد بكبستين (الأولى بتجهّز 4 ثواني)
            const errors = el('div', 'hc-co-errors');
            const confirm = el('button', 'hc-co-confirm');
            confirm.type = 'button';
            const openCart = el('button', 'hc-co-link', tr('🛒 أو كمّل من السلة', '🛒 Or continue in the cart'));
            openCart.type = 'button';
            openCart.addEventListener('click', () => { setOpen(false); store.open(); store.startCheckout(); });
            box.append(errors, confirm, openCart);

            let armedNow = false;
            let timer = null;
            function disarm() { armedNow = false; clearTimeout(timer); paint(); }
            function paint() {
                addrButtons.forEach(([a, b]) => b.classList.toggle('is-selected', a.id === addressId));
                payButtons.forEach(([v, b]) => b.classList.toggle('is-selected', v === payment));
                confirm.disabled = !addressId || store.submitting;
                confirm.classList.toggle('is-armed', armedNow);
                confirm.textContent = store.submitting ? tr('جارٍ إرسال الطلب…', 'Placing your order…')
                    : !addressId ? tr('أضف عنوان التوصيل أول', 'Add a delivery address first')
                    : armedNow ? tr('اكبس مرة تانية للتأكيد', 'Tap again to confirm')
                    : tr('✅ أكّد الطلب · ', '✅ Place order · ') + money(shownTotal) + ' ' + cur();
            }

            confirm.addEventListener('click', async () => {
                if (store.submitting || !addressId) return;
                // السلة تغيّرت من بعد ما انعرضت البطاقة: منحدّث الملخص ومنطلب تأكيد من جديد
                if (!store.items.length || totalNow() !== shownTotal) {
                    paintSummary();
                    errors.textContent = tr('السلة تغيّرت، راجع الملخص وأكّد من جديد.', 'Your cart changed. Check the summary and confirm again.');
                    disarm();
                    return;
                }
                if (!armedNow) {
                    armedNow = true;
                    clearTimeout(timer);
                    timer = setTimeout(() => { armedNow = false; paint(); }, 4000);
                    paint();
                    return;
                }
                clearTimeout(timer);
                armedNow = false;
                errors.textContent = '';
                const before = store.lastOrder;
                store.customer.addressId = addressId;
                store.customer.payment = payment;
                const sending = store.submitOrder();
                paint();
                await sending;
                const order = store.lastOrder;
                if (order && order !== before) {
                    Object.assign(block, { done: true, orderId: order.id });
                    saveHistory();
                    box.classList.add('is-done');
                    box.replaceChildren(el('p', 'hc-co-done', tr('✅ تم الطلب #' + order.id, '✅ Order #' + order.id + ' placed')));
                    addMessage('bot', tr(
                        '🎉 تم طلبك #' + order.id + ' بنجاح! المجموع ' + money(order.total_price) + ' ' + cur() + '.\nالمتجر رح يراجعه ويتواصل معك لتأكيد التوصيل والدفع.',
                        '🎉 Your order #' + order.id + ' is placed! Total ' + money(order.total_price) + ' ' + cur() + '.\nThe store will review it and contact you to confirm delivery and payment.'
                    ), { blocks: [{ type: 'actions', items: [
                        order.pay_url ? { type: 'link', url: order.pay_url, labelAr: '📱 ادفع بشام كاش', labelEn: '📱 Pay with Sham Cash' } : null,
                        order.whatsapp_url ? { type: 'link', url: order.whatsapp_url, labelAr: '💬 ابعت الملخص واتساب', labelEn: '💬 Send summary on WhatsApp' } : null,
                        order.track_url ? { type: 'link', url: order.track_url, labelAr: '🔔 نبّهني بطلبي', labelEn: '🔔 Notify me' } : null,
                        { type: 'ask', labelAr: '📦 تابع طلبي', labelEn: '📦 Track my order', text: 'وين طلبي؟', textEn: 'Where is my order?' },
                    ].filter(Boolean) }] });
                    return;
                }
                errors.textContent = (store.errors || []).join('\n') || tr('تعذّر إرسال الطلب. جرّب مرة تانية.', 'Could not place the order. Please try again.');
                paintSummary();
                paint();
            });

            paint();
            return box;
        }

        /** "خليهن 3" من الشات: السيرفر بيحسب الكمية (ضمن المخزون) والمتصفح بيطبقها على السلة */
        function applyCartSet(block) {
            const store = cartStore();
            const item = store?.items.find((i) => Number(i.variantId) === Number(block.variantId));
            if (!item) return;
            const qty = Math.max(0, Math.min(Number(block.qty) || 0, Number(item.maxQty || Infinity)));
            if (qty === 0) { store.remove(item.variantId); return; }
            item.qty = qty;
            store.save();
        }

        function nextSteps() {
            return [
                { type: 'ask', labelAr: '➕ بدي شي تاني', labelEn: '➕ Something else', text: 'شو بتنصحني كمان؟', textEn: 'What else do you recommend?' },
                { type: 'open_cart', labelAr: '🛒 شوف السلة', labelEn: '🛒 View cart' },
                { type: 'checkout', labelAr: '✅ أكمل الطلب', labelEn: '✅ Checkout' },
            ];
        }

        function cartSummary(block) {
            const box = el('div', 'hc-cartsum');
            const ul = el('ul');
            (block.lines || []).forEach((l) => {
                const li = el('li');
                li.append(el('span', '', l.qty + ' × ' + pick(l, 'nameAr', 'nameEn') + ' (' + pick(l, 'sizeAr', 'sizeEn') + ')'), el('b', '', money(l.lineTotal)));
                ul.appendChild(li);
            });
            box.appendChild(ul);
            const total = el('div', 'hc-cart-total');
            total.append(el('span', '', tr('المجموع', 'Total')), el('span', '', money(block.total) + ' ' + cur()));
            box.appendChild(total);
            if (Number(block.savings) > 0) box.appendChild(el('div', 'hc-cart-save', tr('🎉 وفّرت ', '🎉 You save ') + money(block.savings) + ' ' + cur()));
            return box;
        }

        /** جدول المقارنة: عمود لكل منتج، وصف لكل صفة (الطعم، اللون، المنشأ، الفوائد، السعر) */
        function compareTable(block) {
            const items = block.items || [];
            const box = el('div', 'hc-compare');
            const table = el('table');
            const head = el('thead');
            const hr = el('tr');
            hr.appendChild(el('th'));
            items.forEach((it) => {
                const th = el('th');
                if (it.image) { const img = el('img'); img.src = it.image; img.alt = ''; img.loading = 'lazy'; th.appendChild(img); }
                th.appendChild(el('span', '', pick(it, 'nameAr', 'nameEn')));
                hr.appendChild(th);
            });
            head.appendChild(hr);
            table.appendChild(head);

            const keys = [];
            items.forEach((it) => (it.rows || []).forEach((r) => { if (!keys.find((k) => k.key === r.key)) keys.push(r); }));
            const body = el('tbody');
            keys.forEach((k) => {
                const tr = el('tr');
                tr.appendChild(el('th', '', pick(k, 'labelAr', 'labelEn')));
                items.forEach((it) => {
                    const row = (it.rows || []).find((r) => r.key === k.key);
                    tr.appendChild(el('td', '', row ? pick(row, 'valueAr', 'valueEn') : '—'));
                });
                body.appendChild(tr);
            });
            table.appendChild(body);
            box.appendChild(table);
            return box;
        }

        function orderCard(o) {
            const box = el('div', 'hc-order');
            const head = el('div', 'hc-order-head');
            const title = el('b', '', tr('طلب #', 'Order #') + o.id);
            const pill = el('span', 'hc-order-pill', pick(o, 'statusAr', 'statusEn'));
            if (o.status === 'delivered') pill.classList.add('is-done');
            if (o.cancelled) pill.classList.add('is-cancelled');
            head.append(title, pill);
            box.appendChild(head);
            const items = pick(o, 'itemsAr', 'itemsEn');
            if (items) box.appendChild(el('div', 'hc-order-items', items));

            if (!o.cancelled) {
                const steps = el('ol', 'hc-steps');
                (o.steps || []).forEach((st) => {
                    const li = el('li', 'hc-step' + (st.done ? ' is-done' : '') + (st.current ? ' is-current' : ''));
                    li.append(el('i', '', st.done && !st.current ? '✓' : ''), el('span', '', pick(st, 'ar', 'en')));
                    if (st.at) {
                        const t = el('time');
                        try { t.textContent = new Date(st.at).toLocaleString(isEn() ? 'en' : 'ar', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) {}
                        li.appendChild(t);
                    }
                    steps.appendChild(li);
                });
                box.appendChild(steps);
            }

            const total = el('div', 'hc-order-total');
            total.append(el('span', '', tr('المجموع · ', 'Total · ') + o.totalItems + tr(' قطعة', ' items')), el('span', '', money(o.totalPrice) + ' ' + cur()));
            box.appendChild(total);
            return box;
        }

        function actionsRow(items, blocksWrap) {
            const row = el('div', 'hc-acts');
            items.forEach((action) => {
                if (action.type === 'expand' && pageMode) return;
                const b = el('button', 'hc-act', pick(action, 'labelAr', 'labelEn'));
                if (action.type === 'expand') b.classList.add('is-primary');
                b.type = 'button';
                if (action.type === 'checkout' || action.type === 'add_all') b.classList.add('is-primary');
                if (['remove_from_cart', 'clear_cart', 'cancel_order'].includes(action.type)) b.classList.add('is-danger');
                if (action.type === 'navigate' || action.type === 'link') b.classList.add('is-nav');
                // زر نُفّذ سابقاً (إلغاء/حذف) يبقى معطّلاً حتى بعد التنقل بين الصفحات
                if (action.done) { b.disabled = true; b.textContent = pick(action, 'doneAr', 'doneEn') || b.textContent; }
                b.addEventListener('click', () => runAction(action, b, blocksWrap));
                row.appendChild(b);
            });
            return row;
        }

        /** حفظ أن الزر استُخدم (الكائن نفسه داخل المحادثة المحفوظة) */
        function markDone(action, doneAr, doneEn) {
            Object.assign(action, { done: true, doneAr, doneEn });
            saveHistory();
        }

        /** زر بتأكيد: الضغطة الأولى تجهّز ("اضغط مرة ثانية")، والثانية تنفّذ */
        function armed(button) {
            if (button.classList.contains('is-armed')) return true;
            button.classList.add('is-armed');
            button.dataset.label = button.textContent;
            button.textContent = tr('اضغط مرة ثانية للتأكيد', 'Tap again to confirm');
            setTimeout(() => { if (button.isConnected && button.classList.contains('is-armed')) { button.classList.remove('is-armed'); button.textContent = button.dataset.label; } }, 4000);
            return false;
        }

        function runAction(action, button, blocksWrap) {
            const store = cartStore();
            switch (action.type) {
                case 'expand':
                    expand();
                    break;
                case 'navigate':
                    // المحادثة تبقى مفتوحة في الصفحة الجديدة
                    try { sessionStorage.setItem(OPEN_KEY, '1'); } catch (e) {}
                    if (action.url) window.location.href = action.url;
                    break;
                case 'link':
                    if (action.url) window.open(action.url, '_blank', 'noopener');
                    break;
                case 'cancel_order': {
                    if (!armed(button)) return;
                    button.disabled = true;
                    button.classList.remove('is-armed');
                    button.textContent = tr('جارٍ الإلغاء…', 'Cancelling…');
                    fetch(action.url, { method: 'POST', headers: { 'Accept': 'application/json', 'X-CSRF-TOKEN': csrfToken } })
                        .then((r) => r.json().catch(() => ({})).then((data) => ({ ok: r.ok, data })))
                        .then(({ ok, data }) => {
                            button.textContent = ok ? tr('✓ أُلغي الطلب', '✓ Order cancelled') : tr('تعذّر الإلغاء', 'Could not cancel');
                            markDone(action, '✓ أُلغي الطلب', '✓ Order cancelled');
                            addMessage('bot', data.message || (ok ? tr('تم إلغاء الطلب.', 'The order was cancelled.') : tr('تعذّر إلغاء الطلب. حاول من صفحة طلباتي.', 'Could not cancel the order. Try from My orders.')), {
                                error: !ok,
                                blocks: [{ type: 'actions', items: [{ type: 'navigate', url: action.url.replace(/\/\d+\/cancel$/, '') + '#order-' + action.orderId, labelAr: '📦 طلباتي', labelEn: '📦 My orders' }] }],
                            });
                        })
                        .catch(() => { button.textContent = tr('تعذّر الإلغاء', 'Could not cancel'); });
                    break;
                }
                case 'ask':
                    submitQuestion(isEn() && action.textEn ? action.textEn : (action.text || action.labelAr), action.pick ? { pick: action.pick } : {});
                    break;
                case 'open_cart':
                    if (store) { setOpen(false); store.open(); }
                    break;
                case 'checkout':
                    // إتمام الطلب جوّا الشات (وبالبطاقة زر "أو كمّل من السلة" للي بدو ياها)
                    startChatCheckout();
                    break;
                case 'add_all': {
                    const lines = [...blocksWrap.querySelectorAll('.hc-pcard')].map((c) => c._line && c._line()).filter(Boolean);
                    addLines(lines);
                    break;
                }
                case 'clear_cart': {
                    if (!armed(button)) return;
                    store?.clear();
                    button.disabled = true;
                    button.classList.remove('is-armed');
                    button.textContent = tr('✓ فضيت السلة', '✓ Cart emptied');
                    markDone(action, '✓ فضيت السلة', '✓ Cart emptied');
                    addMessage('bot', tr('🗑️ صارت سلتك فاضية. بتحب ساعدك تختار شي جديد؟', '🗑️ Your cart is empty now. Shall I help you choose something new?'),
                        { blocks: [{ type: 'actions', items: [{ type: 'ask', labelAr: '🎯 ساعدني اختار', labelEn: '🎯 Help me choose', text: 'ساعدني اختار', textEn: 'Help me choose' }] }] });
                    break;
                }
                case 'remove_from_cart': {
                    if (!armed(button)) return;
                    const item = store?.items.find((i) => i.variantId === action.variantId);
                    store?.remove(action.variantId);
                    button.disabled = true;
                    button.classList.remove('is-armed');
                    button.textContent = tr('✓ تم الحذف', '✓ Removed');
                    markDone(action, '✓ تم الحذف', '✓ Removed');
                    addMessage('bot', item
                        ? tr('🗑️ حذفت ' + item.nameAr + ' (' + item.variantAr + ') من السلة.', '🗑️ Removed ' + (item.nameEn || item.nameAr) + ' (' + (item.variantEn || item.variantAr) + ') from your cart.')
                        : tr('هالمنتج مو موجود بالسلة.', 'That item is not in your cart.'),
                        { blocks: [{ type: 'actions', items: [{ type: 'open_cart', labelAr: '🛒 شوف السلة', labelEn: '🛒 View cart' }] }] });
                    break;
                }
            }
        }

        // ---------- فتح وإغلاق ----------
        // تحميل الصفحة الكاملة مسبقاً عند فتح النافذة (التوسيع يصبح أسرع)
        let prefetched = false;
        function prefetchAssistant() {
            if (prefetched || pageMode || !assistantUrl) return;
            prefetched = true;
            const link = document.createElement('link');
            link.rel = 'prefetch';
            link.href = assistantUrl;
            document.head.appendChild(link);
        }

        function setOpen(open) {
            if (!open) speech?.stop();
            if (pageMode) { scrollToBottom(false); return; }
            if (open) prefetchAssistant();
            document.documentElement.classList.remove('hc-boot-open');
            root.classList.toggle('is-open', open);
            windowEl.setAttribute('aria-hidden', open ? 'false' : 'true');
            toggleBtn?.setAttribute('aria-expanded', open ? 'true' : 'false');
            toggleBtn?.setAttribute('aria-label', open ? tr('إغلاق مساعد المتجر', 'Close store assistant') : tr('فتح مساعد المتجر', 'Open store assistant'));
            try { sessionStorage.setItem(OPEN_KEY, open ? '1' : '0'); } catch (e) {}
            if (open) {
                scrollToBottom(false);
                setTimeout(() => input.focus({ preventScroll: true }), 250);
            }
        }

        function resetChat() {
            speech?.stop();
            try { sessionStorage.removeItem('hc-nudged'); sessionStorage.removeItem('hc-paired'); sessionStorage.removeItem('hc-hint-state'); } catch (e) {}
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
        async function submitQuestion(message, extra = {}) {
            // سؤال بالمايك → الرد بينقرأ لحاله
            const speakReply = autoSpeak;
            autoSpeak = false;
            const text = (message || '').trim();
            if (!text || busy) return;
            speech?.stop();
            markHintDone();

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
                    body: JSON.stringify({
                        message: text,
                        // سياق المحادثة (بدون الرسالة الحالية) والسلة: الخادم يعيد تسعيرها من القاعدة
                        history: history.slice(0, -1).filter((m) => !m.error).slice(-8).map((m) => ({ role: m.role, text: m.text.slice(0, 1500) })),
                        cart: (cartStore()?.items || []).map((i) => ({ variantId: Number(i.variantId), qty: Number(i.qty) })).filter((i) => i.variantId && i.qty > 0).slice(0, 50),
                        page: location.pathname,
                        pick: extra.pick,   // 🎯 ساعدني اختار (من الأزرار فقط)
                    }),
                });

                let data = {};
                try { data = await response.json(); } catch (e) { data = {}; }
                hideTyping();

                if (data.reply) {
                    (data.blocks || []).filter((b) => b.type === 'cart_set').forEach(applyCartSet);
                    const row = addMessage('bot', data.reply, Array.isArray(data.blocks) && data.blocks.length ? { blocks: data.blocks } : {});
                    if (speakReply && speech) speech.speak(data.reply, row.querySelector('.hc-speak'), true);
                    else speech?.prefetch(data.reply);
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

        // ---------- التوسيع والتصغير بين النافذة والصفحة الكاملة ----------
        // المحادثة تتحرك بين مكان النافذة وملء الشاشة ومكانها في الصفحة، .
        // ننتقل للصفحة الأخرى فقط بعد انتهاء الحركة، والصفحة الجديدة تبدأ من نفس الإطار بالضبط.
        const EASE = 'cubic-bezier(.22, 1, .36, 1)';
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const store = (k, v) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} };
        const rectOf = (node) => { const r = node.getBoundingClientRect(); return { top: r.top, left: r.left, width: r.width, height: r.height }; };
        const isPhone = () => window.innerWidth < 768;
        const SLOT_KEY = 'hc-slot';   // مكان المحادثة الفعلي في الصفحة الكاملة لكل مقاس شاشة (يُحفظ عند زيارتها)
        const viewport = () => ({ W: document.documentElement.clientWidth, H: window.innerHeight });

        /**
         * مكان المحادثة في صفحة /assistant: هدف حركة التوسيع (العمود الأوسط، لا ملء الشاشة).
         * المقاس المحفوظ من زيارة سابقة إن وُجد، وإلا الحساب من قواعد تصميم الصفحة نفسها
         * (أعمدة 270 | المحادثة | 300 بفراغ 18، الصفحة تُمرَّر بحيث يبدأ القسم على بعد 84 من الأعلى).
         */
        function slotRect() {
            const { W, H } = viewport();
            try {
                const saved = JSON.parse(localStorage.getItem(SLOT_KEY) || 'null');
                if (saved && saved.W === W && saved.H === H && saved.r) return saved.r;
            } catch (e) {}
            const rtl = (document.documentElement.getAttribute('dir') || 'rtl') === 'rtl';
            const pad = W >= 640 ? 20 : 12;
            const outer = Math.min(1440, W);
            const x0 = (W - outer) / 2 + pad;
            const content = outer - 2 * pad;
            if (W >= 1280) {
                return { top: 84, left: x0 + (rtl ? 318 : 288), width: content - 606, height: Math.min(920, Math.max(540, H - 118)) };
            }
            const top = 84 + 45 + 8;   // شريط الاقتراحات فوق المحادثة
            const height = W >= 768 ? Math.max(480, H - 168) : Math.max(430, H - 238);
            if (W >= 1024) return { top, left: x0 + (rtl ? 318 : 0), width: content - 318, height };
            return { top, left: x0, width: content, height };
        }

        function rememberSlot() {
            if (!pageMode) return;
            try { localStorage.setItem(SLOT_KEY, JSON.stringify({ ...viewport(), r: rectOf(root) })); } catch (e) {}
        }
        // مكان النافذة العائمة (نفس قيم CSS: يسار 24، فوق الزر بـ 14، عرض 392، ارتفاع min(610, 100vh-190) وأقل شيء 380)
        const floatRect = () => {
            if (isPhone()) return { top: 10, left: 10, width: window.innerWidth - 20, height: window.innerHeight - 20 };
            const h = Math.max(380, Math.min(610, window.innerHeight - 190));
            return { top: window.innerHeight - 162 - h, left: 24, width: 392, height: h };
        };

        function pinWindow(rect) {
            Object.assign(windowEl.style, {
                position: 'fixed', top: rect.top + 'px', left: rect.left + 'px', width: rect.width + 'px', height: rect.height + 'px',
                right: 'auto', bottom: 'auto', margin: '0', transform: 'none', transition: 'none', opacity: '1', visibility: 'visible', pointerEvents: 'auto',
            });
        }

        function unpinWindow() {
            ['position', 'top', 'left', 'width', 'height', 'right', 'bottom', 'margin', 'transform', 'transition', 'opacity', 'visibility', 'pointerEvents', 'borderRadius']
                .forEach((k) => { windowEl.style[k] = ''; });
            root.style.zIndex = '';
            root.classList.remove('is-morphing');
        }

        function morph(from, to, radiusFrom, radiusTo, duration) {
            root.classList.add('is-morphing');
            root.style.zIndex = '100000';
            pinWindow(from);
            const frame = (r, radius) => ({ top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: radius });
            return windowEl.animate([frame(from, radiusFrom), frame(to, radiusTo)], { duration, easing: EASE, fill: 'forwards' });
        }


        function makeBlur(opacity) {
            const layer = el('div', 'hc-blur');
            layer.style.opacity = String(opacity);
            document.body.appendChild(layer);
            return layer;
        }

        function expand() {
            if (pageMode || !assistantUrl || root.classList.contains('is-morphing')) return;
            store(RETURN_KEY, location.pathname + location.search + location.hash);
            store(OPEN_KEY, '1');
            store(VT_KEY, 'expand');
            if (reduceMotion) { location.href = assistantUrl; return; }
            // النافذة تكبر مباشرة إلى مكان المحادثة في الصفحة الكاملة، والصفحة الحالية تذوب خلفها
            const target = slotRect();
            store('hc-rect', JSON.stringify(target));
            makeBlur(0).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out', fill: 'forwards' });
            const anim = morph(rectOf(windowEl), target, isPhone() ? '22px' : '26px', isPhone() ? '22px' : '30px', 520);
            anim.finished.then(() => { location.href = assistantUrl; }, () => { location.href = assistantUrl; });
        }

        function shrink() {
            if (!pageMode || root.classList.contains('is-morphing')) return;
            let back = '/';
            try { back = sessionStorage.getItem(RETURN_KEY) || '/'; } catch (e) {}
            if (!back.startsWith('/') || back.startsWith('//') || back.startsWith('/assistant')) back = '/';
            store(OPEN_KEY, '1');                     // الصفحة السابقة تفتح على نفس المحادثة
            store(VT_KEY, 'shrink');
            if (reduceMotion) { location.href = back; return; }
            makeBlur(0).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out', fill: 'forwards' });
            const anim = morph(rectOf(windowEl), floatRect(), isPhone() ? '22px' : '30px', isPhone() ? '22px' : '26px', 460);
            anim.finished.then(() => { location.href = back; }, () => { location.href = back; });
        }

        /** الوصول بعد توسيع/تصغير: نكمل الحركة من نفس الإطار الذي توقفت عنده الصفحة السابقة */
        function arrive() {
            const html = document.documentElement;
            const toPage = html.classList.contains('hc-arrive-page');
            const toWindow = html.classList.contains('hc-arrive-window');
            if (!toPage && !toWindow) return;
            store(VT_KEY, null);

            // نبدأ مضبّبين (مثل آخر إطار في الصفحة السابقة) ثم تصفى الصفحة حول المحادثة
            const blur = makeBlur(1);
            const clearBlur = (delay) => blur.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, delay, easing: 'ease-out', fill: 'forwards' })
                .finished.then(() => blur.remove(), () => blur.remove());


            if (toPage && pageMode) {
                const from = rectOf(windowEl);            // نفس مكان آخر إطار في الصفحة السابقة (من head-assets)
                store('hc-rect', null);
                pinWindow(from);
                html.classList.remove('hc-arrive-page');
                root.classList.add('is-morphing');
                root.style.zIndex = '100000';
                const to = rectOf(root);                 // مكانها الفعلي في الصفحة
                const off = Math.abs(from.top - to.top) + Math.abs(from.left - to.left) + Math.abs(from.width - to.width) + Math.abs(from.height - to.height);
                const anim = morph(from, to, '30px', isPhone() ? '22px' : '30px', off < 24 ? 220 : 420);
                clearBlur(60);
                anim.finished.then(() => { anim.cancel(); unpinWindow(); scrollToBottom(false); rememberSlot(); }, unpinWindow);
            } else {
                // الزر العائم يظهر بهدوء بعد الوصول (لم يكن موجوداً في الصفحة الكاملة)
                root.classList.add('is-morphing');
                html.classList.remove('hc-arrive-page', 'hc-arrive-window');
                clearBlur(80);
                setTimeout(() => root.classList.remove('is-morphing'), 260);
            }
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrive, { once: true }); else arrive();

        // ---------- الإدخال الصوتي (Web Speech API: مجاني ومن المتصفح نفسه) ----------
        (function setupVoice() {
            const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!micBtn) return;
            if (!SR || !window.isSecureContext) {
                micBtn.classList.add('is-unsupported');
                micBtn.addEventListener('click', () => addMessage('bot', !window.isSecureContext
                    ? tr('🎙️ الصوت بيشتغل بس على رابط آمن (https أو 127.0.0.1). افتح الموقع من رابط آمن وجرّب، أو اكتب سؤالك.', '🎙️ Voice only works on a secure link (https or 127.0.0.1). Open the site from a secure link, or type your question.')
                    : tr('🎙️ متصفحك ما بيدعم الإدخال الصوتي. جرّب كروم أو إيدج، أو اكتب سؤالك.', "🎙️ Your browser doesn't support voice input. Try Chrome or Edge, or type your question."), { error: true }));
                return;
            }
            let rec = null;
            let listening = false;
            let heard = false;
            let langs = [];

            const stopUi = () => { listening = false; micBtn.classList.remove('is-listening'); input.placeholder = tr('اكتب سؤالك هنا...', 'Type your question...'); };

            function start(lang) {
                // كل أحداث المُستمع مربوطة فيه: إذا بدّلنا اللهجة، نهاية القديم ما بتسكّر الجديد
                const r = new SR();
                rec = r;
                r.lang = lang;
                r.interimResults = true;
                r.continuous = false;
                r.maxAlternatives = 1;
                r.onresult = (e) => {
                    if (rec !== r) return;
                    let text = '';
                    for (let i = 0; i < e.results.length; i++) text += e.results[i][0].transcript;
                    input.value = text;
                    heard = text.trim() !== '';
                    syncSend();
                };
                r.onerror = (e) => {
                    if (rec !== r) return;
                    if (e.error === 'language-not-supported' && langs.length) { start(langs.shift()); return; }
                    stopUi();
                    console.warn('[مساعد إسراء] voice error:', e.error, e.message || '');
                    if (e.error === 'aborted') return;
                    // رسالة واضحة لكل سبب، حتى يعرف الزبون شو يعمل بدل "ما اشتغل"
                    const reasons = {
                        'not-allowed': ['ما في إذن للمايكروفون 🎙️ اكبس على القفل جنب رابط الموقع واسمح بالمايكروفون، أو اكتب سؤالك.', 'Microphone access is blocked 🎙️ Click the lock next to the address bar and allow the microphone, or type your question.'],
                        'service-not-allowed': ['المتصفح مانع خدمة الصوت. جرّب كروم أو إيدج، أو اكتب سؤالك.', 'The browser blocks the speech service. Try Chrome or Edge, or type your question.'],
                        'no-speech': ['ما سمعت شي 🎙️ اكبس المايك، استنى لما يصير أحمر، واحكي قريب منه.', "I didn't hear anything 🎙️ Tap the mic, wait until it turns red, then speak close to it."],
                        'audio-capture': ['ما لقيت مايكروفون شغّال. تأكد إنه موصول ومسموح بإعدادات الجهاز، أو اكتب سؤالك.', "I couldn't find a working microphone. Check it's connected and allowed in your device settings, or type your question."],
                        'network': ['التعرّف على الصوت بيحتاج إنترنت (خدمة Google بكروم). إذا عم تستعمل VPN أو متصفح Brave جرّب بدونه أو بكروم، أو اكتب سؤالك.', "Voice recognition needs internet (Google's service in Chrome). If you use a VPN or Brave, try without it or in Chrome, or type your question."],
                    };
                    const reason = reasons[e.error];
                    addMessage('bot', reason ? tr(reason[0], reason[1]) : tr(`ما قدرت اسمعك منيح (${e.error}). جرّب مرة تانية أو اكتب سؤالك.`, `I couldn't hear you well (${e.error}). Try again or type your question.`), { error: true });
                };
                r.onend = () => {
                    if (rec !== r || !listening) return;
                    stopUi();
                    if (heard && input.value.trim()) { autoSpeak = true; submitQuestion(input.value); }   // سأل بصوته → الرد بينقرأ بصوت
                    // بعض المتصفحات بتسكّر بدون خطأ إذا ما سمعت شي
                    else addMessage('bot', tr('ما سمعت شي 🎙️ اكبس المايك، استنى لما يصير أحمر، واحكي قريب منه.', "I didn't hear anything 🎙️ Tap the mic, wait until it turns red, then speak close to it."), { error: true });
                };
                try { r.start(); listening = true; micBtn.classList.add('is-listening'); input.placeholder = tr('🎙️ عم اسمعك… احكي', '🎙️ Listening… speak now'); } catch (e) { stopUi(); }
            }

            micBtn.addEventListener('click', () => {
                if (listening) { rec && rec.stop(); return; }
                if (busy) return;
                speech?.stop();   // حتى ما يسمع المايك صوت المساعد نفسه
                heard = false;
                input.value = '';
                // اللهجة الشامية أولاً، ثم الفصحى إن لم يدعمها المتصفح
                langs = isEn() ? [] : ['ar-SA'];
                start(isEn() ? 'en-US' : 'ar-JO');
            });
        })();

        // ---------- التلميح الذكي بصفحات المنتجات ----------
        // منتج مفتوح 8 ثواني → سؤال ذكي عنه (فوائده، قارنه بغيره، لمين بيناسب، أطيب طريقة)؛ وإلا بعد 20 ثانية تلميح عام.
        // القواعد: كل منتج مرة وحدة، والتلميح العام مرة وحدة، ودقيقة على الأقل بين تلميحين، و3 بالجلسة كحد أقصى.
        // يتوقف بالجلسة بعد إغلاقه بـ ✕ مرتين، أو عند استخدامه، أو عند الحديث مع المساعد. لا يظهر والمحادثة مفتوحة.
        const HINT_KEY = 'hc-hint-state';
        function hintState() {
            try { return Object.assign({ count: 0, lastAt: 0, dismiss: 0, products: [], general: false, done: false }, JSON.parse(sessionStorage.getItem(HINT_KEY) || '{}')); }
            catch (e) { return { done: true }; }
        }
        function saveHintState(st) { try { sessionStorage.setItem(HINT_KEY, JSON.stringify(st)); } catch (e) {} }
        function markHintDone() {
            const st = hintState();
            if (!st.done) { st.done = true; saveHintState(st); }
            document.querySelector('.hc-hint')?.remove();
        }

        (function setupHint() {
            if (pageMode || !toggleBtn || !/\/(honey-types|bee-products)\/?$/.test(location.pathname)) return;
            if (hintState().done) return;
            const GAP = 60000, MAX = 3, MAX_DISMISS = 2;

            let current = null, productTimer = null, hideTimer = null;
            const nameOf = (card) => (card?.querySelector('h3')?.innerText || '').trim();
            const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

            /** null = مسموح الآن؛ رقم = بعد كم ميلي ثانية؛ 'later' = لاحقاً (المحادثة مفتوحة...)؛ 'stop' = لا */
            function blocked(name) {
                const st = hintState();
                if (st.done || st.count >= MAX || st.dismiss >= MAX_DISMISS) return 'stop';
                if (name ? st.products.includes(name) : st.general) return 'stop';
                if (root.classList.contains('is-open') || busy || document.visibilityState !== 'visible' || document.querySelector('.hc-hint')) return 'later';
                const wait = st.lastAt + GAP - Date.now();
                return wait > 0 ? wait : null;
            }

            function watch(card) {
                current = card;
                clearTimeout(productTimer);
                productTimer = setTimeout(function attempt() {
                    if (current !== card) return;
                    const b = blocked(nameOf(card));
                    if (b === null) show(card);
                    else if (typeof b === 'number') productTimer = setTimeout(attempt, b + 200);   // بعد انتهاء الدقيقة إن بقي مفتوحاً
                    else if (b === 'later') productTimer = setTimeout(attempt, 3000);
                }, 8000);
            }
            function unwatch(card) { if (current === card) { current = null; clearTimeout(productTimer); } }

            // البطاقة المفتوحة: "اقرأ المزيد" بأنواع العسل، و"الفوائد والاستخدام" بمنتجات الخلية
            document.querySelectorAll('.honey-card, .hive-card').forEach((card) => new MutationObserver(() => {
                card.classList.contains('is-open') ? watch(card) : unwatch(card);
            }).observe(card, { attributes: true, attributeFilter: ['class'] }));
            // التلميح العام (إذا ما في منتج مفتوح بهاللحظة)
            setTimeout(() => { if (!current && blocked(null) === null) show(null); }, 20000);

            function show(card) {
                const st = hintState();
                st.count += 1;
                st.lastAt = Date.now();
                if (nameOf(card)) st.products.push(nameOf(card)); else st.general = true;
                saveHintState(st);

                const name = nameOf(card);
                const others = [...document.querySelectorAll(card ? '.' + card.classList[0] : '.honey-card')].map(nameOf).filter((n) => n && n !== name);
                const other = others[0];
                let title, chips;
                const isHive = !!card && card.classList.contains('hive-card');
                if (name && isHive) {
                    // منتجات الخلية: فوائده، طريقة استعماله، وشو بيمشي معه (عسل)
                    title = pickOne(isEn()
                        ? [`Curious about ${name}? 🐝`, `Want to know how to use ${name}? 🥄`, `${name} is a lovely pick! Ask me about it`]
                        : [`فضولي تعرف عن ${name}؟ 🐝`, `بتحب تعرف كيف تستعمل ${name}؟ 🥄`, `${name} اختيار حلو! اسألني عنه`]);
                    chips = [
                        [tr('✨ فوائده', '✨ Benefits'), tr(`شو فوائد ${name}؟`, `What are the benefits of ${name}?`)],
                        [tr('🥄 كيف بستعمله؟', '🥄 How to use it?'), tr(`كيف بستعمل ${name}؟`, `How do I use ${name}?`)],
                        [tr('🍯 شو بيمشي معه؟', '🍯 What goes with it?'), tr(`شو بيمشي مع ${name}؟`, `What goes well with ${name}?`)],
                    ];
                } else if (name) {
                    title = pickOne(isEn()
                        ? [`Do you know what makes ${name} special? 🐝`, `Eyeing ${name}? 👀 Ask me about it`, `${name} is a lovely pick! Want to know more?`]
                        : [`بتعرف شو اللي بيميّز ${name}؟ 🐝`, `عيّنك على ${name}؟ 👀 اسألني عنه`, `${name} اختيار حلو! بتحب تعرف عنه أكتر؟`]);
                    chips = [
                        [tr('✨ فوائده', '✨ Benefits'), tr(`شو فوائد ${name}؟`, `What are the benefits of ${name}?`)],
                        other ? [tr(`⚖️ قارنه مع ${other}`, `⚖️ Compare with ${other}`), tr(`شو الفرق بين ${name} و${other}؟`, `What is the difference between ${name} and ${other}?`)] : null,
                        [tr('💡 لمين بيناسب؟', '💡 Who is it for?'), tr(`${name} لمين بيناسب أكتر؟`, `Who is ${name} best for?`)],
                        [tr('🥄 كيف بآكله؟', '🥄 Best way to enjoy?'), tr(`شو أطيب طريقة لآكل ${name}؟`, `What's the best way to enjoy ${name}?`)],
                    ].filter(Boolean);
                } else {
                    title = tr('أنا مساعد إسراء 🐝 بختارلك العسل المناسب بثواني', "I'm Esraa's assistant 🐝 I'll find the right honey for you in seconds");
                    chips = [
                        [tr('🛡️ للمناعة', '🛡️ Immunity'), tr('بدي عسل يقوّي المناعة', 'I want honey that boosts immunity')],
                        [tr('⚡ للطاقة', '⚡ Energy'), tr('بدي عسل للطاقة والرياضة', 'I want honey for energy and sport')],
                        [tr('🎁 هدية', '🎁 A gift'), tr('اقترحلي هدية عسل حلوة', 'Suggest a nice honey gift')],
                    ];
                }

                const hint = el('div', 'hc-hint');
                hint.setAttribute('role', 'dialog');
                const head = el('div', 'hc-hint-head');
                const avatar = el('span', 'hc-hint-avatar');
                const img = el('img'); img.src = avatarUrl; img.alt = '';
                avatar.append(img, el('span', 'hc-hint-bee', '🐝'));
                const texts = el('div');
                texts.append(el('p', 'hc-hint-title', title), el('p', 'hc-hint-sub', tr('مساعد إسراء الذكي · بيرد بثواني', 'Esraa AI assistant · replies in seconds')));
                head.append(avatar, texts);
                const close = el('button', 'hc-hint-close', '✕');
                close.type = 'button';
                close.setAttribute('aria-label', tr('إغلاق', 'Close'));
                const row = el('div', 'hc-hint-chips');
                chips.forEach(([label, question]) => {
                    const b = el('button', '', label);
                    b.type = 'button';
                    b.addEventListener('click', (e) => { e.stopPropagation(); hide(true); markHintDone(); setOpen(true); submitQuestion(question); });
                    row.appendChild(b);
                });
                const timer = el('div', 'hc-hint-timer');
                timer.appendChild(el('i'));
                hint.append(close, head, row, timer);
                root.insertBefore(hint, windowEl);

                hint.addEventListener('click', () => { hide(true); markHintDone(); setOpen(true); });
                close.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const st = hintState();
                    st.dismiss += 1;     // بعد إغلاقتين: ما بيرجع يطلع بهالجلسة
                    saveHintState(st);
                    hide(false);
                });
                // العد التنازلي يتوقف عند المرور عليه
                let left = 10000, started = Date.now();
                const arm = () => { started = Date.now(); hideTimer = setTimeout(() => hide(false), left); };
                hint.addEventListener('pointerenter', () => { clearTimeout(hideTimer); left -= Date.now() - started; });
                hint.addEventListener('pointerleave', arm);
                arm();

                toggleBtn.classList.remove('is-nudging');
                void toggleBtn.offsetWidth;
                toggleBtn.classList.add('is-nudging');
                setTimeout(() => toggleBtn.classList.remove('is-nudging'), 1500);

                function hide(instant) {
                    clearTimeout(hideTimer);
                    if (!hint.isConnected) return;
                    if (instant) { hint.remove(); return; }
                    hint.classList.add('is-leaving');
                    setTimeout(() => hint.remove(), 320);
                }
            }
        })();

        // واجهة صغيرة للصفحة الكاملة (اقتراحات الجانب ترسل لنفس المحادثة)
        window.honeyChat = { ask: (text) => submitQuestion(text), reset: () => resetChat(), open: () => setOpen(true) };

        // ---------- الأحداث ----------
        toggleBtn?.addEventListener('click', () => setOpen(!root.classList.contains('is-open')));
        closeBtn?.addEventListener('click', () => { setOpen(false); toggleBtn?.focus(); });
        expandBtn?.addEventListener('click', expand);
        shrinkBtn?.addEventListener('click', shrink);
        resetBtn.addEventListener('click', resetChat);
        input.addEventListener('input', syncSend);
        form.addEventListener('submit', (e) => { e.preventDefault(); submitQuestion(input.value); });
        root.querySelectorAll('[data-query]').forEach((btn) => {
            btn.addEventListener('click', () => submitQuestion(isEn() && btn.dataset.queryEn ? btn.dataset.queryEn : btn.getAttribute('data-query')));
        });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && !pageMode && root.classList.contains('is-open')) { setOpen(false); toggleBtn?.focus(); }
        });

        new MutationObserver(() => renderAll()).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

        renderAll();
        if (pageMode) {
            setTimeout(() => input.focus({ preventScroll: true }), 300);
            if (!document.documentElement.classList.contains('hc-arrive-page')) {
                window.addEventListener('load', () => { if (window.scrollY > 0) rememberSlot(); }, { once: true });
            }
        } else {
            let wasOpen = false;
            try { wasOpen = sessionStorage.getItem(OPEN_KEY) === '1'; } catch (e) {}
            if (wasOpen) setOpen(true); else document.documentElement.classList.remove('hc-boot-open');
        }
    })();
</script>
