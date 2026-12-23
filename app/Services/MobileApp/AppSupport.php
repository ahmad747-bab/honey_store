<?php

namespace App\Services\MobileApp;

use App\Models\SupportMessage;
use App\Models\User;

class AppSupport
{
    public function channels(): array
    {
        $phone = (string) config('services.whatsapp.phone');
        $on = fn (string $contact, string $text) => ['enabled' => true, 'contact' => $contact, 'description' => $text];

        return [
            'whatsapp' => $phone !== '' ? $on('+' . $phone, __('أسرع طريقة للرد')) : ['enabled' => false, 'contact' => null, 'description' => null],
            'email'    => ['enabled' => false, 'contact' => null, 'description' => null],
            'phone'    => $phone !== '' ? $on('+' . $phone, __('اتصال مباشر بالمتجر')) : ['enabled' => false, 'contact' => null, 'description' => null],
        ];
    }

    /** idempotencyKey: إعادة الإرسال بسبب نت ضعيف لا تكرر الرسالة */
    public function submit(?User $user, array $data): array
    {
        $message = SupportMessage::firstOrCreate(['idempotency_key' => $data['idempotencyKey']], [
            'user_id'         => $user?->id,
            'reference'       => 'MSG-' . strtoupper(bin2hex(random_bytes(4))),
            'full_name'       => $data['fullName'],
            'email'           => $data['email'],
            'inquiry_type'    => $data['inquiryType'],
            'order_reference' => $data['orderReference'] ?? null,
            'subject'         => $data['subject'],
            'message'         => $data['message'],
        ]);

        return ['reference' => $message->reference, 'duplicate' => ! $message->wasRecentlyCreated, 'emailNotification' => 'not_configured'];
    }
}
