// language: JavaScript, file: bot.js, runtime: Node.js 18+, discord.js v14
// npm i discord.js dotenv express  |  Node 18+

import express from 'express'; // <-- Port için eklendi

import {
  Client, GatewayIntentBits, EmbedBuilder, ActionRowBuilder,
  ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, MessageFlags,
} from 'discord.js';
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PREFIX    = '.';
const TOKEN     = process.env.DISCORD_TOKEN;
const LOG_IHBAR = process.env.IHBAR_LOG_CHANNEL_ID || null;
const LOG_SORGU = process.env.SORGU_LOG_CHANNEL_ID || null;
const LOG_TOKEN = process.env.TOKEN_CHECK_LOG_CHANNEL_ID || null;
const LOG_YEMEK = process.env.YEMEK_LOG_CHANNEL_ID || null;
const LOG_FAKE  = process.env.LOG_FAKE_CHANNEL_ID || null;

if (!TOKEN) { console.error('missing DISCORD_TOKEN in .env'); process.exit(1); }

// --- RENDER İÇİN PORT AYARI ---
const app = express();
const port = process.env.PORT || 10000;
app.get('/', (req, res) => res.send('Bot Aktif!'));
app.listen(port, () => console.log(`Dinleniyor: ${port}`));
// ------------------------------

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
});

/* ---------- PANEL 1: İHBAR ---------- */
function buildIhbarPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('T.C. Emniyet Genel Müdürlüğü · İhbar Bildirim Hattı')
    .setDescription([
      'Aşağıdaki butondan ihbar formunu açabilirsiniz.',
      'Formu doldurup gönderdiğinizde bildiriminiz ilgili birime iletilir.',
      '',
      '**Bildirim sırasında istenenler**',
      '• İl ve ilçe',
      '• Adres / konum',
      '• Ad soyad',
      '• İhbar konusu ve açıklama',
      '',
      'Bildiriminiz gizli tutulur. Formu yalnızca siz görürsünüz.',
    ].join('\n'))
    .setFooter({ text: 'EGM · İhbar Hattı' });

  const button = new ButtonBuilder()
    .setCustomId('ihbar_gonder')
    .setLabel('İhbar Gönder')
    .setEmoji('📨')
    .setStyle(ButtonStyle.Primary);

  return { embed, row: new ActionRowBuilder().addComponents(button) };
}

/* ---------- PANEL 2: SORGU ---------- */
const SORGU_SPEC = {
  sorgu_adsoyad:        { title: 'Ad Soyad Sorgusu',        fields: [{ id: 'adsoyad', label: 'Ad Soyad',        placeholder: 'Örn: Ahmet Yılmaz', style: TextInputStyle.Short,     max: 120 }] },
  sorgu_tc:             { title: 'TC Sorgusu',              fields: [{ id: 'tc',      label: 'TC Kimlik No',     placeholder: '11 haneli TC',      style: TextInputStyle.Short,     max: 11  }] },
  sorgu_aile:           { title: 'Aile Sorgusu',            fields: [{ id: 'tc',      label: 'TC Kimlik No',     placeholder: '11 haneli TC',      style: TextInputStyle.Short,     max: 11  }] },
  sorgu_sulale:         { title: 'Sülale Sorgusu',          fields: [{ id: 'tc',      label: 'TC Kimlik No',     placeholder: '11 haneli TC',      style: TextInputStyle.Short,     max: 11  }] },
  sorgu_hayathikayesi:  { title: 'Hayat Hikayesi Sorgusu',  fields: [{ id: 'tc',      label: 'TC Kimlik No',     placeholder: '11 haneli TC',      style: TextInputStyle.Short,     max: 11  }] },
  sorgu_gsm_to_tc:      { title: 'GSM → TC Sorgusu',        fields: [{ id: 'gsm',     label: 'GSM Numarası',     placeholder: 'Örn: 05xxxxxxxxx',  style: TextInputStyle.Short,     max: 15  }] },
  sorgu_tc_to_gsm:      { title: 'TC → GSM Sorgusu',        fields: [{ id: 'tc',      label: 'TC Kimlik No',     placeholder: '11 haneli TC',      style: TextInputStyle.Short,     max: 11  }] },
  sorgu_ikametgah:      { title: 'İkametgah Sorgusu',       fields: [{ id: 'tc',      label: 'TC Kimlik No',     placeholder: '11 haneli TC',      style: TextInputStyle.Short,     max: 11  }] },
  sorgu_isyeri:         { title: 'İşyeri Sorgusu',          fields: [{ id: 'tc',      label: 'TC Kimlik No',     placeholder: '11 haneli TC',      style: TextInputStyle.Short,     max: 11  }] },
  sorgu_tapu_tc:        { title: 'Tapu (TC) Sorgusu',       fields: [{ id: 'tc',      label: 'TC Kimlik No',     placeholder: '11 haneli TC',      style: TextInputStyle.Short,     max: 11  }] },
  sorgu_tapu_adaparsel: { title: 'Tapu Ada/Parsel Sorgusu', fields: [
    { id: 'il',  label: 'İl',           placeholder: 'Örn: İstanbul',  style: TextInputStyle.Short, max: 60 },
    { id: 'ada', label: 'Ada / Parsel', placeholder: 'Örn: 1234 / 56', style: TextInputStyle.Short, max: 40 },
  ]},
  sorgu_tc_pro:         { title: 'TC Pro Sorgusu',          fields: [{ id: 'tc',      label: 'TC Kimlik No',     placeholder: '11 haneli TC',      style: TextInputStyle.Short,     max: 11  }] },
  sorgu_detayli_tc:     { title: 'Detaylı TC Sorgusu',      fields: [{ id: 'tc',      label: 'TC Kimlik No',     placeholder: '11 haneli TC',      style: TextInputStyle.Short,     max: 11  }] },
  sorgu_ayakkabi:       { title: 'Ayakkabı Sorgusu',        fields: [{ id: 'beden',   label: 'Ayakkabı Numarası', placeholder: 'Örn: 42',        style: TextInputStyle.Short,     max: 4   }] },
  sorgu_burc:           { title: 'Burç Sorgusu',            fields: [{ id: 'dogum',   label: 'Doğum Tarihi',     placeholder: 'GG/AA/YYYY',      style: TextInputStyle.Short,     max: 10  }] },
};

