/* ============================================
   presets.js - 预设系统
   ============================================ */

function saveCurrentPreset() {
  var name = document.getElementById('preset-name').value.trim() || '预设 ' + new Date().toLocaleString('zh-CN');
  A.presets.push({
    id: generateId(), name: name,
    temperature: A.params.temperature, top_p: A.params.top_p,
    max_tokens: A.params.max_tokens,
    frequency_penalty: A.params.frequency_penalty,
    presence_penalty: A.params.presence_penalty,
    promptModules: []
  });
  saveState();
  renderPresetGrid();
  showToast('✅ 预设已保存');
}

function loadPreset(id) {
  var p = A.presets.find(function(x) { return x.id === id; });
  if (!p) return;
  A.params.temperature = p.temperature !== undefined ? p.temperature : A.params.temperature;
  A.params.top_p = p.top_p !== undefined ? p.top_p : A.params.top_p;
  A.params.max_tokens = p.max_tokens !== undefined ? p.max_tokens : A.params.max_tokens;
  A.params.frequency_penalty = p.frequency_penalty !== undefined ? p.frequency_penalty : A.params.frequency_penalty;
  A.params.presence_penalty = p.presence_penalty !== undefined ? p.presence_penalty : A.params.presence_penalty;

  document.getElementById('p-temp').value = A.params.temperature;
  document.getElementById('p-topp').value = A.params.top_p;
  document.getElementById('p-maxt').value = A.params.max_tokens;
  document.getElementById('p-freqp').value = A.params.frequency_penalty;
  document.getElementById('p-presp').value = A.params.presence_penalty;
  document.querySelectorAll('#page-api input[type="range"]').forEach(updateSliderDisplay);
  saveState();
  showToast('✅ 预设已加载');
}

function deletePreset(id) {
  if (!confirm('删除此预设？')) return;
  A.presets = A.presets.filter(function(x) { return x.id !== id; });
  saveState();
  renderPresetGrid();
}

function renderPresetGrid() {
  var grid = document.getElementById('preset-grid');
  if (!grid) return;
  A.presets = A.presets.filter(function(p) { return p && p.id; });
  if (!A.presets.length) {
    grid.innerHTML = '<p style="color:var(--text-muted);font-size:13px;grid-column:1/-1;">无预设。</p>';
    return;
  }
  grid.innerHTML = '';
  A.presets.forEach(function(p) {
    var div = document.createElement('div');
    div.className = 'card-item';
    var modCount = p.promptModules ? p.promptModules.filter(function(m) { return !m.marker; }).length : 0;
    div.innerHTML =
      '<div class="card-title">⚙️ ' + escapeHtml(p.name || '未命名') + '</div>' +
      '<div class="card-desc">T:' + (p.temperature !== undefined ? p.temperature : '-') +
        ' | P:' + (p.top_p !== undefined ? p.top_p : '-') +
        ' | Max:' + (p.max_tokens || '不限') +
        (modCount > 0 ? ' | 📜' + modCount + '模块' : '') + '</div>' +
      '<div class="card-actions">' +
        '<button class="btn btn-primary" data-action="load-preset" data-id="' + p.id + '" style="font-size:11px;">📥 加载</button>' +
        '<button class="btn btn-secondary" data-action="edit-preset" data-id="' + p.id + '" style="font-size:11px;">✏️ 编辑</button>' +
        '<button class="btn btn-danger" data-action="del-preset" data-id="' + p.id + '" style="font-size:11px;">🗑️</button>' +
      '</div>';

    div.querySelectorAll('button').forEach(function(btn) {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        if (this.dataset.action === 'load-preset') loadPreset(this.dataset.id);
        else if (this.dataset.action === 'edit-preset') editPreset(this.dataset.id);
        else if (this.dataset.action === 'del-preset') deletePreset(this.dataset.id);
      });
    });
    grid.appendChild(div);
  });
}

function importPresets() {
  openFileDialog('.json', function(data) {
    if (data.prompts && Array.isArray(data.prompts)) {
      // 酒馆预设格式
      A.presets.push({
        id: generateId(), name: data.name || '导入预设',
        temperature: data.temperature || 0.8, top_p: data.top_p || 0.95,
        max_tokens: data.openai_max_tokens || data.max_tokens || 0,
        frequency_penalty: data.frequency_penalty || 0,
        presence_penalty: data.presence_penalty || 0,
        promptModules: data.prompts.map(function(p) {
          return { name: p.name || '未命名', role: p.role || 'system', content: p.content || '', enabled: p.enabled !== false, marker: p.marker || false, injection_position: p.injection_position || 0 };
        })
      });
    } else {
      var items = Array.isArray(data) ? data : [data];
      items.forEach(function(p) { p.id = generateId(); A.presets.push(p); });
    }
    saveState();
    renderPresetGrid();
    showToast('✅ 预设已导入');
  });
}

function exportPresets() {
  if (!A.presets.length) { showToast('❌ 没有预设'); return; }
  downloadFile(JSON.stringify(A.presets, null, 2), 'all_presets.json');
}


