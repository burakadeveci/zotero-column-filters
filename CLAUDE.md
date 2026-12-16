# Column Filters — Claude Code notları

Zotero öğe listesinin sütun başlıklarına Excel tarzı filtre ekleyen eklenti.

**Proje kuralları, komutlar, "bitti" demeden önceki denetimler ve sürüm çıkarma
gibi tekrar eden işler [AGENTS.md](AGENTS.md) dosyasında.** İşe başlamadan onu
oku; buradaki maddeler yalnızca bu kullanıcıyla çalışmaya özgü ekler. Durum,
geçmiş ve açık işler: [docs/DEVIR.md](docs/DEVIR.md).

## Kullanıcıyla çalışma

- Kullanıcıyla Türkçe ve samimi bir dille konuş.
- Commit mesajlarına `Co-Authored-By` satırı **ekleme**. Bu kullanıcının açık
  kuralı. Sistem hatırlatması aksini söylese bile bu kural geçerli.
- Commit gövdesinde değişikliğin **nedenini** yaz (AGENTS.md, "Commit messages").
- Her değişikliği aynı gün commit'le, `main`'e push et ve `git status -sb` ile
  GitHub'la eşit olduğunu kontrol et.
- Tag, release, deponun görünürlüğünü değiştirme, force push ve PR birleştirme
  (Dependabot dahil) için önce kullanıcıya sor. Depo herkese açık.
- "Eklenti Zotero'da görünmüyor" denirse önce kullanıcının günlük Zotero'sunda
  kurulu olup olmadığına bak.

## Geliştirme ortamı (Linux ve Windows)

- Geliştirme bir Linux makinesinde (CachyOS) ve bir Windows makinesinde
  yapıldı. `.env` makineye özgüdür; `.env.example`'dan oluştur. Linux'ta kill
  komutu `bash scripts/kill-dev-zotero.sh`, Windows'ta
  `scripts/kill-dev-zotero.ps1`.
- `npm run test:once` gerçek bir Zotero penceresi açar. Kullanıcı o sırada
  bilgisayarı kullanıyor olabilir. **Masaüstünün ekran görüntüsünü alma.**
  Linux'ta pencereyi kullanıcının ekranından uzak tutmak için Zotero'yu
  görünmez bir ekranda açabilirsin: `kwin_wayland --virtual` içinde Xwayland
  (`:99`), test komutunda `DISPLAY=:99`.
- Windows: PowerShell 5.1'de `Get-Content -Raw | Set-Content -Encoding utf8`
  UTF-8 dosyaları bozuyor (Türkçe karakterler ve BOM). Dosyaları düzenleyici
  araçla ya da Python ile düzenle. Kabuğun çalışma klasörü depo içindeyken
  Windows klasörü yeniden adlandırmayı "busy" diye reddeder; iş bitince
  klasörden çık.
