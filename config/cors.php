<?php

// معاينة التطبيق داخل المتصفح (Expo web). الموبايل لا يحتاجها.
return [
    'paths'                    => ['api/*', 'app/api/*'],
    'allowed_methods'          => ['*'],
    'allowed_origins'          => ['*'],
    'allowed_origins_patterns' => [],
    'allowed_headers'          => ['*'],
    'exposed_headers'          => [],
    'max_age'                  => 3600,
    'supports_credentials'     => false,
];
