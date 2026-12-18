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

    // رقم واتساب المتجر لاستقبال الطلبات (بصيغة دولية بدون +)
    'whatsapp' => [
        'phone' => env('WHATSAPP_PHONE', '963947751463'),
    ],

];