const express = require('express');
const multer = require('multer');
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());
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
    body { background: #0d0e12; color: #f1f5f9; min-height: 100vh; display: flex; flex-direction: column; align-items: center; padding: 20px 14px 40px; }
    .container { width: 100%; max-width: 500px; }
    .logo { font-size: 2rem; font-weight: 900; letter-spacing: 3px; text-align: center; margin-bottom: 4px; background: linear-gradient(90deg, #6366f1, #a855f7); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
    .subtitle { text-align: center; color: #94a3b8; font-size: 0.88rem; margin-bottom: 16px; }
    
    .id-bar { background: #161822; border: 1px solid #262a3d; border-radius: 12px; padding: 10px 14px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 0.82rem; }
    .id-badge { color: #a5b4fc; font-weight: 700; letter-spacing: 0.5px; }
    .id-edit-btn { background: #262a3d; color: #f1f5f9; border: none; padding: 5px 10px; border-radius: 8px; font-size: 0.78rem; cursor: pointer; width: auto; }

    .card { background: #161822; border: 1px solid #262a3d; border-radius: 16px; padding: 18px; box-shadow: 0 10px 30px rgba(0,0,0,0.4); }
    .upload-box { border: 2px dashed #3b4261; border-radius: 12px; padding: 26px 14px; text-align: center; cursor: pointer; transition: 0.2s; margin-bottom: 14px; display: block; }
    .upload-box:hover { border-color: #818cf8; background: rgba(99,102,241,0.06); }
    input[type="file"] { display: none; }
    input[type="text"] { width: 100%; padding: 11px 12px; border-radius: 10px; border: 1px solid #2e334a; background: #0d0e12; color: #fff; margin-bottom: 12px; font-size: 0.92rem; }
    button { width: 100%; padding: 12px; border: none; border-radius: 10px; background: linear-gradient(90deg, #5865f2, #7c3aed); color: white; font-weight: 700; font-size: 0.96rem; cursor: pointer; transition: 0.2s; }
    button:disabled { opacity: 0.5; cursor: not-allowed; }
    #status { margin-top: 12px; text-align: center; font-size: 0.88rem; color: #94a3b8; }
    .result { display: none; margin-top: 16px; background: #0d0e12; border: 1px solid #2e334a; border-radius: 12px; padding: 12px; }
    .link-row { display: flex; gap: 8px; margin-top: 8px; }
    .link-row input { margin-bottom: 0; font-size: 0.82rem; }
    .copy-btn { width: auto; padding: 0 14px; background: #10b981; font-size: 0.82rem; white-space: nowrap; }

    .section-title { margin-top: 26px; margin-bottom: 12px; font-size: 1.05rem; font-weight: 700; color: #e2e8f0; display: flex; justify-content: space-between; align-items: center; }
    .count-badge { background: #262a3d; color: #94a3b8; font-size: 0.78rem; padding: 3px 9px; border-radius: 20px; }
    .video-list { display: flex; flex-direction: column; gap: 14px; }
    .video-item { background: #161822; border: 1px solid #262a3d; border-radius: 14px; padding: 12px; }
    .video-item video { width: 100%; max-height: 240px; border-radius: 10px; background: #000; margin-bottom: 10px; }
    .video-meta { display: flex; justify-content: space-between; align-items: center; font-size: 0.8rem; color: #94a3b8; margin-bottom: 8px; }
    .del-btn { background: #ef4444; width: auto; padding: 0 12px; font-size: 0.8rem; }
    .empty-msg { text-align: center; color: #64748b; font-size: 0.9rem; padding: 20px; background: #161822; border-radius: 12px; border: 1px dashed #262a3d; }
  </style>
</head>
<body>
  <div class="container">
    <div class="logo">SADO</div>
    <p class="subtitle">Discord limitini keç — yüklə, link al, paylaş</p>

    <div class="id-bar">
      <div>📱 Telefon ID: <span class="id-badge" id="deviceIdText">...</span></div>
      <button type="button" class="id-edit-btn" onclick="changeDeviceId()">ID Dəyiş</button>
    </div>

    <div class="card">
      <form id="uploadForm">
        <label class="upload-box" id="dropLabel">
          <div style="font-size: 2rem; margin-bottom: 6px;">🎬</div>
          <div id="fileName">Video seçmək üçün toxun (.mp4, .mov, .webm)</div>
          <input type="file" id="videoInput" accept="video/*" required>
        </label>

        <input type="text" id="slugInput" placeholder="İstəsən link adı yaz (məs: klipim)" maxlength="30">
        <button type="submit" id="submitBtn">Yüklə və SADO Link Al</button>
      </form>

      <div id="status"></div>

      <div class="result" id="resultBox">
        <div style="font-size: 0.84rem; color: #10b981; font-weight: 600;">✅ Hazırdır! Discord-a bu linki at:</div>
        <div class="link-row">
          <input type="text" id="shareLink" readonly>
          <button type="button" class="copy-btn" onclick="copyText(shareLink.value, this)">Kopyala</button>
        </div>
      </div>
    </div>

    <div class="section-title">
      <span>📂 Mənim Videolarım</span>
      <span class="count-badge" id="videoCount">0</span>
    </div>
    <div class="video-list" id="videoList"></div>
  </div>

  <script>
    // Telefona özəl ID yarat / oxu
    let deviceId = localStorage.getItem('sado_device_id');
    if (!deviceId) {
      deviceId = 'SADO-' + Math.random().toString(36).substring(2, 8).toUpperCase();
      localStorage.setItem('sado_device_id', deviceId);
    }
    const deviceIdText = document.getElementById('deviceIdText');
    deviceIdText.textContent = deviceId;

    function changeDeviceId() {
      const next = prompt('Öz Telefon ID-ni daxil et (və ya başqa cihazdakı ID-ni yaz):', deviceId);
      if (next && next.trim().length >= 3) {
        deviceId = next.trim().toUpperCase().replace(/[^A-Z0-9-_]/g, '');
        localStorage.setItem('sado_device_id', deviceId);
        deviceIdText.textContent = deviceId;
        renderVideos();
      }
    }

    // Lokal video siyahısı (Render yatsa belə telefonda qalır)
    function getLocalVideos() {
      try {
        return JSON.parse(localStorage.getItem('sado_videos_' + deviceId) || '[]');
      } catch { return []; }
    }

    function saveLocalVideos(list) {
      localStorage.setItem('sado_videos_' + deviceId, JSON.stringify(list));
    }

    const videoInput = document.getElementById('videoInput');
    const fileName = document.getElementById('fileName');
    const form = document.getElementById('uploadForm');
    const status = document.getElementById('status');
    const submitBtn = document.getElementById('submitBtn');
    const resultBox = document.getElementById('resultBox');
    const shareLink = document.getElementById('shareLink');
    const videoList = document.getElementById('videoList');
    const videoCount = document.getElementById('videoCount');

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
      formData.append('deviceId', deviceId);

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

          // Siyahıya əlavə et
          const list = getLocalVideos();
          list.unshift({
            slug: data.slug,
            url: data.url,
            directUrl: data.directUrl,
            name: videoInput.files[0].name,
            date: new Date().toLocaleDateString('az-AZ')
          });
          saveLocalVideos(list);
          renderVideos();
          form.reset();
          fileName.textContent = 'Video seçmək üçün toxun (.mp4, .mov, .webm)';
        } else {
          status.textContent = '❌ Xəta: ' + (data.error || 'Yükləmə alınmadı');
        }
      } catch (err) {
        status.textContent = '❌ Bağlantı xətası baş verdi.';
      } finally {
        submitBtn.disabled = false;
      }
    });

    function copyText(text, btn) {
      navigator.clipboard.writeText(text);
      const old = btn.textContent;
      btn.textContent = 'Kopyalandı!';
      setTimeout(() => btn.textContent = old, 1600);
    }

    function deleteVideo(slug) {
      if (!confirm('Bu videonu siyahından silmək istəyirsən?')) return;
      const list = getLocalVideos().filter(v => v.slug !== slug);
      saveLocalVideos(list);
      renderVideos();
      fetch('/delete/' + slug, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId })
      }).catch(() => {});
    }

    async function renderVideos() {
      let localList = getLocalVideos();

      // Serverdəki bu ID-yə aid videoları da yoxla və birləşdir
      try {
        const res = await fetch('/my-videos/' + encodeURIComponent(deviceId));
        const serverList = await res.json();
        if (Array.isArray(serverList) && serverList.length > 0) {
          const existing = new Set(localList.map(v => v.slug));
          for (const sv of serverList) {
            if (!existing.has(sv.slug)) localList.push(sv);
          }
          saveLocalVideos(localList);
        }
      } catch {}

      videoCount.textContent = localList.length;
      if (localList.length === 0) {
        videoList.innerHTML = '<div class="empty-msg">Bu Telefon ID-si ilə hələ video yükləməmisən.</div>';
        return;
      }

      videoList.innerHTML = localList.map(v => \`
        <div class="video-item">
          <video src="\${v.directUrl}" controls playsinline preload="metadata"></video>
          <div class="video-meta">
            <span>\${v.name || v.slug}</span>
            <span>\${v.date || ''}</span>
          </div>
          <div class="link-row">
            <input type="text" value="\${v.url}" readonly>
            <button type="button" class="copy-btn" onclick="copyText('\${v.url}', this)">Kopyala</button>
            <button type="button" class="del-btn" onclick="deleteVideo('\${v.slug}')">Sil</button>
          </div>
        </div>
      \`).join('');
    }

    renderVideos();
  </script>
</body>
</html>
  `);
});

// Videonu Catbox-a yüklə və deviceId ilə yadda saxla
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

    let slug = (req.body.slug || '').toLowerCase().replace(/[^a-z0-9-_]/g, '');
    if (!slug || videos[slug]) {
      slug = 'sado-' + Math.random().toString(36).substring(2, 7);
    }

    const deviceId = (req.body.deviceId || 'UNKNOWN').toUpperCase().replace(/[^A-Z0-9-_]/g, '');

    videos[slug] = {
      url: directUrl,
      name: req.file.originalname,
      deviceId,
      createdAt: Date.now()
    };
    saveDB();

    fs.unlink(req.file.path, () => {});

    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const protocol = req.headers['x-forwarded-proto'] || 'https';
    res.json({ slug, url: `${protocol}://${host}/v/${slug}`, directUrl });
  } catch (err) {
    fs.unlink(req.file.path, () => {});
    console.error(err);
    res.status(500).json({ error: 'Yükləmə zamanı xəta oldu.' });
  }
});

// Müəyyən Telefon ID-sinə aid videolar
app.get('/my-videos/:deviceId', (req, res) => {
  const deviceId = req.params.deviceId.toUpperCase();
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  const protocol = req.headers['x-forwarded-proto'] || 'https';

  const list = Object.entries(videos)
    .filter(([_, v]) => v.deviceId === deviceId)
    .sort((a, b) => b[1].createdAt - a[1].createdAt)
    .map(([slug, v]) => ({
      slug,
      url: `${protocol}://${host}/v/${slug}`,
      directUrl: v.url,
      name: v.name || slug,
      date: new Date(v.createdAt).toLocaleDateString('az-AZ')
    }));

  res.json(list);
});

// Videonu sil (yalnız öz deviceId-si olan silə bilər)
app.delete('/delete/:slug', (req, res) => {
  const item = videos[req.params.slug];
  if (!item) return res.status(404).json({ error: 'Tapılmadı' });
  if (item.deviceId && req.body.deviceId && item.deviceId !== req.body.deviceId.toUpperCase()) {
    return res.status(403).json({ error: 'İcazə yoxdur' });
  }
  delete videos[req.params.slug];
  saveDB();
  res.json({ ok: true });
});

// Paylaşım səhifəsi (Discord embed)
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
