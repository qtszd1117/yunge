/* ============================================
   plugins.js - 插件系统（带沙箱）
   ============================================ */

var PluginManager = {
  plugins: [],

  initAll: function() {
    this.plugins.forEach(function(p) {
      if (p.enabled) PluginManager.activate(p);
    });
  },

  activate: function(plugin) {
    try {
      plugin.hooks = {};
      var allowedHooks = ['onBeforeSend', 'onAfterReceive', 'onBuildPrompt', 'onInit'];

      var register = function(hookName, fn) {
        if (allowedHooks.indexOf(hookName) < 0) {
          console.warn('插件注册了未知钩子:', hookName);
          return;
        }
        plugin.hooks[hookName] = fn;
      };

      var pluginAPI = {
        register: register,
        toast: function(msg) { showToast(String(msg).substring(0, 200)); },
        getChat: function() {
          var c = getActiveChat();
          return c ? { id: c.id, name: c.name, messageCount: c.messages.length } : null;
        },
        getCharNames: function() { return A.chars.map(function(c) { return { id: c.id, name: c.name }; }); }
      };

      // 沙箱：屏蔽危险全局对象
      var safeGlobals = 'var window=undefined,document=undefined,fetch=undefined,XMLHttpRequest=undefined,localStorage=undefined,indexedDB=undefined,eval=undefined,Function=undefined;';
      var fn = new Function('plugin', 'api', safeGlobals + '\n' + plugin.code);
      fn(plugin, pluginAPI);

      if (plugin.hooks.onInit) plugin.hooks.onInit();
      plugin._active = true;
    } catch (e) {
      console.error('插件加载失败:', plugin.name, e);
      showToast('❌ 插件「' + plugin.name + '」失败: ' + e.message);
      plugin._active = false;
      plugin._error = e.message;
    }
  },

  deactivate: function(plugin) {
    plugin.hooks = {};
    plugin._active = false;
  },

  runHook: function(hookName) {
    var args = Array.prototype.slice.call(arguments, 1);
    var result = args[0];
    for (var i = 0; i < this.plugins.length; i++) {
      var p = this.plugins[i];
      if (!p.enabled || !p._active || !p.hooks || !p.hooks[hookName]) continue;
      try {
        var ret = p.hooks[hookName].apply(null, args);
        if (ret !== undefined) { result = ret; args[0] = ret; }
      } catch (e) {
        console.error('插件钩子失败:', p.name, hookName, e);
      }
    }
    return result;
  },

  save: function() {
    A.plugins = this.plugins.map(function(p) {
      return { id: p.id, name: p.name, description: p.description, code: p.code, enabled: p.enabled };
    });
    saveState();
  },

  load: function() {
    if (A.plugins && Array.isArray(A.plugins)) {
      this.plugins = A.plugins.map(function(p) {
        return Object.assign({}, p, { hooks: {}, _active: false });
      });
    }
  }
};

