# Futbolsim önizleme kurulumu

Node.js 22 veya üstüyle `npm ci` çalıştır. `.env.example` dosyasını `.env.local` olarak kopyala. Supabase URL ve publishable key değerlerini gir. Yerelde `npm run dev`, yayın öncesinde `npm run build` çalıştır. Vercel'de geliştirme dalına ait Preview ortamını kullan.

## Kimlik doğrulama

Supabase Authentication bölümünde Email, e-posta doğrulaması ve Anonymous Sign-Ins seçeneklerini etkinleştir. Misafir oturumları için Supabase Auth hız sınırlarını yapılandır. Auth URL Configuration'a güvenilir önizleme adresinin `/auth/callback` adresini ve şifre akışındaki `?next=password` dönüşünü ekle. E-posta gönderimini gerçek alıcılara açmadan önce doğrulanmış SMTP kur. Anonim oturum e-posta ile yükseltildiğinde kullanıcı kimliği ve maç kaydı korunur. Tarayıcı verilerini silmek yeni misafir hesabına izin verebilir.

Google Cloud'da web OAuth istemcisi oluştur. Supabase Google sağlayıcısında gösterilen callback adresini Google'a kaydet. Client ID ve secret değerlerini Supabase Auth sağlayıcı ekranında tanımla. Google secret'ını Vercel'in public ortamına girme.

## Veritabanı ve yönetici

Yeni ortamda Supabase CLI ile doğru proje ref'ine bağlan, `supabase migration list` ile geçmişi karşılaştır, ardından `supabase db push` çalıştır. Mevcut projede uygulanmış migration'ları tekrar çalıştırma. İlk yönetici için önce normal kayıt ve e-posta doğrulaması yap. Yetkili proje sahibi, Supabase SQL Editor içinde doğrulanmış hesabın Auth UUID'sini kullanarak aşağıdaki işlemi yürütür.

```sql
update public.fs_profiles p set is_admin = true
from auth.users u
where p.user_id = u.id and u.id = '<doğrulanmış-kullanıcı-uuid>'::uuid
  and u.email_confirmed_at is not null and not u.is_anonymous
returning p.user_id;
```

## Shopier ve ticari yayın

Ödemeler kapalıdır. Mağaza fiyatları kuruş cinsindendir. Sağlayıcı onayı sonrası resmî dokümandan ödeme oluşturma, imzalı bildirim, iade ve mutabakat kurallarını doğrula. Başarılı ve doğrulanmış sağlayıcı işlemini tek bir veritabanı transaction'ında sipariş ve hak tanımıyla eşleştir. Test siparişlerini gerçek gelirden ayrı tut. Ortam değişkenini değiştirmek tek başına ödeme almayı açmaz.

Şirket ve iletişim bilgilerini tamamla, yasal metinleri ve takım/organizasyon logolarının ticari kullanım haklarını incelet. Vercel Hobby kişisel ve ticari olmayan kullanım içindir. Ticari açılıştan önce hesabın planını ve sağlayıcı koşullarını doğrula. [Vercel Hobby](https://vercel.com/docs/plans/hobby)

Videolar kullanıcının cihazında hazırlanır. Tarayıcıdaki fizik ve çizim kodunu incelemek veya değiştirmek mümkündür. RLS, sunucu yetkileri ve işlem limitleri hesap verilerini korur. İstemciden gelen maç sonuçları bağımsız olarak doğrulanmış spor verisi değildir.
