# Devir notu: Column Filters

Son güncelleme: 16.12.2026. Ajan kuralları [CLAUDE.md](../CLAUDE.md) dosyasında,
mimari [README.md](../README.md) dosyasında ve kaynak dosyaların başındaki
açıklamalarda.

## Durum

| Konu                      | Durum                                                                          |
| ------------------------- | ------------------------------------------------------------------------------ |
| Sürüm                     | 0.1.1 (`package.json`)                                                         |
| ID                        | `column-filters@burakadeveci.github.io`                                        |
| Test edilen Zotero        | 9.0.6, Windows. Zotero 7 ve 8 bildirilmiş ama hiç test edilmedi.               |
| Testler                   | 14 test (`test/*.test.ts`), gerçek bir Zotero içinde koşar                     |
| Kullanıcının Zotero'sunda | **Kurulu değil.** 0.1.1 düzeltmesini kullanıcı kendi Zotero'sunda görmedi.     |
| Yayın                     | Yok. Hiç tag ya da release atılmadı; `update_url` derlemede doldurulur.        |
| Depo                      | GitHub'da **gizli**: `burakadeveci/zotero-column-filters`                      |
| CI                        | Her push'ta lint + build + test (`ci.yml`). İlk koşunun sonucu bilinmiyor.     |
| Kardeş depo               | [zotero-tags-column](https://github.com/burakadeveci/zotero-tags-column) 0.3.0 |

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

1. Temiz bir `npm run build` al, `.xpi`'yi kullanıcının Zotero'suna kurdur ve
   0.1.1 düzeltmesini onaylat. Klasördeki eski `.xpi` bir test derlemesi
   olabilir.
2. İlk CI koşusuna bak. Test job'u Zotero indirir ve ilk kez çalışıyor.
3. Dependabot (`.github/dependabot.yml`) bağımlılık güncellemeleri için PR
   açabilir. Kullanıcı istemezse kapatılabilir.
4. Zotero 7/8 testi ya da `strict_min_version` değerini yükseltme kararı.
5. Yayın istenirse önce depo herkese açık olmalı. Gizli depoda `update.json`
   indirilemez. `release.yml` yalnızca `v*` tag'iyle tetiklenir.

## Yeni makinede kurulum

1. `git clone https://github.com/burakadeveci/zotero-column-filters.git`
   (kardeş depoyu da yanına klonla), ardından `npm install`.
2. `.env.example` dosyasını `.env` olarak kopyala ve doldur:
   - `ZOTERO_PLUGIN_ZOTERO_BIN_PATH`: `zotero.exe` dosyasının yolu. Bu
     makinede `%LOCALAPPDATA%\Zotero\zotero.exe`.
   - `ZOTERO_PLUGIN_PROFILE_PATH` ve `ZOTERO_PLUGIN_DATA_DIR`: **ayrı** iki
     klasör. Bu makinede `<üst klasör>\zotero-dev\column-filters\profile` ve
     `...\data` kullanıldı. Klasörleri boş olarak önceden oluştur.
   - `ZOTERO_PLUGIN_KILL_COMMAND` satırına dokunma. Kill betiği dev
     süreçlerini komut satırındaki `\zotero-dev\` ya da `\.scaffold\`
     işaretinden tanır. Dev profil yolunda bu işaretlerden biri olmalı.
3. `npm start` geliştirme sunucusunu başlatır. `npm run test:once` testleri
   koşturur. `npm run build` kullanıcıya verilecek `.xpi`'yi
   `.scaffold/build/` altına derler.
