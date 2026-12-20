# Standup Platform

**Türkçe** | [English](README.en.md)

Neon Apps Academy bitirme projem olarak geliştirdiğim, günlük stand-up toplantılarına alternatif, eş zamansız ekip iletişim platformu. Çalışanlar gün içinde kısa bir durum raporu paylaşabilir; yöneticiler ekibin ilerlemesini, eksik raporları ve işi engelleyen sorunları tek yerden takip edebilir.

## Canlı demo

**[Uygulamayı incele](https://standup-platform-seven.vercel.app/)** · **[Portföyüm](https://barisilhan.vercel.app/)**

Giriş ekranında **Employee (Çalışan)** veya **Manager (Yönetici)** seçenekleriyle hesap oluşturmadan uygulamayı deneyebilirsiniz. Rapor oluşturma, düzenleme, sürüm geçmişi ve yönetici filtreleri örnek verilerle kullanılabilir. Rol değiştirdiğinizde aynı oturumdaki örnek veriler korunduğu için iki ekranın işleyişini birlikte inceleyebilirsiniz.

Demo verileri yalnızca tarayıcı oturumunda saklanır; çıkış yapıldığında veya bir saatlik oturum sona erdiğinde sıfırlanır. Canlı PostgreSQL veritabanına yazılmaz. Standart giriş ise gerçek NestJS API'sini ve Socket.IO bağlantısını kullanır.

## Özellikler

- **Çalışan:** Günlük olarak dün yapılan işleri, bugün planlanan işleri ve varsa engelleri bildirir. Bir tarih için tek rapor oluşturabilir ve kendi raporunu düzenleyebilir.
- **Yönetici:** Ekip raporlarını, kritik engelleri, eksik bildirimleri ve istatistikleri görüntüler. Tarih, ekip ve durum bazında filtreleme yapabilir; çalışma günleri ve rapor zaman aralığını yapılandırabilir.
- **Gerçek zamanlı bildirim:** Rapor oluşturulduğunda veya değiştirildiğinde, ilgili kullanıcılar Socket.IO üzerinden haberdar edilir. Yeni kritik engeller yöneticilere iletilir; ekranı elle yenilemek gerekmez.
- **Veri bütünlüğü:** Rapor güncellenirken önceki sürümü saklanır. Aynı kaydın farklı cihazlardan eş zamanlı düzenlenmesi durumunda eski veriler sessizce yeni verinin üzerine yazılmaz.
- **Yetkilendirme:** JWT ile kimlik doğrulama ve çalışan/yönetici rollerine göre sunucu tarafında erişim kontrolü.

## Kullanılan teknolojiler

| Katman | Teknolojiler |
| --- | --- |
| Ön yüz | Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui |
| Form ve durum yönetimi | React Hook Form, Zod, Zustand, TanStack Query, Axios, next-themes |
| Sunucu tarafı | NestJS 11 (Express), REST API, JWT, Zod, nestjs-zod, Swagger |
| Veri katmanı | PostgreSQL, Drizzle ORM, Redis |
| Gerçek zamanlı iletişim | Socket.IO, Redis bağdaştırıcısı |
| Altyapı ve dağıtım | Docker, Docker Compose, Nginx, Google Cloud, Vercel, Neon, Upstash |
| Geliştirme ve otomasyon | pnpm, ESLint, GitHub Actions, Jest |

## Mimari

Kök dizinde iki uygulama bulunur:

- `frontend/`: Next.js uygulaması; kimlik doğrulama, çalışan rapor formu, yönetici paneli ve rapor geçmişi ekranlarını içerir.
- `backend/`: NestJS API; kullanıcılar, kimlik doğrulama, günlük raporlar, veri erişimi, önbellek ve WebSocket modüllerini içerir.

Sunucu tarafında katmanlı mimari ve veri erişim katmanı yaklaşımını kullandım:

- **Controller:** HTTP isteklerini karşılar ve doğrulanan veriyi servis katmanına iletir.
- **Service:** İş kurallarını ve akışları yönetir.
- **Repository:** Drizzle ORM ile PostgreSQL veri erişimini yönetir.

Yapılandırma değişkenleri uygulama başlangıcında Zod ile doğrulanır. Redis; önbellekleme, istek sınırlandırma ve birden fazla sunucu örneği arasında bildirim iletimi için kullanılır.

### Gerçek zamanlı iletişim

Akademi projesinde özellikle üzerinde durduğum ikinci görev, kritik engellerin gerçek zamanlı iletilmesiydi.

Socket.IO bağlantısı JWT ile doğrulanır. Kullanıcı kendi kimliğine ve rolüne ait odalara katılır. `update_changed` olayı rapor değişikliklerini, `new_blocker` olayı ise kritik engelleri iletir. Redis yayın/abonelik altyapısı farklı sunucu örnekleri arasındaki iletimi sağlar. Bağlantı yeniden kurulduğunda istemci verileri tekrar çeker.

Yönetici panelinde kısa aralıklarla gelen olaylar birleştirilerek tek bir bildirim gösterilir; yeni raporlar, düzenlemeler ve kritik engeller ayrı sayılır. Aynı rapor sürümüne ait olaylar tekrarlanmaz. Bildirim menüsünde okunmamış sayısı, bildirim ekranında ise açık oturumdaki son 50 olay görüntülenir. Demo yönetici ekranındaki örnek bildirim düğmesi bu akışı canlı veritabanına bağlanmadan gösterir.

### Veri bütünlüğü ve sürüm geçmişi

Akademi projesinde üzerinde durduğum üçüncü görev veri bütünlüğüydü.

- `daily_updates` tablosu günlük raporları, `update_versions` tablosu önceki sürümleri JSON olarak tutar.
- Rapor değişikliği ve sürüm kaydı aynı Drizzle veritabanı işlemi içinde gerçekleştirilir; işlem başarısız olursa ikisi de geri alınır.
- `user_id` ve tarih çiftindeki benzersizlik kısıtı aynı gün ikinci bir rapor oluşturulmasını önler.
- Düzenleme isteği güncel `revision` değerini `expectedRevision` olarak gönderir. Başka bir cihaz önce kaydetmişse API HTTP 409 döndürür; eski değişiklik yeni kaydın üzerine yazılmaz.

## Canlıya alma geçmişi

### İlk dağıtım: Akademi projesi, Google Cloud

Akademi bitirme çalışması sırasında uygulamayı Google Cloud üzerinde Debian tabanlı bir sanal makineye dağıttım:

1. Sabit harici IP adresi olan bir VM oluşturdum ve SSH anahtarıyla bağlandım.
2. UFW üzerinde yalnızca `22`, `80` ve `443` portlarına izin verdim.
3. Docker ve Docker Compose kurup depoyu sunucuya aldım; yapılandırma değişkenlerini hazırladım.
4. Ön yüzü, sunucu uygulamasını, PostgreSQL'i ve Redis'i konteyner olarak çalıştırdım.
5. Nginx ters vekil sunucusuyla `/` adresini ön yüze (3000), `/api/` ve `/socket.io/` adreslerini sunucu uygulamasına (3001) yönlendirdim.
6. DuckDNS ile alan adını sabit IP'ye bağladım ve Certbot ile HTTPS sertifikası oluşturdum.

Akademi döneminde kullanılan adres: `https://standup-platform.duckdns.org` (geçmiş dağıtım). Güncel erişim adresi aşağıdaki Vercel bağlantısıdır.

### Güncel dağıtım: Vercel, Neon ve Upstash

Projeyi portföy üzerinden kolayca incelenebilir hâle getirmek için Vercel üzerinde ön yüz ve sunucu tarafını ayrı projeler olarak dağıttım. PostgreSQL ve Redis hizmetlerini yönetilen bulut servislerinden kullanıyorum.

| Hizmet | Görev |
| --- | --- |
| Vercel – ön yüz | [Next.js uygulaması](https://standup-platform-seven.vercel.app/) |
| Vercel – sunucu tarafı | [NestJS API durum kontrolü](https://standup-platform-backend.vercel.app/api/health) |
| Neon | Yönetilen PostgreSQL veritabanı |
| Upstash | Redis önbelleği, istek sınırlandırma ve yayın/abonelik |

Ön yüz ve sunucu uygulaması için Vercel'de ayrı proje oluşturulur. Kök dizinler sırasıyla `frontend/` ve `backend/` olarak seçilir. Sunucu uygulamasının veritabanı ve Redis bağlantıları, JWT anahtarı ve diğer gizli değişkenleri Vercel proje ayarlarından yapılandırılır. Ön yüzün bağlantı adresleri:

```dotenv
NEXT_PUBLIC_API_URL=https://standup-platform-backend.vercel.app/api
NEXT_PUBLIC_WS_URL=https://standup-platform-backend.vercel.app
```

Sunucu uygulamasında `FRONTEND_URL` güncel ön yüz adresine ayarlanır. Neon bağlantısı için TLS kullanılır ve veritabanı şema değişiklikleri dağıtımdan önce uygulanır. Vercel Redis Marketplace bağlantısının adı `STANDUP` olduğunda `STANDUP_REDIS_URL`, `REDIS_URL` değerine göre önceliklidir.

Güncel dağıtım ücretsiz hizmet katmanları üzerinden hazırlanmıştır. Kullanım sınırları ve servis koşulları sağlayıcılara bağlıdır. Gizli bağlantı bilgileri depoda tutulmaz.

## Yerel geliştirme

Gereksinimler: Node.js 20+, pnpm 10 ve PostgreSQL ile Redis (yerel veya Docker üzerinden). 

```bash
git clone https://github.com/barslhn/Standup-Platform.git
cd Standup-Platform

cd backend
pnpm install --frozen-lockfile
cd ../frontend
pnpm install --frozen-lockfile
```

Yerel çalıştırmada `backend/.env`, ön yüz için `frontend/.env.local`; tüm servisler Docker Compose ile çalıştırıldığında kök dizindeki `.env` dosyası kullanılır.

### Yapılandırma değişkenleri

| Değişken | Açıklama |
| --- | --- |
| `DATABASE_URL` | PostgreSQL bağlantı adresi (şema değişiklikleri ve yönetici oluşturma için de açıkça tanımlanır) |
| `REDIS_URL` / `STANDUP_REDIS_URL` | Redis bağlantı adresi; yayın/abonelik desteklemelidir |
| `JWT_SECRET` / `JWT_EXPIRES_IN` | JWT anahtarı (en az 32 karakter) ve geçerlilik süresi |
| `FRONTEND_URL` | Tarayıcıdan gelen isteklere izin verilen ön yüz adresi |
| `PORT`, `NODE_ENV` | Sunucu portu ve çalışma ortamı |
| `SWAGGER_USER`, `SWAGGER_PASSWORD` | Korunan API belgelerine erişim bilgileri |
| `RESEND_API_KEY`, `MAIL_FROM` | Şifre sıfırlama e-postaları için Resend yapılandırması |
| `NEXT_PUBLIC_API_URL` | Ön yüzün API adresi (yerelde `http://localhost:3001/api`) |
| `NEXT_PUBLIC_WS_URL` | WebSocket adresi (yerelde `http://localhost:3001`) |

Veritabanı ve Redis hazır olduğunda, `DATABASE_URL` kabuk ortamına aktarılarak depo kök dizininden sunucu uygulamasında şema değişiklikleri uygulanır:

```bash
cd backend
pnpm exec drizzle-kit migrate
pnpm start:dev
```

Ayrı bir terminalde, depo kök dizininden:

```bash
cd frontend
pnpm dev
```

- Ön yüz: `http://localhost:3000`
- API: `http://localhost:3001/api`
- Swagger: `http://localhost:3001/api/docs`
- Durum kontrolü: `http://localhost:3001/api/health`

### Docker Compose ile çalıştırma

Kök dizindeki `Dockerfile` ve `Dockerfile.frontend` çok aşamalı Node.js 20 Alpine imajlarını kullanır. Ön yüz, Next.js bağımsız çalıştırılabilir derleme çıktısıyla çalışır. PostgreSQL 16 ve Redis 7 verileri kalıcı birimlerde tutulur.

`docker-compose.yml` dosyasındaki yerel bağlantıları dikkate alarak kök `.env` dosyasını hazırlayın. Konteyner içinden PostgreSQL ve Redis servislerine `postgres:5432` ve `redis:6379` adresleriyle erişilir. Yerel makineden PostgreSQL'e `127.0.0.1:5433` üzerinden bağlanılır. Ön yüz adresleri derleme sırasında ayarlanır.

```bash
docker compose up -d --build postgres redis
# Hedef veritabanında gerekli şema değişikliklerini uygulayın.
docker compose up -d --build
docker compose logs -f backend
docker compose logs -f frontend
```

`docker compose down` ile servisler durdurulur; kalıcı birimler silinmedikçe raporlar korunur.

## Güvenlik ve dağıtım notları

- Herkese açık kayıt yalnızca çalışan hesabı oluşturur. Gerçek yönetici hesabı, şema değişiklikleri uygulandıktan sonra `backend/` dizininde `pnpm create:manager` komutuyla yetkili kişi tarafından oluşturulur. `DATABASE_URL`, `MANAGER_EMAIL`, `MANAGER_NAME` ve güçlü `MANAGER_PASSWORD` değerleri kabuk ortamından sağlanır; depoya eklenmez.
- Çalışanlar yalnızca kendi raporlarına ve geçmişlerine erişir. Yöneticiler ekip raporlarını görüntüler.
- Rapor tarihleri ve çalışma saatleri `Europe/Istanbul` saat diliminde değerlendirilir.
- Barındırılan Redis bağlantısı gizli tutulmalı ve TLS kullanmalıdır. WebSocket bağlantılarının çalıştığı dağıtım ortamında doğrulanması gerekir.
- `GET /api/health` sunucu uygulamasının çalıştığını gösterir; veritabanının hazır olduğunu tek başına doğrulamaz.
- Üretim ortamında Swagger belgeleri HTTP temel kimlik doğrulamasıyla korunur. Gerçek kullanıcı verileri herkese açık demo veya test ortamına bağlanmaz.

## Testler ve otomasyon

`.github/workflows/ci.yml` iş akışı, kod gönderildiğinde bağımlılık kurulumunu, kod denetimini, TypeScript tip kontrolünü, birim testlerini, iki uygulamanın derlenmesini ve gizli bilgi taramasını gerçekleştirir.

Birim testleri:

```bash
cd backend
pnpm test --runInBand
cd ../frontend
pnpm test
```

Gerçek PostgreSQL üzerinde eş zamanlı düzenleme, sürüm geçmişi, yinelenen rapor ve çalışanlar arasındaki veri yalıtımı kontrolleri için [bütünleşme testi talimatlarına](backend/test/integration/README.md) bakabilirsiniz. Ayrı, geçici bir test veritabanı gereklidir.

Güncel ön yüz ve API dağıtımları Vercel üzerinden yürütülür. Eski Google Cloud dağıtım iş akışı ise yalnızca `main` dalında elle başlatıldığında ve `VM_HOST`, `VM_USER`, `VM_SSH_KEY` değerleri GitHub gizli değişkenlerinde tanımlı olduğunda çalışır.