const SORGU_BUTONLARI = [
  { id: 'sorgu_adsoyad',        label: 'Ad Soyad',        emoji: '👤', style: ButtonStyle.Secondary },
  { id: 'sorgu_tc',             label: 'TC',              emoji: '🆔', style: ButtonStyle.Secondary },
  { id: 'sorgu_aile',           label: 'Aile',            emoji: '👨‍👩‍👧‍👦', style: ButtonStyle.Secondary },
  { id: 'sorgu_sulale',         label: 'Sülale',          emoji: '🌳', style: ButtonStyle.Secondary },
  { id: 'sorgu_hayathikayesi',  label: 'Hayat Hikayesi',  emoji: '📖', style: ButtonStyle.Success   },
  { id: 'sorgu_gsm_to_tc',      label: 'GSM → TC',        emoji: '📱', style: ButtonStyle.Secondary },
  { id: 'sorgu_tc_to_gsm',      label: 'TC → GSM',        emoji: '☎️', style: ButtonStyle.Secondary },
  { id: 'sorgu_ikametgah',      label: 'İkametgah',       emoji: '🏠', style: ButtonStyle.Secondary },
  { id: 'sorgu_isyeri',         label: 'İşyeri',          emoji: '💼', style: ButtonStyle.Secondary },
  { id: 'sorgu_tapu_tc',        label: 'Tapu (TC)',       emoji: '📄', style: ButtonStyle.Secondary },
  { id: 'sorgu_tapu_adaparsel', label: 'Tapu Ada/Parsel', emoji: '🗺️', style: ButtonStyle.Secondary },
  { id: 'sorgu_tc_pro',         label: 'TC Pro',          emoji: '⭐', style: ButtonStyle.Secondary },
  { id: 'sorgu_detayli_tc',     label: 'Detaylı TC',      emoji: '🔍', style: ButtonStyle.Secondary },
  { id: 'sorgu_ayakkabi',       label: 'Ayakkabı',        emoji: '👟', style: ButtonStyle.Success   },
  { id: 'sorgu_burc',           label: 'Burç',            emoji: '♈', style: ButtonStyle.Success   },
];

function buildSorguPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('DATAHANEM · Sorgu Paneli')
    .setDescription([
      '> Butona bas · formu doldur · **sonucu yalnız sen görürsün**',
      '',
      '**👤 KİMLİK**',
      '👤 Ad Soyad › 🆔 TC › 👨‍👩‍👧‍👦 Aile › 🌳 Sülale › 📖 Hayat Hikayesi',
      '',
      '**📱 NUMARA**',
      '📱 GSM → TC › ☎️ TC → GSM',
      '',
      '**🏠 ADRES**',
      '🏠 İkametgah › 💼 İşyeri',
      '',
      '**🏛️ TAPU**',
      '📄 Tapu (TC) › 🗺️ Tapu Ada/Parsel',
      '',
      '**⭐ DİĞER**',
      '⭐ TC Pro › 🔍 Detaylı TC › 👟 Ayakkabı › ♈ Burç',
      '',
      '━━━━━━━━━━━━━━━',
      '15 sorgu · girdi sorulur · sonuç gizli',
    ].join('\n'))
    .setFooter({ text: 'DATAHANEM' });

  const rows = [];
  for (let i = 0; i < SORGU_BUTONLARI.length; i += 5) {
    const slice = SORGU_BUTONLARI.slice(i, i + 5);
    rows.push(new ActionRowBuilder().addComponents(
      slice.map(b => new ButtonBuilder()
        .setCustomId(b.id).setLabel(b.label).setEmoji(b.emoji).setStyle(b.style))
    ));
  }
  return { embed, rows };
}

/* ---------- PANEL 3: IP SORGU ---------- */
function buildIpPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('DATAHANEM · IP Sorgu Paneli')
    .setDescription([
      'Aşağıdaki butondan IP sorgu formunu açabilirsiniz.',
      'IP adresini yazın; ülke, şehir, ISP, host bilgileri gösterilir.',
      '',
      '**İstenen**',
      '• IP adresi (IPv4)',
      '',
      'Sonuç yalnızca size gösterilir.',
    ].join('\n'))
    .setFooter({ text: 'DATAHANEM · IP Sorgu' });

  const button = new ButtonBuilder()
    .setCustomId('ip_sorgu_gonder')
    .setLabel('IP Sorgula')
    .setEmoji('🌐')
    .setStyle(ButtonStyle.Primary);

  return { embed, row: new ActionRowBuilder().addComponents(button) };
}

/* ---------- PANEL 4: TOKEN CHECKER ---------- */
function buildTokenPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('DATAHANEM · Token Checker')
    .setDescription([
      'Aşağıdaki butondan token doğrulama formunu açabilirsiniz.',
      'Token formatı + Discord API üzerinden geçerlilik kontrol edilir.',
      '',
      '**İstenen**',
      '• Discord token (bot veya kullanıcı)',
      '',
      'Sonuç yalnızca size gösterilir; token loglanmaz.',
    ].join('\n'))
    .setFooter({ text: 'DATAHANEM · Token Checker' });

  const button = new ButtonBuilder()
    .setCustomId('token_check_gonder')
    .setLabel('Token Kontrol Et')
    .setEmoji('🔑')
    .setStyle(ButtonStyle.Primary);

  return { embed, row: new ActionRowBuilder().addComponents(button) };
}

/* ---------- PANEL 5: YEMEK SEPETİ ---------- */
function buildYemekPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('DATAHANEM · Yemek Sepeti')
    .setDescription([
      'Aşağıdaki butondan sipariş formunu açabilirsiniz.',
      'Yemek adı, adet, adres, telefon ve not alınır.',
      '',
      '**İstenen**',
      '• Yemek adı',
      '• Adet',
      '• Teslimat adresi',
      '• Telefon',
      '• Sipariş notu (opsiyonel)',
      '',
      'Sipariş gizli tutulur.',
    ].join('\n'))
    .setFooter({ text: 'DATAHANEM · Yemek Sepeti' });

  const button = new ButtonBuilder()
    .setCustomId('yemek_siparis_gonder')
    .setLabel('Sipariş Ver')
    .setEmoji('🍔')
    .setStyle(ButtonStyle.Primary);

  return { embed, row: new ActionRowBuilder().addComponents(button) };
}

