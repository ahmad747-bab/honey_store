// ألوان وخطوط الموقع. بعد أي كلاس جديد في الصفحات: node resources/css/build.mjs
module.exports = {
    content: [
        './resources/views/**/*.blade.php',
        '!./resources/views/{admin,courier,supplier,track}/**',   // لها ملفات أنماط خاصة
    ],
    theme: {
        extend: {
            fontFamily: {
                sans: ['Cairo', 'sans-serif'],
                display: ['"El Messiri"', 'Cairo', 'sans-serif'],
            },
            colors: {
                honey: { 50: '#fff8ec', 100: '#ffefcc', 200: '#ffdc8f', 300: '#ffc94d', 400: '#f9b021', 500: '#ee960c', 600: '#cf7206', 700: '#a65109', 800: '#86400e', 900: '#6e350f', 950: '#2b1405' },
            },
        },
    },
};
