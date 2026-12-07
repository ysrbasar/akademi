import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'Guclu-Parola-2026';
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function register(page: Page, role: 'Veliyim' | 'Öğretmenim', email: string) {
  await page.goto('/kayit');
  await page.getByRole('radio', { name: new RegExp(role) }).click();
  await page.getByLabel('Adınız', { exact: true }).fill('Deneme');
  await page.getByLabel('Soyadınız').fill('Kullanıcı');
  await page.getByLabel('E-posta adresiniz').fill(email);
  await page.getByLabel('Parola', { exact: true }).fill(PASSWORD);
  await page.getByRole('checkbox').first().click();
  await page.getByRole('button', { name: 'Hesabımı oluştur' }).click();
}

test.describe('Herkese açık sayfalar', () => {
  test('ana sayfa öne çıkan öğretmenleri ve aramayı gösterir', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.goto('/ogretmenler');
    await expect(page.locator('a[href^="/ogretmen/"]').first()).toBeVisible();
    await page.locator('a[href^="/ogretmen/"]').first().click();
    await expect(page).toHaveURL(/\/ogretmen\//);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('oturumsuz panel erişimi girişe yönlendirir', async ({ page }) => {
    await page.goto('/panel/veli');
    await expect(page).toHaveURL(/\/giris\?next=%2Fpanel%2Fveli/);
  });
});

test.describe('Veli akışı', () => {
  test('kayıt → panel turu → öğrenci ekle → öğrenci girişi → öğrenci paneli', async ({ page, browser }) => {
    const email = `veli-${uid()}@e2e.odak.local`;
    await register(page, 'Veliyim', email);
    await expect(page).toHaveURL(/\/panel\/veli/);

    // Panel turu ilk girişte otomatik açılır; ilerletip atlıyoruz.
    const tour = page.getByRole('dialog', { name: /Odak’a hoş geldiniz|Öğrenci profili/ });
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /İleri/ }).click();
    await page.getByRole('button', { name: 'Atla', exact: true }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    void tour;

    await expect(page.getByText('E-posta adresinizi doğrulayın')).toBeVisible();

    await page.locator('[data-tour="students"]').getByRole('button', { name: 'Öğrenci ekle' }).click();
    const dlg = page.getByRole('dialog', { name: 'Öğrenci ekle' });
    await dlg.getByLabel('Ad', { exact: true }).fill('Ece');
    await dlg.getByLabel('Doğum tarihi').fill('2013-04-12');
    await dlg.getByLabel('Sınıf seviyesi').selectOption({ index: 8 });
    await dlg.getByLabel('Hedef').selectOption('lgs');
    await dlg.getByRole('button', { name: 'Öğrenciyi ekle' }).click();
    await expect(page.getByText('Öğrenci profili oluşturuldu.')).toBeVisible();
    await expect(page.locator('[data-tour="students"]').getByText('Ece', { exact: false })).toBeVisible();

    const username = `ece.${uid()}`.slice(0, 20);
    await page.getByRole('button', { name: 'Ece için işlemler' }).click();
    await page.getByRole('menuitem', { name: 'Öğrenci girişi oluştur' }).click();
    const ld = page.getByRole('dialog', { name: 'Öğrenci girişi oluştur' });
    await ld.getByLabel('Kullanıcı adı').fill(username);
    await ld.getByLabel('Parola').fill(PASSWORD);
    await ld.getByRole('button', { name: 'Girişi oluştur' }).click();
    await expect(page.getByText('Giriş oluşturuldu')).toBeVisible();
    await page.getByRole('button', { name: 'Tamam' }).click();

    // Öğrenci ayrı bir tarayıcı oturumunda kullanıcı adıyla girer.
    const ctx = await browser.newContext();
    const sp = await ctx.newPage();
    await sp.goto('/giris');
    await sp.getByLabel('E-posta veya kullanıcı adı', { exact: true }).fill(username);
    await sp.getByLabel('Parola', { exact: true }).fill(PASSWORD);
    await sp.getByRole('button', { name: 'Giriş yap' }).click();
    await expect(sp).toHaveURL(/\/panel\/ogrenci/);
    await expect(sp.getByRole('heading', { name: 'Merhaba Ece!' })).toBeVisible();
    // Öğrenci veli paneline giremez: kendi paneline geri yönlendirilir.
    await sp.goto('/panel/veli');
    await expect(sp).toHaveURL(/\/panel\/ogrenci/);
    await ctx.close();

    // Çıkış
    await page.getByRole('button', { name: 'Hesap menüsü' }).click();
    await page.getByRole('menuitem', { name: 'Çıkış yap' }).click();
    await expect(page).toHaveURL(/\/giris/);
  });
});

