<div id="honey-chatbot-root" dir="rtl">
    <!-- زر فتح وإغلاق النافذة العائم (محفوظ كما هو) -->
    <button id="honey-chatbot-toggle" type="button" aria-label="فتح المساعد الذكي" title="مساعد المتجر الذكي">
        <span class="honey-chatbot-pulse" aria-hidden="true"></span>
        <svg id="honey-chatbot-icon" width="34" height="34" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <!-- إطار سداسي مستوحى من خلية العسل -->
            <path d="M14 2.2L24.2 8.1V19.9L14 25.8L3.8 19.9V8.1L14 2.2Z" fill="rgba(255,255,255,0.14)" stroke="#FEF3C7" stroke-width="1.6" stroke-linejoin="round"/>
            <!-- فقاعة محادثة أنيقة -->
            <path d="M8.5 10.5C8.5 9.39543 9.39543 8.5 10.5 8.5H17.5C18.6046 8.5 19.5 9.39543 19.5 10.5V15C19.5 16.1046 18.6046 17 17.5 17H12.3L9.3 19.5V17H10.5C9.39543 17 8.5 16.1046 8.5 15V10.5Z" fill="#FFFFFF"/>
            <!-- نقاط الرسالة -->
            <circle cx="11.5" cy="12.75" r="1.05" fill="#92400E"/>
            <circle cx="14" cy="12.75" r="1.05" fill="#92400E"/>
            <circle cx="16.5" cy="12.75" r="1.05" fill="#92400E"/>
        </svg>
    </button>

    <!-- نافذة الشات المنبثقة -->
    <div id="honey-chatbot-window" class="honey-chatbot-hidden" role="dialog" aria-label="مساعد المتجر الذكي">
        <div id="honey-chatbot-header">
            <div class="honey-chatbot-title-wrap">
                <span class="honey-chatbot-dot"></span>
                <div>
                    <div id="honey-chatbot-title">مساعد المتجر الذكي</div>
                    <div id="honey-chatbot-subtitle">عسل إسراء الملكي • من بيانات المتجر</div>
                </div>
            </div>
            <div class="honey-chatbot-header-actions">
                <button id="honey-chatbot-reset" type="button" aria-label="محادثة جديدة" title="محادثة جديدة">↺</button>
                <button id="honey-chatbot-close" type="button" aria-label="إغلاق النافذة" title="إغلاق">✕</button>
            </div>
        </div>

        <div id="honey-chatbot-messages">
            <div class="honey-msg honey-msg-bot">
                أهلاً بك! يسعدني مساعدتك في معرفة أنواع العسل المتوفرة، منتجات خلية النحل، الأسعار والأحجام، أو تفاصيل التوصيل والطلب.
            </div>
        </div>

        <div id="honey-chatbot-suggestions" aria-label="اقتراحات سريعة">
            <button type="button" class="honey-chip" data-query="شو أنواع العسل المتوفرة؟">أنواع العسل</button>
            <button type="button" class="honey-chip" data-query="شو منتجات خلية النحل المتوفرة؟">منتجات الخلية</button>
            <button type="button" class="honey-chip" data-query="عرفني عن المتجر وطبيعة منتجاته">عن المتجر</button>
            <button type="button" class="honey-chip" data-query="كيف بيتم التوصيل والطلب والدفع؟">التوصيل والطلب</button>
        </div>

        <div id="honey-chatbot-typing" class="honey-chatbot-hidden">جاري التحقق من بيانات المتجر...</div>

        <form id="honey-chatbot-form">
            <input
                id="honey-chatbot-input"
                type="text"
                placeholder="اكتب سؤالك هنا بكل راحة..."
                autocomplete="off"
                maxlength="1000"
                required
            />
            <button id="honey-chatbot-send" type="submit">إرسال</button>
        </form>
    </div>
</div>

