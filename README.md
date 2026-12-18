# TMT Açılış Töreni Paneli

Web panel (`/`), OBS görsel katmanı (`/overlay?k=...`) ve Roblox bağlantısı (`/api/roblox/*`).
Bağımlılık yok; Node 18+ yeter.

## Çalıştırma

Ortam değişkenleri:

- `PANEL_SIFRE`: panele giriş şifresi
- `ROBLOX_ANAHTAR`: Roblox sunucusunun anahtarı (oyunda `ServerStorage.TorenGizli.Anahtar` ile aynı)

```
node server.js
```

Render: Runtime Node, Build `npm install`, Start `node server.js`, iki ortam değişkenini ekle.

## Roblox

1. Game Settings → Security → **Allow HTTP Requests** açık.
2. `ReplicatedStorage.TorenAyar` → `WebPanel = { Acik = true, Adres = "https://SITE" }`.
3. `ServerStorage.TorenGizli` → `Anahtar = "ROBLOX_ANAHTAR ile aynı"`.

## OBS

- **Görsel katman:** Tarayıcı kaynağı, panelde yazan `/overlay?k=...` linki, 1920×1080.
- **Otomatik sahne:** Araçlar → WebSocket Sunucu Ayarları → etkinleştir. Panelde OBS bölümünden bağlan, olay → sahne eşle.
- **Müzik:** OBS'te "TMT Muzik" adlı bir Medya Kaynağı ekle. Panelde klasör yolunu yaz, KLASÖR SEÇ ile aynı klasörü seç. Şarkılar sırayla çalar, "Şimdi Çalıyor" çubuğu otomatik güncellenir.
- Paneli OBS içinde açmak için: Docklar → Özel Tarayıcı Dockları → panel linki.
