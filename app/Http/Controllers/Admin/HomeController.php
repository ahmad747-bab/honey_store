<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\Admin\AdminBoard;
use Illuminate\Contracts\View\View;

class HomeController extends Controller
{
    public function __invoke(AdminBoard $board): View
    {
        return view('admin.home', $board->home() + ['desk' => $board->desk()]);
    }
}