<style>
    #honey-chatbot-root {
        position: fixed;
        bottom: 84px;
        left: 24px;
        z-index: 99999;
        font-family: inherit;
    }

    #honey-chatbot-toggle {
        position: relative;
        width: 74px;
        height: 74px;
        border-radius: 50%;
        border: 2px solid rgba(254, 243, 199, 0.75);
        background: linear-gradient(145deg, #c2590a, #853806);
        color: #fff;
        cursor: pointer;
        box-shadow: 0 12px 28px rgba(120, 53, 15, 0.36), 0 0 0 6px rgba(180, 83, 9, 0.12);
        transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease, background 0.25s ease;
        display: inline-flex;
        align-items: center;
        justify-content: center;
    }

    #honey-chatbot-toggle:hover {
        transform: translateY(-3px) scale(1.05);
        background: linear-gradient(145deg, #d96b0f, #92400e);
        box-shadow: 0 16px 34px rgba(120, 53, 15, 0.45), 0 0 0 8px rgba(217, 119, 6, 0.18);
    }

    #honey-chatbot-toggle:active {
        transform: scale(0.97);
    }

    .honey-chatbot-pulse {
        position: absolute;
        inset: -5px;
        border-radius: 50%;
        border: 2px solid rgba(217, 119, 6, 0.45);
        animation: honeyPulse 2.6s infinite;
        pointer-events: none;
    }

    @keyframes honeyPulse {
        0% {
            transform: scale(0.96);
            opacity: 0.75;
        }
        70% {
            transform: scale(1.18);
            opacity: 0;
        }
        100% {
            transform: scale(1.18);
            opacity: 0;
        }
    }

    #honey-chatbot-window {
        position: fixed;
        bottom: 20px;
        left: 20px;
        width: clamp(370px, 31vw, 540px);
        max-width: calc(100vw - 32px);
        height: clamp(560px, 82vh, 820px);
        max-height: calc(100vh - 36px);
        background: #fffdf7;
        border-radius: 22px;
        box-shadow: 0 22px 54px rgba(69, 26, 3, 0.28), 0 4px 14px rgba(0, 0, 0, 0.08);
        border: 1px solid #f3d59b;
        display: flex;
        flex-direction: column;
        overflow: hidden;
    }

    .honey-chatbot-hidden {
        display: none !important;
    }

    #honey-chatbot-header {
        background: linear-gradient(135deg, #b45309 0%, #78350f 100%);
        color: #fff;
        padding: 16px 18px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        border-bottom: 1px solid rgba(254, 243, 199, 0.22);
    }

    .honey-chatbot-title-wrap {
        display: flex;
        align-items: center;
        gap: 11px;
    }

    .honey-chatbot-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #4ade80;
        box-shadow: 0 0 0 3px rgba(74, 222, 128, 0.25);
        display: inline-block;
        flex-shrink: 0;
    }

    #honey-chatbot-title {
        font-weight: 700;
        font-size: 16px;
        line-height: 1.3;
    }

    #honey-chatbot-subtitle {
        font-size: 12px;
        color: #fef3c7;
        opacity: 0.95;
        margin-top: 1px;
    }

    .honey-chatbot-header-actions {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    #honey-chatbot-reset,
    #honey-chatbot-close {
        background: rgba(255, 255, 255, 0.12);
        border: 1px solid rgba(255, 255, 255, 0.18);
        color: #fff;
        width: 32px;
        height: 32px;
        border-radius: 9px;
        font-size: 15px;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        line-height: 1;
        transition: background 0.2s ease, transform 0.15s ease;
    }

    #honey-chatbot-reset:hover,
    #honey-chatbot-close:hover {
        background: rgba(255, 255, 255, 0.24);
        transform: translateY(-1px);
    }

    #honey-chatbot-messages {
        flex: 1;
        padding: 16px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 12px;
        background: radial-gradient(circle at top right, #fffbeb 0%, #fef9ec 65%, #fdf3dc 100%);
        scrollbar-width: thin;
        scrollbar-color: #d97706 transparent;
    }

    .honey-msg {
        max-width: 86%;
        padding: 12px 15px;
        border-radius: 16px;
        font-size: 14.5px;
        line-height: 1.65;
        white-space: pre-line;
        word-wrap: break-word;
        box-shadow: 0 2px 8px rgba(120, 53, 15, 0.06);
    }

    .honey-msg-user {
        align-self: flex-start;
        background: linear-gradient(135deg, #d97706, #b45309);
        color: #ffffff;
        border-bottom-right-radius: 5px;
    }

    .honey-msg-bot {
        align-self: flex-end;
        background: #ffffff;
        color: #1f2937;
        border: 1px solid #f3dfa6;
        border-bottom-left-radius: 5px;
    }

    #honey-chatbot-suggestions {
        display: flex;
        flex-wrap: wrap;
        gap: 7px;
        padding: 9px 14px;
        background: #fffaf0;
        border-top: 1px solid #f7e4b5;
    }

    .honey-chip {
        background: #ffffff;
        color: #92400e;
        border: 1px solid #eab308;
        border-radius: 999px;
        padding: 5px 12px;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
    }

    .honey-chip:hover {
        background: #b45309;
        border-color: #b45309;
        color: #ffffff;
        transform: translateY(-1px);
    }

    #honey-chatbot-typing {
        padding: 8px 16px;
        font-size: 12.5px;
        font-weight: 600;
        color: #78350f;
        background: #fef3c7;
        border-top: 1px solid #fde68a;
    }

    #honey-chatbot-form {
        display: flex;
        gap: 9px;
        padding: 13px 14px;
        border-top: 1px solid #f1dfb4;
        background: #ffffff;
    }

    #honey-chatbot-input {
        flex: 1;
        border: 1.5px solid #e5d3ab;
        background: #fffdf9;
        border-radius: 12px;
        padding: 11px 14px;
        font-size: 14.5px;
        color: #1f2937;
        outline: none;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }

    #honey-chatbot-input:focus {
        border-color: #b45309;
        box-shadow: 0 0 0 3px rgba(180, 83, 9, 0.12);
        background: #ffffff;
    }

    #honey-chatbot-send {
        background: linear-gradient(135deg, #c2590a, #92400e);
        color: #fff;
        border: none;
        border-radius: 12px;
        padding: 11px 18px;
        font-size: 14.5px;
        font-weight: 700;
        cursor: pointer;
        transition: transform 0.15s ease, filter 0.2s ease;
    }

    #honey-chatbot-send:hover {
        filter: brightness(1.06);
        transform: translateY(-1px);
    }

    #honey-chatbot-send:disabled,
    #honey-chatbot-input:disabled {
        opacity: 0.65;
        cursor: not-allowed;
    }

    @media (max-width: 768px) {
        #honey-chatbot-root {
            bottom: 88px;
            left: 14px;
        }

        #honey-chatbot-toggle {
            width: 64px;
            height: 64px;
        }

        #honey-chatbot-window {
            bottom: 12px;
            left: 10px;
            width: calc(100vw - 20px);
            max-width: calc(100vw - 20px);
            height: 80vh;
            max-height: calc(100vh - 24px);
            border-radius: 18px;
        }

        .honey-msg {
            max-width: 90%;
            font-size: 14px;
        }
    }
