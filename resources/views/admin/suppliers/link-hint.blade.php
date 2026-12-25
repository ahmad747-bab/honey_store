{{-- متى الرابط ما بيوصل متل ما لازم. $reachable = رقم المورد صالح لواتساب، $online = الموقع مفتوح على الإنترنت هلأ --}}
@unless ($reachable)<p class="muted">رقم الواتساب ناقص أو غلط، فرح تختاره من جهات اتصالك.</p>@endunless
@unless ($online)<p class="hint">الموقع مو مفتوح عالإنترنت هلأ، فالرابط ما بيفتح على جوال المورد. شغّل start-server.bat وبعدها ابعته.</p>@endunless
