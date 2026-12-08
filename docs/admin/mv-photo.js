/* MITHU VHAI admin photo editor: crop, zoom, move, rotate, brightness/contrast, many photos per product */
(function () {
  'use strict';
  var css = '.mvc{position:fixed;inset:0;z-index:100;background:rgba(10,14,12,.82);display:flex;align-items:center;justify-content:center;padding:12px}'
    + '.mvc-b{background:#fff;border-radius:18px;width:min(560px,100%);max-height:100%;overflow:auto;padding:14px 16px 16px;box-shadow:0 30px 80px rgba(0,0,0,.4)}'
    + '.mvc-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.mvc-h b{font-size:17px}.mvc-h small{color:#6c6863}'
    + '.mvc-st{position:relative;background:repeating-conic-gradient(#eee 0 25%,#fafafa 0 50%) 0 0/20px 20px;border-radius:12px;overflow:hidden;touch-action:none;cursor:grab;user-select:none}'
    + '.mvc-st canvas{display:block;width:100%;height:auto}.mvc-st:active{cursor:grabbing}'
    + '.mvc-r{display:grid;grid-template-columns:92px 1fr;align-items:center;gap:10px;margin-top:10px;font-size:14px}.mvc-r input[type=range]{width:100%;accent-color:#1c6b45}'
    + '.mvc-t{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.mvc-t button,.mvc-f button{border:1px solid #e3ded6;background:#fff;border-radius:10px;padding:8px 12px;font:inherit;font-size:14px;font-weight:600;cursor:pointer}'
    + '.mvc-t button.on{background:#1c6b45;color:#fff;border-color:#1c6b45}'
    + '.mvc-f{display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:8px;margin-top:14px}.mvc-f .ok{background:#1c6b45;color:#fff;border-color:#1c6b45}.mvc-f .x{color:#b3261e}'
    + '.mvc-hint{font-size:12.5px;color:#6c6863;margin:8px 0 0}'
    + '.pm-it{position:relative}.pm-it .pm-a{display:flex;gap:4px;padding:6px;background:#fff;flex-wrap:wrap}.pm-a button,.pm-a label{border:1px solid #e3ded6;background:#fff;border-radius:8px;padding:3px 8px;font:inherit;font-size:12.5px;cursor:pointer;display:inline-flex;align-items:center;gap:3px}'
    + '.pm-a .pm-x{color:#b3261e}.pm-it.off{opacity:.35}.pm-it.off .pm-x{opacity:1}.pm-new{position:absolute;top:6px;left:6px;background:#1c6b45;color:#fff;font-size:11px;font-weight:700;border-radius:6px;padding:1px 7px}'
    + '.pm-main{position:absolute;top:6px;right:6px;background:#111;color:#fff;font-size:11px;font-weight:700;border-radius:6px;padding:1px 7px;display:none}.pm-it.is-main .pm-main{display:block}'
    + '.cp-prev{max-width:220px;max-height:160px;border-radius:10px;display:block;margin:8px 0;border:1px solid #e3ded6}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function loadImg(src) { return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; }); }

  // open the editor; resolves with a Blob, 'orig' (use as it is) or null (cancel)
  function edit(src, opt) {
    opt = opt || {};
    return loadImg(src).then(function (img) {
      return new Promise(function (resolve) {
        var ratio = opt.ratio || img.naturalWidth / img.naturalHeight;
        var OW = opt.ratio ? 1200 : Math.min(1600, img.naturalWidth), OH = Math.round(OW / ratio);
        var keepAlpha = !!opt.png;
        var m = document.createElement('div'); m.className = 'mvc';
        m.innerHTML = '<div class="mvc-b"><div class="mvc-h"><b>ছবি ঠিক করুন</b><small>' + (opt.ratio ? 'মাপ ৪:৫ (প্রোডাক্টের জন্য সবচেয়ে ভালো)' : 'মাপ আগের মতো') + '</small></div>'
          + '<div class="mvc-st"><canvas></canvas></div>'
          + '<p class="mvc-hint">আঙুল / মাউস দিয়ে টেনে সরান, দুই আঙুলে বা স্লাইডারে ছোট-বড় করুন।</p>'
          + '<div class="mvc-r"><span>জুম</span><input type="range" min="20" max="400" value="100" data-z></div>'
          + '<div class="mvc-r"><span>উজ্জ্বলতা</span><input type="range" min="60" max="150" value="100" data-br></div>'
          + '<div class="mvc-r"><span>কনট্রাস্ট</span><input type="range" min="60" max="150" value="100" data-ct></div>'
          + '<div class="mvc-t"><button type="button" data-fit>পুরো জুতা দেখান</button><button type="button" data-fill>ঘর ভরাট</button><button type="button" data-rot>↻ ঘোরান</button>'
          + (keepAlpha ? '' : '<button type="button" data-bg="#ffffff" class="on">সাদা ব্যাকগ্রাউন্ড</button><button type="button" data-bg="#efebe5">স্টুডিও ব্যাকগ্রাউন্ড</button>') + '<button type="button" data-reset>আগের মতো</button></div>'
          + '<div class="mvc-f"><button type="button" class="x" data-cancel>বাতিল</button><button type="button" data-orig>যেমন আছে</button><button type="button" class="ok" data-ok>✓ ঠিক আছে</button></div></div>';
        document.body.appendChild(m);
        var cv = m.querySelector('canvas'), ctx = cv.getContext('2d'), stg = m.querySelector('.mvc-st');
        var PW = 600, PH = Math.round(PW / ratio); cv.width = PW; cv.height = PH;
        var rot = 0, bg = '#ffffff', br = 100, ct = 100, sc = 1, x = 0, y = 0, base = 1;
        function dims() { var r = rot % 180 !== 0; return [r ? img.naturalHeight : img.naturalWidth, r ? img.naturalWidth : img.naturalHeight]; }
        function fit(fill) { var d = dims(); base = (fill ? Math.max : Math.min)(PW / d[0], PH / d[1]); sc = 1; x = 0; y = 0; zr.value = 100; draw(); }
        function paint(c, W, H, k) {
          var d = dims(), s = base * sc * k;
          c.save(); c.clearRect(0, 0, W, H);
          if (!keepAlpha) { c.fillStyle = bg; c.fillRect(0, 0, W, H); }
          c.translate(W / 2 + x * k, H / 2 + y * k); c.rotate(rot * Math.PI / 180);
          c.filter = 'brightness(' + br + '%) contrast(' + ct + '%)';
          c.drawImage(img, -img.naturalWidth * s / 2, -img.naturalHeight * s / 2, img.naturalWidth * s, img.naturalHeight * s);
          c.restore(); void d;
        }
        function draw() { paint(ctx, PW, PH, 1); }
        var zr = m.querySelector('[data-z]');
        zr.oninput = function () { sc = zr.value / 100; draw(); };
        m.querySelector('[data-br]').oninput = function () { br = +this.value; draw(); };
        m.querySelector('[data-ct]').oninput = function () { ct = +this.value; draw(); };
        m.querySelector('[data-fit]').onclick = function () { fit(false); };
        m.querySelector('[data-fill]').onclick = function () { fit(true); };
        m.querySelector('[data-rot]').onclick = function () { rot = (rot + 90) % 360; fit(false); };
        m.querySelector('[data-reset]').onclick = function () { rot = 0; br = ct = 100; m.querySelector('[data-br]').value = m.querySelector('[data-ct]').value = 100; fit(false); };
        m.querySelectorAll('[data-bg]').forEach(function (b) { b.onclick = function () { bg = b.dataset.bg; m.querySelectorAll('[data-bg]').forEach(function (z) { z.classList.toggle('on', z === b); }); draw(); }; });
        // drag + pinch
        var pts = {}, last = null, pd = 0;
        function k() { return PW / stg.getBoundingClientRect().width; }
        stg.addEventListener('pointerdown', function (e) { stg.setPointerCapture(e.pointerId); pts[e.pointerId] = [e.clientX, e.clientY]; last = [e.clientX, e.clientY]; pd = 0; });
        stg.addEventListener('pointermove', function (e) {
          if (!pts[e.pointerId]) return; pts[e.pointerId] = [e.clientX, e.clientY];
          var ids = Object.keys(pts);
          if (ids.length >= 2) { var a = pts[ids[0]], b = pts[ids[1]], dd = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) { sc = Math.max(.2, Math.min(4, sc * dd / pd)); zr.value = Math.round(sc * 100); draw(); } pd = dd; return; }
          if (last) { x += (e.clientX - last[0]) * k(); y += (e.clientY - last[1]) * k(); last = [e.clientX, e.clientY]; draw(); }
        });
        function up(e) { delete pts[e.pointerId]; last = null; pd = 0; }
        stg.addEventListener('pointerup', up); stg.addEventListener('pointercancel', up);
        stg.addEventListener('wheel', function (e) { e.preventDefault(); sc = Math.max(.2, Math.min(4, sc * (e.deltaY < 0 ? 1.08 : .92))); zr.value = Math.round(sc * 100); draw(); }, { passive: false });
        function close(v) { m.remove(); resolve(v); }
        m.querySelector('[data-cancel]').onclick = function () { close(null); };
        m.querySelector('[data-orig]').onclick = function () { close('orig'); };
        m.querySelector('[data-ok]').onclick = function () {
          var oc = document.createElement('canvas'); oc.width = OW; oc.height = OH; paint(oc.getContext('2d'), OW, OH, OW / PW);
          oc.toBlob(function (b) { close(b); }, keepAlpha ? 'image/png' : 'image/jpeg', .9);
        };
        fit(false);
      });
    });
  }
  window.MVPhoto = { edit: edit };
  function toFile(blob, name, png) { return new File([blob], (name || 'photo').replace(/\.\w+$/, '') + (png ? '.png' : '.jpg'), { type: png ? 'image/png' : 'image/jpeg' }); }

  // ---------- product photos: add many times, edit, remove, choose main ----------
  var pin = document.querySelector('input[name="imgs[]"]');
  if (pin) {
    var form = pin.closest('form'), up = pin.closest('.up'), box = document.querySelector('[data-previews]'), items = [];
    var pick = document.createElement('input'); pick.type = 'file'; pick.accept = 'image/*'; pick.multiple = true; pick.hidden = true;
    pin.removeAttribute('data-preview'); pin.hidden = true; pin.multiple = true; up.parentNode.insertBefore(pick, up);
    up.addEventListener('click', function (e) { e.preventDefault(); pick.click(); });
    up.querySelector('span').textContent = '+ ছবি যোগ করুন (যতবার খুশি, একসাথে অনেকগুলোও)';
    var mainIn = document.createElement('input'); mainIn.type = 'hidden'; mainIn.name = 'main_new'; form.appendChild(mainIn);
    function sync() {
      var dt = new DataTransfer(); items.forEach(function (it) { dt.items.add(it.file); }); pin.files = dt.files;
      box.innerHTML = '';
      items.forEach(function (it, i) {
        var d = document.createElement('div'); d.className = 'im pm-it' + (mainIn.value === String(i) ? ' is-main' : '');
        d.innerHTML = '<img alt=""><span class="pm-new">নতুন</span><span class="pm-main">মূল</span><div class="pm-a"><button type="button" data-e>✎ এডিট</button><button type="button" data-m>মূল</button><button type="button" class="pm-x" data-x>✕</button></div>';
        d.querySelector('img').src = it.url;
        d.querySelector('[data-e]').onclick = function () { edit(it.src, { ratio: .8 }).then(function (r) { if (r && r !== 'orig') { it.file = toFile(r, it.file.name); it.url = URL.createObjectURL(r); sync(); } }); };
        d.querySelector('[data-m]').onclick = function () { mainIn.value = String(i); document.querySelectorAll('input[name="main_img"]').forEach(function (r) { r.checked = false; }); markOld(); sync(); };
        d.querySelector('[data-x]').onclick = function () { items.splice(i, 1); if (mainIn.value === String(i)) mainIn.value = ''; else if (+mainIn.value > i) mainIn.value = String(+mainIn.value - 1); sync(); };
        box.appendChild(d);
      });
    }
    function addFiles(files, editNow) {
      var list = Array.from(files).filter(function (f) { return /^image\//.test(f.type); });
      var chain = Promise.resolve();
      list.forEach(function (f) {
        chain = chain.then(function () {
          var src = URL.createObjectURL(f);
          if (!editNow) { items.push({ file: f, src: src, url: src }); sync(); return; }
          return edit(src, { ratio: .8 }).then(function (r) {
            if (r === null) return;
            var file = r === 'orig' ? f : toFile(r, f.name);
            items.push({ file: file, src: src, url: r === 'orig' ? src : URL.createObjectURL(r) }); sync();
          });
        });
      });
      return chain;
    }
    pick.addEventListener('change', function () { var fs = Array.from(pick.files); pick.value = ''; addFiles(fs, true); });
    // existing photos: edit makes a new copy and hides the old one
    function markOld() { document.querySelectorAll('.imgs:not([data-previews]) .im').forEach(function (t) { var r = t.querySelector('input[name="main_img"]'); t.classList.toggle('is-main', !!(r && r.checked)); }); }
    document.querySelectorAll('.imgs:not([data-previews]) .im').forEach(function (t) {
      t.classList.add('pm-it'); var keep = t.querySelector('input[name="keep[]"]'), img = t.querySelector('img'), radio = t.querySelector('input[name="main_img"]');
      if (!keep) return;
      var a = t.querySelector('.im-a'); var eb = document.createElement('button'); eb.type = 'button'; eb.textContent = '✎ এডিট'; a.insertBefore(eb, a.firstChild);
      var mm = document.createElement('span'); mm.className = 'pm-main'; mm.textContent = 'মূল'; t.appendChild(mm);
      keep.addEventListener('change', function () { t.classList.toggle('off', !keep.checked); });
      if (radio) radio.addEventListener('change', function () { mainIn.value = ''; markOld(); sync(); });
      eb.addEventListener('click', function (e) {
        e.preventDefault();
        var full = img.src.replace(/-s\.webp(\?.*)?$/, '.webp$1');
        edit(full, { ratio: .8 }).catch(function () { return edit(img.src, { ratio: .8 }); }).then(function (r) {
          if (!r || r === 'orig') return;
          var wasMain = radio && radio.checked;
          keep.checked = false; t.classList.add('off');
          items.push({ file: toFile(r, 'edited'), src: URL.createObjectURL(r), url: URL.createObjectURL(r) });
          if (wasMain) { mainIn.value = String(items.length - 1); radio.checked = false; }
          sync(); markOld();
        });
      });
    });
    markOld();
    // drag & drop onto the upload box (PC)
    up.addEventListener('dragover', function (e) { e.preventDefault(); up.classList.add('drag'); });
    up.addEventListener('dragleave', function () { up.classList.remove('drag'); });
    up.addEventListener('drop', function (e) { e.preventDefault(); up.classList.remove('drag'); addFiles(e.dataTransfer.files, true); });
  }

  // ---------- every other single photo box: open the same editor (keeps PNG transparency) ----------
  document.querySelectorAll('input[type=file][accept^="image"]:not([multiple])').forEach(function (inp) {
    if (inp === pin || /logo|favicon|fav/i.test(inp.name)) return;
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      var png = f.type === 'image/png' || f.type === 'image/webp';
      var src = URL.createObjectURL(f);
      edit(src, { png: png }).then(function (r) {
        var file = f;
        if (r === null) { inp.value = ''; return; }
        if (r !== 'orig') { file = toFile(r, f.name, png); var dt = new DataTransfer(); dt.items.add(file); inp.files = dt.files; }
        var pv = inp.closest('.f, label') && inp.closest('.f, label').parentNode.querySelector('.cp-prev');
        if (!pv) { pv = document.createElement('img'); pv.className = 'cp-prev'; (inp.closest('.up') || inp).insertAdjacentElement('afterend', pv); }
        pv.src = URL.createObjectURL(file);
      });
    });
  });
})();
