<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'groq' => [
        'key' => env('GROQ_API_KEY'),
        'model' => env('GROQ_MODEL', 'qwen/qwen3.8-27b'),
    ],

    // مزوّد الشات بوت (أي خدمة متوافقة مع OpenAI: Groq, Gemini, OpenRouter...)
    // إذا ما انحطت LLM_* بيرجع يستخدم إعدادات Groq القديمة
    'llm' => [
        'url' => env('LLM_API_URL', 'https://api.groq.com/openai/v1/chat/completions'),
        'key' => env('LLM_API_KEY', env('GROQ_API_KEY')),
        'model' => env('LLM_MODEL', env('GROQ_MODEL', 'qwen/qwen3.8-27b')),
    ],

    // صوت المساعد (قراءة الردود): أولاً أصوات مايكروسوفت المجانية (edge-tts: python -m pip install edge-tts)
    // بصوت أماني السوري، واحتياطاً نماذج Gemini الصوتية (المفتاح افتراضياً نفس مفتاح الشات)
    'tts' => [
        'provider' => env('TTS_PROVIDER', 'edge'),
        'python' => env('TTS_PYTHON', is_file('C:/laragon/bin/python/python-3.13/python.exe') ? 'C:/laragon/bin/python/python-3.13/python.exe' : 'python'),
        'edge_voice' => env('TTS_EDGE_VOICE', 'ar-SY-AmanyNeural'),
        'edge_voice_en' => env('TTS_EDGE_VOICE_EN', 'en-US-AvaNeural'),
        'url' => env('TTS_API_URL', 'https://generativelanguage.googleapis.com/v1beta/models'),
        'key' => env('TTS_API_KEY', env('LLM_API_KEY')),
        'model' => env('TTS_MODEL', 'gemini-3.8-flash-lite-tts'),
        'voice' => env('TTS_VOICE', 'Kore'),
    ],

    // رقم واتساب المتجر لاستقبال الطلبات (بصيغة دولية بدون +)
    'whatsapp' => [
        'phone' => env('WHATSAPP_PHONE', '963947751463'),
    ],

    // إشعارات المتصفح والآيفون (php artisan store:push keys)
    'web_push' => [
        'public'  => env('WEB_PUSH_PUBLIC_KEY'),
        'private' => env('WEB_PUSH_PRIVATE_KEY'),
        // عنوان المتجر جوّا التوقيع. لازم https: آبل ترفض http و localhost
        'subject' => env('WEB_PUSH_SUBJECT') ?: (str_starts_with((string) env('APP_URL'), 'https://') ? env('APP_URL') : 'https://esraa-honey.example.com'),
    ],
];
