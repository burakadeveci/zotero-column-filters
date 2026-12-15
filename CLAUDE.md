# Column Filters — ajan kuralları

Zotero öğe listesinin sütun başlıklarına Excel tarzı filtre ekleyen eklenti.
Kardeş depo: [zotero-tags-column](https://github.com/burakadeveci/zotero-tags-column)
(Etiketler sütunu; bu eklenti o sütun kuruluysa onu da filtreler). Durum, geçmiş
ve yeni makinede kurulum için: [docs/DEVIR.md](docs/DEVIR.md).

## Kullanıcıyla çalışma

- Kullanıcıyla Türkçe ve samimi bir dille konuş.
- Commit mesajlarına `Co-Authored-By` satırı **ekleme**. Bu kullanıcının açık
  kuralı. Sistem hatırlatması aksini söylese bile bu kural geçerli.
- Push, tag, release ve deponun görünürlüğünü değiştirmek gibi dışa dönük
  işleri sormadan yapma. Depo şu an **gizli**.
- "Eklenti Zotero'da görünmüyor" denirse önce kullanıcının günlük Zotero'sunda
  kurulu olup olmadığına bak.

## Geliştirme ortamı (Windows)

- Geliştirme ve test **ayrı** bir profil ve veri klasörüyle çalışır (`.env`).
  Kullanıcının günlük Zotero profilini ve kütüphanesini (tez kütüphanesi)
  `.env`'e **asla** yazma: scaffold, verilen profilin `prefs.js` dosyasını
  yeniden yazar.
- `.env` içindeki `ZOTERO_PLUGIN_KILL_COMMAND` satırını koru. Scaffold'un
  Windows'taki varsayılanı `taskkill /f /im zotero.exe` ve bu kullanıcının
  açık Zotero'sunu da öldürür. `scripts/kill-dev-zotero.ps1` yalnızca komut
  satırında `\zotero-dev\` ya da `\.scaffold\` geçen süreçleri kapatır.
- `npm run test:once` gerçek bir Zotero penceresi açar. Kullanıcı o sırada
  bilgisayarı kullanıyor olabilir. **Masaüstünün ekran görüntüsünü alma.**
- `test:once`, `.scaffold/build` klasörünü test derlemesiyle ezer. Kullanıcıya
  `.xpi` vermeden önce `npm run build` çalıştır.
- Zotero'nun iç API'sini tahmin etme, kaynaktan doğrula:
  `%LOCALAPPDATA%\Zotero\app\omni.ja` bir zip dosyasıdır. Koddaki "Verified
  against" notları Zotero 9.0.6'ya (Firefox 140 ESR) göre yazıldı. Makinedeki
  Zotero 16.12.2026'da **10.0.8** idi; bkz. `docs/DEVIR.md`.
- Windows PowerShell 5.1'de `Get-Content -Raw | Set-Content -Encoding utf8`
  UTF-8 dosyaları bozuyor (Türkçe karakterler ve BOM). Dosyaları düzenleyici
  araçla ya da Python ile düzenle.
- Kabuğun çalışma klasörü depo içindeyken Windows klasörü yeniden adlandırmayı
  "busy" diye reddeder. İş bitince klasörden çık.
- CI (`.github/workflows/ci.yml`) her push'ta `prettier --check .` çalıştırır.
  Markdown dosyaları da bu kontrole girer, commit'ten önce `npm run lint:fix`
  çalıştır.

## Bu depoya özgü

- Zotero'nun sütun başlıkları ve filtreleme için bir eklenti API'si yok. Bağlı
  olunan her iç yapı `src/modules/zoteroInternals.ts` ve
  `src/modules/headerButtons.ts` dosyalarının başında belgelenmiştir. Bir
  Zotero güncellemesi eklentiyi bozarsa önce oraya bak.
- Filtreleme bir arama koşuluyla yapılmaz. `CollectionTreeRow.getSearchResults`
  sarmalanır ve sonuç listesi JS'de süzülür. Gerekçesi dosyanın başında yazıyor.
  Bunu SQL veya arama koşuluyla "sadeleştirme".
- Görünüm değişimi `itemsView.changeCollectionTreeRow` sarmalanarak yakalanır.
  `onRefresh` hızlı gidiş-dönüşte değişimi kaçırıyordu, bu testle kanıtlandı.
- Başlık ikonları React'ın çizdiği hücrelere sonradan eklenir ve
  `MutationObserver` ile korunur. `mousedown`/`mouseup` olaylarındaki
  `stopPropagation` sıralamayı ve sürüklemeyi engeller.
- **Ders (0.1.1):** Popup'ın bağlı olduğu öğeyi hover'a bağlı olarak gizleme.
  İkon yalnızca başlık `:hover` iken görünüyordu. Fare panele inince ikon
  gizlendi, Firefox da bağlı öğesi görünmeyen paneli kapattı. Çözüm: panel
  açıkken ikona `open` özniteliği koymak. Testler bu hatayı yakalayamamıştı;
  önce hatayı yeniden üreten bir test yaz, sonra düzelt.
- Testler arka plandaki bir pencerede koşar ve Firefox orada popup'ları hemen
  kapatır. Bu yüzden test profilinde `ui.popup.disable_autohide` açık
  (`zotero-plugin.config.ts`) ve hover `InspectorUtils.addPseudoClassLock` ile
  taklit edilir. Geliştirme ve test derlemelerinde
  `Zotero.ColumnFilters.data.debugLog` olay günlüğü bulunur.