/* ---------- PANEL 6: LOG PANELİ (SAHTE VERİ) ---------- */
function buildLogPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('DATAHANEM · Log Çekme Paneli')
    .setDescription([
      'Aşağıdaki butondan log çekme formunu açabilirsiniz.',
      'Üretilen tüm veriler **tamamen rastgele ve sahtedir**.',
      '',
      '**Nasıl yazılır**',
      '• `mernis 12345678901`',
      '• `valorant ahmet`',
      '• `steam kullanici`',
      '• `discord mail@ornek.com`',
      '• `hepsiburada 05xxxxxxxxx`',
      '• `instagram @kullanici`',
      '',
      'Tür yazmazsan varsayılan `mernis` kullanılır.',
      'Sonuç yalnızca size gösterilir.',
    ].join('\n'))
    .setFooter({ text: 'DATAHANEM · Log Çekme' });

  const button = new ButtonBuilder()
    .setCustomId('log_cek_gonder')
    .setLabel('Log Çek')
    .setEmoji('🗂️')
    .setStyle(ButtonStyle.Primary);

  return { embed, row: new ActionRowBuilder().addComponents(button) };
}

/* ---------- PANEL 7: CC ---------- */
function buildCcPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('DATAHANEM · CC Paneli')
    .setDescription([
      'Aşağıdaki butonlardan birini seçin.',
      'Seçilen kategoriden rastgele 5 kayıt gösterilir.',
      '',
      '**Kategoriler**',
      '• 💳 Visa',
      '• 💳 MasterCard',
      '',
      'Sonuç yalnızca size gösterilir.',
    ].join('\n'))
    .setFooter({ text: 'DATAHANEM · CC' });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('cc_visa')
      .setLabel('Visa')
      .setEmoji('💳')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('cc_mastercard')
      .setLabel('MasterCard')
      .setEmoji('💳')
      .setStyle(ButtonStyle.Secondary),
  );

  return { embed, row };
}

/* ---------- PANEL 8: URL SNIPER ---------- */
function buildSniperPanel() {
  const embed = new EmbedBuilder()
    .setColor(0x5865F2)
    .setTitle('DATAHANEM · URL Sniper')
    .setDescription([
      'Aşağıdaki butondan sniper formunu açabilirsiniz.',
      'Bot her **0.2 saniyede** URL\'yi kontrol eder; boşa düştüğü anda bot token ile çeker.',
      '',
      '**İstenen**',
      '• Alınacak URL (örn. `discord.gg/istenen`)',
      '• Hedef Sunucu ID',
      '• Bot Token',
      '',
      'Sonuç yalnızca size gösterilir.',
    ].join('\n'))
    .setFooter({ text: 'DATAHANEM · URL Sniper' });

  const button = new ButtonBuilder()
    .setCustomId('url_sniper_gonder')
    .setLabel('Sniper Başlat')
    .setEmoji('🎯')
    .setStyle(ButtonStyle.Primary);

  return { embed, row: new ActionRowBuilder().addComponents(button) };
}

/* ---------- CC okuma + rastgele seçim ---------- */
const CC_DIR = path.dirname(fileURLToPath(import.meta.url));

function readCcFile(filename) {
  const full = path.join(CC_DIR, filename);
  if (!fs.existsSync(full)) return [];
  const raw = fs.readFileSync(full, 'utf8');
  return raw
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

function pickRandom(arr, n) {
  const copy = [...arr];
  const out = [];
  while (out.length < n && copy.length > 0) {
    const idx = Math.floor(Math.random() * copy.length);
    out.push(copy.splice(idx, 1)[0]);
  }
  return out;
}

/* ---------- URL SNIPER — arka plan işçisi ---------- */
const activeSnipers = new Map();

async function sniperIsFree(vanity) {
  try {
    const res = await fetch(`https://discord.com/api/v10/invites/${vanity}?with_counts=false`, {
      headers: { 'User-Agent': 'DiscordBot (https://discord.com, v10)' },
    });
    if (res.status === 404) return { free: true };
    if (res.status === 429) {
      let retry_after = 1;
      try { const j = await res.json(); retry_after = Number(j.retry_after || 1); } catch {}
      return { free: false, rateLimited: true, retry_after };
    }
    return { free: false };
  } catch {
    return { free: false };
  }
}

async function sniperClaim(vanity, guildId, token) {
  try {
    const res = await fetch(`https://discord.com/api/v10/guilds/${guildId}/vanity-url`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bot ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'DiscordBot (https://discord.com, v10)',
      },
      body: JSON.stringify({ code: vanity }),
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch {}
    if (res.status === 200 && json && json.code === vanity) {
      return { ok: true, code: json.code, uses: json.uses };
    }
    return { ok: false, status: res.status, body: json || text };
  } catch (e) {
    return { ok: false, status: 0, error: e.message };
  }
}

function startSniper({ vanity, guildId, token, notify }) {
  const key = `${guildId}:${vanity}`;
  if (activeSnipers.has(key)) {
    return { started: false, reason: 'already-running' };
  }

  const state = { vanity, guildId, token, attempts: 0, timer: null, notify, cooldownUntil: 0 };
  activeSnipers.set(key, state);

  const tick = async () => {
    state.attempts++;
    const now = Date.now();
    if (now < state.cooldownUntil) return;

    const check = await sniperIsFree(vanity);
    if (check.rateLimited) {
      state.cooldownUntil = Date.now() + (check.retry_after * 1000) + 200;
      return;
    }
    if (check.free) {
      const result = await sniperClaim(vanity, guildId, token);
      if (result.ok) {
        clearInterval(state.timer);
        activeSnipers.delete(key);
        try { await notify({ ok: true, vanity, guildId, attempts: state.attempts, uses: result.uses }); } catch {}
        return;
      }
    }
  };

  tick();
  state.timer = setInterval(tick, 200);
  return { started: true, key };
}

function stopSniper(key) {
  const s = activeSnipers.get(key);
  if (!s) return false;
  clearInterval(s.timer);
  activeSnipers.delete(key);
  return true;
}

/* ---------- SAHTE VERİ ÜRETİCİLERİ ---------- */
const TR_NAMES = [
  'Ahmet', 'Mehmet', 'Ayşe', 'Fatma', 'Emre', 'Burak', 'Selin', 'Zeynep',
  'Kerem', 'Deniz', 'Elif', 'Merve', 'Can', 'Cem', 'Berk', 'Ece',
  'Hakan', 'Yusuf', 'Serkan', 'Tuğçe', 'Buse', 'Gizem', 'Ozan', 'Kaan',
];
const TR_SURNAMES = [
  'Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Yıldız', 'Yıldırım', 'Öztürk',
  'Aydın', 'Özdemir', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Kara',
  'Koç', 'Kurt', 'Özkan', 'Şimşek', 'Polat', 'Bulut', 'Güler', 'Aktaş',
];
const TR_CITIES = [
  'İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Antalya', 'Adana', 'Konya', 'Gaziantep',
  'Şanlıurfa', 'Mersin', 'Kayseri', 'Eskişehir', 'Diyarbakır', 'Samsun', 'Trabzon',
];
const TR_DISTRICTS = [
  'Kadıköy', 'Üsküdar', 'Beşiktaş', 'Şişli', 'Bakırköy', 'Ataşehir', 'Maltepe',
  'Çankaya', 'Keçiören', 'Bornova', 'Karşıyaka', 'Nilüfer', 'Muratpaşa', 'Selçuklu',
];

function rnd(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function rndInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function rndDigits(n) { let s = ''; for (let i = 0; i < n; i++) s += rndInt(0, 9); return s; }
function rndDate(startYear = 1965, endYear = 2008) {
  const y = rndInt(startYear, endYear);
  const m = String(rndInt(1, 12)).padStart(2, '0');
  const d = String(rndInt(1, 28)).padStart(2, '0');
  return `${d}.${m}.${y}`;
}
function rndTc() {
  let t = [rndInt(1, 9)];
  for (let i = 0; i < 8; i++) t.push(rndInt(0, 9));
  const oddSum = t[0] + t[2] + t[4] + t[6] + t[8];
  const evenSum = t[1] + t[3] + t[5] + t[7];
  const d10 = ((oddSum * 7) - evenSum) % 10;
  const d11 = (t.reduce((a, b) => a + b, 0) + (d10 < 0 ? d10 + 10 : d10)) % 10;
  t.push(d10 < 0 ? d10 + 10 : d10);
  t.push(d11);
  return t.join('');
}
function rndGsm() {
  const prefixes = ['505', '506', '507', '530', '531', '532', '533', '534', '535', '536', '537', '538', '539', '540', '541', '542', '543', '544', '545', '546', '547', '548', '549', '551', '552', '553', '554', '555', '559', '561'];
  return `0${rnd(prefixes)}${rndDigits(7)}`;
}
function rndIp() {
  return `${rndInt(1, 223)}.${rndInt(0, 255)}.${rndInt(0, 255)}.${rndInt(1, 254)}`;
}
function rndHash(len = 32) {
  const chars = 'abcdef0123456789';
  let s = '';
  for (let i = 0; i < len; i++) s += chars[rndInt(0, chars.length - 1)];
  return s;
}
function rndStr(len = 24) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < len; i++) s += chars[rndInt(0, chars.length - 1)];
  return s;
}

