/* ============================================
   worldbook.js - 世界书系统
   ============================================ */

function createWorldBook() {
  var name = prompt('世界书名称:', '新世界书');
  if (!name) return;
  A.worldbooks.push({
    id: generateId(), name: name.trim(), enabled: true,
    entries: [], tokenBudget: 2000
  });
  saveState();
  renderWorldBookList();
  updateWorldBookCheckboxes();
  showToast('✅ 已创建');
}

function renderWorldBookList() {
  var el = document.getElementById('wb-list');
  if (!el) return;

  // 清理异常数据
  A.worldbooks = A.worldbooks.filter(function(wb) { return wb && wb.id; });
  A.worldbooks.forEach(function(wb) {
    if (!wb.entries) wb.entries = [];
    if (!Array.isArray(wb.entries) && typeof wb.entries === 'object') {
      var keys = Object.keys(wb.entries);
      keys.sort(function(a, b) { return (parseInt(a) || 0) - (parseInt(b) || 0); });
      wb.entries = keys.map(function(k) { return wb.entries[k]; }).filter(function(e) { return e; });
    }
    if (!Array.isArray(wb.entries)) wb.entries = [];
  });

  if (!A.worldbooks.length) {
    el.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">无世界书。</p>';
    return;
  }

  el.innerHTML = '';
  A.worldbooks.forEach(function(wb, wIdx) {
    var totalTok = wb.entries.reduce(function(s, e) { return s + estimateTokens(e.content); }, 0);
    var pct = wb.tokenBudget > 0 ? Math.min(100, Math.round(totalTok / wb.tokenBudget * 100)) : 0;
    var enabledCount = wb.entries.filter(function(e) { return e.enabled; }).length;

    var section = document.createElement('div');
    section.className = 'settings-section';
    section.style.marginBottom = '12px';

    var headerHTML = '<h3 style="cursor:pointer;" data-wb-toggle="' + wIdx + '">' +
      '<span style="flex:1;">📘 ' + escapeHtml(wb.name) + '</span>' +
      '<span style="font-size:11px;font-weight:400;color:var(--text-muted);">' +
        enabledCount + '/' + wb.entries.length + '条 ≈' + totalTok + 'tok</span>' +
      '<span style="font-size:10px;color:var(--text-muted);margin-left:8px;" id="wb-arrow-' + wIdx + '">▼</span></h3>' +
      '<div class="wb-token-bar"><div class="fill" style="width:' + pct + '%"></div></div>' +
      '<p style="font-size:11px;color:var(--text-muted);margin:6px 0;">预算:' + (wb.tokenBudget || 2000) + ' (' + pct + '%)</p>';

    var bodyHTML = '<div id="wb-section-' + wIdx + '" style="display:none;">';

    // 预算滑块
    bodyHTML += '<div class="form-group" style="margin-bottom:8px;">' +
      '<label>预算(最大6000)</label>' +
      '<div class="slider-group">' +
        '<input type="range" min="100" max="6000" step="100" value="' + (wb.tokenBudget || 2000) + '" data-wb-budget="' + wb.id + '">' +
        '<span class="slider-value">' + (wb.tokenBudget || 2000) + '</span>' +
      '</div></div>';

    // 条目列表
    wb.entries.forEach(function(e, i) {
      var kw = (Array.isArray(e.keywords) && e.keywords.length) ? e.keywords.join(',') : '(无)';
      var posLabels = {
        before_system: '系统前', after_system: '系统后', after_char: '角色后',
        before_history: '历史前', in_history: '历史中', before_jb: '规则前', after_jb: '末尾'
      };
      bodyHTML += '<div class="wb-entry ' + (e.enabled ? '' : 'disabled-entry') + '">' +
        '<div class="wb-entry-header">' +
          '<span class="entry-title">' + escapeHtml(e.name || '未命名') + '</span>' +
          '<div class="entry-toggle ' + (e.enabled ? 'on' : '') + '" data-wb-toggle-entry="' + wb.id + '|' + i + '"></div>' +
        '</div>' +
        '<div class="wb-entry-meta">' +
          (e.constant ? '<span class="tag">📌</span>' : '') +
          '<span class="tag">🔑' + escapeHtml(kw) + '</span>' +
          '<span class="pos-tag">📍' + (posLabels[e.position] || e.position || '角色后') + '</span>' +
        '</div>' +
        '<div class="btn-group" style="margin-top:4px;">' +
          '<button class="btn btn-secondary" data-wb-edit="' + wb.id + '|' + i + '" style="font-size:11px;">✏️</button>' +
          '<button class="btn btn-danger" data-wb-del="' + wb.id + '|' + i + '" style="font-size:11px;">🗑️</button>' +
        '</div></div>';
    });

    // 底部按钮
    bodyHTML += '<div class="btn-group" style="margin-top:8px;">' +
      '<button class="btn btn-primary" data-wb-add="' + wb.id + '">＋条目</button>' +
      '<button class="btn btn-secondary" data-wb-rename="' + wb.id + '">✏️</button>' +
      '<button class="btn btn-secondary" data-wb-export="' + wb.id + '">📤</button>' +
      '<button class="btn btn-danger" data-wb-delete="' + wb.id + '">🗑️</button>' +
    '</div></div>';

    section.innerHTML = headerHTML + bodyHTML;
    el.appendChild(section);
  });

  // 绑定事件
  el.querySelectorAll('[data-wb-toggle]').forEach(function(h) {
    h.addEventListener('click', function() {
      var idx = this.dataset.wbToggle;
      var sec = document.getElementById('wb-section-' + idx);
      var arrow = document.getElementById('wb-arrow-' + idx);
      if (sec) {
        var isHidden = sec.style.display === 'none';
        sec.style.display = isHidden ? 'block' : 'none';
        if (arrow) arrow.style.transform = isHidden ? 'rotate(180deg)' : 'rotate(0deg)';
      }
    });
  });

  el.querySelectorAll('[data-wb-toggle-entry]').forEach(function(t) {
    t.addEventListener('click', function(e) {
      e.stopPropagation();
      var parts = this.dataset.wbToggleEntry.split('|');
      var w = A.worldbooks.find(function(x) { return x.id === parts[0]; });
      if (w && w.entries[parts[1]]) {
        w.entries[parts[1]].enabled = !w.entries[parts[1]].enabled;
        WorldBookCache.invalidate();
        saveState();
        this.classList.toggle('on', w.entries[parts[1]].enabled);
        this.closest('.wb-entry').classList.toggle('disabled-entry', !w.entries[parts[1]].enabled);
      }
    });
  });

  el.querySelectorAll('[data-wb-budget]').forEach(function(slider) {
    slider.addEventListener('input', function() {
      var w = A.worldbooks.find(function(x) { return x.id === slider.dataset.wbBudget; });
      if (w) { w.tokenBudget = parseInt(this.value); updateSliderDisplay(this); debouncedSaveState(); }
    });
  });

  el.querySelectorAll('[data-wb-add]').forEach(function(btn) {
    btn.addEventListener('click', function() { addWorldBookEntry(this.dataset.wbAdd); });
  });
  el.querySelectorAll('[data-wb-edit]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var p = this.dataset.wbEdit.split('|');
      openWorldBookEntryEditor(p[0], parseInt(p[1]));
    });
  });
  el.querySelectorAll('[data-wb-del]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var p = this.dataset.wbDel.split('|');
      deleteWorldBookEntry(p[0], parseInt(p[1]));
    });
  });
  el.querySelectorAll('[data-wb-rename]').forEach(function(btn) {
    btn.addEventListener('click', function() { renameWorldBook(this.dataset.wbRename); });
  });
  el.querySelectorAll('[data-wb-export]').forEach(function(btn) {
    btn.addEventListener('click', function() { exportWorldBook(this.dataset.wbExport); });
  });
  el.querySelectorAll('[data-wb-delete]').forEach(function(btn) {
    btn.addEventListener('click', function() { deleteWorldBook(this.dataset.wbDelete); });
  });
}

