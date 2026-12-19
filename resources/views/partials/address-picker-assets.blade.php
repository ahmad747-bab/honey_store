{{-- أصول منتقي العنوان والخريطة (Leaflet يُحمَّل عند الحاجة). يُضمَّن مرة واحدة من head-assets. --}}
    <style>
        .address-map { height: 240px; width: 100%; background: #f5efe3; z-index: 0; }
        .map-btn { padding: .35rem .85rem; border-radius: 999px; font-size: .78rem; font-weight: 800; color: #2b1405; background: linear-gradient(135deg, #ffd361, #f2a516); box-shadow: 0 6px 14px -8px rgba(226, 138, 11, .9); }
        .map-btn-ghost { background: #fff; color: #86400e; border: 1px solid #fcd34d; box-shadow: none; }
        .map-locate { position: absolute; z-index: 500; bottom: .75rem; inset-inline-start: .75rem; display: inline-flex; align-items: center; gap: .3rem; padding: .45rem .8rem; border-radius: 999px; background: #fff; color: #86400e; font-size: .78rem; font-weight: 800; box-shadow: 0 6px 18px rgba(0, 0, 0, .18); border: 1px solid #fde68a; }
        .honey-pin { width: 30px; height: 30px; margin: -30px 0 0 -15px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); background: linear-gradient(145deg, #ffd361, #f2a516 60%, #cf7206); border: 3px solid #fff; box-shadow: 0 6px 14px rgba(120, 53, 15, .45); }
        .honey-pin::after { content: ''; position: absolute; inset: 7px; border-radius: 50%; background: #fff8ec; }
    </style>
    <script>
        // تحميل Leaflet عند الحاجة فقط (أول فتح لخريطة)
        window.loadLeaflet = window.loadLeaflet || (() => {
            if (window.L) return Promise.resolve(window.L);
            if (window.__leafletPromise) return window.__leafletPromise;
            window.__leafletPromise = new Promise((resolve, reject) => {
                const css = document.createElement('link');
                css.rel = 'stylesheet';
                css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
                document.head.appendChild(css);
                const js = document.createElement('script');
                js.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
                js.onload = () => resolve(window.L);
                js.onerror = reject;
                document.head.appendChild(js);
            });
            return window.__leafletPromise;
        });

        window.HONEY_CITIES = @json(collect(config('store.cities'))->map(fn ($c) => ['lat' => $c['lat'], 'lng' => $c['lng']]));

        function addressPicker(init) {
            return {
                ...init,
                open: false,
                loading: false,
                message: '',
                touched: { area: !!init.area, street: !!init.street },
                map: null,
                marker: null,
                geoTimer: null,

                t(ar, en) { return (document.documentElement.lang === 'en') ? en : ar; },

                async openMap() {
                    this.open = true;
                    this.message = '';
                    if (this.map) { this.$nextTick(() => this.map.invalidateSize()); return; }
                    this.loading = true;
                    try {
                        const L = await window.loadLeaflet();
                        await this.$nextTick();
                        const center = this.lat !== null ? [this.lat, this.lng] : this.cityCenter();
                        this.map = L.map(this.$refs.map, { zoomControl: true, attributionControl: true })
                            .setView(center, this.lat !== null ? 17 : (this.city_code ? 13 : 7));
                        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                            maxZoom: 19,
                            attribution: '&copy; OpenStreetMap',
                        }).addTo(this.map);
                        this.map.on('click', (e) => this.setPin(e.latlng.lat, e.latlng.lng, true));
                        if (this.lat !== null) this.placeMarker(this.lat, this.lng);
                        setTimeout(() => this.map.invalidateSize(), 250);
                    } catch (e) {
                        this.message = this.t('تعذّر تحميل الخريطة. تحقق من الاتصال بالإنترنت (يمكنك المتابعة بدونها).', 'Could not load the map. Check your connection (you can continue without it).');
                    } finally {
                        this.loading = false;
                    }
                },

                cityCenter() {
                    const c = window.HONEY_CITIES[this.city_code];
                    return c ? [c.lat, c.lng] : [34.8, 38.5];
                },

                cityChanged() {
                    if (this.map && this.lat === null) this.map.setView(this.cityCenter(), 13);
                },

                placeMarker(lat, lng) {
                    const L = window.L;
                    const icon = L.divIcon({ className: '', html: '<div class="honey-pin"></div>', iconSize: [0, 0] });
                    if (!this.marker) {
                        this.marker = L.marker([lat, lng], { draggable: true, icon }).addTo(this.map);
                        this.marker.on('dragend', () => { const p = this.marker.getLatLng(); this.setPin(p.lat, p.lng, true); });
                    } else {
                        this.marker.setLatLng([lat, lng]);
                    }
                },

                setPin(lat, lng, lookup) {
                    this.lat = Math.round(lat * 1e7) / 1e7;
                    this.lng = Math.round(lng * 1e7) / 1e7;
                    this.message = '';
                    if (this.map) this.placeMarker(this.lat, this.lng);
                    if (lookup) {
                        clearTimeout(this.geoTimer);
                        this.geoTimer = setTimeout(() => this.reverseGeocode(), 500);
                    }
                },

                clearPin() {
                    this.lat = null;
                    this.lng = null;
                    if (this.marker) { this.marker.remove(); this.marker = null; }
                },

                locateMe() {
                    if (!window.isSecureContext || !navigator.geolocation) {
                        this.message = this.t('تحديد الموقع التلقائي يحتاج رابطاً آمناً (https). حرّك الدبوس يدوياً على الخريطة.', 'Automatic location needs a secure (https) link. Move the pin manually instead.');
                        return;
                    }
                    this.message = this.t('جارٍ تحديد موقعك…', 'Finding your location…');
                    navigator.geolocation.getCurrentPosition(
                        (pos) => { this.setPin(pos.coords.latitude, pos.coords.longitude, true); this.map.setView([this.lat, this.lng], 17); },
                        () => { this.message = this.t('لم نتمكن من الوصول لموقعك. اسمح بالوصول للموقع أو حرّك الدبوس يدوياً.', 'We could not get your location. Allow location access or move the pin manually.'); },
                        { enableHighAccuracy: true, timeout: 10000 }
                    );
                },

                // تعبئة المنطقة والشارع من مكان الدبوس (فقط إن لم يكتبها الزبون بنفسه)
                async reverseGeocode() {
                    try {
                        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat=${this.lat}&lon=${this.lng}&accept-language=${document.documentElement.lang === 'en' ? 'en' : 'ar'}`;
                        const res = await fetch(url, { headers: { Accept: 'application/json' } });
                        if (!res.ok) return;
                        const a = (await res.json()).address || {};
                        const area = a.suburb || a.neighbourhood || a.quarter || a.city_district || a.village || a.town || a.city || '';
                        const street = [a.road, a.house_number].filter(Boolean).join(' ');
                        if (area && !this.touched.area) this.area = area;
                        if (street && !this.touched.street) this.street = street;
                    } catch (e) { /* التعبئة التلقائية اختيارية */ }
                },
            };
        }
    </script>
