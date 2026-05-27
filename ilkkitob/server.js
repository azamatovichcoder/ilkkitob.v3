require('dotenv').config();
const express    = require('express');
const TelegramBot = require('node-telegram-bot-api');
const multer     = require('multer');
const cors       = require('cors');
const path       = require('path');
const fs         = require('fs');
const { v4: uuidv4 } = require('uuid');
const bcrypt     = require('bcryptjs');
const jwt        = require('jsonwebtoken');

const app      = express();
const PORT     = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'ilkkitob_secret_change_me';
const SITE_URL = process.env.SITE_URL || `http://localhost:${PORT}`;

// ── Middleware ────────────────────────────────────────────────────────
app.use(cors({ origin: '*', methods: ['GET','POST','PUT','PATCH','DELETE'] }));
app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ── Upload directories ────────────────────────────────────────────────
const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// Rasm storage (kitob muqovalari)
const imgStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `img_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);
  }
});
const imgUpload = multer({
  storage: imgStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (['image/jpeg','image/jpg','image/png','image/webp'].includes(file.mimetype)) cb(null, true);
    else cb(new Error('Faqat rasm formati qabul qilinadi (jpg, png, webp)'));
  }
});

// To'lov skrinshoti storage
const payStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `pay_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`);
  }
});
const payUpload = multer({
  storage: payStorage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Faqat rasm formatida skrinshot yuklang'));
  }
});

// ── DATABASE ─────────────────────────────────────────────────────────
// DB fayl — deploy muhitida /tmp ishlatiladi (Render free tier file system)
const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'db.json');

function readDB() {
  if (!fs.existsSync(DB_FILE)) {
    const init = {
      users:    [],
      orders:   [],
      reviews:  [],
      books:    defaultBooks(),
      settings: defaultSettings()
    };
    writeDB(init);
    return init;
  }
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    console.error('DB o\'qishda xato:', e.message);
    return { users:[], orders:[], reviews:[], books:defaultBooks(), settings:defaultSettings() };
  }
}

function writeDB(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (e) {
    console.error('DB yozishda xato:', e.message);
  }
}

function defaultSettings() {
  return {
    paymentCard:      process.env.PAYMENT_CARD       || '8600 0000 0000 0000',
    paymentOwner:     process.env.PAYMENT_CARD_OWNER || 'Karta egasi',
    loyaltyThreshold: 10,
    siteName:         'Ilk Kitob',
    telegramBot:      '@ilkkitobbot'
  };
}

function defaultBooks() {
  return [
    { id:'1', title:"O'tkan kunlar",      author:'Abdulla Qodiriy',        price:45000, category:'Badiiy',                    description:"O'zbek adabiyotining eng mashhur romani — muhabbat, jasorat va tarixning ajoyib qorishmasidan tug'ilgan shoh asar.", stock:15, sold:0, rating:4.9, reviewCount:128, color:'#7B2D8B', image:'', isTop:true,  topOrder:1 },
    { id:'2', title:'Mehrobdan chayon',   author:'Abdulla Qodiriy',        price:42000, category:'Badiiy',                    description:"Qodiriyning ikkinchi mashhur romani. Xiyonat va sadoqat o'rtasidagi abadiy kurashni tasvirlovchi kuchli asar.", stock:8,  sold:0, rating:4.8, reviewCount:95,  color:'#1A6B5A', image:'', isTop:true,  topOrder:2 },
    { id:'3', title:'Atomik Odatlar',     author:'James Clear',            price:85000, category:"O'z-o'zini rivojlantirish", description:'Kichik o\'zgarishlar katta natijalarga olib keladi. Ilmiy asosda yozilgan, kundalik hayotda qo\'llash mumkin bo\'lgan amaliy qo\'llanma.', stock:20, sold:0, rating:4.9, reviewCount:312, color:'#C0392B', image:'', isTop:true,  topOrder:3 },
    { id:'4', title:"Boy dad, Kambag'al dad", author:'Robert Kiyosaki',   price:78000, category:'Biznes',                    description:'Moliyaviy savodxonlik va pul haqidagi fikrlash tarzini tubdan o\'zgartiradigan dunyo bestselleri.', stock:18, sold:0, rating:4.8, reviewCount:245, color:'#D4A017', image:'', isTop:true,  topOrder:4 },
    { id:'5', title:'1984',               author:'George Orwell',          price:62000, category:'Badiiy',                    description:'Totalitar jamiyat haqida klassik antiutopiya. Orwellning eng kuchli asari — bugungi kunda ham dolzarb.', stock:10, sold:0, rating:4.9, reviewCount:189, color:'#2C3E50', image:'', isTop:true,  topOrder:5 },
    { id:'6', title:'Sariq devni minib',  author:"Xurshid Do'stmuhammad", price:55000, category:'Badiiy',                    description:"Zamonaviy o'zbek prozasining yetuk namunasi. Hayot va orzular haqidagi falsafiy roman.", stock:12, sold:0, rating:4.7, reviewCount:67,  color:'#8B4513', image:'', isTop:false, topOrder:0 },
    { id:'7', title:'Python dasturlash',  author:'Eric Matthes',           price:95000, category:'Texnologiya',              description:"Pythonni noldan o'rganmoqchi bo'lganlar uchun eng yaxshi manba. Amaliy loyihalar bilan to'liq qo'llanma.", stock:7,  sold:0, rating:4.8, reviewCount:156, color:'#1565C0', image:'', isTop:false, topOrder:0 },
    { id:'8', title:'Bolalar psixologiyasi', author:'Aziza Umurova',       price:68000, category:'Psixologiya',              description:"Ota-onalar uchun zarur qo'llanma. Farzand tarbiyasida to'g'ri yondashuv va psixologik asoslar.", stock:14, sold:0, rating:4.6, reviewCount:78,  color:'#2E7D32', image:'', isTop:false, topOrder:0 },
    { id:'9', title:"Nutq san'ati",       author:'Dale Carnegie',          price:72000, category:"O'z-o'zini rivojlantirish", description:"Odamlar bilan muloqot qilish san'ati. Hayotda muvaffaqiyatga erishishning sir-asrorlari haqida.", stock:16, sold:0, rating:4.7, reviewCount:203, color:'#AD1457', image:'', isTop:false, topOrder:0 },
    { id:'10',title:'Alchemist',          author:'Paulo Coelho',           price:58000, category:'Badiiy',                    description:'Orzu va qismat haqida falsafiy roman. Dunyo bo\'ylab 150 million nusxada sotilgan eng mashhur asar.', stock:22, sold:0, rating:4.8, reviewCount:421, color:'#E65100', image:'', isTop:false, topOrder:0 },
  ];
}

// ── Loyalty helpers ───────────────────────────────────────────────────
function getUserLoyalty(db, userId) {
  const threshold   = db.settings?.loyaltyThreshold || 10;
  const userOrders  = db.orders.filter(o => o.userId === userId && o.status === 'completed');
  const totalBooks  = userOrders.reduce((s, o) => s + o.items.reduce((ss, i) => ss + i.quantity, 0), 0);
  const freeBooks   = Math.floor(totalBooks / threshold);
  const usedFree    = db.orders.filter(o => o.userId === userId && o.isFreeBook).length;
  const available   = Math.max(0, freeBooks - usedFree);
  return {
    totalBooks,
    freeBooks,
    usedFree,
    available,
    progress:  totalBooks % threshold,
    threshold
  };
}

// ── Leaderboard ───────────────────────────────────────────────────────
function getLeaderboard(db) {
  const map = {};
  db.orders
    .filter(o => o.status === 'completed')
    .forEach(o => {
      const key = o.userId || o.phone;
      if (!map[key]) map[key] = { name: o.customerName, phone: o.phone, books: 0, spent: 0 };
      map[key].books += o.items.reduce((s, i) => s + i.quantity, 0);
      map[key].spent += o.totalPrice;
    });
  return Object.values(map).sort((a, b) => b.books - a.books).slice(0, 20);
}

// ── Telegram Bot ──────────────────────────────────────────────────────
const BOT_TOKEN    = process.env.TELEGRAM_BOT_TOKEN;
const ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID;
let bot = null;

if (BOT_TOKEN && BOT_TOKEN !== 'your_bot_token_here') {
  try {
    bot = new TelegramBot(BOT_TOKEN, { polling: true });
    console.log('✅ Telegram bot ishga tushdi');

    const mainKeyboard = {
      reply_markup: {
        keyboard: [
          [{ text: '📚 Kitoblar', web_app: { url: SITE_URL + '/miniapp.html' } }],
          [{ text: '📦 Buyurtmalarim' }, { text: '⭐ Reyting' }],
          [{ text: '🎁 Bonuslar'      }, { text: '💬 Yordam'  }]
        ],
        resize_keyboard: true
      }
    };

    bot.on('message', async (msg) => {
      const chatId = msg.chat.id;
      const text   = msg.text || '';
      const name   = msg.from.first_name || 'Foydalanuvchi';
      const uname  = msg.from.username ? `@${msg.from.username}` : '—';

      if (text === '/start') {
        const db = readDB();
        const userByTg = db.users.find(u => u.telegramId === chatId.toString());
        let extra = '';
        if (userByTg) {
          const l = getUserLoyalty(db, userByTg.id);
          extra = `\n\n🎁 *Bonuslaringiz:* ${l.totalBooks} ta kitob\n📊 Keyingi tekin kitobgacha: ${l.threshold - l.progress} ta`;
          if (!userByTg.telegramId) { userByTg.telegramId = chatId.toString(); writeDB(db); }
        }
        await bot.sendMessage(chatId,
          `📚 *Ilk Kitob — Xush Kelibsiz!*\n\nSalom, ${name}! 👋${extra}\n\n📱 Kitoblarni ko'rish va buyurtma berish uchun Mini App ni oching:`,
          { parse_mode: 'Markdown', ...mainKeyboard }
        );
        return;
      }

      if (text === '📦 Buyurtmalarim') {
        const db   = readDB();
        const user = db.users.find(u => u.telegramId === chatId.toString());
        if (!user) return bot.sendMessage(chatId, `📱 Avval saytdan ro'yxatdan o'ting va profilni Telegram bilan bog'lang:\n${SITE_URL}`, mainKeyboard);
        const orders = db.orders.filter(o => o.userId === user.id).slice(0, 5);
        if (!orders.length) return bot.sendMessage(chatId, "📦 Hali buyurtma yo'q.", mainKeyboard);
        const list = orders.map(o =>
          `🆔 \`${o.id}\` — ${statusEmoji(o.status)} ${statusTxt(o.status)}\n` +
          `   💰 ${o.totalPrice.toLocaleString()} so'm · 📅 ${new Date(o.createdAt).toLocaleDateString('uz-UZ')}`
        ).join('\n\n');
        return bot.sendMessage(chatId, `📦 *So'nggi buyurtmalar:*\n\n${list}`, { parse_mode: 'Markdown', ...mainKeyboard });
      }

      if (text === '⭐ Reyting') {
        const db = readDB();
        const lb = getLeaderboard(db);
        const medals = ['🥇','🥈','🥉'];
        const list = lb.slice(0, 10).map((u, i) => `${medals[i] || `${i+1}.`} *${u.name}* — ${u.books} kitob`).join('\n');
        return bot.sendMessage(chatId, `🏆 *Top o'quvchilar:*\n\n${list || "Hali ma'lumot yo'q"}`, { parse_mode: 'Markdown', ...mainKeyboard });
      }

      if (text === '🎁 Bonuslar') {
        const db   = readDB();
        const user = db.users.find(u => u.telegramId === chatId.toString());
        if (!user) return bot.sendMessage(chatId, `📱 Avval ro'yxatdan o'ting: ${SITE_URL}`, mainKeyboard);
        const l = getUserLoyalty(db, user.id);
        return bot.sendMessage(chatId,
          `🎁 *Bonuslaringiz:*\n\n📚 Jami: *${l.totalBooks}* ta kitob\n🆓 Tekin huquq: *${l.available}* ta\n📊 Keyingisigacha: *${l.threshold - l.progress}* ta\n\n${progressBar(l.progress, l.threshold)} ${l.progress}/${l.threshold}`,
          { parse_mode: 'Markdown', ...mainKeyboard }
        );
      }

      if (text === '💬 Yordam') {
        return bot.sendMessage(chatId,
          `💬 *Yordam xizmati*\n\nSavolingizni yozing, operatorimiz tez orada javob beradi!\n\n⏱ Ish vaqti: 09:00 – 22:00`,
          { parse_mode: 'Markdown', ...mainKeyboard }
        );
      }

      // Admin komandalar
      if (chatId.toString() === ADMIN_CHAT_ID?.toString()) {
        if (text === '/stats') {
          const db = readDB();
          const o  = db.orders;
          return bot.sendMessage(chatId,
            `📊 *Statistika*\n\n📦 Jami: ${o.length}\n⏳ Kutilmoqda: ${o.filter(x => x.status==='pending').length}\n🔄 Jarayonda: ${o.filter(x => x.status==='processing').length}\n🚚 Yo'lda: ${o.filter(x => x.status==='shipped').length}\n✅ Bajarilgan: ${o.filter(x => x.status==='completed').length}\n❌ Bekor: ${o.filter(x => x.status==='cancelled').length}\n\n💰 Daromad: ${o.filter(x=>x.status==='completed').reduce((s,x)=>s+x.totalPrice,0).toLocaleString()} so'm\n👤 Foydalanuvchilar: ${db.users.length}\n📚 Kitoblar: ${db.books.length}`,
            { parse_mode: 'Markdown' }
          );
        }
        if (text.startsWith('/reply ')) {
          const parts = text.split(' ');
          const tid   = parts[1];
          const msg2  = parts.slice(2).join(' ');
          if (!tid || !msg2) return bot.sendMessage(chatId, '❌ Format: /reply [chatId] [xabar]');
          try {
            await bot.sendMessage(tid, `📨 *Ilk Kitob:*\n\n${msg2}`, { parse_mode: 'Markdown' });
            bot.sendMessage(chatId, '✅ Xabar yuborildi!');
          } catch (e) {
            bot.sendMessage(chatId, `❌ Yuborib bo'lmadi: ${e.message}`);
          }
          return;
        }
        // Adminning o'zi yozgan oddiy xabarlarni qayta yubormaymiz
        return;
      }

      // Oddiy foydalanuvchi xabari → adminga
      if (ADMIN_CHAT_ID) {
        await bot.sendMessage(ADMIN_CHAT_ID,
          `📩 *Yangi xabar*\n👤 ${name} (${uname})\n🆔 \`${chatId}\`\n\n💬 ${text}\n\n↩ Javob: /reply ${chatId} [xabar]`,
          { parse_mode: 'Markdown' }
        );
        bot.sendMessage(chatId, '✅ Xabaringiz qabul qilindi! Tez orada javob beramiz 🕐', mainKeyboard);
      }
    });

    bot.on('polling_error', (e) => console.error('Polling xato:', e.message));

  } catch (e) {
    console.error('Bot ishga tushmadi:', e.message);
  }
} else {
  console.warn('⚠️  TELEGRAM_BOT_TOKEN sozlanmagan — bot o\'chirilgan');
}