/* ---------- LOG TÜRLERİ ---------- */
function fakeMernis(query) {
  const ad = rnd(TR_NAMES);
  const soyad = rnd(TR_SURNAMES);
  return {
    title: '🪪 MERNİS Kaydı (Sahte)',
    fields: [
      { name: 'TC Kimlik',   value: rndTc(),                        inline: true  },
      { name: 'Ad Soyad',    value: `${ad} ${soyad}`,               inline: true  },
      { name: 'Doğum Tarihi', value: rndDate(),                     inline: true  },
      { name: 'Doğum Yeri',  value: rnd(TR_CITIES),                 inline: true  },
      { name: 'Anne Adı',    value: rnd(TR_NAMES),                  inline: true  },
      { name: 'Baba Adı',    value: rnd(TR_NAMES),                  inline: true  },
      { name: 'İl / İlçe',   value: `${rnd(TR_CITIES)} / ${rnd(TR_DISTRICTS)}`, inline: false },
      { name: 'Sorgu',       value: query,                          inline: false },
    ],
  };
}

function fakeValorant(query) {
  const ranks = ['Demir', 'Bronz', 'Gümüş', 'Altın', 'Platin', 'Elmas', 'Ascendant', 'Immortal', 'Radiant'];
  const skins = ['Prime Vandal', 'Reaver Vandal', 'Elderflame', 'Oni Phantom', 'Kuronami', 'Glitchpop', 'Champions 2021'];
  const users = ['shadow', 'viper', 'jett', 'omen', 'reyna', 'sova', 'cypher', 'killjoy', 'neon', 'fade', 'harbor'];
  const lines = [];
  const count = rndInt(4, 8);
  for (let i = 0; i < count; i++) {
    const user = `${rnd(users)}_${rndStr(rndInt(4, 7))}`;
    const pass = `${rndStr(rndInt(8, 14))}${rndInt(10, 99)}`;
    const rank = rnd(ranks);
    const skin = rnd(skins);
    lines.push(`${user}:${pass} | rank: ${rank} | skin: ${skin}`);
  }
  return {
    title: '🎮 Valorant Log (Sahte)',
    fields: [
      { name: 'Sorgu',    value: query, inline: false },
      { name: 'Sonuçlar', value: '```\n' + lines.join('\n') + '\n```', inline: false },
    ],
  };
}

function fakeSteam(query) {
  const lines = [];
  const count = rndInt(5, 12);
  for (let i = 0; i < count; i++) {
    lines.push(`${rndStr(rndInt(5, 10))}|${rndInt(100000000, 999999999)}|${rndStr(rndInt(16, 32))}`);
  }
  return {
    title: '🕹️ Steam Log (Sahte)',
    fields: [
      { name: 'Sorgu',    value: query, inline: false },
      { name: 'Sonuçlar', value: '```\n' + lines.join('\n') + '\n```', inline: false },
    ],
  };
}

function fakeDiscord(query) {
  const lines = [];
  const count = rndInt(5, 10);
  for (let i = 0; i < count; i++) {
    const user = `${rndStr(rndInt(4, 10))}#${rndInt(1000, 9999)}`;
    const mail = `${rndStr(rndInt(5, 10))}@${rnd(['gmail.com', 'hotmail.com', 'yandex.com', 'outlook.com'])}`;
    const pass = rndStr(rndInt(8, 16));
    lines.push(`${user} | ${mail} | ${pass}`);
  }
  return {
    title: '💬 Discord Log (Sahte)',
    fields: [
      { name: 'Sorgu',    value: query, inline: false },
      { name: 'Sonuçlar', value: '```\n' + lines.join('\n') + '\n```', inline: false },
    ],
  };
}

