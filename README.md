# Yurt QR Giriş Sistemi

Öğrencilerin okuldan yurda döndüklerinde **kişiye özel QR kodları** okutarak yurda giriş saatlerini anlık olarak kaydeden, çoklu kurum destekli web uygulaması.

## Özellikler

- **Öğrenci QR Giriş Ekranı (`/giris/[token]`)**: Öğrenci kendi telefonuyla girişteki listeden QR kodunu okuttuğunda ekranda adı görünür, **"Yurda Giriş Yap"** butonuna bastığında o tarihteki giriş saati kaydedilir ve **"Yurda Giriş Yaptı"** mesajı çıkar.
- **Kiosk QR Okuyucu Modu (`/kiosk`)**: Yurt girişinde sabit tablet, bilgisayar kamerası veya USB barkod/QR okuyucu ile öğrencilerin QR kod okutup giriş yapabilmesi için özel tam ekran modu.
- **Mükerrer Giriş Engeli**: Aynı öğrencinin aynı gün içinde ikinci kez giriş yapması veritabanı düzeyinde engellenir; tekrar okutulduğunda mevcut giriş saati gösterilir.
- **Çoklu Kurum & Yetkilendirme**:
  - **Sistem Admini**: Birden fazla yurt/kurum tanımlayabilir, her kuruma yönetici atayabilir ve tüm kurumları izleyebilir.
  - **Kurum Admini**: Yalnızca kendi kurumunun öğrencilerini, QR listesini ve günlük yoklama kayıtlarını yönetir.
- **Excel / CSV Toplu Öğrenci Yükleme**: Hazır Excel şablonu indirilip yüzlerce öğrenci tek seferde yüklenebilir; her öğrenciye otomatik benzersiz QR kod üretilir.
- **Yazdırılabilir A4 QR Listesi (`/admin/qr-listesi`)**: Öğrencilerin isimleri ve karşılarında QR kodlarının bulunduğu A4 baskıya hazır liste (tek sütun liste veya 2 sütunlu kart düzeni).
- **Günlük Yoklama Raporu & Excel Dışa Aktarma (`/admin/raporlar`)**: Seçilen tarihteki giriş yapanlar, henüz gelmeyenler, geç kalanlar (kurumun belirlediği son giriş saatine göre) ve tek tıkla `.xlsx` rapor indirme.

## Teknoloji Yığını

- **Next.js (App Router) + TypeScript + Tailwind CSS**
- **Prisma ORM + SQLite** (canlıya alınırken `prisma/schema.prisma` içindeki `provider = "postgresql"` ayarıyla PostgreSQL/Supabase'e kolayca geçirilebilir)
- **QR Oluşturma & Okuma**: `qrcode` ve `html5-qrcode`
- **Excel İşlemleri**: `xlsx`

## Kurulum

```bash
# 1. Bağımlılıkları yükleyin
npm install

# 2. Ortam değişkenlerini hazırlayın
cp .env.example .env

# 3. Veritabanını oluşturun ve örnek verileri yükleyin
npm run db:setup

# 4. Geliştirme sunucusunu başlatın
npm run dev
```

Uygulama `http://localhost:3000` adresinde çalışacaktır.

## Vercel'de Canlıya Alma (PostgreSQL)

1. Bu depoyu GitHub'a gönderin (`git push -u origin main`).
2. [Vercel](https://vercel.com) panelinde **Add New → Project** bölümünden `qrg-r-s` deposunu içe aktarın.
3. Ücretsiz bir bulut PostgreSQL veritabanı oluşturun (Vercel içindeki **Storage → Create Database → Neon / Prisma Postgres** veya **Supabase**).
4. Vercel proje ayarlarında (**Settings → Environment Variables**) şu değişkenleri tanımlayın:
   - `DATABASE_URL`: PostgreSQL bağlantı adresiniz (`postgresql://...`)
   - `JWT_SECRET`: Uzun, rastgele bir gizli anahtar (örn. 32+ karakter)
5. **Deploy** butonuna basın. `vercel.json` içindeki `npm run vercel-build` komutu tabloları otomatik olarak oluşturur (`prisma db push`). İlk girişte veritabanı boşsa varsayılan **Sistem Admini** ve **Kurum Admini** hesapları otomatik oluşturulur.

## Varsayılan Test Hesapları

- **Sistem Admini**: `admin@yurtqr.com` / `Admin123!`
- **Kurum Admini** (Atatürk Öğrenci Yurdu): `kurum@yurtqr.com` / `Kurum123!`