async function notifyAdmin(text, photoPath = null) {
  if (!bot || !ADMIN_CHAT_ID) return;
  try {
    if (photoPath && fs.existsSync(photoPath)) {
      await bot.sendPhoto(ADMIN_CHAT_ID, fs.createReadStream(photoPath), { caption: text, parse_mode: 'Markdown' });
    } else {
      await bot.sendMessage(ADMIN_CHAT_ID, text, { parse_mode: 'Markdown' });
    }
  } catch (e) {
    console.error('Admin xabari yuborilmadi:', e.message);
  }
}

function statusEmoji(s) { return { pending:'⏳', processing:'🔄', shipped:'🚚', completed:'✅', cancelled:'❌' }[s] || '❓'; }
function statusTxt(s)   { return { pending:'Kutilmoqda', processing:'Tayyorlanmoqda', shipped:"Yo'lda", completed:'Yetkazildi', cancelled:'Bekor' }[s] || s; }
function progressBar(val, max) {
  const p = Math.min(10, Math.floor((val / max) * 10));
  return '▓'.repeat(p) + '░'.repeat(10 - p);
}

// ── Auth middleware ───────────────────────────────────────────────────
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '').trim();
  if (!token) return res.status(401).json({ success: false, message: 'Avtorizatsiya talab etiladi' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ success: false, message: "Token yaroqsiz yoki muddati o'tgan" });
  }
}

