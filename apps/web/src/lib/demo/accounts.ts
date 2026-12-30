/** Demo modunun hazır hesapları. Tüm demo hesaplarının parolası aynıdır ve giriş ekranında yazar. */
export const DEMO_PASSWORD = 'Demo2026odak';
export const DEMO_ACCOUNTS = [
  { label: 'Veli', identifier: 'veli@demo.odak.local', description: 'Deniz Çelik · 2 öğrenci' },
  { label: 'Öğretmen', identifier: 'elif.aydin@demo.odak.local', description: 'Elif Aydın · LGS Matematik' },
  { label: 'Öğrenci', identifier: 'ece.demo', description: 'Ece · 8. sınıf, veliye bağlı hesap' },
  { label: 'Yönetici', identifier: 'yonetici@demo.odak.local', description: 'İki adımlı doğrulamalı yönetici' },
] as const;
