const express = require('express');
const multer = require('multer');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

const app = express();
const upload = multer({ dest: '/tmp/', limits: { fileSize: 100 * 1024 * 1024 } }); // 100MB limit

// Video məlumatlarını saxlamaq üçün sadə JSON yaddaş
const DB_FILE = path.join(__dirname, 'videos.json');
let videos = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) : {};

function saveDB() {
  fs.writeFileSync(DB_FILE, JSON.stringify(videos, null, 2));
}

// Əsas səhifə (SADO interfeysi)
app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SADO — Video Hostinq</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: system-ui, -apple-system, sans-serif; }
    body { background: #0d0e12; color: #f1f5f9; min-height: 100vh; display: flex; flex-direction: column; align-items: center; padding: 24px 16px; }
    .container { width: 100%; max-width: 480px; }
    .logo { font-size: 2rem; font-weight: 900; letter-spacing: 3px; text-align: center; margin-bottom: 6px; background: linear-gradient(90deg, #6366f1, #a855f7); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .subtitle { text-align: center; color: #94a3b8; font-size: 0.9rem; margin-bottom: 24px; }
    .card { background: #161822; border: 1px solid #262a3d; border-radius: 16px; padding: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.4); }
    .upload-box { border: 2px dashed #3b4261; border-radius: 12px; padding: 30px 16px; text-align: center; cursor: pointer; transition: 0.2s; margin-bottom: 16px; }
    .upload-box:hover { border-color: #818cf8; background: rgba(99,102,241,0.06); }
    input[type="file"] { display: none; }
    input[type="text"] { width: 100%; padding: 12px; border-radius: 10px; border: 1px solid #2e334a; background: #0d0e12; color: #fff; margin-bottom: 12px; font-size: 0.95rem; }
    button { width: 100%; padding: 13px; border: none; border-radius: 10px; background: linear-gradient(90deg, #5865f2, #7c3aed); color: white; font-weight: 700; font-size: 1rem; cursor: pointer; transition: 0.2s; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    #status { margin-top: 14px; text-align: center; font-size: 0.9rem; color: #94a3b8; }
    .result { display: none; margin-top: 18px; background: #0d0e12; border: 1px solid #2e334a; border-radius: 12px; padding: 14px; }
    .link-row { display: flex; gap: 8px; margin-top: 8px; }
    .link-row input { margin-bottom: 0; font-size: 0.85rem; }
    .copy-btn { width: auto; padding: 0 16px; background: #10b981; font-size: 0.85rem; white-space: nowrap; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">SADO</div>
    <p class="subtitle">Discord limitini keç — yüklə, link al, paylaş</p>

    <div class="card">
      <form id="uploadForm">
        <label class="upload-box" id="dropLabel">
          <div style="font-size: 2rem; margin-bottom: 8px;">🎬</div>
          <div id="fileName">Video seçmək üçün toxun (.mp4, .mov, .webm)</div>
          <input type="file" id="videoInput" accept="video/*" required>
        </label>

        <input type="text" id="slugInput" placeholder="İstəsən link adı yaz (məs: klipim)" maxlength="30">
        <button type="submit" id="submitBtn">Yüklə və SADO Link Al</button>
      </form>

      <div id="status"></div>

      <div class="result" id="resultBox">
        <div style="font-size: 0.85rem; color: #10b981; font-weight: 600;">✅ Hazırdır! Discord-a bu linki at:</div>
        <div class="link-row">
          <input type="text" id="shareLink" readonly>
          <button type="button" class="copy-btn" onclick="copyLink()">Kopyala</button>
        </div>
      </div>
    </div>
  </div>

  <script>
    const videoInput = document.getElementById('videoInput');
    const fileName = document.getElementById('fileName');
    const form = document.getElementById('uploadForm');
    const status = document.getElementById('status');
    const submitBtn = document.getElementById('submitBtn');
    const resultBox = document.getElementById('resultBox');
    const shareLink = document.getElementById('shareLink');

    videoInput.addEventListener('change', () => {
      if (videoInput.files[0]) {
        const mb = (videoInput.files[0].size / (1024 * 1024)).toFixed(1);
        fileName.textContent = videoInput.files[0].name + ' (' + mb + ' MB)';
      }
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!videoInput.files[0]) return;

      const formData = new FormData();
      formData.append('video', videoInput.files[0]);
      formData.append('slug', document.getElementById('slugInput').value.trim());

      submitBtn.disabled = true;
      resultBox.style.display = 'none';
      status.textContent = '⏳ Video yüklənir, gözlə...';

      try {
        const res = await fetch('/upload', { method: 'POST', body: formData });
        const data = await res.json();
        if (data.url) {
          shareLink.value = data.url;
          resultBox.style.display = 'block';
          status.textContent = '';
        } else {
          status.textContent = '❌ Xəta: ' + (data.error || 'Yükləmə alınmadı');
        }
      } catch (err) {
        status.textContent = '❌ Bağlantı xətası baş verdi.';
      } finally {
        submitBtn.disabled = false;
      }
    });

    function copyLink() {
      shareLink.select();
      navigator.clipboard.writeText(shareLink.value);
      const btn = document.querySelector('.copy-btn');
      btn.textContent = 'Kopyalandı!';
      setTimeout(() => btn.textContent = 'Kopyala', 1800);
    }
  </script>
</body>
</html>
  `);
});

// Videonu Catbox-a yükləyib həmişəlik birbaşa .mp4 linki alır
app.post('/upload', upload.single('video'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Video seçilməyib' });

  try {
    const form = new FormData();
    form.append('reqtype', 'fileupload');
    form.append('fileToUpload', fs.createReadStream(req.file.path), req.file.originalname);

    const response = await axios.post('https://catbox.moe/user/api.php', form, {
      headers: form.getHeaders(),
      maxContentLength: Infinity,
      maxBodyLength: Infinity
    });

    const directUrl = response.data.trim();
    if (!directUrl.startsWith('http')) {
      throw new Error('Serverdən düzgün link gəlmədi');
    }

    // Xüsusi SADO link kodu
    let slug = (req.body.slug || '')
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '');
    if (!slug || videos[slug]) {
      slug = 'sado-' + Math.random().toString(36).substring(2, 7);
    }

    videos[slug] = { url: directUrl, createdAt: Date.now() };
    saveDB();

    // Müvəqqəti faylı sil
    fs.unlink(req.file.path, () => {});

    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    res.json({ url: `${protocol}://${host}/v/${slug}`, directUrl });
  } catch (err) {
    fs.unlink(req.file.path, () => {});
    console.error(err);
    res.status(500).json({ error: 'Yükləmə zamanı xəta oldu.' });
  }
});

// Paylaşım səhifəsi (Discord bu səhifəni oxuyub videonu birbaşa açır)
app.get('/v/:slug', (req, res) => {
  const item = videos[req.params.slug];
  if (!item) {
    return res.status(404).send('<h2 style="font-family:sans-serif;text-align:center;margin-top:50px;">SADO: Video tapılmadı</h2>');
  }

  const videoUrl = item.url;
  res.send(`
<!DOCTYPE html>
<html lang="az">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>SADO Video</title>
  <!-- Discord Embed / Open Graph -->
  <meta property="og:title" content="SADO Video">
  <meta property="og:type" content="video.other">
  <meta property="og:video" content="${videoUrl}">
  <meta property="og:video:secure_url" content="${videoUrl}">
  <meta property="og:video:type" content="video/mp4">
  <meta property="og:video:width" content="1280">
  <meta property="og:video:height" content="720">
  <meta name="twitter:card" content="player">
  <meta name="twitter:player" content="${videoUrl}">
  <style>
    body { margin: 0; background: #0d0e12; color: #fff; font-family: system-ui, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; padding: 16px; }
    video { max-width: 100%; max-height: 80vh; border-radius: 12px; box-shadow: 0 10px 30px rgba(0,0,0,0.6); background: #000; }
    .bar { margin-top: 16px; display: flex; gap: 12px; align-items: center; }
    a { color: #818cf8; text-decoration: none; font-weight: 600; font-size: 0.95rem; }
  </style>
</head>
<body>
  <video src="${videoUrl}" controls autoplay playsinline></video>
  <div class="bar">
    <a href="/">← SADO Ana Səhifə</a>
    <a href="${videoUrl}" target="_blank">Birbaşa Yüklə</a>
  </div>
</body>
</html>
  `);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('SADO işləyir:', PORT));
