# Devir notu: Column Filters

Son güncelleme: 16.12.2026. Ajan kuralları [CLAUDE.md](../CLAUDE.md) dosyasında,
mimari [README.md](../README.md) dosyasında ve kaynak dosyaların başındaki
açıklamalarda.

## Durum

| Konu                      | Durum                                                                                                                                              |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sürüm                     | 0.1.1 (`package.json`)                                                                                                                             |
| ID                        | `column-filters@burakadeveci.github.io`                                                                                                            |
| Test edilen Zotero        | Yerelde 9.0.6 (Windows). Makinedeki Zotero artık **10.0.8**; 10'da hiç denenmedi.                                                                  |
| Testler                   | 14 test (`test/*.test.ts`), gerçek bir Zotero içinde koşar                                                                                         |
| Kullanıcının Zotero'sunda | **Kurulu değil.** 0.1.1 düzeltmesini kullanıcı kendi Zotero'sunda görmedi. Manifest `strict_max_version: "9.*"`, yani Zotero 10 bu haliyle kurmaz. |
| Yayın                     | Yok. Hiç tag ya da release atılmadı; `update_url` derlemede doldurulur.                                                                            |
| Depo                      | GitHub'da **gizli**: `burakadeveci/zotero-column-filters`                                                                                          |
| CI                        | Lint ve build geçiyor, **test kırmızı** (aşağıda, açık iş 2)                                                                                       |
| Kardeş depo               | [zotero-tags-column](https://github.com/burakadeveci/zotero-tags-column) 0.3.0                                                                     |

## Geçmiş

- **16.09.2026:** İş, arama kutusunun yanında bir etiket filtresiyle başladı.
  Kullanıcı ardından etiketlerin bir sütun olarak görünmesini ve sıralanabilmesini
  istedi.
- **17.09.2026:** Kullanıcı arama kutusundaki filtreyi kaldırttı ve filtrelemenin
  sütun başlıklarına taşınmasını istedi. Kendisi önerdi, iki ayrı depo olsun
  dedi: sütun resmi API ile sağlam duruyor, filtre ise iç yapılara bağlı ve
  kırılgan. 0.1.0 bu depoda doğdu.
- **17.09.2026, 0.1.1:** Kullanıcı şu hatayı buldu: "Filtre ikonunun üzerine
  gelince kutu açılıyor ama fare hareket edince hemen kayboluyor." Nedeni ve
  düzeltmesi CLAUDE.md'deki "Ders" maddesinde.
- **15.12.2026:** İlk commit atıldı. Bu tarihe kadar depoda hiç commit yoktu.
- **16.12.2026:** Bu devir notları eklendi ve depo GitHub'a gizli olarak gönderildi.

Asıl geliştirme sohbeti (16–17.09) Claude Code'un 30 günlük otomatik
temizliğinde silindi. Geriye yalnızca kullanıcının kendi mesajları kaldı. Bu
sohbet ve not malzemesi kullanıcının bilgisayarında, depoların bir üst
klasöründe `_devir\` altında duruyor. Kişisel bilgi içerdiği için GitHub'a
konmadı.

## Açık işler

1. **Zotero 10 uyumu (öncelikli, büyük olasılıkla kod değişikliği gerekir).**
   Kullanıcının Zotero'su 10.0.8. Eklenti iç yapılara bağlı olduğu için
   `zoteroInternals.ts` ve `headerButtons.ts` dosyalarındaki her varsayımı
   Zotero 10'un `omni.ja` kaynağından yeniden doğrula, sonra
   `strict_max_version` değerini yükselt. Açık iş 2'deki CI hatası aynı
   sorunun belirtisi olabilir.
2. **CI'da test kırmızı** (16.12.2026). CI, scaffold'un Linux'ta indirdiği
   Zotero **beta** kanalında koşuyor (`channel=beta`; sürüm numarası logda
   yok). Eklenti yükleniyor, başlangıç testi geçiyor. Ama eklentinin
   günlüğündeki her `refresh` kaydında `row=undefined` görünüyor; eklenti
   `getCurrentRow()` içinde `itemsView.collectionTreeRow` okuyor. İlk testin
   `afterEach` kancası koleksiyona geçerken de aynı alanı bekliyor ve zaman
   aşımına uğruyor: `Timed out waiting for view C1 row=undefined`. Kanca hata
   verince suite'in kalan 11 testi koşmuyor; sonuç 3 geçti, 1 kaldı.
   Olası açıklama: o Zotero derlemesinde `collectionTreeRow` artık yok ya da
   başka bir yerde. Bu durumda eklenti orada hiç süzmüyor olabilir. Kardeş
   depo aynı ortamda geçiyor, ama o bu alanı kullanmıyor. 17.09'da yerelde
   (Windows, Zotero 9.0.6, sürüm 0.1.0) 13 test geçmişti. Henüz incelenmedi.
3. Zotero 10 uyumu sağlandıktan sonra `npm run build` al, `.xpi`'yi
   kullanıcının Zotero'suna kurdur ve 0.1.1 düzeltmesini onaylat. Klasördeki
   `.scaffold/build/column-filters.xpi` 16.12.2026'da production modda yeniden
   derlendi ve `tsc` temiz geçti, ama hâlâ `9.*` ile sınırlı.
4. Dependabot (`.github/dependabot.yml`) push'tan hemen sonra 5 PR açtı
   (16.12.2026). Bunların çoğu major sürüm atlaması: TypeScript 7, Mocha 12,
   `@types/node` 26, `zotero-plugin-toolkit` 5.1.0-beta → 6.0.0; bir de küçük
   güncellemeler grubu. Hiçbiri birleştirilmedi. Toolkit 6 ile iç yapı kodu
   kırılabilir. Kullanıcı istemezse Dependabot kapatılabilir. PR'ları sormadan
   birleştirme.
5. Zotero 7/8 testi ya da `strict_min_version` değerini yükseltme kararı.
6. Yayın istenirse önce depo herkese açık olmalı. Gizli depoda `update.json`
   indirilemez. `release.yml` yalnızca `v*` tag'iyle tetiklenir.

## Yeni makinede kurulum

1. `git clone https://github.com/burakadeveci/zotero-column-filters.git`
   (kardeş depoyu da yanına klonla), ardından `npm install`.
   npm 12 git kaynaklı paketleri engeller; `zotero-types` paketinin kilit
   dosyasında sabitlenmiş tek git bağımlılığı için `npm install --allow-git=all`
   kullan.
2. `.env.example` dosyasını `.env` olarak kopyala ve doldur:
   - `ZOTERO_PLUGIN_ZOTERO_BIN_PATH`: `zotero.exe` dosyasının yolu. Bu
     makinede `%LOCALAPPDATA%\Zotero\zotero.exe`.
   - `ZOTERO_PLUGIN_PROFILE_PATH` ve `ZOTERO_PLUGIN_DATA_DIR`: **ayrı** iki
     klasör. Bu makinede `<üst klasör>\zotero-dev\column-filters\profile` ve
     `...\data` kullanıldı. Klasörleri boş olarak önceden oluştur.
   - `ZOTERO_PLUGIN_KILL_COMMAND` satırına dokunma. Kill betiği dev
     süreçlerini komut satırındaki `\zotero-dev\` ya da `\.scaffold\`
     işaretinden tanır. Dev profil yolunda bu işaretlerden biri olmalı.
   - **Linux:** `ZOTERO_PLUGIN_KILL_COMMAND = bash scripts/kill-dev-zotero.sh`
     yaz. Scaffold'un Linux varsayılanı `pkill -9 zotero` ve açık Zotero'yu da
     kapatır. Betik aynı işaretlere (`/zotero-dev/`, `/.scaffold/`) bakar.
     16.12.2026'dan beri geliştirme bir CachyOS makinesinde sürüyor.
3. `npm start` geliştirme sunucusunu başlatır. `npm run test:once` testleri
   koşturur. `npm run build` kullanıcıya verilecek `.xpi`'yi
   `.scaffold/build/` altına derler.