function adminAuth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '').trim();
  if (!token) return res.status(401).json({ success: false, message: 'Token kerak' });
  try {
    const data = jwt.verify(token, JWT_SECRET);
    if (data.role !== 'admin') return res.status(403).json({ success: false, message: "Ruxsat yo'q" });
    req.admin = data;
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Token yaroqsiz' });
  }
}

// ── Input sanitize ────────────────────────────────────────────────────
function sanitize(str) {
  if (typeof str !== 'string') return '';
  return str.trim().replace(/[<>]/g, '');
}

// ── AUTH routes ───────────────────────────────────────────────────────
app.post('/api/auth/register', async (req, res) => {
  try {
    const name     = sanitize(req.body.name     || '');
    const phone    = sanitize(req.body.phone    || '');
    const password = req.body.password || '';

    if (!name || !phone || !password)
      return res.status(400).json({ success: false, message: "Barcha maydonlarni to'ldiring" });
    if (name.length < 2 || name.length > 60)
      return res.status(400).json({ success: false, message: 'Ism 2–60 belgi bo\'lishi kerak' });
    if (!/^\+?[\d\s\-]{7,15}$/.test(phone))
      return res.status(400).json({ success: false, message: "Telefon raqam noto'g'ri" });
    if (password.length < 6)
      return res.status(400).json({ success: false, message: 'Parol kamida 6 ta belgi bo\'lishi kerak' });

    const db = readDB();
    if (db.users.find(u => u.phone === phone))
      return res.status(400).json({ success: false, message: "Bu telefon raqam allaqachon ro'yxatdan o'tgan" });

    const hashed = await bcrypt.hash(password, 12);
    const user = { id: uuidv4(), name, phone, password: hashed, telegramId: '', role: 'user', createdAt: new Date().toISOString() };
    db.users.push(user);
    writeDB(db);

    const token = jwt.sign({ id: user.id, name, phone, role: 'user' }, JWT_SECRET, { expiresIn: '30d' });
    res.status(201).json({ success: true, token, user: { id: user.id, name, phone } });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server xatosi' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const phone    = sanitize(req.body.phone    || '');
    const password = req.body.password || '';
    if (!phone || !password)
      return res.status(400).json({ success: false, message: "Telefon va parolni kiriting" });

    const db   = readDB();
    const user = db.users.find(u => u.phone === phone);
    if (!user) return res.status(400).json({ success: false, message: 'Foydalanuvchi topilmadi' });

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(400).json({ success: false, message: "Parol noto'g'ri" });

    const token = jwt.sign({ id: user.id, name: user.name, phone: user.phone, role: 'user' }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ success: true, token, user: { id: user.id, name: user.name, phone: user.phone } });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server xatosi' });
  }
});

