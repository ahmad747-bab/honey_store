{{-- أصول منتقي العنوان والخريطة (Leaflet يُحمَّل عند الحاجة). يُضمَّن مرة واحدة من head-assets. --}}
    <style>
        .address-map { height: 240px; width: 100%; background: #f5efe3; z-index: 0; }
        .map-btn { padding: .35rem .85rem; border-radius: 999px; font-size: .78rem; font-weight: 800; color: #2b1405; background: linear-gradient(135deg, #ffd361, #f2a516); box-shadow: 0 6px 14px -8px rgba(226, 138, 11, .9); }
        .map-btn-ghost { background: #fff; color: #86400e; border: 1px solid #fcd34d; box-shadow: none; }
        .gps-btn { width: 100%; display: flex; align-items: center; gap: .75rem; padding: .8rem 1rem; border-radius: 1rem; text-align: start; cursor: pointer;
                   background: linear-gradient(135deg, #fff8ec, #ffefcc); border: 1.5px solid #f2a516; color: #5a2a08; transition: transform .15s, box-shadow .15s; }
        .gps-btn:hover { box-shadow: 0 8px 20px -10px rgba(226, 138, 11, .8); transform: translateY(-1px); }
        .gps-btn:disabled { opacity: .7; cursor: progress; transform: none; }
        .gps-btn-icon { width: 2.4rem; height: 2.4rem; flex-shrink: 0; display: grid; place-items: center; border-radius: 999px; font-size: 1.15rem;
                        background: linear-gradient(145deg, #ffd361, #f2a516); box-shadow: 0 4px 10px rgba(226, 138, 11, .35); }
        .gps-btn.is-locating .gps-btn-icon { animation: gpsPulse 1s ease-in-out infinite; }
        @keyframes gpsPulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(242, 165, 22, .55); } 50% { box-shadow: 0 0 0 9px rgba(242, 165, 22, 0); } }
        .gps-note { font-size: .78rem; font-weight: 700; padding: .45rem .75rem; border-radius: .75rem; }
        .gps-note--ok { background: #ecfdf5; color: #065f46; border: 1px solid #a7f3d0; }
        .gps-note--warn { background: #fffbeb; color: #92400e; border: 1px solid #fde68a; }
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

        @php($honeyCities = collect(config('store.cities'))->map(fn ($c) => ['lat' => $c['lat'], 'lng' => $c['lng'], 'ar' => $c['ar'], 'en' => $c['en']]))
        window.HONEY_CITIES = {{ \Illuminate\Support\Js::from($honeyCities) }};

        // أسماء بديلة كما قد تعيدها OpenStreetMap (عربي/إنكليزي). الأطول أولاً حتى لا تُطابَق "دمشق" قبل "ريف دمشق"
        window.HONEY_CITY_ALIASES = {
            rif_dimashq: ['ريف دمشق', 'rif dimashq', 'rif damascus', 'rural damascus', 'damascus countryside'],
            deir_ez_zor: ['دير الزور', 'deir ez-zor', 'deir ez zor', 'deir al-zor', 'deir el-zor', 'dayr az zawr'],
            as_suwayda: ['السويداء', 'suwayda', 'sweida', 'sweyda'],
            hasakah: ['الحسكة', 'hasakah', 'hasaka', 'hassakeh'],
            quneitra: ['القنيطرة', 'quneitra', 'qunaytirah'],
            latakia: ['اللاذقية', 'latakia', 'lattakia', 'latakiyah'],
            damascus: ['دمشق', 'damascus', 'dimashq'],
            aleppo: ['حلب', 'aleppo', 'halab'],
            homs: ['حمص', 'homs', 'hims'],
            hama: ['حماة', 'حماه', 'hama', 'hamah'],
            tartus: ['طرطوس', 'tartus', 'tartous'],
            idlib: ['إدلب', 'ادلب', 'idlib', 'idleb'],
            daraa: ['درعا', 'daraa', 'deraa'],
            raqqa: ['الرقة', 'الرقه', 'raqqa', 'raqqah', 'ar-raqqah'],
        };

        // نفس حدود سوريا التي يتحقق منها الخادم (AddressRules)
        window.inSyria = (lat, lng) => lat >= 32 && lat <= 37.6 && lng >= 35.5 && lng <= 42.5;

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
                gps: '',        // '' | locating | ok | approx | error
                gpsMessage: '',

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

                /**
                 * زر "استخدم موقعي الحالي": GPS الجهاز ← دبوس + محافظة + منطقة + شارع بكبسة واحدة.
                 * يكتب فوق ما في الحقول لأن الزبون طلب ذلك صراحة، ويبقى كل شيء قابلاً للتعديل.
                 */
                useMyLocation() {
                    if (!window.isSecureContext || !navigator.geolocation) {
                        this.gps = 'error';
                        this.gpsMessage = this.t('تحديد الموقع يحتاج رابطاً آمناً (https). اختر المحافظة واكتب العنوان، أو حدّده على الخريطة.', 'Location needs a secure (https) link. Choose your governorate and type the address, or pin it on the map.');
                        return;
                    }
                    this.gps = 'locating';
                    this.gpsMessage = '';
                    navigator.geolocation.getCurrentPosition(
                        (pos) => this.applyGps(pos.coords),
                        (err) => {
                            this.gps = 'error';
                            this.gpsMessage = err.code === 1
                                ? this.t('لم تسمح بالوصول للموقع. اسمح به من إعدادات المتصفح، أو اكتب العنوان بيدك.', 'Location access was blocked. Allow it in your browser settings, or type the address.')
                                : this.t('تعذّر تحديد موقعك الآن. تأكد من تشغيل الـ GPS وحاول مجدداً، أو اكتب العنوان بيدك.', 'Could not get your location. Make sure GPS is on and try again, or type the address.');
                        },
                        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
                    );
                },

                async applyGps(coords) {
                    const { latitude: lat, longitude: lng, accuracy } = coords;
                    if (!window.inSyria(lat, lng)) {
                        this.gps = 'error';
                        this.gpsMessage = this.t('الموقع الذي حدّده جهازك خارج سوريا (قد يكون بسبب VPN). اكتب العنوان بيدك أو حدّده على الخريطة.', 'Your device reports a location outside Syria (a VPN can cause this). Type the address or pin it on the map.');
                        return;
                    }
                    this.setPin(lat, lng, false);
                    if (this.map) this.map.setView([this.lat, this.lng], 17);

                    const found = await this.reverseGeocode(true);
                    if (!this.city_code || !found.cityMatched) this.city_code = this.nearestCity(lat, lng);

                    const approx = accuracy && accuracy > 300;
                    this.gps = approx ? 'approx' : 'ok';
                    this.gpsMessage = approx
                        ? this.t(`الموقع تقريبي (حوالي ${Math.round(accuracy)} م). راجع الحقول وافتح الخريطة لتحريك الدبوس إلى باب البيت.`, `Approximate location (about ${Math.round(accuracy)} m). Check the fields and open the map to move the pin to your door.`)
                        : this.t('✓ تم تحديد عنوانك. راجع الحقول وأضف رقم البناء والطابق.', '✓ Address filled in. Check the fields and add your building and floor.');
                },

                nearestCity(lat, lng) {
                    let best = '', bestD = Infinity;
                    for (const [code, c] of Object.entries(window.HONEY_CITIES)) {
                        const d = (c.lat - lat) ** 2 + ((c.lng - lng) * Math.cos(lat * Math.PI / 180)) ** 2;
                        if (d < bestD) { bestD = d; best = code; }
                    }
                    return best;
                },

                matchCity(...names) {
                    const norm = (s) => String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[-_]/g, ' ').replace(/\s+/g, ' ');
                    const hay = norm(names.filter(Boolean).join(' | '));
                    if (!hay) return '';
                    for (const [code, aliases] of Object.entries(window.HONEY_CITY_ALIASES)) {
                        if (aliases.some(a => hay.includes(norm(a)))) return code;
                    }
                    return '';
                },

                // تعبئة المنطقة والشارع (والمحافظة مع GPS) من مكان الدبوس.
                // force = true عند زر موقعي الحالي: يكتب فوق الحقول؛ وإلا لا يلمس ما كتبه الزبون بيده.
                async reverseGeocode(force = false) {
                    const result = { cityMatched: false };
                    try {
                        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&lat=${this.lat}&lon=${this.lng}&accept-language=${document.documentElement.lang === 'en' ? 'en' : 'ar'}`;
                        const res = await fetch(url, { headers: { Accept: 'application/json' } });
                        if (!res.ok) return result;
                        // OpenStreetMap قد تعيد محارف اتجاه مخفية (RLE/PDF/LRM) حول الأسماء: نحذفها قبل الحفظ
                        const raw = (await res.json()).address || {};
                        const a = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, String(v).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()]));
                        const area = a.suburb || a.neighbourhood || a.quarter || a.city_district || a.village || a.town || a.city || '';
                        const street = [a.road, a.house_number].filter(Boolean).join(' ');
                        if (area && (force || !this.touched.area)) { this.area = area; if (force) this.touched.area = false; }
                        if (street && (force || !this.touched.street)) { this.street = street; if (force) this.touched.street = false; }
                        if (force) {
                            const code = this.matchCity(a.state, a.province, a.county, a.city, a.town);
                            if (code) { this.city_code = code; result.cityMatched = true; }
                        }
                    } catch (e) { /* التعبئة التلقائية اختيارية */ }
                    return result;
                },
            };
        }
    </script>
