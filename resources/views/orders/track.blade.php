<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>تتبع الطلب #{{ $order->id }}</title>
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <style>
        body { font-family: Tahoma, Arial, sans-serif; background: #f8f9fa; margin: 0; padding: 20px; color: #333; }
        .container { max-width: 900px; margin: auto; background: #fff; padding: 24px; border-radius: 12px; box-shadow: 0 2px 10px rgba(0,0,0,0.08); }
        h1 { margin-top: 0; font-size: 24px; color: #b45309; }
        .info-bar { display: flex; flex-wrap: wrap; gap: 15px; background: #fffbeb; padding: 15px; border-radius: 8px; border: 1px solid #fde68a; margin-bottom: 24px; }
        .info-item { flex: 1; min-width: 150px; }
        .info-item strong { display: block; color: #92400e; font-size: 13px; }
        .stages { display: flex; justify-content: space-between; margin: 30px 0; position: relative; gap: 8px; flex-wrap: wrap; }
        .stage { flex: 1; min-width: 100px; text-align: center; padding: 12px 8px; border-radius: 8px; background: #e5e7eb; color: #6b7280; font-weight: bold; font-size: 14px; }
        .stage.completed { background: #10b981; color: #fff; }
        .stage.active { background: #f59e0b; color: #fff; box-shadow: 0 0 0 3px #fde68a; }
        #map { height: 350px; width: 100%; border-radius: 10px; border: 1px solid #ddd; margin-top: 15px; }
        .admin-box { margin-top: 30px; padding: 20px; background: #f3f4f6; border-radius: 10px; border: 1px solid #d1d5db; }
        .admin-box h3 { margin-top: 0; }
        .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; }
        label { display: block; font-size: 13px; margin-bottom: 4px; font-weight: bold; }
        input, select { width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 6px; box-sizing: border-box; }
        button { margin-top: 15px; background: #b45309; color: #fff; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-weight: bold; }
        button:hover { background: #92400e; }
        .alert { background: #d1fae5; color: #065f46; padding: 10px 15px; border-radius: 6px; margin-bottom: 15px; }
    </style>
</head>
<body>

<div class="container">
    <h1>تتبع الطلب #{{ $order->id }}</h1>

    @if(session('success'))
        <div class="alert">{{ session('success') }}</div>
    @endif

    <div class="info-bar">
        <div class="info-item">
            <strong>الحالة الحالية</strong>
            {{ $stages[$order->tracking_status] ?? 'قيد الانتظار' }}
        </div>
        <div class="info-item">
            <strong>المدة المتوقعة للتوصيل</strong>
            {{ $order->estimated_days ?? 2 }} يوم
        </div>
        <div class="info-item">
            <strong>تاريخ الطلب</strong>
            {{ $order->created_at ? $order->created_at->format('Y-m-d H:i') : '-' }}
        </div>
    </div>

    @php
        $stageKeys = array_keys($stages);
        $currentIndex = array_search($order->tracking_status ?? 'pending', $stageKeys);
    @endphp

    <div class="stages">
        @foreach($stages as $key => $label)
            @php
                $index = array_search($key, $stageKeys);
                $class = $index < $currentIndex ? 'completed' : ($index === $currentIndex ? 'active' : '');
            @endphp
            <div class="stage {{ $class }}">{{ $label }}</div>
        @endforeach
    </div>

    <h3>موقع الطلب على الخريطة</h3>
    <div id="map"></div>

    <div class="admin-box">
        <h3>تحديث حالة الطلب (لوحة صاحب الشركة)</h3>
        <form action="{{ route('orders.track.update', $order->id) }}" method="POST">
            @csrf
            <div class="form-grid">
                <div>
                    <label>المرحلة</label>
                    <select name="tracking_status">
                        @foreach($stages as $key => $label)
                            <option value="{{ $key }}" {{ ($order->tracking_status ?? 'pending') === $key ? 'selected' : '' }}>
                                {{ $label }}
                            </option>
                        @endforeach
                    </select>
                </div>
                <div>
                    <label>عدد الأيام المتوقعة</label>
                    <input type="number" name="estimated_days" min="1" max="30" value="{{ $order->estimated_days ?? 2 }}">
                </div>
                <div>
                    <label>خط العرض (Latitude)</label>
                    <input type="text" id="latitude" name="latitude" value="{{ $order->latitude ?? '33.4750' }}">
                </div>
                <div>
                    <label>خط الطول (Longitude)</label>
                    <input type="text" id="longitude" name="longitude" value="{{ $order->longitude ?? '36.3350' }}">
                </div>
            </div>
            <button type="submit">حفظ التحديث</button>
        </form>
    </div>
</div>

<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
    const lat = parseFloat("{{ $order->latitude ?? 33.4750 }}");
    const lng = parseFloat("{{ $order->longitude ?? 36.3350 }}");

    const map = L.map('map').setView([lat, lng], 13);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    const marker = L.marker([lat, lng], { draggable: true }).addTo(map)
        .bindPopup('موقع الطلب الحالي')
        .openPopup();

    // عند سحب الدبوس أو الضغط على الخريطة يتم تحديث الإحداثيات تلقائياً
    function updateInputs(position) {
        document.getElementById('latitude').value = position.lat.toFixed(6);
        document.getElementById('longitude').value = position.lng.toFixed(6);
    }

    marker.on('dragend', function () {
        updateInputs(marker.getLatLng());
    });

    map.on('click', function (e) {
        marker.setLatLng(e.latlng);
        updateInputs(e.latlng);
    });
</script>

</body>
</html>