# Devir notu: Column Filters

Son güncelleme: 16.12.2026. Ajan kuralları [AGENTS.md](../AGENTS.md) (proje) ve [CLAUDE.md](../CLAUDE.md) (bu kullanıcıyla çalışma) dosyalarında,
mimari [README.md](../README.md) dosyasında ve kaynak dosyaların başındaki
açıklamalarda.

## Durum

| Konu                      | Durum                                                                                                                                                                  |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sürüm                     | 0.2.2 (`package.json`)                                                                                                                                                 |
| ID                        | `column-filters@burakadeveci.github.io`                                                                                                                                |
| Test edilen Zotero        | 10.0.10 (Linux, 16.12.2026). 0.2.0 **yalnızca Zotero 10** içindir (`strict_min_version: "10.0"`); 0.1.1, 9.0.6'da (Windows) test edilmişti.                            |
| Testler                   | 15 test (`test/*.test.ts`), gerçek bir Zotero içinde koşar; 10.0.10'da 15/15                                                                                           |
| Kullanıcının Zotero'sunda | Linux makinesinde (Zotero 10.0.10, `~/.zotero`) 0.2.0 kurulu ve etkin (16.12.2026). Windows makinesine henüz kurulmadı.                                                |
| Yayın                     | v0.2.2, 19.12.2026'da GitHub Releases'ta yayınlandı (CI `release.yml`). `update.json` 'release' etiketinde; kurulu eklentiler güncellemeleri kendiliğinden alır.       |
| Depo                      | GitHub'da **herkese açık** (16.12.2026'dan beri): `burakadeveci/zotero-column-filters`                                                                                 |
| CI                        | Her push'ta lint, build ve test; test üç ortamda: Linux + Zotero release, Linux + Zotero beta, Windows + Zotero release. 16.12.2026'da hepsi yeşil (Windows'ta 15/15). |
| Kardeş depo               | [zotero-tags-column](https://github.com/burakadeveci/zotero-tags-column) 0.3.2                                                                                         |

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
  düzeltmesi README'nin "Design decisions" bölümünde ve AGENTS.md'de.
- **15.12.2026:** İlk commit atıldı. Bu tarihe kadar depoda hiç commit yoktu.
- **16.12.2026:** Bu devir notları eklendi ve depo GitHub'a gizli olarak gönderildi.
- **16.12.2026, 0.2.0:** Geliştirme bir CachyOS (Linux) makinesine taşındı.
  Zotero 10 uyumu (çoklu koleksiyon seçimi); Zotero 7–9 desteği bırakıldı.
- **16.12.2026:** Depo herkese açıldı, v0.2.0 yayınlandı. Yeni sürüm için: `package.json`
  sürümünü artır, commit'le, `git tag -a vX.Y.Z` ve tag'i push et.
- **16.12.2026:** README'ye ekran görüntüsü eklendi (`docs/screenshot.png`).
  Kullanıcının ekranına dokunmadan çekildi: görünmez bir KDE ekranı
  (`kwin_wayland --virtual`) içinde Xwayland `:99`, Zotero `DISPLAY=:99` ile
  geçici bir `describe.only` testinden açıldı. Örnek veri klasik bilim
  yayınlarıydı, ayrı test profili kullanıldı.
- **16.12.2026:** Etiket sütunu panelindeki "tümü / herhangi biri" seçim
  düğmeleri Zotero'nun panel stilinden (`appearance: none`) dolayı yassı birer
  ovaldi ve hangisinin seçili olduğu görünmüyordu. CSS'te `appearance: auto`
  verildi, bunu yakalayan test eklendi (düzeltme olmadan kırmızı). 0.2.1
  olarak yayınlandı.
- **16.12.2026:** README'ye CI rozeti, "Design decisions" ve doğruluğun nasıl
  ölçüldüğü eklendi. Proje kuralları araçtan bağımsız `AGENTS.md`'ye taşındı;
  `CLAUDE.md` ona yönlendiriyor ve Linux geliştirmesini de anlatıyor.
- **19.12.2026:** Terminaldeki Claude Code ile uçtan uca test yapıldı: üretim
  `.xpi`'leri temiz bir deneme profiline Eklenti Yöneticisi'nden kuruldu,
  görünmez ekranda (`:99`) gerçek fare ve klavye olaylarıyla (XTest) denendi,
  6000 öğelik kütüphanede hız ölçüldü (sonuçlar README'de). İki hata bulunup düzeltildi (`7860cbd`: Tags Column kaldırılınca onun sütunundaki süzgeç asılı kalıyordu; `c7d8172`: klavyeyle değer işaretlenince odak kayboluyordu), ikisine de düzeltme olmadan kırmızı olan test eklendi (17/17); 0.2.2 olarak yayınlandı. 0.1.1'in fare düzeltmesi gerçek fareyle doğrulandı. Ayrıntılar ve ölçümler deponun dışındaki `logs/e2e-report.md` dosyasında.

Asıl geliştirme sohbeti (16–17.09) Claude Code'un 30 günlük otomatik
temizliğinde silindi. Geriye yalnızca kullanıcının kendi mesajları kaldı. Bu
sohbet ve not malzemesi kullanıcının bilgisayarında, depoların bir üst
klasöründe `_devir\` altında duruyor. Kişisel bilgi içerdiği için GitHub'a
konmadı.

## Açık işler

1. **Zotero 10 uyumu: yapıldı (0.2.0, 16.12.2026).** Zotero 10 aynı anda
   birden çok koleksiyon gösterebiliyor. Bu yüzden `itemsView.collectionTreeRow`
   yerine `collectionTreeRows` listesi geldi, görünüm değişimi
   `changeCollectionTreeRows` ile oluyor ve global `CollectionTreeCache` her
   satırın kendi önbelleğine (`_cachedResults`) dönüştü. CI'daki
   `row=undefined` hatasının nedeni buydu; eklenti Zotero 10'da hiç
   süzmüyordu. Filtreler artık seçili satır kümesine ait. Çoklu seçim için yeni
   bir test eklendi; yalnızca ilk satırı süzen bozuk bir sürümle denendi ve
   hatayı yakaladı. Tüm varsayımlar 10.0.10'un `omni.ja` kaynağından
   doğrulandı. Zotero 7–9 desteği bırakıldı.
2. 0.2.0 `.xpi`'sini kullanıcının Zotero'suna kurdur ve 0.1.1 düzeltmesini
   (fare panele inince popup'ın kapanmaması) onaylat.
3. 0.2.0 push'undan sonraki CI sonucunu kontrol et (beta kanalı).
4. Dependabot güncellemeleri alındı (16.12.2026, kullanıcı istedi):
   ESLint 10, Mocha 12, `@types/node` 26, `zotero-plugin-toolkit` 6.0.0,
   scaffold 0.9.4 ve küçük güncellemeler. PR'lar birleştirilmek yerine
   güncellemeler `main`'e doğrudan uygulandı (hepsi aynı kilit dosyasına
   dokunuyordu), testler geçti. **TypeScript 7:** typescript-eslint yalnızca
   TypeScript < 6.1'i destekliyor, 7'de ESLint çöküyordu. Önce 6.0.3'te
   kalındı. Aynı gün kullanıcı onayıyla şablonun yöntemine geçildi: proje
   TypeScript 7, `package.json`'daki `overrides` typescript-eslint'e 6.0.3
   veriyor (tip denetimi yaklaşık 3 kat hızlandı). typescript-eslint
   TypeScript 7'yi desteklediğinde `overrides` girdisini kaldır. PR'ları sormadan birleştirme.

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
