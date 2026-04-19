/* ============================================
   regex.js - 正则系统（带超时保护）
   ============================================ */

function openRegexEditor(id) {
  var r = id ? A.regexRules.find(function(x) { return x.id === id; }) : null;
  var title = id ? '✏️ 编辑规则' : '🔤 新建规则';

  showModal(title,
    '<div class="form-group"><label>名称</label><input type="text" id="re-name" value="' + escapeHtml(r ? r.name : '') + '"/></div>' +
    '<div class="form-group"><label>正则表达式</label><input type="text" id="re-pat" value="' + escapeHtml(r ? r.pattern : '') + '"/></div>' +
    '<div class="form-group"><label>标志</label><input type="text" id="re-flags" value="' + (r ? r.flags : 'gi') + '"/></div>' +
    '<div class="form-group"><label>替换为</label><input type="text" id="re-rep" value="' + escapeHtml(r ? r.replace : '') + '"/></div>' +
    '<div class="form-group"><label>方向</label><select id="re-dir">' +
      '<option value="input"' + (r && r.direction === 'input' ? ' selected' : '') + '>输入</option>' +
      '<option value="output"' + (!r || r.direction === 'output' ? ' selected' : '') + '>输出</option>' +
      '<option value="both"' + (r && r.direction === 'both' ? ' selected' : '') + '>双向</option>' +
    '</select></div>' +
    '<div class="form-group"><label><input type="checkbox" id="re-en"' + (!r || r.enabled !== false ? ' checked' : '') + '/> 启用</label></div>' +
    '<div class="btn-group">' +
      '<button class="btn btn-success" id="btn-save-regex">💾 保存</button>' +
      '<button class="btn btn-secondary" id="btn-cancel-regex">取消</button>' +
      (id ? '<button class="btn btn-danger" id="btn-del-regex" data-id="' + id + '">🗑️</button>' : '') +
    '</div>'
  );

  setTimeout(function() {
    document.getElementById('btn-save-regex').addEventListener('click', function() { saveRegexRule(id); });
    document.getElementById('btn-cancel-regex').addEventListener('click', hideModal);
    var delBtn = document.getElementById('btn-del-regex');
    if (delBtn) delBtn.addEventListener('click', function() { deleteRegexRule(this.dataset.id); });
  }, 100);
}

function saveRegexRule(editId) {
  var name = document.getElementById('re-name').value.trim();
  var pat = document.getElementById('re-pat').value;
  if (!name || !pat) { showToast('❌ 请填写'); return; }

  var rule = {
    id: editId || generateId(), name: name, pattern: pat,
    flags: document.getElementById('re-flags').value || 'gi',
    replace: document.getElementById('re-rep').value,
    direction: document.getElementById('re-dir').value,
    enabled: document.getElementById('re-en').checked
  };

  try { new RegExp(rule.pattern, rule.flags); }
  catch (e) { showToast('❌ 正则语法错误'); return; }

  if (editId) {
    var idx = A.regexRules.findIndex(function(x) { return x.id === editId; });
    if (idx >= 0) A.regexRules[idx] = rule;
  } else {
    A.regexRules.push(rule);
  }
  saveState();
  renderRegexList();
  hideModal();
  showToast('✅ 已保存');
}

function deleteRegexRule(id) {
  A.regexRules = A.regexRules.filter(function(x) { return x.id !== id; });
  saveState();
  renderRegexList();
  hideModal();
}

