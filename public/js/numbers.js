// خانات الأرقام تقبل ٠-٩ أيضاً وتحوّلها فوراً (قبل أن يقرأها Alpine)
document.addEventListener('input', (e) => {
    const box = e.target;
    if (!box.matches('[data-num]')) return;
    const clean = box.value.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/[^0-9.]/g, '');
    if (clean !== box.value) box.value = clean;
}, true);
