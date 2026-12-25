<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminMessages;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/** رسائل الزبائن. المنطق في AdminMessages */
class MessagesController extends Controller
{
    public function __construct(private readonly AdminMessages $messages)
    {
    }

    public function index(Request $request): View
    {
        $filter = $request->query('status') === 'done' ? 'done' : 'new';
        $current = $request->integer('message') ?: null;

        return view('admin.messages.index', [
            'counts' => $this->messages->counts(), 'filter' => $filter, 'messages' => $this->messages->page($filter),
            'current' => $current ? $this->messages->find($current) : null, 'missing' => $current,
            'query' => array_filter(['status' => $filter === 'new' ? null : $filter, 'page' => $request->integer('page') > 1 ? $request->integer('page') : null]),
        ]);
    }

    public function reply(Request $request, int $message): RedirectResponse
    {
        $data = $request->validate(['reply' => ['required', 'string', 'min:2', 'max:1000']], ['reply.*' => 'اكتب الرد (لحد 1000 حرف).']);

        return back()->with('done', $this->messages->reply($message, trim($data['reply'])));
    }

    public function mark(Request $request, int $message): RedirectResponse
    {
        $data = $request->validate(['state' => ['required', 'in:new,done']]);

        return back()->with('done', $this->messages->mark($message, $data['state']));
    }
}
