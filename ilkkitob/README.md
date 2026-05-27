# 📚 Ilk Kitob — Telegram Mini App

Telegram bot orqali ishlatiladigan to'liq kitob do'koni.

---

## 📁 Fayl tuzilishi

```
ilkkitob/
├── server.js              ← Backend (Node.js + Express)
├── package.json           ← Kutubxonalar ro'yxati
├── .env.example           ← Muhit o'zgaruvchilari namunasi
├── .gitignore
├── db.json                ← Ma'lumotlar bazasi (avtomatik yaratiladi)
└── public/
    ├── index.html         ← Asosiy sahifa (miniappga yo'naltiradi)
    ├── miniapp.html       ← Telegram Mini App (foydalanuvchi)
    ├── admin.html         ← Admin paneli
    └── uploads/           ← Yuklangan rasmlar
```

---

## 🚀 Render.com ga deploy qilish (BEPUL)

### 1. GitHub ga yuklash

```bash
git init
git add .
git commit -m "first commit"
git branch -M main
git remote add origin https://github.com/USERNAME/ilkkitob.git
git push -u origin main
```

### 2. Render.com da yangi Web Service yaratish

1. [render.com](https://render.com) ga kiring
2. **New → Web Service** bosing
3. GitHub repo ni ulang
4. Sozlamalar:
   - **Name:** `ilkkitob`
   - **Runtime:** `Node`
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Instance Type:** Free

### 3. Environment Variables qo'shish

Render dashboard → Environment → Add Environment Variable:

| Key | Value |
|-----|-------|
| `PORT` | `3000` |
| `SITE_URL` | `https://your-app.onrender.com` |
| `JWT_SECRET` | `uzun_tasodifiy_string_yozing` |
| `TELEGRAM_BOT_TOKEN` | `botdan olingan token` |
| `ADMIN_CHAT_ID` | `sizning telegram ID` |
| `ADMIN_SECRET` | `admin_parolingiz` |
| `PAYMENT_CARD` | `8600 xxxx xxxx xxxx` |
| `PAYMENT_CARD_OWNER` | `Familiya Ism` |
| `DB_PATH` | `/tmp/db.json` |

> ⚠️ **Muhim:** Render free tier da `/tmp/db.json` ishlatish shart, aks holda restart da data yo'qoladi. Persistent storage uchun PostgreSQL yoki MongoDB qo'shish kerak.

### 4. Deploy tugagach

- **Mini App:** `https://your-app.onrender.com/miniapp.html`
- **Admin Panel:** `https://your-app.onrender.com/admin.html`

---

## 🤖 Telegram Bot sozlash

### Bot yaratish
1. [@BotFather](https://t.me/BotFather) ga yozing
2. `/newbot` → nom bering → username bering
3. Token ni `.env` ga yozing

### Web App ulash
BotFather da:
```
/mybots → botni tanlang → Bot Settings → Menu Button → Edit Menu Button URL
URL: https://your-app.onrender.com/miniapp.html
```

### Admin Chat ID olish
[@userinfobot](https://t.me/userinfobot) ga `/start` yuboring → ID ni nusxalang

---

## 💻 Lokal ishga tushirish

```bash
# 1. O'rnatish
npm install

# 2. .env fayl yaratish
cp .env.example .env
# .env faylni o'zingizning ma'lumotlaringiz bilan to'ldiring

# 3. Ishga tushirish
npm start

# Yoki development rejimida (auto-restart):
npm run dev
```

So'ng:
- Mini App: http://localhost:3000/miniapp.html
- Admin: http://localhost:3000/admin.html

---

## 🔐 Admin paneli

URL: `https://your-domain.com/admin.html`

Parol: `.env` dagi `ADMIN_SECRET` qiymati (default: `admin2024`)

**Admin imkoniyatlari:**
- 📊 Dashboard — statistika
- 📦 Buyurtmalar — holat o'zgartirish
- 📚 Kitoblar — qo'shish, tahrirlash, o'chirish
- ⭐ Top kitoblar — tartib boshqarish
- 👥 Foydalanuvchilar
- 🏆 Leaderboard
- ⚙️ Sozlamalar (to'lov kartasi, loyallik)

---

## 🛡️ API Endpointlar

| Method | Endpoint | Tavsif |
|--------|----------|--------|
| POST | `/api/auth/register` | Ro'yxat |
| POST | `/api/auth/login` | Kirish |
| GET | `/api/auth/me` | Profil |
| GET | `/api/books` | Kitoblar |
| GET | `/api/books/:id` | Bitta kitob |
| POST | `/api/orders` | Buyurtma |
| GET | `/api/orders/my` | Mening buyurtmalarim |
| GET | `/api/leaderboard` | Reyting |
| GET | `/api/settings` | Sozlamalar (public) |
| POST | `/api/admin/login` | Admin login |
| GET | `/api/admin/stats` | Admin statistika |
| GET/PATCH | `/api/admin/orders/:id` | Buyurtma boshqarish |
| GET/POST/PUT/DELETE | `/api/admin/books` | Kitob boshqarish |
| GET/PUT | `/api/admin/settings` | Sozlamalar |
| GET | `/api/admin/users` | Foydalanuvchilar |

---

## 📝 Muhim eslatmalar

- **Ma'lumotlar bazasi:** JSON fayl (`db.json`) — kichik loyihalar uchun yetarli
- **Rasmlar:** `public/uploads/` papkasida saqlanadi
- **Telegram Web App:** `https://telegram.org/js/telegram-web-app.js` kerak
- **HTTPS:** Telegram Mini App faqat HTTPS da ishlaydi (Render avtomatik beradi)

---

## 📞 Yordam

Savollar uchun Telegram: @your_username
