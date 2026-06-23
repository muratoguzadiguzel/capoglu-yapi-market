# Render Deploy

## 1. GitHub'a yukle

Bu klasoru GitHub reposuna yukleyin (`node_modules` haric).

Ornek (Git kuruluysa):

```bash
cd C:\Users\oguzm\Desktop\oglu
git init
git add .
git commit -m "Capoglu Yapi Market - Render deploy"
git branch -M main
git remote add origin https://github.com/KULLANICI_ADINIZ/capoglu-yapi-market.git
git push -u origin main
```

Git yoksa: GitHub'da bos repo acin, **Upload files** ile proje dosyalarini yukleyin (`node_modules` klasorunu yuklemeyin).

## 2. Render'da servis olustur

1. [render.com](https://render.com) hesabi acin / giris yapin
2. **New +** → **Blueprint**
3. GitHub reposunu baglayin
4. `render.yaml` otomatik algilanir → **Apply**
5. Deploy bitince site adresi: `https://capoglu-yapi-market.onrender.com` (veya verilen URL)

## Manuel kurulum (Blueprint yerine)

1. **New +** → **Web Service**
2. Repo secin
3. Ayarlar:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** Free
4. **Create Web Service**

## Notlar

- Ucretsiz planda servis ~15 dk kullanilmazsa uyur; ilk acilis birkaç saniye surer.
- Veritabani `db.json` dosyasindadir. Ucretsiz planda her deploy'da repo'daki surume doner; kalici veri icin Render Disk (ucretli) veya harici DB gerekir.
- Admin: `/admin.html`
