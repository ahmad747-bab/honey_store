<div id="honey-chatbot-root" dir="rtl">
    <!-- زر فتح وإغلاق النافذة العائم -->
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
                    <div id="honey-chatbot-subtitle">يجيب من بيانات المتجر فقط</div>
                </div>
            </div>
            <button id="honey-chatbot-close" type="button" aria-label="إغلاق النافذة">✕</button>
        </div>

        <div id="honey-chatbot-messages">
            <div class="honey-msg honey-msg-bot">
                أهلاً بك! اسألني عن أنواع العسل المتوفرة، الأسعار، التوصيل، أو الأسئلة الشائعة في المتجر.
            </div>
        </div>

        <div id="honey-chatbot-typing" class="honey-chatbot-hidden">جاري البحث في بيانات المتجر...</div>

        <form id="honey-chatbot-form">
            <input
                id="honey-chatbot-input"
                type="text"
                placeholder="اكتب سؤالك هنا..."
                autocomplete="off"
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
        width: clamp(340px, 26vw, 480px);
        max-width: calc(100vw - 40px);
        height: clamp(520px, 78vh, 760px);
        max-height: calc(100vh - 40px);
        background: #ffffff;
        border-radius: 18px;
        box-shadow: 0 18px 44px rgba(0, 0, 0, 0.25);
        border: 1px solid #e5e7eb;
        display: flex;
        flex-direction: column;
        overflow: hidden;
    }

    .honey-chatbot-hidden {
        display: none !important;
    }

    #honey-chatbot-header {
        background: linear-gradient(135deg, #b45309, #78350f);
        color: #fff;
        padding: 14px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .honey-chatbot-title-wrap {
        display: flex;
        align-items: center;
        gap: 10px;
    }

    .honey-chatbot-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #4ade80;
        display: inline-block;
    }

    #honey-chatbot-title {
        font-weight: 700;
        font-size: 15px;
        line-height: 1.25;
    }

    #honey-chatbot-subtitle {
        font-size: 12px;
        opacity: 0.92;
    }

    #honey-chatbot-close {
        background: transparent;
        border: none;
        color: #fff;
        font-size: 18px;
        cursor: pointer;
        padding: 4px 8px;
        line-height: 1;
    }

    #honey-chatbot-messages {
        flex: 1;
        padding: 14px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 10px;
        background: #fffbeb;
    }

    .honey-msg {
        max-width: 85%;
        padding: 10px 14px;
        border-radius: 12px;
        font-size: 14px;
        line-height: 1.55;
        white-space: pre-line;
        word-wrap: break-word;
    }

    .honey-msg-user {
        align-self: flex-start;
        background: #d97706;
        color: #fff;
        border-bottom-right-radius: 4px;
    }

    .honey-msg-bot {
        align-self: flex-end;
        background: #ffffff;
        color: #1f2937;
        border: 1px solid #fde68a;
        border-bottom-left-radius: 4px;
    }

    #honey-chatbot-typing {
        padding: 7px 14px;
        font-size: 12.5px;
        color: #78350f;
        background: #fef3c7;
    }

    #honey-chatbot-form {
        display: flex;
        gap: 8px;
        padding: 12px;
        border-top: 1px solid #e5e7eb;
        background: #ffffff;
    }

    #honey-chatbot-input {
        flex: 1;
        border: 1px solid #d1d5db;
        border-radius: 10px;
        padding: 10px 12px;
        font-size: 14px;
        outline: none;
    }

    #honey-chatbot-input:focus {
        border-color: #b45309;
    }

    #honey-chatbot-send {
        background: #b45309;
        color: #fff;
        border: none;
        border-radius: 10px;
        padding: 10px 16px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
    }

    #honey-chatbot-send:hover {
        background: #92400e;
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
            bottom: 10px;
            left: 10px;
            width: calc(100vw - 20px);
            max-width: calc(100vw - 20px);
            height: 76vh;
            max-height: calc(100vh - 20px);
        }
    }
</style>

<script>
    (function () {
        const toggleBtn = document.getElementById('honey-chatbot-toggle');
        const closeBtn = document.getElementById('honey-chatbot-close');
        const chatWindow = document.getElementById('honey-chatbot-window');
        const chatForm = document.getElementById('honey-chatbot-form');
        const chatInput = document.getElementById('honey-chatbot-input');
        const sendBtn = document.getElementById('honey-chatbot-send');
        const messagesBox = document.getElementById('honey-chatbot-messages');
        const typingEl = document.getElementById('honey-chatbot-typing');

        const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || '{{ csrf_token() }}';
        const endpointUrl = '{{ route('chatbot.message') }}';

        function toggleWindow(forceState = null) {
            const isHidden = chatWindow.classList.contains('honey-chatbot-hidden');
            const shouldOpen = forceState !== null ? forceState : isHidden;

            if (shouldOpen) {
                chatWindow.classList.remove('honey-chatbot-hidden');
                chatInput.focus();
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

        toggleBtn.addEventListener('click', () => toggleWindow());
        closeBtn.addEventListener('click', () => toggleWindow(false));

        chatForm.addEventListener('submit', async function (e) {
            e.preventDefault();
            const message = chatInput.value.trim();
            if (!message) return;

            appendMessage(message, 'user');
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
                    body: JSON.stringify({ message })
                });

                const data = await response.json();
                appendMessage(data.reply || 'لم يرد المساعد بأي نص.', 'bot');
            } catch (error) {
                appendMessage('حدث خطأ في الاتصال بالخادم، حاول مرة أخرى.', 'bot');
            } finally {
                typingEl.classList.add('honey-chatbot-hidden');
                chatInput.disabled = false;
                sendBtn.disabled = false;
                chatInput.focus();
            }
        });
    })();
</script>