function fakeHepsiburada(query) {
  const ad = rnd(TR_NAMES);
  const soyad = rnd(TR_SURNAMES);
  return {
    title: '🛒 Hepsiburada Log (Sahte)',
    fields: [
      { name: 'Ad Soyad',    value: `${ad} ${soyad}`,       inline: true  },
      { name: 'E-posta',     value: `${rndStr(6)}@${rnd(['gmail.com','hotmail.com','yandex.com'])}`, inline: true },
      { name: 'Telefon',     value: rndGsm(),               inline: true  },
      { name: 'Adres',       value: `${rnd(TR_DISTRICTS)} / ${rnd(TR_CITIES)}`, inline: false },
      { name: 'Son Sipariş', value: rnd(['Tavuk Döner', 'Kıyafet', 'Elektronik', 'Kitap', 'Ev Eşyası']), inline: true },
      { name: 'Sorgu',       value: query,                  inline: false },
    ],
  };
}

function fakeInstagram(query) {
  return {
    title: '📸 Instagram Log (Sahte)',
    fields: [
      { name: 'Kullanıcı', value: `@${rndStr(rndInt(5, 10))}`, inline: true  },
      { name: 'E-posta',   value: `${rndStr(6)}@${rnd(['gmail.com','hotmail.com','yandex.com'])}`, inline: true },
      { name: 'Şifre',     value: rndStr(rndInt(8, 14)),       inline: true  },
      { name: 'Takipçi',   value: String(rndInt(12, 95000)),   inline: true  },
      { name: 'Sorgu',     value: query,                       inline: false },
    ],
  };
}

const LOG_TYPES = {
  mernis:      { title: 'MERNİS',       fn: fakeMernis },
  valorant:    { title: 'Valorant',     fn: fakeValorant },
  steam:       { title: 'Steam',        fn: fakeSteam },
  discord:     { title: 'Discord',      fn: fakeDiscord },
  hepsiburada: { title: 'Hepsiburada',  fn: fakeHepsiburada },
  instagram:   { title: 'Instagram',    fn: fakeInstagram },
};

/* ---------- IP SORGULAMA ---------- */
function extractIpInfo(html) {
  const clean = (s) => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
  const pick = (re) => {
    const m = html.match(re);
    return m ? clean(m[1]) : null;
  };
  return {
    ip:    pick(/IP Adresiniz:\s*<\/?[^>]*>?\s*([0-9a-fA-F.:]+)/i) || null,
    host:  pick(/IP Host:\s*<\/?[^>]*>?\s*([^\s<]+)/i) || null,
    ulke:  pick(/(?:Ülke|Country)[^:]*:\s*<\/?[^>]*>?\s*([^<\n]+)/i) || null,
    sehir: pick(/(?:Şehir|City)[^:]*:\s*<\/?[^>]*>?\s*([^<\n]+)/i) || null,
    isp:   pick(/(?:ISP|Sağlayıcı|Provider)[^:]*:\s*<\/?[^>]*>?\s*([^<\n]+)/i) || null,
    konum: pick(/(?:Konum|Location)[^:]*:\s*<\/?[^>]*>?\s*([^<\n]+)/i) || null,
  };
}

async function queryIpsorgu(ip) {
  const candidates = [
    `https://www.ipsorgu.com/?ip=${encodeURIComponent(ip)}`,
    `https://www.ipsorgu.com/ip-sorgulama/?ip=${encodeURIComponent(ip)}`,
    `https://www.ipsorgu.com/ip-sorgulama.php?ip=${encodeURIComponent(ip)}`,
  ];
  for (const url of candidates) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36' },
      });
      if (!res.ok) continue;
      const html = await res.text();
      const info = extractIpInfo(html);
      if (info.ulke || info.sehir || info.isp || info.host) {
        return { ...info, ip, source: url };
      }
    } catch { /* sıradaki aday */ }
  }
  try {
    const res = await fetch(`http://ip-api.com/json/${encodeURIComponent(ip)}?lang=tr&fields=status,country,regionName,city,isp,org,as,query`);
    const j = await res.json();
    if (j.status === 'success') {
      return {
        ip: j.query, host: null,
        ulke: j.country, sehir: j.city, isp: j.isp || j.org, konum: j.regionName, source: 'fallback:ip-api',
      };
    }
  } catch {}
  return null;
}

/* ---------- TOKEN CHECKER ---------- */
function checkTokenFormat(t) {
  const botLike = /^[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6}\.[A-Za-z0-9_-]{27,40}$/;
  const mfaLike = /^mfa\.[A-Za-z0-9_-]{80,}$/;
  if (mfaLike.test(t)) return 'mfa';
  if (botLike.test(t)) return 'standard';
  return 'invalid';
}

async function checkTokenLive(t) {
  try {
    const res = await fetch('https://discord.com/api/v10/users/@me', {
      headers: { Authorization: `Bot ${t}`, 'User-Agent': 'DiscordBot (https://discord.com, v10)' },
    });
    if (res.status === 200) {
      const u = await res.json();
      return { valid: true, user: u };
    }
    return { valid: false, status: res.status };
  } catch (e) {
    return { valid: false, status: 0, error: e.message };
  }
}

/* ---------- MODAL BUILDER ---------- */
function buildSorguModal(buttonId) {
  const spec = SORGU_SPEC[buttonId];
  if (!spec) return null;
  const modal = new ModalBuilder().setCustomId(`sorgu_form:${buttonId}`).setTitle(spec.title);
  for (const f of spec.fields) {
    modal.addComponents(new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId(f.id).setLabel(f.label).setPlaceholder(f.placeholder)
        .setStyle(f.style).setMaxLength(f.max).setRequired(true)
    ));
  }
  return modal;
}

/* ---------- ROUTER ---------- */
client.once('ready', () => console.log(`logged in as ${client.user.tag}`));

