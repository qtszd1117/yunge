/* ============================================
   arranger.js - 提示词编排器
   ============================================ */

function getArrangement() {
  var c = getActiveChat();
  if (!c) return [];
  if (!c.arrangement) c.arrangement = [];
  return c.arrangement;
}

function renderArranger() {
  var el = document.getElementById('arranger-list');
  if (!el) return;
  var arr = getArrangement();

  if (!arr.length) {
    el.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">空。点击"从预设添加模块"开始编排。</p>';
    return;
  }

  el.innerHTML = '';

  // 批量操作
  var toolbar = document.createElement('div');
  toolbar.style.cssText = 'display:flex;gap:6px;margin-bottom:10px;';
  toolbar.innerHTML =
    '<button class="btn btn-secondary" data-arr-batch="true" style="font-size:10px;">✅ 全部启用</button>' +
    '<button class="btn btn-secondary" data-arr-batch="false" style="font-size:10px;">❌ 全部禁用</button>' +
    '<button class="btn btn-danger" data-arr-clear style="font-size:10px;">🗑️ 清空</button>';
  toolbar.querySelector('[data-arr-batch="true"]').addEventListener('click', function() {
    getArrangement().forEach(function(m) { m.enabled = true; }); saveState(); renderArranger();
  });
  toolbar.querySelector('[data-arr-batch="false"]').addEventListener('click', function() {
    getArrangement().forEach(function(m) { m.enabled = false; }); saveState(); renderArranger();
  });
  toolbar.querySelector('[data-arr-clear]').addEventListener('click', function() {
    if (!confirm('清空所有编排模块？')) return;
    var c = getActiveChat(); if (c) c.arrangement = [];
    saveState(); renderArranger(); showToast('✅ 已清空');
  });
  el.appendChild(toolbar);

  // 模块列表
  arr.forEach(function(m, i) {
    var div = document.createElement('div');
    div.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 12px;margin-bottom:6px;background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius-sm);' + (m.enabled ? '' : 'opacity:0.5;');
    var posLabel = m.position === 1 ? '📍规则句' : '📍系统';

    div.innerHTML =
      '<div style="display:flex;gap:3px;">' +
        '<button class="btn btn-secondary" data-arr-move="-1" data-arr-idx="' + i + '" style="font-size:10px;padding:2px 6px;"' + (i === 0 ? ' disabled' : '') + '>⬆</button>' +
        '<button class="btn btn-secondary" data-arr-move="1" data-arr-idx="' + i + '" style="font-size:10px;padding:2px 6px;"' + (i === arr.length - 1 ? ' disabled' : '') + '>⬇</button>' +
      '</div>' +
      '<div style="flex:1;font-size:12.5px;">' + escapeHtml(m.name || '未命名') + '</div>' +
      '<span style="font-size:10px;color:var(--text-muted);padding:2px 6px;background:var(--accent-dim);border-radius:10px;">' + escapeHtml(m.source || '?') + '</span>' +
      '<span style="font-size:10px;color:var(--text-muted);">' + posLabel + '</span>' +
      '<button class="btn btn-secondary" data-arr-toggle="' + i + '" style="font-size:10px;padding:2px 6px;">' + (m.enabled ? '✅' : '❌') + '</button>' +
      '<button class="btn btn-secondary" data-arr-edit="' + i + '" style="font-size:10px;padding:2px 6px;">✏️</button>' +
      '<button class="btn btn-danger" data-arr-remove="' + i + '" style="font-size:10px;padding:2px 6px;">🗑️</button>';

    // 绑定事件
    div.querySelectorAll('[data-arr-move]').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var idx = parseInt(this.dataset.arrIdx);
        var dir = parseInt(this.dataset.arrMove);
        var newIdx = idx + dir;
        if (newIdx < 0 || newIdx >= arr.length) return;
        var temp = arr[idx]; arr[idx] = arr[newIdx]; arr[newIdx] = temp;
        saveState(); renderArranger();
      });
    });
    var toggleBtn = div.querySelector('[data-arr-toggle]');
    if (toggleBtn) toggleBtn.addEventListener('click', function() {
      arr[i].enabled = !arr[i].enabled; saveState(); renderArranger();
    });
    var editBtn = div.querySelector('[data-arr-edit]');
    if (editBtn) editBtn.addEventListener('click', function() { editArrangerModule(i); });
    var removeBtn = div.querySelector('[data-arr-remove]');
    if (removeBtn) removeBtn.addEventListener('click', function() {
      arr.splice(i, 1); saveState(); renderArranger();
    });

    el.appendChild(div);
  });
}

function editArrangerModule(idx) {
  var arr = getArrangement();
  var m = arr[idx];
  if (!m) return;

  showModal('✏️ 编辑模块: ' + m.name,
    '<div class="form-group"><label>名称</label><input type="text" id="arr-ed-name" value="' + escapeHtml(m.name || '') + '"/></div>' +
    '<div class="form-group"><label>位置</label><select id="arr-ed-pos">' +
      '<option value="0"' + (m.position === 0 ? ' selected' : '') + '>系统提示词位</option>' +
      '<option value="1"' + (m.position === 1 ? ' selected' : '') + '>规则句位</option>' +
    '</select></div>' +
    '<div class="form-group"><label>内容</label><textarea id="arr-ed-content" rows="10">' + escapeHtml(m.content || '') + '</textarea></div>' +
    '<div class="btn-group"><button class="btn btn-success" id="btn-save-arr-mod">💾 保存</button><button class="btn btn-secondary" id="btn-cancel-arr-mod">取消</button></div>'
  );

  setTimeout(function() {
    document.getElementById('btn-save-arr-mod').addEventListener('click', function() {
      m.name = document.getElementById('arr-ed-name').value.trim() || m.name;
      m.position = parseInt(document.getElementById('arr-ed-pos').value);
      m.content = document.getElementById('arr-ed-content').value;
      saveState(); renderArranger(); hideModal(); showToast('✅');
    });
    document.getElementById('btn-cancel-arr-mod').addEventListener('click', hideModal);
  }, 100);
}