test.describe('Öğretmen akışı', () => {
  test('kayıt → panel → profil düzenle ve kaydet', async ({ page }) => {
    await register(page, 'Öğretmenim', `ogretmen-${uid()}@e2e.odak.local`);
    await expect(page).toHaveURL(/\/panel\/ogretmen/);
    await page.getByRole('button', { name: 'Atla', exact: true }).click();
    await expect(page.getByText('Profil tamamlanma')).toBeVisible();
    await expect(page.getByText('Profiliniz henüz yayında değil')).toBeVisible();

    await page.getByRole('link', { name: 'Profili düzenle' }).first().click();
    await expect(page).toHaveURL(/\/panel\/ogretmen\/profil/);
    await page.getByLabel('Profil başlığı').fill('Deneyimli LGS matematik öğretmeni');
    await page.getByLabel('Kendinizi tanıtın').fill('Matematik öğretmeniyim. Öğrencilerimle konu eksiklerini birlikte belirleyip düzenli tekrar ve soru çözümüyle ilerliyoruz.');
    await page.getByLabel('Deneyim (yıl)').fill('6');
    await page.getByLabel('Saatlik ücret (TL)').fill('750');
    await page.getByRole('button', { name: 'Kaydet' }).first().click();
    await expect(page.getByText('Profiliniz kaydedildi.')).toBeVisible();

    await page.getByRole('checkbox', { name: 'Matematik' }).first().click();
    await page.getByRole('button', { name: 'Kaydet' }).nth(1).click();
    await expect(page.getByText('Ders ve seviye bilgileriniz kaydedildi.')).toBeVisible();
  });
});

test.describe('Yönetim', () => {
  test('yönetici MFA kurmadan panele erişemez', async ({ page }) => {
    test.skip(!process.env.E2E_ADMIN_EMAIL || !process.env.E2E_ADMIN_PASSWORD, 'E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD verilmedi');
    await page.goto('/giris');
    await page.getByLabel('E-posta veya kullanıcı adı', { exact: true }).fill(process.env.E2E_ADMIN_EMAIL!);
    await page.getByLabel('Parola', { exact: true }).fill(process.env.E2E_ADMIN_PASSWORD!);
    await page.getByRole('button', { name: 'Giriş yap' }).click();
    await expect(page).toHaveURL(/\/hesap\/guvenlik\?mfa=zorunlu/);
    await expect(page.getByText('Devam etmek için iki adımlı doğrulamayı kurun')).toBeVisible();
    await page.goto('/yonetim');
    await expect(page).toHaveURL(/\/hesap\/guvenlik/);
  });
});

test.describe('Mobil @mobil', () => {
  test('panel alt menüsü ve tur alttan açılan sayfa olarak görünür @mobil', async ({ page }) => {
    await register(page, 'Veliyim', `veli-m-${uid()}@e2e.odak.local`);
    await expect(page).toHaveURL(/\/panel\/veli/);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Atla', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Hızlı menü' })).toBeVisible();
    await page.getByRole('button', { name: 'Menüyü aç' }).click();
    await expect(page.getByRole('dialog', { name: 'Menü' })).toBeVisible();
    // Yatay taşma olmamalı.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow).toBe(false);
  });
});