app.post('/api/auth/link-telegram', authMiddleware, (req, res) => {
  const telegramId = sanitize(String(req.body.telegramId || ''));
  if (!telegramId) return res.status(400).json({ success: false, message: 'telegramId kerak' });
  const db   = readDB();
  const user = db.users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ success: false, message: 'Foydalanuvchi topilmadi' });
  user.telegramId = telegramId;
  writeDB(db);
  res.json({ success: true });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const db   = readDB();
  const user = db.users.find(u => u.id === req.user.id);
  if (!user) return res.status(404).json({ success: false, message: 'Foydalanuvchi topilmadi' });
  const loyalty = getUserLoyalty(db, user.id);
  res.json({ success: true, user: { id: user.id, name: user.name, phone: user.phone, telegramId: user.telegramId }, loyalty });
});

// ── BOOKS ─────────────────────────────────────────────────────────────
app.get('/api/books', (req, res) => {
  const db   = readDB();
  let books  = [...db.books];
  const { category, search, sort, top } = req.query;

  if (top === '1') {
    books = books.filter(b => b.isTop).sort((a, b) => (a.topOrder || 99) - (b.topOrder || 99));
  }
  if (category && category !== 'all') {
    books = books.filter(b => b.category === category);
  }
  if (search) {
    const q = search.toLowerCase().trim();
    books = books.filter(b =>
      b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q)
    );
  }
  if (sort === 'price_asc')  books.sort((a, b) => a.price - b.price);
  if (sort === 'price_desc') books.sort((a, b) => b.price - a.price);
  if (sort === 'rating')     books.sort((a, b) => b.rating - a.rating);
  if (sort === 'popular')    books.sort((a, b) => (b.sold || 0) - (a.sold || 0));

  res.json({ success: true, books });
});