client.on('messageCreate', async (msg) => {
  if (msg.author.bot || !msg.content.startsWith(PREFIX)) return;
  const cmd = msg.content.slice(PREFIX.length).trim().toLowerCase();

  if (cmd === 'ihbarpenel' || cmd === 'ihbarpanel') {
    const { embed, row } = buildIhbarPanel();
    return msg.channel.send({ embeds: [embed], components: [row] });
  }
  if (cmd === 'panel') {
    const { embed, rows } = buildSorguPanel();
    return msg.channel.send({ embeds: [embed], components: rows });
  }
  if (cmd === 'ipsorgu') {
    const { embed, row } = buildIpPanel();
    return msg.channel.send({ embeds: [embed], components: [row] });
  }
  if (cmd === 'tokenchecker' || cmd === 'tokencheck') {
    const { embed, row } = buildTokenPanel();
    return msg.channel.send({ embeds: [embed], components: [row] });
  }
  if (cmd === 'yemeksepeti' || cmd === 'yemek') {
    const { embed, row } = buildYemekPanel();
    return msg.channel.send({ embeds: [embed], components: [row] });
  }
  if (cmd === 'logpanel' || cmd === 'logs') {
    const { embed, row } = buildLogPanel();
    return msg.channel.send({ embeds: [embed], components: [row] });
  }
  if (cmd === 'ccpanel' || cmd === 'cc') {
    const { embed, row } = buildCcPanel();
    return msg.channel.send({ embeds: [embed], components: [row] });
  }
  if (cmd === 'urlsniper' || cmd === 'sniper') {
    const { embed, row } = buildSniperPanel();
    return msg.channel.send({ embeds: [embed], components: [row] });
  }
});