function openPluginEditor(id) {
  var p = id ? PluginManager.plugins.find(function(x) { return x.id === id; }) : null;
  var sampleCode = '// 示例：在AI回复后添加分隔线\napi.register("onAfterReceive", function(text){\n  return text + "\\n\\n---";\n});\n\napi.register("onInit", function(){\n  api.toast("✅ 插件已加载");\n});';

  showModal(id ? '✏️ 编辑插件' : '🧩 新建插件',
    '<div class="form-group"><label>插件名称</label><input type="text" id="plg-name" value="' + escapeHtml(p ? p.name : '') + '"/></div>' +
    '<div class="form-group"><label>描述</label><input type="text" id="plg-desc" value="' + escapeHtml(p ? p.description || '' : '') + '"/></div>' +
    '<div class="form-group"><label>代码 (JavaScript)</label>' +
      '<textarea id="plg-code" rows="14" style="font-family:Consolas,monospace;font-size:12px;tab-size:2;">' + escapeHtml(p ? p.code : sampleCode) + '</textarea></div>' +
    '<div class="form-group"><label><input type="checkbox" id="plg-enabled"' + (!p || p.enabled !== false ? ' checked' : '') + '/> ✅ 启用</label></div>' +
    '<div class="btn-group">' +
      '<button class="btn btn-success" id="btn-save-plugin">💾 保存</button>' +
      '<button class="btn btn-secondary" id="btn-cancel-plugin">取消</button>' +
      (id ? '<button class="btn btn-danger" id="btn-del-plugin" data-id="' + id + '">🗑️</button>' : '') +
    '</div>'
  );

  setTimeout(function() {
    document.getElementById('btn-save-plugin').addEventListener('click', function() {
      var name = document.getElementById('plg-name').value.trim();
      if (!name) { showToast('❌ 请填写名称'); return; }
      var pluginData = {
        id: id || generateId(), name: name,
        description: document.getElementById('plg-desc').value.trim(),
        code: document.getElementById('plg-code').value,
        enabled: document.getElementById('plg-enabled').checked
      };
      if (id) {
        var idx = PluginManager.plugins.findIndex(function(x) { return x.id === id; });
        if (idx >= 0) {
          PluginManager.deactivate(PluginManager.plugins[idx]);
          PluginManager.plugins[idx] = Object.assign({}, pluginData, { hooks: {}, _active: false });
          if (pluginData.enabled) PluginManager.activate(PluginManager.plugins[idx]);
        }
      } else {
        var newP = Object.assign({}, pluginData, { hooks: {}, _active: false });
        PluginManager.plugins.push(newP);
        if (pluginData.enabled) PluginManager.activate(newP);
      }
      PluginManager.save();
      renderPluginList();
      hideModal();
      showToast('✅ 插件已保存');
    });
    document.getElementById('btn-cancel-plugin').addEventListener('click', hideModal);
    var delBtn = document.getElementById('btn-del-plugin');
    if (delBtn) {
      delBtn.addEventListener('click', function() {
        var p = PluginManager.plugins.find(function(x) { return x.id === delBtn.dataset.id; });
        if (p) PluginManager.deactivate(p);
        PluginManager.plugins = PluginManager.plugins.filter(function(x) { return x.id !== delBtn.dataset.id; });
        PluginManager.save();
        renderPluginList();
        hideModal();
      });
    }
  }, 200);
}

function renderPluginList() {
  var el = document.getElementById('plugin-list');
  if (!el) return;
  if (!PluginManager.plugins.length) {
    el.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">无插件。</p>';
    return;
  }
  el.innerHTML = '';
  PluginManager.plugins.forEach(function(p) {
    var div = document.createElement('div');
    div.className = 'regex-item ' + (p.enabled ? '' : 'disabled-entry');
    var status = p._active ? '🟢 运行中' : (p._error ? '🔴 错误' : '⚪ 未激活');
    div.innerHTML =
      '<div class="wb-entry-header">' +
        '<span class="entry-title">' + escapeHtml(p.name) + '</span>' +
        '<div class="entry-toggle ' + (p.enabled ? 'on' : '') + '" data-plugin-toggle="' + p.id + '"></div>' +
      '</div>' +
      '<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">' +
        (p.description ? escapeHtml(p.description) + ' · ' : '') + status +
      '</div>' +
      '<div class="btn-group" style="margin-top:6px;">' +
        '<button class="btn btn-secondary" data-plugin-edit="' + p.id + '" style="font-size:11px;">✏️</button>' +
      '</div>';

    div.querySelector('[data-plugin-toggle]').addEventListener('click', function(e) {
      e.stopPropagation();
      p.enabled = !p.enabled;
      if (p.enabled) PluginManager.activate(p);
      else PluginManager.deactivate(p);
      PluginManager.save();
      renderPluginList();
    });
    div.querySelector('[data-plugin-edit]').addEventListener('click', function() { openPluginEditor(p.id); });

    el.appendChild(div);
  });
}

function importPlugin() {
  openFileDialog('.json', function(data) {
    var items = Array.isArray(data) ? data : [data];
    items.forEach(function(p) {
      PluginManager.plugins.push(Object.assign({}, p, { id: generateId(), enabled: false, hooks: {}, _active: false }));
    });
    PluginManager.save();
    renderPluginList();
    showToast('✅ 导入 ' + items.length + ' 个插件（默认禁用）');
  });
}