app.get('/api/books/:id', (req, res) => {
  const db   = readDB();
  const book = db.books.find(b => b.id === req.params.id);
  if (!book) return res.status(404).json({ success: false, message: 'Kitob topilmadi' });
  const reviews = db.reviews.filter(r => r.bookId === req.params.id);
  res.json({ success: true, book: { ...book, reviewsList: reviews } });
});

// ── ORDERS ────────────────────────────────────────────────────────────
app.post('/api/orders', payUpload.single('paymentScreenshot'), async (req, res) => {
  try {
    const customerName = sanitize(req.body.customerName || '');
    const phone        = sanitize(req.body.phone        || '');
    const region       = sanitize(req.body.region       || '');
    const city         = sanitize(req.body.city         || '');
    const address      = sanitize(req.body.address      || '');
    const userId       = sanitize(req.body.userId       || '');
    const totalPrice   = parseFloat(req.body.totalPrice);

    if (!customerName || !phone || !region || !address)
      return res.status(400).json({ success: false, message: "Barcha maydonlarni to'ldiring" });
    if (!req.file)
      return res.status(400).json({ success: false, message: "To'lov skrinshoti talab etiladi" });
    if (isNaN(totalPrice) || totalPrice <= 0)
      return res.status(400).json({ success: false, message: "Narx noto'g'ri" });

    let parsedItems;
    try { parsedItems = JSON.parse(req.body.items); }
    catch { return res.status(400).json({ success: false, message: 'Buyurtma tarkibi noto\'g\'ri' }); }
    if (!Array.isArray(parsedItems) || parsedItems.length === 0)
      return res.status(400).json({ success: false, message: 'Savat bo\'sh' });

    const db      = readDB();
    const orderId = uuidv4().slice(0, 8).toUpperCase();

    // Stock kamaytirish
    parsedItems.forEach(item => {
      const book = db.books.find(b => b.id === item.id);
      if (book) {
        book.stock = Math.max(0, book.stock - item.quantity);
        book.sold  = (book.sold || 0) + item.quantity;
      }
    });

    const order = {
      id: orderId,
      userId:             userId || null,
      customerName,
      phone,
      region,
      city,
      address,
      items:              parsedItems,
      totalPrice,
      paymentScreenshot:  req.file.filename,
      status:             'pending',
      createdAt:          new Date().toISOString(),
      updatedAt:          new Date().toISOString()
    };
    db.orders.push(order);
    writeDB(db);

    // Admin Telegram xabari
    const itemsList = parsedItems.map(i =>
      `   📖 ${i.title} ×${i.quantity} = ${(i.price * i.quantity).toLocaleString()} so'm`
    ).join('\n');
    await notifyAdmin(
      `🛍️ *YANGI BUYURTMA!*\n━━━━━━━━━━━━━━━\n🆔 №: \`${orderId}\`\n👤 ${customerName}\n📞 ${phone}\n📍 ${region}${city ? ', ' + city : ''}\n🏠 ${address}\n\n📚 Tarkib:\n${itemsList}\n\n💰 *Jami: ${totalPrice.toLocaleString()} so'm*\n📸 Skrinshot ↓`,
      path.join(uploadsDir, req.file.filename)
    );

    // Foydalanuvchiga bildirishnoma
    if (userId) {
      const user = db.users.find(u => u.id === userId);
      if (user?.telegramId && bot) {
        bot.sendMessage(user.telegramId,
          `✅ *Buyurtmangiz qabul qilindi!*\n\n🆔 №: \`${orderId}\`\n💰 ${totalPrice.toLocaleString()} so'm\n📦 Holat: ⏳ Kutilmoqda\n\nBuyurtma holati uchun /start → 📦 Buyurtmalarim`,
          { parse_mode: 'Markdown' }
        ).catch(() => {});
      }
    }

    res.status(201).json({ success: true, orderId });
  } catch (e) {
    console.error('Order xatosi:', e);
    res.status(500).json({ success: false, message: 'Server xatosi yuz berdi' });
  }
});