function editPreset(id) {
  var p = A.presets.find(function(x) { return x.id === id; });
  if (!p) return;

  var html =
    '<div class="form-group"><label>预设名称</label><input type="text" id="ep-name" value="' + escapeHtml(p.name || '') + '"/></div>' +
    '<div class="form-group"><label>Temperature</label><div class="slider-group"><input type="range" id="ep-temp" min="0" max="2" step="0.05" value="' + (p.temperature || 0.8) + '"><span class="slider-value">' + Number(p.temperature || 0.8).toFixed(2) + '</span></div></div>' +
    '<div class="form-group"><label>Top P</label><div class="slider-group"><input type="range" id="ep-topp" min="0" max="1" step="0.05" value="' + (p.top_p || 0.95) + '"><span class="slider-value">' + Number(p.top_p || 0.95).toFixed(2) + '</span></div></div>' +
    '<div class="form-group"><label>最大回复</label><div class="slider-group"><input type="range" id="ep-maxt" min="0" max="28192" step="64" value="' + (p.max_tokens || 0) + '"><span class="slider-value">' + (p.max_tokens || '不限制') + '</span></div></div>' +
    '<div class="form-group"><label>频率惩罚</label><div class="slider-group"><input type="range" id="ep-freqp" min="0" max="2" step="0.05" value="' + (p.frequency_penalty || 0) + '"><span class="slider-value">' + Number(p.frequency_penalty || 0).toFixed(2) + '</span></div></div>' +
    '<div class="form-group"><label>存在惩罚</label><div class="slider-group"><input type="range" id="ep-presp" min="0" max="2" step="0.05" value="' + (p.presence_penalty || 0) + '"><span class="slider-value">' + Number(p.presence_penalty || 0).toFixed(2) + '</span></div></div>';

  // 提示词模块
  if (p.promptModules && p.promptModules.length) {
    var realMods = p.promptModules.filter(function(m) { return !m.marker; });
    if (realMods.length) {
      html += '<div class="form-group" style="margin-top:16px;"><label style="font-size:14px;font-weight:600;color:var(--accent);">📜 提示词模块 (' + realMods.length + '个)</label></div>';
      p.promptModules.forEach(function(m, i) {
        if (m.marker) return;
        html += '<div class="regex-item" style="margin-bottom:8px;">' +
          '<div class="wb-entry-header">' +
            '<span class="entry-title" style="font-size:13px;">' + escapeHtml(m.name || '未命名') + '</span>' +
            '<div class="entry-toggle ' + (m.enabled ? 'on' : '') + '" data-mod-toggle="' + i + '"></div>' +
          '</div>' +
          '<div id="ep-mod-' + i + '" style="display:none;margin-top:8px;">' +
            '<textarea style="width:100%;min-height:80px;background:var(--bg-input);border:1px solid var(--border);border-radius:var(--radius-sm);padding:8px;color:var(--text-primary);font-size:12px;resize:vertical;" class="ep-mod-content" data-mod-idx="' + i + '">' + escapeHtml(m.content || '') + '</textarea>' +
          '</div>' +
        '</div>';
      });
    }
  }

  html += '<div class="btn-group" style="margin-top:16px;">' +
    '<button class="btn btn-success" id="btn-save-edit-preset">💾 保存</button>' +
    '<button class="btn btn-secondary" id="btn-cancel-edit-preset">取消</button></div>';

  showModal('✏️ 预设: ' + p.name, html);

  setTimeout(function() {
    // 滑块更新
    ['ep-temp', 'ep-topp', 'ep-maxt', 'ep-freqp', 'ep-presp'].forEach(function(id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener('input', function() { updateSliderDisplay(this); });
    });

    // 模块展开/收起
    document.querySelectorAll('.entry-title').forEach(function(title) {
      title.style.cursor = 'pointer';
      title.addEventListener('click', function() {
        var item = this.closest('.regex-item');
        var detail = item.querySelector('[id^="ep-mod-"]');
        if (detail) detail.style.display = detail.style.display === 'none' ? 'block' : 'none';
      });
    });

    // 模块开关
    document.querySelectorAll('[data-mod-toggle]').forEach(function(toggle) {
      toggle.addEventListener('click', function(e) {
        e.stopPropagation();
        var idx = parseInt(this.dataset.modToggle);
        if (p.promptModules[idx]) {
          p.promptModules[idx].enabled = !p.promptModules[idx].enabled;
          this.classList.toggle('on', p.promptModules[idx].enabled);
        }
      });
    });

    // 保存
    document.getElementById('btn-save-edit-preset').addEventListener('click', function() {
      p.name = document.getElementById('ep-name').value.trim() || p.name;
      p.temperature = parseFloat(document.getElementById('ep-temp').value);
      p.top_p = parseFloat(document.getElementById('ep-topp').value);
      p.max_tokens = parseInt(document.getElementById('ep-maxt').value);
      p.frequency_penalty = parseFloat(document.getElementById('ep-freqp').value);
      p.presence_penalty = parseFloat(document.getElementById('ep-presp').value);

      // 保存模块内容
      document.querySelectorAll('.ep-mod-content').forEach(function(ta) {
        var idx = parseInt(ta.dataset.modIdx);
        if (p.promptModules[idx]) p.promptModules[idx].content = ta.value;
      });

      saveState();
      renderPresetGrid();
      hideModal();
      showToast('✅ 预设已更新');
    });

    document.getElementById('btn-cancel-edit-preset').addEventListener('click', hideModal);
  }, 200);
}