function openModulePicker() {
  if (!A.presets.length) { showToast('❌ 没有预设'); return; }

  var html = '<p style="font-size:13px;color:var(--text-secondary);margin-bottom:12px;">选择预设，然后勾选模块：</p>' +
    '<div class="form-group"><label>选择预设</label><select id="picker-preset">';
  A.presets.forEach(function(p) {
    var mc = p.promptModules ? p.promptModules.filter(function(m) { return !m.marker; }).length : 0;
    html += '<option value="' + p.id + '">' + escapeHtml(p.name) + ' (' + mc + '个)</option>';
  });
  html += '</select></div><div id="picker-mods"></div>' +
    '<div class="btn-group" style="margin-top:16px;"><button class="btn btn-success" id="btn-add-picked">✅ 添加选中</button><button class="btn btn-secondary" id="btn-cancel-pick">取消</button></div>';

  showModal('🎼 从预设添加模块', html);

  setTimeout(function() {
    renderPickerMods();
    document.getElementById('picker-preset').addEventListener('change', renderPickerMods);
    document.getElementById('btn-add-picked').addEventListener('click', addPickedModules);
    document.getElementById('btn-cancel-pick').addEventListener('click', hideModal);
  }, 100);
}

function renderPickerMods() {
  var pid = document.getElementById('picker-preset').value;
  var p = A.presets.find(function(x) { return x.id === pid; });
  var el = document.getElementById('picker-mods');
  if (!p || !p.promptModules) { el.innerHTML = '<p style="color:var(--text-muted);font-size:12px;">无模块</p>'; return; }

  var mods = p.promptModules.filter(function(m) { return !m.marker; });
  if (!mods.length) { el.innerHTML = '<p style="color:var(--text-muted);font-size:12px;">无模块</p>'; return; }

  var html = '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
    '<button class="btn btn-secondary" style="font-size:10px;" id="picker-all">全选</button>' +
    '<button class="btn btn-secondary" style="font-size:10px;" id="picker-none">取消</button></div>';

  mods.forEach(function(m, i) {
    var realIdx = p.promptModules.indexOf(m);
    var posLabel = m.injection_position === 1 ? '📍规则句' : '📍系统';
    html += '<label style="display:flex;align-items:flex-start;gap:6px;margin-bottom:6px;font-size:12.5px;cursor:pointer;padding:6px 8px;background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius-sm);">' +
      '<input type="checkbox" class="picker-check" data-preset="' + pid + '" data-idx="' + realIdx + '"' + (m.enabled ? ' checked' : '') + '/>' +
      '<span style="flex:1;">' + escapeHtml(m.name || '未命名') + ' <span style="font-size:10px;color:var(--text-muted);">' + posLabel + '</span></span></label>';
  });
  el.innerHTML = html;

  document.getElementById('picker-all').addEventListener('click', function() {
    document.querySelectorAll('.picker-check').forEach(function(c) { c.checked = true; });
  });
  document.getElementById('picker-none').addEventListener('click', function() {
    document.querySelectorAll('.picker-check').forEach(function(c) { c.checked = false; });
  });
}

function addPickedModules() {
  var checks = document.querySelectorAll('.picker-check:checked');
  if (!checks.length) { showToast('❌ 请选择模块'); return; }
  var arr = getArrangement();
  var added = 0;

  checks.forEach(function(chk) {
    var pid = chk.dataset.preset;
    var idx = parseInt(chk.dataset.idx);
    var p = A.presets.find(function(x) { return x.id === pid; });
    if (!p || !p.promptModules || !p.promptModules[idx]) return;
    var m = p.promptModules[idx];
    arr.push({
      id: generateId(), presetId: pid, modIdx: idx,
      name: m.name || '未命名', content: m.content || '',
      role: m.role || 'system', position: m.injection_position || 0,
      enabled: true, source: p.name || '?'
    });
    added++;
  });

  saveState(); renderArranger(); hideModal();
  showToast('✅ 添加了 ' + added + ' 个模块');
}

function applyArrangement() {
  var c = getActiveChat();
  if (!c) return;
  var arr = getArrangement().filter(function(m) { return m.enabled; });
  if (!arr.length) { showToast('❌ 没有启用的模块'); return; }

  var sysMods = arr.filter(function(m) { return m.position === 0; });
  var jbMods = arr.filter(function(m) { return m.position === 1; });

  var sysText = sysMods.map(function(m) { return '// ' + m.name + '\n' + m.content; }).join('\n\n');
  var jbText = jbMods.map(function(m) { return '// ' + m.name + '\n' + m.content; }).join('\n\n');

  if (sysText) c.systemPrompt = sysText;
  if (jbText) c.jailbreakPrompt = jbText;
  document.getElementById('chat-sys').value = c.systemPrompt || '';
  document.getElementById('chat-jb').value = c.jailbreakPrompt || '';
  saveState();
  showToast('✅ 已应用 ' + arr.length + ' 个模块');
}

function exportArrangement() {
  var arr = getArrangement();
  if (!arr.length) { showToast('❌ 空'); return; }
  var c = getActiveChat();
  downloadFile(JSON.stringify(arr, null, 2), '编排_' + (c ? c.name : '未命名') + '.json');
}

function importArrangement() {
  openFileDialog('.json', function(data) {
    var c = getActiveChat();
    if (!c) return;
    c.arrangement = Array.isArray(data) ? data : [data];
    saveState(); renderArranger();
    showToast('✅ 编排已导入');
  });
}