</style>

<script>
    (function () {
        const toggleBtn = document.getElementById('honey-chatbot-toggle');
        const closeBtn = document.getElementById('honey-chatbot-close');
        const resetBtn = document.getElementById('honey-chatbot-reset');
        const chatWindow = document.getElementById('honey-chatbot-window');
        const chatForm = document.getElementById('honey-chatbot-form');
        const chatInput = document.getElementById('honey-chatbot-input');
        const sendBtn = document.getElementById('honey-chatbot-send');
        const messagesBox = document.getElementById('honey-chatbot-messages');
        const typingEl = document.getElementById('honey-chatbot-typing');
        const chips = document.querySelectorAll('.honey-chip');

        const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '{{ csrf_token() }}';
        const endpointUrl = '{{ route('chatbot.message') }}';
        const welcomeText = 'أهلاً بك! يسعدني مساعدتك في معرفة أنواع العسل المتوفرة، منتجات خلية النحل، الأسعار والأحجام، أو تفاصيل التوصيل والطلب.';

        function toggleWindow(forceState = null) {
            const isHidden = chatWindow.classList.contains('honey-chatbot-hidden');
            const shouldOpen = forceState !== null ? forceState : isHidden;

            if (shouldOpen) {
                chatWindow.classList.remove('honey-chatbot-hidden');
                chatInput.focus();
                messagesBox.scrollTop = messagesBox.scrollHeight;
            } else {
                chatWindow.classList.add('honey-chatbot-hidden');
            }
        }

        function appendMessage(text, sender) {
            const bubble = document.createElement('div');
            bubble.className = 'honey-msg ' + (sender === 'user' ? 'honey-msg-user' : 'honey-msg-bot');
            bubble.textContent = text;
            messagesBox.appendChild(bubble);
            messagesBox.scrollTop = messagesBox.scrollHeight;
        }

        function resetChat() {
            messagesBox.innerHTML = '';
            appendMessage(welcomeText, 'bot');
            chatInput.value = '';
            chatInput.focus();
        }

        async function submitQuestion(message) {
            const trimmed = message.trim();
            if (!trimmed || sendBtn.disabled) return;

            appendMessage(trimmed, 'user');
            chatInput.value = '';
            chatInput.disabled = true;
            sendBtn.disabled = true;
            typingEl.classList.remove('honey-chatbot-hidden');

            try {
                const response = await fetch(endpointUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'X-CSRF-TOKEN': csrfToken
                    },
                    body: JSON.stringify({ message: trimmed })
                });

                let data = {};
                try { data = await response.json(); } catch (parseError) { data = {}; }

                if (data.reply) {
                    appendMessage(data.reply, 'bot');
                } else if (response.status === 419) {
                    appendMessage('انتهت صلاحية الجلسة. يرجى تحديث الصفحة ثم إعادة إرسال سؤالك.', 'bot');
                } else if (response.status === 429) {
                    appendMessage('لقد أرسلت رسائل كثيرة خلال وقت قصير. يرجى الانتظار قليلاً ثم المحاولة مجدداً.', 'bot');
                } else if (response.status === 422) {
                    appendMessage('الرسالة طويلة جداً أو غير صالحة. يرجى كتابة سؤال أقصر (حتى 1000 حرف).', 'bot');
                } else {
                    appendMessage('عذراً، حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى بعد قليل.', 'bot');
                }
            } catch (error) {
                appendMessage('عذراً، حدث خطأ في الاتصال بالخادم، يرجى المحاولة مرة أخرى.', 'bot');
            } finally {
                typingEl.classList.add('honey-chatbot-hidden');
                chatInput.disabled = false;
                sendBtn.disabled = false;
                chatInput.focus();
            }
        }

        toggleBtn.addEventListener('click', () => toggleWindow());
        closeBtn.addEventListener('click', () => toggleWindow(false));
        resetBtn.addEventListener('click', resetChat);

        chips.forEach((chip) => {
            chip.addEventListener('click', () => {
                const query = chip.getAttribute('data-query') || '';
                submitQuestion(query);
            });
        });

        chatForm.addEventListener('submit', function (e) {
            e.preventDefault();
            submitQuestion(chatInput.value);
        });
    })();
</script>