app.get('/api/orders/my', authMiddleware, (req, res) => {
  const db = readDB();
  const orders = db.orders
    .filter(o => o.userId === req.user.id)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(({ paymentScreenshot, ...o }) => o); // skrinshot yo'lini yashirish
  const loyalty = getUserLoyalty(db, req.user.id);
  res.json({ success: true, orders, loyalty });
});

app.get('/api/orders/:id', (req, res) => {
  const db    = readDB();
  const order = db.orders.find(o => o.id === req.params.id.toUpperCase());
  if (!order) return res.status(404).json({ success: false, message: 'Buyurtma topilmadi' });
  const { paymentScreenshot, ...safe } = order;
  res.json({ success: true, order: safe });
});

// ── REVIEWS ───────────────────────────────────────────────────────────
app.post('/api/reviews', (req, res) => {
  try {
    const bookId       = sanitize(req.body.bookId       || '');
    const customerName = sanitize(req.body.customerName || '');
    const rating       = parseInt(req.body.rating);
    const comment      = sanitize(req.body.comment      || '');

    if (!bookId || !customerName || !comment)
      return res.status(400).json({ success: false, message: "Barcha maydonlar kerak" });
    if (isNaN(rating) || rating < 1 || rating > 5)
      return res.status(400).json({ success: false, message: "Reyting 1–5 bo'lishi kerak" });
    if (comment.length < 5)
      return res.status(400).json({ success: false, message: "Izoh kamida 5 ta belgi" });

    const db  = readDB();
    const rev = {
      id:           uuidv4().slice(0, 8),
      bookId,
      customerName,
      rating,
      comment,
      createdAt: new Date().toISOString()
    };
    db.reviews.push(rev);

    // Kitob reytingini yangilash
    const bookRevs = db.reviews.filter(r => r.bookId === bookId);
    const book     = db.books.find(b => b.id === bookId);
    if (book) {
      book.rating      = Math.round(bookRevs.reduce((s, r) => s + r.rating, 0) / bookRevs.length * 10) / 10;
      book.reviewCount = bookRevs.length;
    }
    writeDB(db);
    res.status(201).json({ success: true, review: rev });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Server xatosi' });
  }
});