function addWorldBookEntry(wbId) {
  var w = A.worldbooks.find(function(x) { return x.id === wbId; });
  if (!w) return;
  w.entries.push({ name: '新条目', keywords: [], content: '', enabled: true, constant: false, position: 'after_char', priority: 0, depth: 4 });
  saveState();
  renderWorldBookList();
  openWorldBookEntryEditor(wbId, w.entries.length - 1);
}

function openWorldBookEntryEditor(wbId, entryIdx) {
  var w = A.worldbooks.find(function(x) { return x.id === wbId; });
  if (!w || !w.entries[entryIdx]) return;
  var e = w.entries[entryIdx];

  showModal('📝 ' + w.name + ' - 条目编辑',
    '<div class="form-group"><label>名称</label><input type="text" id="wbe-name" value="' + escapeHtml(e.name || '') + '"/></div>' +
    '<div class="form-group"><label>关键词(逗号分隔)</label><input type="text" id="wbe-kw" value="' + (e.keywords || []).join(',') + '"/></div>' +
    '<div class="form-group"><label>内容</label><textarea id="wbe-content" rows="6">' + escapeHtml(e.content || '') + '</textarea></div>' +
    '<div class="form-group"><label>位置</label><select id="wbe-pos">' +
      '<option value="before_system"' + (e.position === 'before_system' ? ' selected' : '') + '>系统前</option>' +
      '<option value="after_system"' + (e.position === 'after_system' ? ' selected' : '') + '>系统后</option>' +
      '<option value="after_char"' + (e.position === 'after_char' ? ' selected' : '') + '>角色后</option>' +
      '<option value="before_history"' + (e.position === 'before_history' ? ' selected' : '') + '>历史前</option>' +
      '<option value="in_history"' + (e.position === 'in_history' ? ' selected' : '') + '>历史中</option>' +
      '<option value="before_jb"' + (e.position === 'before_jb' ? ' selected' : '') + '>规则前</option>' +
      '<option value="after_jb"' + (e.position === 'after_jb' ? ' selected' : '') + '>末尾</option>' +
    '</select></div>' +
    '<div class="form-group"><label>深度</label><div class="slider-group"><input type="range" id="wbe-depth" min="1" max="20" value="' + (e.depth || 4) + '"><span class="slider-value">' + (e.depth || 4) + '</span></div></div>' +
    '<div class="form-group"><label>优先级</label><div class="slider-group"><input type="range" id="wbe-pri" min="0" max="100" value="' + (e.priority || 0) + '"><span class="slider-value">' + (e.priority || 0) + '</span></div></div>' +
    '<div class="form-group"><label><input type="checkbox" id="wbe-const"' + (e.constant ? ' checked' : '') + '/> 📌常驻</label></div>' +
    '<div class="form-group"><label><input type="checkbox" id="wbe-en"' + (e.enabled ? ' checked' : '') + '/> ✅启用</label></div>' +
    '<div class="btn-group"><button class="btn btn-success" id="btn-save-wbe">💾 保存</button><button class="btn btn-secondary" id="btn-cancel-wbe">取消</button></div>'
  );

  setTimeout(function() {
    document.querySelectorAll('#wbe-depth, #wbe-pri').forEach(function(s) {
      s.addEventListener('input', function() { updateSliderDisplay(this); });
    });
    document.getElementById('btn-save-wbe').addEventListener('click', function() {
      e.name = document.getElementById('wbe-name').value.trim();
      e.keywords = document.getElementById('wbe-kw').value.split(',').map(function(k) { return k.trim(); }).filter(function(k) { return k; });
      e.content = document.getElementById('wbe-content').value;
      e.position = document.getElementById('wbe-pos').value;
      e.depth = parseInt(document.getElementById('wbe-depth').value);
      e.priority = parseInt(document.getElementById('wbe-pri').value);
      e.constant = document.getElementById('wbe-const').checked;
      e.enabled = document.getElementById('wbe-en').checked;
      WorldBookCache.invalidate();
      saveState();
      renderWorldBookList();
      hideModal();
      showToast('✅ 条目已保存');
    });
    document.getElementById('btn-cancel-wbe').addEventListener('click', hideModal);
  }, 200);
}