function renderRegexList() {
  var el = document.getElementById('regex-list');
  if (!el) return;
  if (!A.regexRules.length) {
    el.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">无规则。</p>';
    return;
  }

  el.innerHTML = '';

  // 按方向分组
  var groups = { output: [], input: [], both: [] };
  A.regexRules.forEach(function(r) {
    var dir = r.direction || 'output';
    if (!groups[dir]) groups[dir] = [];
    groups[dir].push(r);
  });

  var groupConfig = [
    { key: 'output', icon: '📤', label: '输出方向（AI回复处理）' },
    { key: 'input', icon: '📥', label: '输入方向（用户输入处理）' },
    { key: 'both', icon: '🔄', label: '双向（输入+输出）' }
  ];

  groupConfig.forEach(function(gc) {
    var items = groups[gc.key];
    if (!items || !items.length) return;

    var enabledCount = items.filter(function(r) { return r.enabled; }).length;

    // 分组容器
    var section = document.createElement('div');
    section.style.cssText = 'background:var(--bg-card);border:1px solid var(--border);border-radius:var(--radius);margin-bottom:12px;overflow:hidden;';

    // 分组头部（可点击展开/收起）
    var header = document.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;gap:8px;padding:12px 16px;cursor:pointer;user-select:none;transition:background 0.2s;';
    header.innerHTML =
      '<span style="font-size:10px;transition:transform 0.3s;display:inline-block;" class="regex-group-arrow">▶</span>' +
      '<span style="font-size:14px;">' + gc.icon + '</span>' +
      '<span style="flex:1;font-size:13px;font-weight:600;color:var(--text-primary);">' + gc.label + '</span>' +
      '<span style="font-size:11px;color:var(--text-muted);background:var(--bg-input);padding:2px 8px;border-radius:10px;">' + enabledCount + '/' + items.length + ' 启用</span>';

    header.addEventListener('mouseenter', function() { this.style.background = 'var(--accent-dim)'; });
    header.addEventListener('mouseleave', function() { this.style.background = ''; });

    // 分组内容（默认收起）
    var body = document.createElement('div');
    body.style.cssText = 'max-height:0;overflow:hidden;transition:max-height 0.3s ease;padding:0 12px;';

    // 内容区的内部容器（用于padding）
    var inner = document.createElement('div');
    inner.style.cssText = 'padding-bottom:12px;';

    // 批量操作按钮
    var batchBar = document.createElement('div');
    batchBar.style.cssText = 'display:flex;gap:6px;margin-bottom:8px;padding-top:4px;';
    batchBar.innerHTML =
      '<button class="btn btn-secondary" style="font-size:10px;" data-batch-dir="' + gc.key + '" data-batch-val="true">✅ 本组全部启用</button>' +
      '<button class="btn btn-secondary" style="font-size:10px;" data-batch-dir="' + gc.key + '" data-batch-val="false">❌ 本组全部禁用</button>';

    batchBar.querySelectorAll('button').forEach(function(btn) {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        var dir = this.dataset.batchDir;
        var val = this.dataset.batchVal === 'true';
        A.regexRules.forEach(function(r) {
          if ((r.direction || 'output') === dir) r.enabled = val;
        });
        saveState();
        renderRegexList();
        showToast(val ? '✅ 本组已启用' : '❌ 本组已禁用');
      });
    });
    inner.appendChild(batchBar);

    // 渲染每条规则
    items.forEach(function(r) {
      var ruleDiv = document.createElement('div');
      ruleDiv.className = 'regex-item ' + (r.enabled ? '' : 'disabled-entry');
      ruleDiv.style.marginBottom = '8px';

      ruleDiv.innerHTML =
        '<div class="wb-entry-header">' +
          '<span class="entry-title">' + escapeHtml(r.name || '未命名') + '</span>' +
          '<div class="entry-toggle ' + (r.enabled ? 'on' : '') + '" data-regex-toggle="' + r.id + '"></div>' +
        '</div>' +
        '<div style="font-size:11px;color:var(--text-muted);margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' +
          '查找: <code style="background:var(--accent-dim);padding:1px 6px;border-radius:4px;">/' + escapeHtml(r.pattern || '') + '/' + (r.flags || '') + '</code>' +
          ' → <code style="background:var(--accent-dim);padding:1px 6px;border-radius:4px;">' + escapeHtml(r.replace || '(删除)') + '</code>' +
        '</div>' +
        '<div class="btn-group" style="margin-top:6px;">' +
          '<button class="btn btn-secondary" data-regex-edit="' + r.id + '" style="font-size:11px;">✏️ 编辑</button>' +
          '<button class="btn btn-danger" data-regex-del="' + r.id + '" style="font-size:11px;">🗑️ 删除</button>' +
        '</div>';

      // 开关事件
      ruleDiv.querySelector('[data-regex-toggle]').addEventListener('click', function(e) {
        e.stopPropagation();
        var rule = A.regexRules.find(function(x) { return x.id === r.id; });
        if (rule) {
          rule.enabled = !rule.enabled;
          saveState();
          this.classList.toggle('on', rule.enabled);
          ruleDiv.classList.toggle('disabled-entry', !rule.enabled);
          // 更新头部计数
          var newEnabled = items.filter(function(x) { return x.enabled; }).length;
          header.querySelector('span:last-child').textContent = newEnabled + '/' + items.length + ' 启用';
        }
      });

      // 编辑/删除事件
      ruleDiv.querySelector('[data-regex-edit]').addEventListener('click', function() { openRegexEditor(r.id); });
      ruleDiv.querySelector('[data-regex-del]').addEventListener('click', function() { deleteRegexRule(r.id); });

      inner.appendChild(ruleDiv);
    });

    body.appendChild(inner);

    // 点击头部展开/收起
    header.addEventListener('click', function() {
      var arrow = header.querySelector('.regex-group-arrow');
      if (body.style.maxHeight === '0px' || body.style.maxHeight === '') {
        body.style.maxHeight = body.scrollHeight + 'px';
        body.style.padding = '0 12px';
        arrow.style.transform = 'rotate(90deg)';
      } else {
        body.style.maxHeight = '0px';
        arrow.style.transform = 'rotate(0deg)';
      }
    });

    section.appendChild(header);
    section.appendChild(body);
    el.appendChild(section);
  });
}