app.get('/api/reviews/:bookId', (req, res) => {
  const db = readDB();
  const reviews = db.reviews
    .filter(r => r.bookId === req.params.bookId)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ success: true, reviews });
});

// ── LEADERBOARD ───────────────────────────────────────────────────────
app.get('/api/leaderboard', (req, res) => {
  const db = readDB();
  res.json({ success: true, leaderboard: getLeaderboard(db) });
});

// ── SETTINGS (public) ─────────────────────────────────────────────────
app.get('/api/settings', (req, res) => {
  const db = readDB();
  const s  = db.settings || defaultSettings();
  res.json({
    success: true,
    settings: {
      paymentCard:  s.paymentCard,
      paymentOwner: s.paymentOwner,
      siteName:     s.siteName,
      telegramBot:  s.telegramBot
    }
  });
});

// ── ADMIN ─────────────────────────────────────────────────────────────
app.post('/api/admin/login', (req, res) => {
  const secret   = process.env.ADMIN_SECRET || 'admin2024';
  const password = req.body.password || '';
  if (!password || password !== secret)
    return res.status(403).json({ success: false, message: "Parol noto'g'ri" });
  const token = jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ success: true, token });
});

app.get('/api/admin/stats', adminAuth, (req, res) => {
  const db = readDB();
  const o  = db.orders;
  res.json({
    success: true,
    stats: {
      total:      o.length,
      pending:    o.filter(x => x.status === 'pending').length,
      processing: o.filter(x => x.status === 'processing').length,
      shipped:    o.filter(x => x.status === 'shipped').length,
      completed:  o.filter(x => x.status === 'completed').length,
      cancelled:  o.filter(x => x.status === 'cancelled').length,
      revenue:    o.filter(x => x.status === 'completed').reduce((s, x) => s + x.totalPrice, 0),
      users:      db.users.length,
      books:      db.books.length
    }
  });
});

app.get('/api/admin/orders', adminAuth, (req, res) => {
  const db = readDB();
  res.json({
    success: true,
    orders: db.orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  });
});

app.patch('/api/admin/orders/:id', adminAuth, async (req, res) => {
  const allowed = ['pending','processing','shipped','completed','cancelled'];
  const status  = req.body.status;
  if (!allowed.includes(status))
    return res.status(400).json({ success: false, message: 'Noto\'g\'ri holat' });

  const db    = readDB();
  const order = db.orders.find(o => o.id === req.params.id);
  if (!order) return res.status(404).json({ success: false, message: 'Buyurtma topilmadi' });

  order.status    = status;
  order.updatedAt = new Date().toISOString();
  writeDB(db);

  // Foydalanuvchiga xabar
  if (order.userId) {
    const user = db.users.find(u => u.id === order.userId);
    if (user?.telegramId && bot) {
      bot.sendMessage(user.telegramId,
        `📦 *Buyurtma №${order.id} yangilandi!*\n\n${statusEmoji(status)} Yangi holat: *${statusTxt(status)}*`,
        { parse_mode: 'Markdown' }
      ).catch(() => {});
    }
  }
  res.json({ success: true });
});

// Admin — kitoblar
app.get('/api/admin/books', adminAuth, (req, res) => {
  const db = readDB();
  res.json({ success: true, books: db.books });
});

app.post('/api/admin/books', adminAuth, imgUpload.single('image'), (req, res) => {
  const db   = readDB();
  const data = req.body;
  if (!data.title || !data.author || !data.price)
    return res.status(400).json({ success: false, message: 'Nomi, muallif va narx talab etiladi' });

  const book = {
    id:          uuidv4().slice(0, 8),
    title:       sanitize(data.title),
    author:      sanitize(data.author),
    price:       Math.abs(parseInt(data.price)) || 0,
    category:    sanitize(data.category) || 'Badiiy',
    description: sanitize(data.description || ''),
    stock:       Math.abs(parseInt(data.stock))  || 10,
    sold:        0,
    color:       /^#[0-9A-Fa-f]{6}$/.test(data.color) ? data.color : '#6C8EFF',
    image:       req.file ? '/uploads/' + req.file.filename : '',
    rating:      0,
    reviewCount: 0,
    isTop:       data.isTop === 'true',
    topOrder:    Math.abs(parseInt(data.topOrder)) || 0,
    createdAt:   new Date().toISOString()
  };
  db.books.push(book);
  writeDB(db);
  res.status(201).json({ success: true, book });
});