function deleteWorldBookEntry(wbId, idx) {
  var w = A.worldbooks.find(function(x) { return x.id === wbId; });
  if (w) { w.entries.splice(idx, 1); WorldBookCache.invalidate(); saveState(); renderWorldBookList(); }
}

function renameWorldBook(id) {
  var w = A.worldbooks.find(function(x) { return x.id === id; });
  if (!w) return;
  var n = prompt('名称:', w.name);
  if (n) { w.name = n.trim(); saveState(); renderWorldBookList(); updateWorldBookCheckboxes(); }
}

function deleteWorldBook(id) {
  if (!confirm('删除此世界书？')) return;
  A.worldbooks = A.worldbooks.filter(function(x) { return x.id !== id; });
  A.chats.forEach(function(c) { if (c.wbIds) c.wbIds = c.wbIds.filter(function(x) { return x !== id; }); });
  WorldBookCache.invalidate();
  saveState();
  renderWorldBookList();
  updateWorldBookCheckboxes();
}

function exportWorldBook(id) {
  var w = A.worldbooks.find(function(x) { return x.id === id; });
  if (!w) return;
  downloadFile(JSON.stringify(w, null, 2), 'wb_' + w.name + '.json');
  showToast('✅ 已导出');
}

function exportAllWorldBooks() {
  if (!A.worldbooks.length) { showToast('❌ 无世界书'); return; }
  downloadFile(JSON.stringify(A.worldbooks, null, 2), 'all_worldbooks.json');
}

function importWorldBook() {
  openFileDialog('.json', function(data) {
    var items = Array.isArray(data) ? data : [data];
    items.forEach(function(w) {
      w.id = generateId();
      if (!w.entries) w.entries = [];
      if (!Array.isArray(w.entries) && typeof w.entries === 'object') {
        var keys = Object.keys(w.entries);
        w.entries = keys.map(function(k) { return w.entries[k]; }).filter(function(e) { return e; });
      }
      if (!w.tokenBudget) w.tokenBudget = 2000;
      A.worldbooks.push(w);
    });
    WorldBookCache.invalidate();
    saveState();
    renderWorldBookList();
    updateWorldBookCheckboxes();
    showToast('✅ 导入 ' + items.length + ' 本世界书');
  });
}
