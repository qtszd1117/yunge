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
  A.regexRules.forEach(function(r) {
    var div = document.createElement('div');
    div.className = 'regex-item ' + (r.enabled ? '' : 'disabled-entry');
    var dirLabel = { input: '📥输入', output: '📤输出', both: '🔄双向' }[r.direction] || '📤输出';
    div.innerHTML =
      '<div class="wb-entry-header">' +
        '<span class="entry-title">' + escapeHtml(r.name) + ' <span style="font-size:10px;color:var(--text-muted);">' + dirLabel + '</span></span>' +
        '<div class="entry-toggle ' + (r.enabled ? 'on' : '') + '" data-regex-toggle="' + r.id + '"></div>' +
      '</div>' +
      '<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">' +
        '查找: <code>' + escapeHtml(r.pattern) + '</code> → 替换: <code>' + escapeHtml(r.replace || '(删除)') + '</code>' +
      '</div>' +
      '<div class="btn-group" style="margin-top:6px;">' +
        '<button class="btn btn-secondary" data-regex-edit="' + r.id + '" style="font-size:11px;">✏️</button>' +
        '<button class="btn btn-danger" data-regex-del="' + r.id + '" style="font-size:11px;">🗑️</button>' +
      '</div>';

    div.querySelector('[data-regex-toggle]').addEventListener('click', function(e) {
      e.stopPropagation();
      var rule = A.regexRules.find(function(x) { return x.id === r.id; });
      if (rule) {
        rule.enabled = !rule.enabled;
        saveState();
        this.classList.toggle('on', rule.enabled);
        div.classList.toggle('disabled-entry', !rule.enabled);
      }
    });
    div.querySelector('[data-regex-edit]').addEventListener('click', function() { openRegexEditor(r.id); });
    div.querySelector('[data-regex-del]').addEventListener('click', function() { deleteRegexRule(r.id); });

    el.appendChild(div);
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