app.put('/api/admin/books/:id', adminAuth, imgUpload.single('image'), (req, res) => {
  const db  = readDB();
  const idx = db.books.findIndex(b => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ success: false, message: 'Kitob topilmadi' });

  const data = req.body;
  const book = db.books[idx];
  db.books[idx] = {
    ...book,
    title:       data.title       ? sanitize(data.title)       : book.title,
    author:      data.author      ? sanitize(data.author)      : book.author,
    price:       data.price       ? Math.abs(parseInt(data.price))  : book.price,
    category:    data.category    ? sanitize(data.category)    : book.category,
    description: data.description !== undefined ? sanitize(data.description) : book.description,
    stock:       data.stock       ? Math.abs(parseInt(data.stock))  : book.stock,
    color:       data.color && /^#[0-9A-Fa-f]{6}$/.test(data.color) ? data.color : book.color,
    isTop:       data.isTop !== undefined ? data.isTop === 'true' : book.isTop,
    topOrder:    data.topOrder !== undefined ? Math.abs(parseInt(data.topOrder)) : book.topOrder,
    image:       req.file ? '/uploads/' + req.file.filename : book.image,
    updatedAt:   new Date().toISOString()
  };
  writeDB(db);
  res.json({ success: true });
});

app.delete('/api/admin/books/:id', adminAuth, (req, res) => {
  const db = readDB();
  const book = db.books.find(b => b.id === req.params.id);
  if (!book) return res.status(404).json({ success: false, message: 'Kitob topilmadi' });
  db.books = db.books.filter(b => b.id !== req.params.id);
  writeDB(db);
  res.json({ success: true });
});

// Admin — sozlamalar
app.get('/api/admin/settings', adminAuth, (req, res) => {
  const db = readDB();
  res.json({ success: true, settings: db.settings || defaultSettings() });
});

app.put('/api/admin/settings', adminAuth, (req, res) => {
  const db = readDB();
  const s  = db.settings || defaultSettings();
  db.settings = {
    paymentCard:      sanitize(req.body.paymentCard  || s.paymentCard),
    paymentOwner:     sanitize(req.body.paymentOwner || s.paymentOwner),
    loyaltyThreshold: Math.max(1, parseInt(req.body.loyaltyThreshold) || s.loyaltyThreshold),
    siteName:         sanitize(req.body.siteName     || s.siteName),
    telegramBot:      sanitize(req.body.telegramBot  || s.telegramBot)
  };
  writeDB(db);
  res.json({ success: true });
});

// Admin — foydalanuvchilar
app.get('/api/admin/users', adminAuth, (req, res) => {
  const db    = readDB();
  const users = db.users.map(u => {
    const loyalty = getUserLoyalty(db, u.id);
    return { id: u.id, name: u.name, phone: u.phone, telegramId: u.telegramId, createdAt: u.createdAt, loyalty };
    // password HECH QACHON qaytarilmaydi
  });
  res.json({ success: true, users });
});

// Admin — leaderboard
app.get('/api/admin/leaderboard', adminAuth, (req, res) => {
  const db = readDB();
  res.json({ success: true, leaderboard: getLeaderboard(db) });
});

// ── 404 handler ───────────────────────────────────────────────────────
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, message: 'API endpoint topilmadi' });
  }
  // SPA fallback
  const indexPath = path.join(__dirname, 'public', 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Sahifa topilmadi');
  }
});

// ── Global error handler ──────────────────────────────────────────────
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ success: false, message: "Fayl hajmi juda katta (max 10MB)" });
  }
  console.error('Server xatosi:', err.message);
  res.status(500).json({ success: false, message: 'Server xatosi yuz berdi' });
});

// ── Start ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 Ilk Kitob v4 ishga tushdi!`);
  console.log(`📡 http://localhost:${PORT}`);
  console.log(`🔑 Admin: /admin.html`);
  console.log(`📱 Mini App: /miniapp.html\n`);
});