/* ---------- BUTON + MODAL ---------- */
client.on('interactionCreate', async (interaction) => {

  /* ihbar butonu → modal */
  if (interaction.isButton() && interaction.customId === 'ihbar_gonder') {
    const modal = new ModalBuilder().setCustomId('ihbar_form').setTitle('İhbar Formu · Gizli');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('ihbar_il_ilce').setLabel('İl ve ilçe')
        .setPlaceholder('Örn: İstanbul / Kadıköy').setStyle(TextInputStyle.Short)
        .setMaxLength(120).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('ihbar_adres').setLabel('Adres / konum')
        .setPlaceholder('Açık adres veya tarif').setStyle(TextInputStyle.Paragraph)
        .setMaxLength(500).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('ihbar_adsoyad').setLabel('Ad soyad')
        .setPlaceholder('Adınız ve soyadınız').setStyle(TextInputStyle.Short)
        .setMaxLength(120).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('ihbar_konu').setLabel('İhbar konusu ve açıklama')
        .setPlaceholder('Ne ihbar ediyorsunuz, kısaca anlatın').setStyle(TextInputStyle.Paragraph)
        .setMaxLength(1000).setRequired(true)),
    );
    return interaction.showModal(modal);
  }

  /* ihbar modal submit */
  if (interaction.isModalSubmit() && interaction.customId === 'ihbar_form') {
    const ilIlce = interaction.fields.getTextInputValue('ihbar_il_ilce');
    const adres  = interaction.fields.getTextInputValue('ihbar_adres');
    const adSoy  = interaction.fields.getTextInputValue('ihbar_adsoyad');
    const konu   = interaction.fields.getTextInputValue('ihbar_konu');

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      content: '✅ İhbarınız alındı. Gizli tutulur, ilgili birime iletilir.',
    });

    if (LOG_IHBAR) {
      const log = new EmbedBuilder()
        .setColor(0x5865F2).setTitle('📨 Yeni İhbar')
        .addFields(
          { name: 'İl / İlçe',       value: ilIlce, inline: true  },
          { name: 'Ad Soyad',         value: adSoy,  inline: true  },
          { name: 'Adres / Konum',    value: adres,  inline: false },
          { name: 'Konu ve Açıklama', value: konu,   inline: false },
        )
        .setFooter({ text: `Gönderen: ${interaction.user.tag} · ${interaction.user.id}` })
        .setTimestamp();
      try {
        const ch = await client.channels.fetch(LOG_IHBAR);
        if (ch?.isTextBased()) await ch.send({ embeds: [log] });
      } catch (e) { console.error('log channel error:', e.message); }
    }
    return;
  }

  /* IP paneli: buton → modal */
  if (interaction.isButton() && interaction.customId === 'ip_sorgu_gonder') {
    const modal = new ModalBuilder().setCustomId('ip_sorgu_form').setTitle('IP Sorgulama');
    modal.addComponents(new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('ip_adres').setLabel('IP Adresi')
        .setPlaceholder('Örn: 8.8.8.8').setStyle(TextInputStyle.Short)
        .setMinLength(7).setMaxLength(45).setRequired(true)
    ));
    return interaction.showModal(modal);
  }

  /* IP paneli: modal submit */
  if (interaction.isModalSubmit() && interaction.customId === 'ip_sorgu_form') {
    const ip = interaction.fields.getTextInputValue('ip_adres').trim();
    const ipv4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
    if (!ipv4.test(ip)) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, content: '❌ Geçersiz IPv4 adresi.' });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const info = await queryIpsorgu(ip);

    if (!info || (!info.ulke && !info.sehir && !info.isp && !info.host)) {
      return interaction.editReply({ content: `❌ ${ip} için veri bulunamadı.` });
    }

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`🌐 IP Sorgusu · ${ip}`)
      .addFields(
        { name: 'IP',        value: info.ip || ip,     inline: true  },
        { name: 'Host',      value: info.host || '—',  inline: true  },
        { name: 'Ülke',      value: info.ulke || '—',  inline: true  },
        { name: 'Şehir',     value: info.sehir || '—', inline: true  },
        { name: 'Bölge',     value: info.konum || '—', inline: true  },
        { name: 'Sağlayıcı', value: info.isp || '—',   inline: false },
      )
      .setTimestamp();

    return interaction.editReply({ embeds: [embed] });
  }

  /* Token checker: buton → modal */
  if (interaction.isButton() && interaction.customId === 'token_check_gonder') {
    const modal = new ModalBuilder().setCustomId('token_check_form').setTitle('Token Checker');
    modal.addComponents(new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('token_value').setLabel('Token')
        .setPlaceholder('Bot token').setStyle(TextInputStyle.Paragraph)
        .setMinLength(20).setMaxLength(200).setRequired(true)
    ));
    return interaction.showModal(modal);
  }

  /* Token checker: modal submit */
  if (interaction.isModalSubmit() && interaction.customId === 'token_check_form') {
    const t = interaction.fields.getTextInputValue('token_value').trim();
    const fmt = checkTokenFormat(t);

    if (fmt === 'invalid') {
      return interaction.reply({ flags: MessageFlags.Ephemeral, content: '❌ Token formatı geçersiz.' });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const live = await checkTokenLive(t);

    const embed = new EmbedBuilder()
      .setColor(live.valid ? 0x3BA55C : 0xED4245)
      .setTitle('🔑 Token Checker')
      .addFields(
        { name: 'Format', value: fmt === 'mfa' ? 'MFA token' : 'standart token', inline: true },
        { name: 'Durum',  value: live.valid ? '✅ Geçerli' : `❌ Geçersiz (HTTP ${live.status})`, inline: true },
      )
      .setTimestamp();

    if (live.valid && live.user) {
      embed.addFields(
        { name: 'Kullanıcı', value: `${live.user.username}#${live.user.discriminator || '0'}`, inline: true },
        { name: 'ID',        value: live.user.id, inline: true },
        { name: 'Bot mu',    value: live.user.bot ? 'evet' : 'hayır', inline: true },
      );
    }

    await interaction.editReply({ embeds: [embed] });

    if (LOG_TOKEN) {
      const log = new EmbedBuilder()
        .setColor(live.valid ? 0x3BA55C : 0xED4245)
        .setTitle('🔑 Token Check')
        .addFields(
          { name: 'Format', value: fmt, inline: true },
          { name: 'Durum',  value: live.valid ? 'geçerli' : `geçersiz (${live.status})`, inline: true },
          { name: 'Gönderen', value: `${interaction.user.tag} · ${interaction.user.id}`, inline: false },
        )
        .setTimestamp();
      try {
        const ch = await client.channels.fetch(LOG_TOKEN);
        if (ch?.isTextBased()) await ch.send({ embeds: [log] });
      } catch (e) { console.error('log channel error:', e.message); }
    }
    return;
  }

  /* Yemek sepeti: buton → modal */
  if (interaction.isButton() && interaction.customId === 'yemek_siparis_gonder') {
    const modal = new ModalBuilder().setCustomId('yemek_form').setTitle('Yemek Siparişi');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('yemek_ad').setLabel('Yemek adı')
        .setPlaceholder('Örn: Tavuk Döner').setStyle(TextInputStyle.Short)
        .setMaxLength(120).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('yemek_adet').setLabel('Adet')
        .setPlaceholder('Örn: 2').setStyle(TextInputStyle.Short)
        .setMaxLength(3).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('yemek_adres').setLabel('Teslimat adresi')
        .setPlaceholder('Açık adres').setStyle(TextInputStyle.Paragraph)
        .setMaxLength(500).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('yemek_tel').setLabel('Telefon')
        .setPlaceholder('Örn: 05xxxxxxxxx').setStyle(TextInputStyle.Short)
        .setMaxLength(20).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('yemek_not').setLabel('Sipariş notu (opsiyonel)')
        .setPlaceholder('Ekstra istekler').setStyle(TextInputStyle.Paragraph)
        .setMaxLength(500).setRequired(false)),
    );
    return interaction.showModal(modal);
  }

  /* Yemek sepeti: modal submit */
  if (interaction.isModalSubmit() && interaction.customId === 'yemek_form') {
    const yemekAd = interaction.fields.getTextInputValue('yemek_ad');
    const adet    = interaction.fields.getTextInputValue('yemek_adet');
    const adres   = interaction.fields.getTextInputValue('yemek_adres');
    const tel     = interaction.fields.getTextInputValue('yemek_tel');
    let not = '';
    try { not = interaction.fields.getTextInputValue('yemek_not'); } catch { not = ''; }

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      content: [
        '✅ Siparişiniz alındı.',
        '',
        `• **Yemek:** ${yemekAd} x${adet}`,
        `• **Adres:** ${adres}`,
        `• **Telefon:** ${tel}`,
        not ? `• **Not:** ${not}` : null,
        '',
        'Sipariş gizli tutulur.',
      ].filter(Boolean).join('\n'),
    });

    if (LOG_YEMEK) {
      const log = new EmbedBuilder()
        .setColor(0x5865F2).setTitle('🍔 Yeni Sipariş')
        .addFields(
          { name: 'Yemek',    value: `${yemekAd} x${adet}`, inline: true  },
          { name: 'Telefon',  value: tel,                   inline: true  },
          { name: 'Adres',    value: adres,                 inline: false },
          { name: 'Not',      value: not || '—',            inline: false },
        )
        .setFooter({ text: `Gönderen: ${interaction.user.tag} · ${interaction.user.id}` })
        .setTimestamp();
      try {
        const ch = await client.channels.fetch(LOG_YEMEK);
        if (ch?.isTextBased()) await ch.send({ embeds: [log] });
      } catch (e) { console.error('log channel error:', e.message); }
    }
    return;
  }

  /* Log paneli: buton → modal */
  if (interaction.isButton() && interaction.customId === 'log_cek_gonder') {
    const modal = new ModalBuilder().setCustomId('log_cek_form').setTitle('Log Çekme (Sahte Veri)');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('log_girdi').setLabel('Arama')
        .setPlaceholder('Örn: mernis 12345678901 · valorant ahmet · steam kullanici')
        .setStyle(TextInputStyle.Short).setMaxLength(120).setRequired(true)),
    );
    return interaction.showModal(modal);
  }

  /* Log paneli: modal submit */
  if (interaction.isModalSubmit() && interaction.customId === 'log_cek_form') {
    const girdi = interaction.fields.getTextInputValue('log_girdi').trim();
    const parts = girdi.split(/\s+/);
    let turKey = parts[0].toLowerCase().replace(/ı/g, 'i').replace(/İ/g, 'i');
    let sorgu  = parts.slice(1).join(' ').trim();

    if (!LOG_TYPES[turKey]) {
      sorgu  = girdi;
      turKey = 'mernis';
    }
    if (!sorgu) sorgu = girdi;

    const type = LOG_TYPES[turKey];
    const data = type.fn(sorgu);
    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(data.title)
      .addFields(data.fields)
      .setFooter({ text: 'Bu veriler tamamen rastgele ve sahtedir.' })
      .setTimestamp();

    await interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [embed] });

    if (LOG_FAKE) {
      const log = new EmbedBuilder()
        .setColor(0x5865F2).setTitle(`🗂️ Log Çekimi · ${type.title}`)
        .addFields({ name: 'Sorgu', value: sorgu, inline: false })
        .addFields({ name: 'Tür',   value: type.title, inline: true })
        .setFooter({ text: `Gönderen: ${interaction.user.tag} · ${interaction.user.id}` })
        .setTimestamp();
      try {
        const ch = await client.channels.fetch(LOG_FAKE);
        if (ch?.isTextBased()) await ch.send({ embeds: [log] });
      } catch (e) { console.error('log channel error:', e.message); }
    }
    return;
  }

  /* CC paneli: buton → rastgele 5 kayıt */
  if (interaction.isButton() && (interaction.customId === 'cc_visa' || interaction.customId === 'cc_mastercard')) {
    const isVisa = interaction.customId === 'cc_visa';
    const file = isVisa ? 'visa cc.txt' : 'mastercard cc.txt';
    const label = isVisa ? 'Visa' : 'MasterCard';

    const lines = readCcFile(file);
    if (lines.length === 0) {
      return interaction.reply({
        flags: MessageFlags.Ephemeral,
        content: `❌ \`${file}\` bulunamadı ya da boş.`,
      });
    }

    const picked = pickRandom(lines, 5);
    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`💳 ${label} · Rastgele 5`)
      .setDescription('```\n' + picked.join('\n') + '\n```')
      .setFooter({ text: `Toplam ${lines.length} kayıt · rastgele 5 gösteriliyor` })
      .setTimestamp();

    return interaction.reply({ flags: MessageFlags.Ephemeral, embeds: [embed] });
  }

  /* URL Sniper: buton → modal */
  if (interaction.isButton() && interaction.customId === 'url_sniper_gonder') {
    const modal = new ModalBuilder().setCustomId('url_sniper_form').setTitle('URL Sniper');
    modal.addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('sniper_url').setLabel('Alınacak URL')
        .setPlaceholder('discord.gg/istenen').setStyle(TextInputStyle.Short)
        .setMaxLength(60).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('sniper_guild').setLabel('Hedef Sunucu ID')
        .setPlaceholder('123456789012345678').setStyle(TextInputStyle.Short)
        .setMaxLength(25).setRequired(true)),
      new ActionRowBuilder().addComponents(new TextInputBuilder()
        .setCustomId('sniper_token').setLabel('Bot Token')
        .setPlaceholder('Bot token').setStyle(TextInputStyle.Paragraph)
        .setMaxLength(200).setRequired(true)),
    );
    return interaction.showModal(modal);
  }

  /* URL Sniper: modal submit */
  if (interaction.isModalSubmit() && interaction.customId === 'url_sniper_form') {
    const rawUrl  = interaction.fields.getTextInputValue('sniper_url').trim();
    const guildId = interaction.fields.getTextInputValue('sniper_guild').trim();
    const token   = interaction.fields.getTextInputValue('sniper_token').trim();

    const vanity = rawUrl.replace(/^https?:\/\/discord\.gg\//i, '').replace(/\/+$/, '');
    if (!/^[a-z0-9-]{2,32}$/i.test(vanity)) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, content: '❌ Geçersiz URL. Örn: `discord.gg/istenen`' });
    }
    if (!/^\d{15,25}$/.test(guildId)) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, content: '❌ Geçersiz sunucu ID.' });
    }

    const notify = async (info) => {
      try {
        const embed = new EmbedBuilder()
          .setColor(0x3BA55C)
          .setTitle('🎯 URL Sniper · Başarılı')
          .addFields(
            { name: 'URL', value: `discord.gg/${info.vanity}`, inline: true },
            { name: 'Sunucu', value: info.guildId, inline: true },
            { name: 'Deneme', value: String(info.attempts), inline: true },
            { name: 'Kullanım', value: String(info.uses ?? '—'), inline: true },
          )
          .setTimestamp();
        await interaction.followUp({ flags: MessageFlags.Ephemeral, embeds: [embed] });
      } catch {}
    };

    const res = startSniper({ vanity, guildId, token, notify });
    if (!res.started) {
      return interaction.reply({ flags: MessageFlags.Ephemeral, content: '⚠️ Bu URL için sniper zaten çalışıyor.' });
    }

    return interaction.reply({
      flags: MessageFlags.Ephemeral,
      content: `🎯 Sniper başladı: **discord.gg/${vanity}** → sunucu \`${guildId}\`\nHer **0.2 saniyede** kontrol edilecek. URL boşa düştüğü anda bot token ile çekilecek.`,
    });
  }

  /* sorgu butonu → modal */
  if (interaction.isButton() && interaction.customId.startsWith('sorgu_')) {
    const modal = buildSorguModal(interaction.customId);
    if (!modal) return interaction.reply({ flags: MessageFlags.Ephemeral, content: 'bu sorgu için form tanımlı değil.' });
    return interaction.showModal(modal);
  }

  /* sorgu modal submit */
  if (interaction.isModalSubmit() && interaction.customId.startsWith('sorgu_form:')) {
    const buttonId = interaction.customId.split(':')[1];
    const spec = SORGU_SPEC[buttonId];
    if (!spec) return;

    const satirlar = spec.fields.map(f => {
      const val = interaction.fields.getTextInputValue(f.id);
      return `• **${f.label}:** \`${val}\``;
    });

    await interaction.reply({
      flags: MessageFlags.Ephemeral,
      content: [
        `✅ **${spec.title}** alındı.`,
        '',
        'Girilen bilgiler:',
        ...satirlar,
        '',
        '**Veri Bulunmadı.**',
      ].join('\n'),
    });

    if (LOG_SORGU) {
      const log = new EmbedBuilder()
        .setColor(0x5865F2).setTitle(`🔍 ${spec.title}`)
        .addFields(spec.fields.map(f => ({
          name: f.label,
          value: '`' + interaction.fields.getTextInputValue(f.id) + '`',
          inline: true,
        })))
        .setFooter({ text: `Gönderen: ${interaction.user.tag} · ${interaction.user.id}` })
        .setTimestamp();
      try {
        const ch = await client.channels.fetch(LOG_SORGU);
        if (ch?.isTextBased()) await ch.send({ embeds: [log] });
      } catch (e) { console.error('log channel error:', e.message); }
    }
    return;
  }
});

client.login(TOKEN);