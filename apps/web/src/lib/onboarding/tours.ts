/**
 * Panel öğreticileri — tek merkezden tanımlanır, tek motor (OnboardingProvider) tarafından oynatılır.
 * `target`: ekrandaki öğenin data-tour değeri. Öğe yoksa (ör. mobilde gizli) adım ortada gösterilir.
 * Henüz geliştirilmemiş özellikler anlatılırken bu durum açıkça belirtilir.
 */
export type TourKey = 'parent' | 'teacher' | 'student';

export interface TourStep {
  target?: string;
  title: string;
  body: string;
}

export const TOURS: Record<TourKey, { title: string; home: string; steps: TourStep[] }> = {
  parent: {
    title: 'Veli paneli turu',
    home: '/panel/veli',
    steps: [
      { title: 'Veli paneliniz', body: 'Çocuğunuzun eğitimiyle ilgili her şey burada: öğrenci profilleri, dersler, ödevler ve gelişim. Bu kısa tur 10 adım sürer; istediğiniz an atlayabilirsiniz.' },
      { target: 'students', title: 'Öğrenci profili oluşturun', body: '“Öğrenci ekle” ile her çocuğunuz için ayrı profil açın. Sınıf ve hedef bilgisi, size uygun öğretmenleri önermemize yardımcı olur. Dilerseniz çocuğunuza kullanıcı adıyla giriş de tanımlayabilirsiniz.' },
      { target: 'search', title: 'Ders arayın', body: 'Ders ve sınıf seviyesini seçerek öğretmen arayın. Filtrelerle ücret, deneyim ve doğrulama durumuna göre daraltabilirsiniz.' },
      { target: 'search', title: 'Öğretmenleri karşılaştırın', body: 'Öğretmen kartlarında ücret, deneyim, eğitim, rozetler ve gerçek veli değerlendirmeleri yan yana görünür. Sıralama ücretle değil, ölçülebilir ölçütlerle yapılır.' },
      { target: 'search', title: 'Doğrulama rozetleri', body: '“Kimliği doğrulandı”, “Eğitimi doğrulandı” ve “Deneyimi incelendi” rozetleri yalnızca ekibimiz belgeleri incelediğinde verilir. Öğretmen beyanları ayrıca belirtilir.' },
      { target: 'lessons', title: 'Tanışma dersi', body: 'Öğretmen profilinden 30 dakikalık tanışma dersi planlarsınız; öğretmen seviyeyi belirler ve bir plan önerir. Online rezervasyon geliştirme planının 4. fazında açılacak.' },
      { target: 'payments', title: 'Ödemeler ve ders kredileri', body: 'Ödemeleriniz, paketleriniz ve faturalarınız burada görünecek. Kart bilgileriniz Odak’ta saklanmaz. Ödeme modülü 6. fazda açılacak.' },
      { target: 'lessons', title: 'Ders bağlantısı', body: 'Ders onaylandığında Zoom bağlantısı yalnızca size ve öğrencinize bu alanda görünür; ders saati yaklaşınca “Derse katıl” butonu belirginleşir.' },
      { target: 'progress', title: 'Gelişim karnesi', body: 'Her dersten sonra öğretmenin onayladığı özet, işlenen konular, güçlü ve geliştirilecek alanlar ile ödevler burada toplanır.' },
      { target: 'notifications', title: 'Bildirim tercihleri', body: 'E-posta ve WhatsApp bildirimlerini buradan yönetirsiniz. WhatsApp yalnızca sizin açık izninizle ve resmi WhatsApp Business altyapısıyla kullanılır. Turu yardım menüsünden yeniden başlatabilirsiniz.' },
    ],
  },
  teacher: {
    title: 'Öğretmen paneli turu',
    home: '/panel/ogretmen',
    steps: [
      { target: 'profile', title: 'Profilinizi tamamlayın', body: 'Başlık, tanıtım yazısı, dersler, seviyeler ve ücret. Tamamlanma yüzdesi ve eksik alanlar burada görünür; dolu profiller aramalarda daha üstte yer alır.' },
      { target: 'documents', title: 'Eğitim belgeleri', body: 'Kimlik ve diploma gibi belgeleri güvenli alana yükleyeceksiniz. Belgeler herkese açık değildir; yalnızca yetkili ekip görür. Belge yükleme 2. fazda açılacak.' },
      { target: 'verification', title: 'Doğrulama süreci', body: 'E-posta, telefon, kimlik, eğitim ve yönetici onayı adımlarını buradan takip edersiniz. Doğrulanan bilgiler profilinizde rozetle gösterilir.' },
      { target: 'profile', title: 'Branş ve ücret', body: '“Profili düzenle” ekranından verdiğiniz dersleri, sınıf seviyelerini ve saatlik ücretinizi belirlersiniz.' },
      { target: 'calendar', title: 'Takvim', body: 'Haftalık müsaitliğinizi, tatil ve izin günlerinizi buradan yöneteceksiniz. Aynı saate iki rezervasyon alınamaz. Takvim 4. fazda açılacak.' },
      { target: 'requests', title: 'Rezervasyonlar', body: 'Yeni ders talepleri burada listelenir; tek dokunuşla onaylarsınız.' },
      { target: 'lessons', title: 'Zoom dersleri', body: 'Rezervasyon onaylandığında Zoom toplantısı otomatik oluşturulur; katılım bilgileri yalnızca size ve öğrenciye görünür.' },
      { target: 'lessons', title: 'Ders sonrası özet', body: 'Her dersten sonra işlenen konuları, güçlü ve eksik alanları, ödevleri girersiniz. Özet onayınızdan sonra veliye gider.' },
      { target: 'earnings', title: 'Kazanç ve hakediş', body: 'Brüt ders ücreti, platform komisyonu, ödeme kuruluşu kesintisi ve net kazancınız ayrı kalemler halinde gösterilir.' },
      { target: 'notifications', title: 'Bildirim tercihleri', body: 'Yeni rezervasyon ve hatırlatma bildirimlerini e-posta ve WhatsApp üzerinden almak için tercihlerinizi buradan yönetin. Turu yardım menüsünden yeniden başlatabilirsiniz.' },
    ],
  },
  student: {
    title: 'Öğrenci paneli turu',
    home: '/panel/ogrenci',
    steps: [
      { target: 'schedule', title: 'Ders programın', body: 'Yaklaşan derslerin burada tarih ve saatiyle listelenir.' },
      { target: 'teachers', title: 'Öğretmenlerin', body: 'Ders aldığın öğretmenleri burada görürsün.' },
      { target: 'next-lesson', title: 'Derse katılmak', body: 'Ders saati geldiğinde burada büyük bir “Derse katıl” butonu belirir. Tek dokunuş yeter.' },
      { target: 'next-lesson', title: 'Zoom bağlantısı', body: 'Ders bağlantısı yalnızca sana, velinize ve öğretmenine görünür. Bağlantıyı kimseyle paylaşma.' },
      { target: 'homework', title: 'Ödevlerin', body: 'Öğretmeninin verdiği ödevler teslim tarihleriyle burada olur.' },
      { target: 'notes', title: 'Ders notların', body: 'Her dersten sonra öğretmeninin hazırladığı özetleri buradan okuyabilirsin.' },
      { target: 'progress', title: 'Gelişimin', body: 'Hangi konularda ilerlediğini ve sıradaki hedefini burada görürsün. Turu istediğin zaman yardım menüsünden yeniden başlatabilirsin.' },
    ],
  },
};

export function tourForRoles(roles: string[]): TourKey | null {
  if (roles.includes('teacher')) return 'teacher';
  if (roles.includes('parent')) return 'parent';
  if (roles.includes('student')) return 'student';
  return null;
}