// 安全的正则执行（带匹配次数限制）
function applyRegexRules(text, direction) {
  A.regexRules.forEach(function(r) {
    if (!r.enabled) return;
    if (r.direction !== direction && r.direction !== 'both') return;
    try {
      var regex = new RegExp(r.pattern, r.flags);
      // 安全检查：限制匹配次数
      if (regex.global) {
        var matchCount = 0;
        var testStr = text;
        var match;
        while ((match = regex.exec(testStr)) !== null) {
          matchCount++;
          if (matchCount > 1000) {
            console.warn('正则匹配过多，已跳过:', r.name);
            return;
          }
          if (match.index === regex.lastIndex) regex.lastIndex++;
        }
      }
      text = text.replace(regex, r.replace);
    } catch (e) {
      console.warn('正则执行失败:', r.name, e.message);
    }
  });
  return text;
}

function importRegex() {
  openFileDialog('.json', function(data) {
    var rules = Array.isArray(data) ? data : [data];
    rules.forEach(function(r) {
      var rule = {
        id: generateId(),
        name: r.name || r.scriptName || '导入规则',
        pattern: r.pattern || r.findRegex || r.find || '',
        flags: r.flags || r.regexFlags || 'gi',
        replace: r.replace !== undefined ? r.replace : (r.replaceString !== undefined ? r.replaceString : ''),
        direction: r.direction || 'output',
        enabled: r.enabled !== false
      };
      if (rule.direction === '1' || rule.direction === 'OUT') rule.direction = 'output';
      else if (rule.direction === '0' || rule.direction === 'IN') rule.direction = 'input';
      else if (rule.direction === '2') rule.direction = 'both';
      if (rule.pattern) A.regexRules.push(rule);
    });
    saveState();
    renderRegexList();
    showToast('✅ 导入 ' + rules.length + ' 条');
  });
}

function exportRegex() {
  if (!A.regexRules.length) { showToast('❌ 无规则'); return; }
  downloadFile(JSON.stringify(A.regexRules, null, 2), 'all_regex.json');
}
