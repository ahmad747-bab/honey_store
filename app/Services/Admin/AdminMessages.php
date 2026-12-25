<?php

namespace App\Services\Admin;

use App\Models\SupportMessage;
use App\Models\User;
use App\Services\MobileApp\AppPush;
use App\Support\Arabic;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Validation\ValidationException;

/** رسائل "تواصل معنا": قراءة، ورد يصل للزبون كإشعار بالتطبيق */
class AdminMessages
{
    public const STATES = ['new' => 'جديدة', 'done' => 'خالصة'];
    private const TYPES = ['general' => 'استفسار عام', 'order_issue' => 'مشكلة بطلب', 'payment_issue' => 'مشكلة بالدفع', 'quotation_inquiry' => 'عرض سعر', 'delivery_issue' => 'مشكلة بالتوصيل',
        'account_inquiry' => 'عن الحساب', 'complaint_suggestion' => 'شكوى أو اقتراح', 'other' => 'غير هيك'];

    public function page(string $state, int $perPage = 20): LengthAwarePaginator
    {
        return SupportMessage::where('status', $state)->orderBy('id', $state === 'new' ? 'asc' : 'desc')->paginate($perPage)->withQueryString()->through(fn (SupportMessage $m) => $this->row($m));
    }

    /** @return array{new:int, done:int} */
    public function counts(): array
    {
        return collect(self::STATES)->map(fn ($l, $state) => SupportMessage::where('status', $state)->count())->all();
    }

    public function find(int $id): ?array
    {
        $m = SupportMessage::find($id);
        if (! $m) {
            return null;
        }
        $user = $m->user_id ? User::find($m->user_id) : null;
        $hello = "مرحبا {$m->full_name}، معك متجر عسل إسراء الملكي بخصوص رسالتك «{$m->subject}»";
        $order = preg_match('/\d+/', Arabic::digits((string) $m->order_reference), $found) ? (int) $found[0] : null;

        return $this->row($m) + [
            'text'     => $m->message,
            'email'    => $m->email,
            'phone'    => (string) $user?->phone,
            'whatsapp' => Arabic::whatsapp($user?->phone, $hello),
            'mail'     => 'mailto:' . $m->email . '?subject=' . rawurlencode("رد على: {$m->subject}") . '&body=' . rawurlencode($hello . "\n\n" . $m->reply),
            'order'    => $order,
            'hasApp'   => $user !== null,
            'reply'    => $m->reply,
            'replied'  => Arabic::time($m->replied_at),
        ];
    }

    public function reply(int $id, string $text): string
    {
        $m = $this->get($id);
        $m->update(['reply' => $text, 'replied_at' => now(), 'status' => 'done']);
        if ($user = $m->user_id ? User::find($m->user_id) : null) {
            defer(fn () => app(AppPush::class)->supportReplied($user));

            return 'انبعت الرد، وبيشوفه الزبون بإشعارات التطبيق.';
        }

        return 'انحفظ الرد. هالزبون بلا حساب، فابعتله ياه بالإيميل من الزر تحت.';
    }

    public function mark(int $id, string $state): string
    {
        $this->get($id)->update(['status' => $state]);

        return $state === 'done' ? 'صارت الرسالة خالصة.' : 'رجعت الرسالة للجديدة.';
    }

    private function row(SupportMessage $m): array
    {
        return ['id' => $m->id, 'name' => $m->full_name, 'subject' => $m->subject, 'type' => self::TYPES[$m->inquiry_type] ?? $m->inquiry_type, 'state' => $m->status, 'when' => Arabic::ago($m->created_at), 'ref' => $m->reference];
    }

    private function get(int $id): SupportMessage
    {
        return SupportMessage::find($id) ?? throw ValidationException::withMessages(['message' => 'هالرسالة مو موجودة.']);
    }
}
