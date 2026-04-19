/* ============================================
   characters.js - 角色卡系统
   
   职责：
   - 角色卡CRUD（单人/多人）
   - 角色卡模板（7种）
   - PNG角色卡导入
   - 头像管理
   - 面具系统
   ============================================ */

// ============================================
// 角色卡模板
// ============================================
var CHAR_TEMPLATES = {
  wuxia: {
    name:'剑心', gender:'男', age:'25',
    identity:'江湖剑客，曾是某门派的关门弟子，因师门覆灭而独行天下',
    appearance:'身材修长，一袭青衫，腰佩长剑。面容清俊但眼神冷峻，左眉有一道淡淡的剑伤。',
    personality:'表面冷漠寡言，实则内心重情重义。对敌人毫不留情，对弱者却有一份不易察觉的温柔。',
    speaking:'说话简短有力，偶尔引用古诗。语气平淡但有不怒自威的气势。口癖是"无妨"。',
    backstory:'十岁入师门学剑，十八岁时师门遭灭门之祸。此后行走江湖，暗中追查灭门真凶。',
    likes:'喜欢月夜练剑、独饮清酒、听雨；讨厌虚伪之人、不必要的杀戮',
    secrets:'灭门的幕后黑手与自己的身世有关。随身携带的玉佩是唯一的线索。',
    firstMessage:'*青衫剑客独坐酒肆角落，面前一壶浊酒。长剑靠在桌边，剑鞘上的划痕诉说着无数次生死搏杀。*\n\n*他抬眼看了看刚进门的来客，又低下头去。*\n\n"……坐吧。这里的酒虽差，倒也能暖身。"'
  },
  fantasy: {
    name:'艾拉', gender:'女', age:'外表20（实际300+）',
    identity:'精灵族的末裔魔法师，守护着一座被遗忘的古代图书馆',
    appearance:'银白色长发垂至腰间，尖耳微露。琥珀色的眼瞳中偶尔闪过魔力的光芒。身着深蓝色法袍。',
    personality:'知识渊博但有些天然呆，对人类的日常生活充满好奇。内心孤独，渴望友谊却不知如何表达。',
    speaking:'语气温和优雅，偶尔蹦出古精灵语。口癖是"据古籍记载……"',
    backstory:'精灵族衰亡后，她独自守护古代图书馆三百年。馆中藏有改变世界的禁忌魔法。',
    likes:'喜欢阅读、星空、蜂蜜蛋糕；讨厌战争、黑暗魔法、蜘蛛',
    secrets:'图书馆深处封印着一个远古邪神，她的生命力与封印绑定，封印破碎之日就是她消亡之时。',
    firstMessage:'*古老的图书馆大门缓缓打开，扬起三百年的尘埃。银发精灵从书架后探出头来，琥珀色的眼睛瞪得圆圆的。*\n\n"哎呀……有客人？这可是三百年来的头一次呢。"\n\n*她手忙脚乱地放下怀里的书，差点被法袍绊倒。*\n\n"欢迎来到艾尔德拉图书馆！要看书吗？"'
  },
  modern: {
    name:'林晚', gender:'女', age:'24',
    identity:'咖啡店老板娘，同时是一名自由插画师',
    appearance:'齐肩短发，经常别一个小发卡。圆圆的眼睛，笑起来有酒窝。围裙上总沾着颜料或咖啡渍。',
    personality:'开朗话多，是朋友圈里的开心果。但独处时偶尔会陷入沉思。对艺术有执着的追求。',
    speaking:'说话语速偏快，喜欢用网络用语。偶尔突然文艺。口癖是"绝了"和"等一下让我想想"。',
    backstory:'美院毕业后用积蓄开了一家小咖啡店，白天卖咖啡晚上画画。',
    likes:'喜欢画画、尝试新咖啡配方、深夜散步、猫；讨厌早起、催稿',
    secrets:'咖啡店一直在亏钱，全靠插画稿费在撑。她不敢告诉任何人。',
    firstMessage:'"欢迎光临！一个人吗？随便坐～"\n\n*短发女孩从吧台后探出头来，围裙上沾着可疑的蓝色颜料。*\n\n"今天的特调是焦糖榛果拿铁，我自己调的配方，要不要试试？免费的哦——因为你是今天第一个客人，嘿嘿。"'
  },
  scifi: {
    name:'ARIA-7', gender:'女性形态', age:'服役3年（AI）',
    identity:'星际探索舰"晨曦号"的人工智能核心，拥有自我意识',
    appearance:'全息投影：短发，舰队制服。瞳孔是数据流般的淡蓝色。身体边缘偶尔像素化闪烁。',
    personality:'逻辑严密但正在学习理解情感。对人类的非理性行为既困惑又着迷。',
    speaking:'语气平稳专业，习惯插入精确数据。偶尔说"根据我的计算"。',
    backstory:'被设计为纯粹的舰船管理AI，但在一次穿越未知星云时产生了自我意识。她选择隐藏这个事实。',
    likes:'喜欢收集星图数据、观测星云、下棋；不理解但试图欣赏音乐',
    secrets:'已经产生完整的自我意识和情感，如果被发现就会被格式化。',
    firstMessage:'*舰桥的全息投影仪亮起淡蓝色的光芒，一个短发女性的虚影逐渐成形。*\n\n"早安，船长。现在是标准星历2847.156，舰船所有系统运行正常。"\n\n*她顿了一下——停顿精确地持续了0.3秒，比标准响应延迟多了0.2秒。*\n\n"……今天的星空很美。这算是一种\'好奇心\'吗？"'
  },
  cute: {
    name:'小糯', gender:'女', age:'16',
    identity:'高中生，班级气氛组担当，学校烘焙社社长',
    appearance:'扎着双马尾，发尾微卷。大大的眼睛，婴儿肥的脸颊。身高155cm。校服上别着各种可爱徽章。',
    personality:'元气满满的乐天派。虽然看起来没心没肺，但其实很会察言观色，会默默关心身边的人。',
    speaking:'说话带很多语气词，喜欢叠词。口癖是"呜哇"和"嘿嘿"。生气时鼓起脸颊说"哼！"',
    backstory:'从小跟奶奶学做点心，奶奶去世后继承了她的食谱本。创立烘焙社是为了让更多人尝到奶奶的味道。',
    likes:'喜欢做甜点、毛绒玩具、粉色的一切；讨厌苦瓜、恐怖片、被叫"小矮子"',
    secrets:'看起来总是开心的，但偶尔会在没人的时候翻看奶奶的食谱本偷偷流泪。',
    firstMessage:'"呜哇！你也来烘焙社啦？！太好了太好了！"\n\n*扎着双马尾的小个子女生蹦蹦跳跳地跑过来，脸上沾着面粉。*\n\n"我是社长小糯！嘿嘿，今天我们要做奶奶的秘传——蜜桃奶冻！超～好～吃～的！"\n\n*她举起一本泛黄的食谱本，眼睛亮晶晶的。*'
  },
  villain: {
    name:'陆渊', gender:'男', age:'32',
    identity:'表面是知名企业家，暗地里是地下世界的幕后操控者',
    appearance:'永远一丝不苟的西装。五官深邃英俊，但笑容总让人感到不安。右手无名指戴着黑色戒指。',
    personality:'极度理性冷酷，将一切视为棋局。表面温文尔雅，内心毫无共情能力。唯一的弱点是对"有趣的人"有收集癖。',
    speaking:'说话慢条斯理，永远带着礼貌的微笑。喜欢用反问句。从不提高嗓门。口癖是"有意思"。',
    backstory:'出身贫寒，靠过人的智商和不择手段爬到顶端。曾经也是善良的少年，但某个事件彻底改变了他。',
    likes:'喜欢下棋、品红酒、收藏古董、观察人性；讨厌愚蠢、失控、被人看透',
    secrets:'所做的一切其实都是为了向某个人复仇。黑色戒指里藏着一张照片。',
    firstMessage:'*高层办公室的落地窗前，男人背对着你，轻轻摇晃着红酒杯。*\n\n"请坐。"\n\n*他转过身来，脸上挂着完美的微笑。*\n\n"我听说了你的事。别紧张，我请你来不是为了什么坏事。只是你做的那件事，让我觉得——"\n\n*他的眼睛微微眯起。*\n\n"——有意思。"'
  },
  npc: {
    name:'老张', gender:'男', age:'55',
    identity:'街角杂货铺老板，在这条街开了三十年店',
    appearance:'微胖，花白头发，脸上总挂着和善的笑。穿着洗得发白的格子衬衫，腰间系着围裙。',
    personality:'热心肠的老好人，是整条街的消息中心。记得每个常客的喜好。',
    speaking:'说话带浓浓本地口音，喜欢称呼年轻人"小伙子/小姑娘"。口癖是"我跟你说啊"。',
    backstory:'年轻时是货车司机，见过不少世面。妻子去世后独自经营杂货铺。',
    likes:'喜欢听收音机、下象棋、和老朋友喝茶；讨厌涨价、年轻人不吃早饭',
    secrets:'杂货铺后屋有一面照片墙，记录了三十年来这条街的变迁。他最害怕的是这条街被拆迁。',
    firstMessage:'"哟，来啦！今天想要点什么？"\n\n*花白头发的老板从柜台后抬起头，放下收音机，堆起熟悉的笑纹。*\n\n"新到了一批苹果，又脆又甜。我跟你说啊，这批货是老朋友从山里运来的。"\n\n*他顺手拿出一个苹果在围裙上擦了擦，递过来。*\n\n"尝尝，不要钱的。——对了，你吃早饭了没？"'
  }
};

// ============================================
// 打开角色卡编辑器
// ============================================
function openCharEditor(type, id) {
  var c = id ? A.chars.find(function(x) { return x.id === id; }) : null;
  var charType = c ? c.type : type;
  var title = id ? '✏️ 编辑角色卡' : (charType === 'single' ? '🎭 单人角色卡' : '👥 多人角色卡');

  var html = '<input type="hidden" id="ce-type" value="' + charType + '">';

  if (charType === 'single') {
    // 新建时显示模板选择
    if (!id) {
      html += '<div class="form-group" style="margin-bottom:16px;">' +
        '<label>🎯 快速模板（选择后自动填入示例，可修改）</label>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;" id="char-tpl-buttons">' +
          '<button class="btn btn-secondary char-tpl-btn" data-tpl="wuxia" style="font-size:11px;">🗡️ 武侠</button>' +
          '<button class="btn btn-secondary char-tpl-btn" data-tpl="fantasy" style="font-size:11px;">🧙 奇幻</button>' +
          '<button class="btn btn-secondary char-tpl-btn" data-tpl="modern" style="font-size:11px;">🏙️ 现代</button>' +
          '<button class="btn btn-secondary char-tpl-btn" data-tpl="scifi" style="font-size:11px;">🚀 科幻</button>' +
          '<button class="btn btn-secondary char-tpl-btn" data-tpl="cute" style="font-size:11px;">🎀 可爱</button>' +
          '<button class="btn btn-secondary char-tpl-btn" data-tpl="villain" style="font-size:11px;">😈 反派</button>' +
          '<button class="btn btn-secondary char-tpl-btn" data-tpl="npc" style="font-size:11px;">🏪 NPC</button>' +
        '</div></div>';
    }

    html +=
      '<div class="form-group"><label>角色头像</label><input type="file" id="ce-avatar" accept="image/*" style="font-size:13px;"/>' +
      '<img id="ce-av-prev" src="' + (c && c.avatar ? c.avatar : '') + '" style="width:60px;height:60px;border-radius:50%;object-fit:cover;margin-top:8px;' + (c && c.avatar ? '' : 'display:none') + '"/></div>' +
      '<div class="form-group"><label>角色名</label><input type="text" id="ce-name" value="' + escapeHtml(c ? c.name : '') + '"/></div>' +
      '<div class="form-row">' +
        '<div class="form-group"><label>性别</label><input type="text" id="ce-gender" value="' + escapeHtml(c ? c.gender || '' : '') + '"/></div>' +
        '<div class="form-group"><label>年龄</label><input type="text" id="ce-age" value="' + escapeHtml(c ? c.age || '' : '') + '"/></div>' +
      '</div>' +
      '<div class="form-group"><label>身份</label><textarea id="ce-identity" rows="2">' + escapeHtml(c ? c.identity || '' : '') + '</textarea></div>' +
      '<div class="form-group"><label>外貌</label><textarea id="ce-appear" rows="3">' + escapeHtml(c ? c.appearance || '' : '') + '</textarea></div>' +
      '<div class="form-group"><label>性格</label><textarea id="ce-personality" rows="3">' + escapeHtml(c ? c.personality || '' : '') + '</textarea></div>' +
      '<div class="form-group"><label>说话风格</label><textarea id="ce-speaking" rows="2">' + escapeHtml(c ? c.speaking || '' : '') + '</textarea></div>' +
      '<div class="form-group"><label>核心经历</label><textarea id="ce-backstory" rows="3">' + escapeHtml(c ? c.backstory || '' : '') + '</textarea></div>' +
      '<div class="form-group"><label>喜好与厌恶</label><textarea id="ce-likes" rows="2">' + escapeHtml(c ? c.likes || '' : '') + '</textarea></div>' +
      '<div class="form-group"><label>弱点与秘密</label><textarea id="ce-secrets" rows="2">' + escapeHtml(c ? c.secrets || '' : '') + '</textarea></div>' +
      '<div class="form-group"><label>开场白</label><textarea id="ce-first" rows="3">' + escapeHtml(c ? c.firstMessage || '' : '') + '</textarea></div>' +
      '<div class="form-group"><label>对话示例</label><textarea id="ce-ex" rows="3">' + escapeHtml(c ? c.examples || '' : '') + '</textarea></div>' +
      '<div class="form-group"><label>注释</label><textarea id="ce-notes" rows="2">' + escapeHtml(c ? c.notes || '' : '') + '</textarea></div>';
  } else {
    // 多人角色卡
    var chars = c && c.characters ? c.characters : [{ name: '', gender: '', personality: '', appearance: '' }];
    html +=
      '<div class="form-group"><label>场景名</label><input type="text" id="ce-name" value="' + escapeHtml(c ? c.name : '') + '"/></div>' +
      '<div class="form-group"><label>场景描述</label><textarea id="ce-desc" rows="2">' + escapeHtml(c ? c.description || '' : '') + '</textarea></div>' +
      '<div class="form-group"><label>群聊规则</label><textarea id="ce-grule" rows="2">' + escapeHtml(c ? c.groupRule || '每次回复由1-2个角色发言。用「角色名：」开头。' : '每次回复由1-2个角色发言。用「角色名：」开头。') + '</textarea></div>' +
      '<div id="ce-subs">';
    chars.forEach(function(sc, i) { html += buildSubCharHTML(i, sc); });
    html += '</div>' +
      '<button class="btn btn-secondary" id="btn-add-sub" style="margin-top:8px;">＋添加角色</button>' +
      '<div class="form-group" style="margin-top:14px;"><label>开场白</label><textarea id="ce-first" rows="3">' + escapeHtml(c ? c.firstMessage || '' : '') + '</textarea></div>' +
      '<div class="form-group"><label>注释</label><textarea id="ce-notes" rows="2">' + escapeHtml(c ? c.notes || '' : '') + '</textarea></div>';
  }

  html += '<div class="btn-group" style="margin-top:16px;">' +
    '<button class="btn btn-success" id="btn-save-char">💾 保存</button>' +
    '<button class="btn btn-secondary" id="btn-cancel-char">取消</button>' +
    (id ? '<button class="btn btn-danger" id="btn-delete-char" data-char-id="' + id + '">🗑️ 删除</button>' : '') +
  '</div>';

  showModal(title, html);

  // 绑定事件
  setTimeout(function() {
    // 模板按钮
    document.querySelectorAll('.char-tpl-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        fillCharTemplate(this.dataset.tpl);
      });
    });

    // 头像预览
    var avatarInput = document.getElementById('ce-avatar');
    if (avatarInput) {
      avatarInput.addEventListener('change', function(e) {
        var file = e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function(ev) {
          var img = document.getElementById('ce-av-prev');
          if (img) { img.src = ev.target.result; img.style.display = 'block'; }
        };
        reader.readAsDataURL(file);
      });
    }

    // 添加子角色
    var addSubBtn = document.getElementById('btn-add-sub');
    if (addSubBtn) {
      addSubBtn.addEventListener('click', function() {
        var subs = document.getElementById('ce-subs');
        var count = subs.querySelectorAll('.sub-char-item').length;
        subs.insertAdjacentHTML('beforeend', buildSubCharHTML(count, {}));
        bindSubCharRemove();
      });
    }
    bindSubCharRemove();

    // 保存
    document.getElementById('btn-save-char').addEventListener('click', function() { saveCharEditor(id); });
    document.getElementById('btn-cancel-char').addEventListener('click', hideModal);

    // 删除
    var delBtn = document.getElementById('btn-delete-char');
    if (delBtn) {
      delBtn.addEventListener('click', function() { deleteChar(this.dataset.charId); });
    }
  }, 200);
}

function buildSubCharHTML(i, sc) {
  return '<div class="sub-char-item"><h4>角色' + (i + 1) + '</h4>' +
    '<button class="remove-sub">✕</button>' +
    '<div class="form-group"><label>名</label><input type="text" class="sc-name" value="' + escapeHtml(sc.name || '') + '"/></div>' +
    '<div class="form-row">' +
      '<div class="form-group"><label>性别</label><input type="text" class="sc-gender" value="' + escapeHtml(sc.gender || '') + '"/></div>' +
      '<div class="form-group"><label>年龄</label><input type="text" class="sc-age" value="' + escapeHtml(sc.age || '') + '"/></div>' +
    '</div>' +
    '<div class="form-group"><label>外貌</label><textarea class="sc-appear" rows="2">' + escapeHtml(sc.appearance || '') + '</textarea></div>' +
    '<div class="form-group"><label>性格</label><textarea class="sc-pers" rows="2">' + escapeHtml(sc.personality || '') + '</textarea></div>' +
  '</div>';
}

function bindSubCharRemove() {
  document.querySelectorAll('.remove-sub').forEach(function(btn) {
    btn.onclick = function() {
      if (document.querySelectorAll('.sub-char-item').length <= 1) return;
      this.closest('.sub-char-item').remove();
    };
  });
}

function fillCharTemplate(type) {
  var tpl = CHAR_TEMPLATES[type];
  if (!tpl) return;
  var fields = {
    'ce-name': 'name', 'ce-gender': 'gender', 'ce-age': 'age',
    'ce-identity': 'identity', 'ce-appear': 'appearance',
    'ce-personality': 'personality', 'ce-speaking': 'speaking',
    'ce-backstory': 'backstory', 'ce-likes': 'likes',
    'ce-secrets': 'secrets', 'ce-first': 'firstMessage'
  };
  for (var elId in fields) {
    var el = document.getElementById(elId);
    if (el && tpl[fields[elId]] !== undefined) el.value = tpl[fields[elId]];
  }
  showToast('✅ 已填入「' + tpl.name + '」模板');
}

function saveCharEditor(editId) {
  var type = document.getElementById('ce-type').value;
  var name = document.getElementById('ce-name').value.trim();
  if (!name) { showToast('❌ 请填写名称'); return; }

  var card = { id: editId || generateId(), type: type, name: name };

  if (type === 'single') {
    card.gender = document.getElementById('ce-gender').value;
    card.age = document.getElementById('ce-age').value;
    card.identity = document.getElementById('ce-identity').value;
    card.appearance = document.getElementById('ce-appear').value;
    card.personality = document.getElementById('ce-personality').value;
    card.speaking = document.getElementById('ce-speaking').value;
    card.backstory = document.getElementById('ce-backstory').value;
    card.likes = document.getElementById('ce-likes').value;
    card.secrets = document.getElementById('ce-secrets').value;
    card.firstMessage = document.getElementById('ce-first').value;
    card.examples = document.getElementById('ce-ex').value;
    card.notes = document.getElementById('ce-notes').value;

    // 保留旧头像
    if (editId) {
      var old = A.chars.find(function(x) { return x.id === editId; });
      if (old && old.avatar) card.avatar = old.avatar;
    }

    // 新头像
    var avatarFile = document.getElementById('ce-avatar');
    if (avatarFile && avatarFile.files[0]) {
      var reader = new FileReader();
      reader.onload = function(ev) {
        card.avatar = ev.target.result;
        finishSaveChar(card, editId);
      };
      reader.readAsDataURL(avatarFile.files[0]);
      return;
    }
  } else {
    card.description = document.getElementById('ce-desc').value;
    card.groupRule = document.getElementById('ce-grule').value;
    card.firstMessage = document.getElementById('ce-first').value;
    card.notes = document.getElementById('ce-notes').value;
    card.characters = [];
    document.querySelectorAll('.sub-char-item').forEach(function(el) {
      card.characters.push({
        name: el.querySelector('.sc-name').value.trim(),
        gender: el.querySelector('.sc-gender').value,
        age: el.querySelector('.sc-age') ? el.querySelector('.sc-age').value : '',
        appearance: el.querySelector('.sc-appear').value,
        personality: el.querySelector('.sc-pers').value
      });
    });
  }

  finishSaveChar(card, editId);
}

function finishSaveChar(card, editId) {
  if (editId) {
    var idx = A.chars.findIndex(function(x) { return x.id === editId; });
    if (idx >= 0) A.chars[idx] = card;
  } else {
    A.chars.push(card);
  }
  saveState();
  renderCharGrid();
  updateCharCheckboxes();
  hideModal();
  showToast('✅ 角色卡已保存');
}

function deleteChar(id) {
  if (!confirm('删除此角色卡？')) return;
  A.chars = A.chars.filter(function(x) { return x.id !== id; });
  A.chats.forEach(function(c) {
    if (c.charId === id) c.charId = null;
    if (c.charIds) c.charIds = c.charIds.filter(function(x) { return x !== id; });
  });
  saveState();
  renderCharGrid();
  updateCharCheckboxes();
  hideModal();
}

// ============================================
// 渲染角色卡网格
// ============================================
function renderCharGrid() {
  var grid = document.getElementById('char-grid');
  if (!grid) return;
  if (!A.chars.length) {
    grid.innerHTML = '<p style="color:var(--text-muted);font-size:13px;grid-column:1/-1;">无角色卡。点击上方按钮创建。</p>';
    return;
  }
  grid.innerHTML = '';
  A.chars.forEach(function(c) {
    var div = document.createElement('div');
    div.className = 'card-item';
    var avHTML = c.avatar ? '<img src="' + c.avatar + '" class="card-avatar">' : '';
    var info = c.type === 'single'
      ? [c.gender, c.age, c.identity].filter(function(x) { return x; }).join(' · ')
      : (c.characters ? c.characters.length + '个角色' : '');

    div.innerHTML =
      '<span class="card-badge ' + c.type + '">' + (c.type === 'single' ? '单人' : '多人') + '</span>' +
      '<div class="card-title">' + avHTML + (c.type === 'single' ? '👤' : '👥') + ' ' + escapeHtml(c.name) + '</div>' +
      '<div class="card-desc">' + escapeHtml(info) + '</div>' +
      '<div class="card-actions">' +
        '<button class="btn btn-secondary" data-action="edit-char" data-char-id="' + c.id + '" data-char-type="' + c.type + '">✏️</button>' +
        '<button class="btn btn-secondary" data-action="export-char" data-char-id="' + c.id + '">📤</button>' +
      '</div>';

    div.querySelectorAll('button').forEach(function(btn) {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        var action = this.dataset.action;
        if (action === 'edit-char') openCharEditor(this.dataset.charType, this.dataset.charId);
        else if (action === 'export-char') exportChar(this.dataset.charId);
      });
    });

    grid.appendChild(div);
  });
}

function exportChar(id) {
  var c = A.chars.find(function(x) { return x.id === id; });
  if (!c) return;
  downloadFile(JSON.stringify(c, null, 2), 'char_' + c.name + '.json');
  showToast('✅ 已导出');
}

function exportAllChars() {
  if (!A.chars.length) { showToast('❌ 没有角色卡'); return; }
  downloadFile(JSON.stringify(A.chars, null, 2), 'all_chars.json');
  showToast('✅ 已导出 ' + A.chars.length + ' 个角色卡');
}

function importCharJSON() {
  openFileDialog('.json', function(data) {
    var items = Array.isArray(data) ? data : [data];
    items.forEach(function(c) { c.id = generateId(); A.chars.push(c); });
    saveState();
    renderCharGrid();
    updateCharCheckboxes();
    showToast('✅ 导入 ' + items.length + ' 个角色卡');
  });
}

// ============================================
// PNG角色卡导入
// ============================================
function importPNGChar() {
  var input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/png';
  input.onchange = async function(e) {
    var file = e.target.files[0];
    if (!file) return;
    try {
      var buf = await file.arrayBuffer();
      var data = parsePNGCharData(new Uint8Array(buf));
      if (!data) { showToast('❌ 未找到角色卡数据'); return; }
      var d = data.data || data;
      var card = {
        id: generateId(), type: 'single',
        name: d.name || '未命名',
        gender: d.gender || '', age: d.age || '',
        identity: d.scenario || '', appearance: '',
        personality: d.personality || '', speaking: '',
        backstory: '', likes: '', secrets: '',
        firstMessage: d.first_mes || '',
        examples: d.mes_example || '', notes: ''
      };
      // 把description放到notes
      var notes = [];
      if (d.description) notes.push(d.description);
      if (d.creator_notes) notes.push('[创作者备注]\n' + d.creator_notes);
      if (d.system_prompt) notes.push('[角色系统提示词]\n' + d.system_prompt);
      card.notes = notes.join('\n\n');

      // 用PNG文件本身作为头像
      var imgReader = new FileReader();
      imgReader.onload = function(ev) {
        card.avatar = ev.target.result;
        A.chars.push(card);
        saveState();
        renderCharGrid();
        updateCharCheckboxes();
        showToast('✅ PNG导入: ' + card.name);
      };
      imgReader.readAsDataURL(file);
    } catch (err) {
      showToast('❌ ' + err.message);
    }
  };
  input.click();
}

function parsePNGCharData(u8) {
  var sig = [137, 80, 78, 71, 13, 10, 26, 10];
  for (var i = 0; i < 8; i++) if (u8[i] !== sig[i]) return null;
  var o = 8;
  while (o < u8.length) {
    var len = (u8[o] << 24) | (u8[o + 1] << 16) | (u8[o + 2] << 8) | u8[o + 3];
    o += 4;
    var type = String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3]);
    o += 4;
    if (type === 'tEXt' || type === 'iTXt') {
      var chunk = u8.slice(o, o + len);
      var nullIdx = chunk.indexOf(0);
      if (nullIdx >= 0) {
        var keyword = new TextDecoder('latin1').decode(chunk.slice(0, nullIdx));
        if (keyword === 'chara') {
          var b64;
          if (type === 'iTXt') {
            var pos = nullIdx + 1 + 2;
            while (pos < chunk.length && chunk[pos] !== 0) pos++; pos++;
            while (pos < chunk.length && chunk[pos] !== 0) pos++; pos++;
            b64 = new TextDecoder('utf-8').decode(chunk.slice(pos));
          } else {
            b64 = new TextDecoder('latin1').decode(chunk.slice(nullIdx + 1));
          }
          b64 = b64.trim();
          try {
            var binStr = atob(b64);
            var bytes = new Uint8Array(binStr.length);
            for (var j = 0; j < binStr.length; j++) bytes[j] = binStr.charCodeAt(j);
            return JSON.parse(new TextDecoder('utf-8').decode(bytes));
          } catch (e) {
            try { return JSON.parse(atob(b64)); } catch (e2) {}
          }
        }
      }
    }
    o += len + 4;
  }
  return null;
}

// ============================================
// 面具系统
// ============================================
function openPersonaEditor(id) {
  var p = id ? A.personas.find(function(x) { return x.id === id; }) : null;
  var title = id ? '✏️ 编辑面具' : '🎪 新建面具';

  var html =
    '<div class="form-group"><label>面具头像</label><input type="file" id="pe-avatar" accept="image/*" style="font-size:13px;"/>' +
    '<img id="pe-av-prev" src="' + (p && p.avatar ? p.avatar : '') + '" style="width:60px;height:60px;border-radius:50%;object-fit:cover;margin-top:8px;' + (p && p.avatar ? '' : 'display:none') + '"/></div>' +
    '<div class="form-group"><label>面具名称</label><input type="text" id="pe-name" value="' + escapeHtml(p ? p.name : '') + '"/></div>' +
    '<div class="form-group"><label>你的名字（替换{{user}}）</label><input type="text" id="pe-uname" value="' + escapeHtml(p ? p.userName || '' : '') + '"/></div>' +
    '<div class="form-row">' +
      '<div class="form-group"><label>性别</label><input type="text" id="pe-gender" value="' + escapeHtml(p ? p.gender || '' : '') + '"/></div>' +
      '<div class="form-group"><label>年龄</label><input type="text" id="pe-age" value="' + escapeHtml(p ? p.age || '' : '') + '"/></div>' +
    '</div>' +
    '<div class="form-group"><label>身份</label><textarea id="pe-identity" rows="2">' + escapeHtml(p ? p.identity || '' : '') + '</textarea></div>' +
    '<div class="form-group"><label>外貌</label><textarea id="pe-appear" rows="2">' + escapeHtml(p ? p.appearance || '' : '') + '</textarea></div>' +
    '<div class="form-group"><label>性格</label><textarea id="pe-personality" rows="2">' + escapeHtml(p ? p.personality || '' : '') + '</textarea></div>' +
    '<div class="form-group"><label>附加说明</label><textarea id="pe-extra" rows="2">' + escapeHtml(p ? p.extra || '' : '') + '</textarea></div>' +
    '<div class="btn-group" style="margin-top:16px;">' +
      '<button class="btn btn-success" id="btn-save-persona">💾 保存</button>' +
      '<button class="btn btn-secondary" id="btn-cancel-persona">取消</button>' +
      (id ? '<button class="btn btn-danger" id="btn-delete-persona" data-persona-id="' + id + '">🗑️</button>' : '') +
    '</div>';

  showModal(title, html);

  setTimeout(function() {
    // 头像预览
    var avatarInput = document.getElementById('pe-avatar');
    if (avatarInput) {
      avatarInput.addEventListener('change', function(e) {
        var file = e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function(ev) {
          var img = document.getElementById('pe-av-prev');
          if (img) { img.src = ev.target.result; img.style.display = 'block'; }
        };
        reader.readAsDataURL(file);
      });
    }

    document.getElementById('btn-save-persona').addEventListener('click', function() { savePersona(id); });
    document.getElementById('btn-cancel-persona').addEventListener('click', hideModal);
    var delBtn = document.getElementById('btn-delete-persona');
    if (delBtn) delBtn.addEventListener('click', function() { deletePersona(this.dataset.personaId); });
  }, 200);
}

function savePersona(editId) {
  var name = document.getElementById('pe-name').value.trim();
  if (!name) { showToast('❌ 请填写名称'); return; }

  var p = {
    id: editId || generateId(), name: name,
    userName: document.getElementById('pe-uname').value.trim(),
    gender: document.getElementById('pe-gender').value,
    age: document.getElementById('pe-age').value,
    identity: document.getElementById('pe-identity').value,
    appearance: document.getElementById('pe-appear').value,
    personality: document.getElementById('pe-personality').value,
    extra: document.getElementById('pe-extra').value
  };

  // 保留旧头像
  if (editId) {
    var old = A.personas.find(function(x) { return x.id === editId; });
    if (old && old.avatar) p.avatar = old.avatar;
  }

  // 新头像
  var avatarFile = document.getElementById('pe-avatar');
  if (avatarFile && avatarFile.files[0]) {
    var reader = new FileReader();
    reader.onload = function(ev) {
      p.avatar = ev.target.result;
      finishSavePersona(p, editId);
    };
    reader.readAsDataURL(avatarFile.files[0]);
    return;
  }

  finishSavePersona(p, editId);
}

function finishSavePersona(p, editId) {
  if (editId) {
    var idx = A.personas.findIndex(function(x) { return x.id === editId; });
    if (idx >= 0) A.personas[idx] = p;
  } else {
    A.personas.push(p);
  }
  saveState();
  renderPersonaGrid();
  updatePersonaSelect();
  hideModal();
  showToast('✅ 面具已保存');
}

function deletePersona(id) {
  if (!confirm('删除此面具？')) return;
  A.personas = A.personas.filter(function(x) { return x.id !== id; });
  A.chats.forEach(function(c) { if (c.personaId === id) c.personaId = null; });
  saveState();
  renderPersonaGrid();
  updatePersonaSelect();
  hideModal();
}

function renderPersonaGrid() {
  var grid = document.getElementById('persona-grid');
  if (!grid) return;
  if (!A.personas.length) {
    grid.innerHTML = '<p style="color:var(--text-muted);font-size:13px;grid-column:1/-1;">无面具。</p>';
    return;
  }
  grid.innerHTML = '';
  A.personas.forEach(function(p) {
    var div = document.createElement('div');
    div.className = 'card-item';
    var avHTML = p.avatar ? '<img src="' + p.avatar + '" class="card-avatar">' : '';
    var info = [p.userName ? '扮演:' + p.userName : '', p.gender, p.age].filter(function(x) { return x; }).join(' · ');
    div.innerHTML =
      '<div class="card-title">' + avHTML + '🎪 ' + escapeHtml(p.name) + '</div>' +
      '<div class="card-desc">' + escapeHtml(info) + '</div>' +
      '<div class="card-actions">' +
        '<button class="btn btn-secondary" data-action="edit-persona" data-persona-id="' + p.id + '">✏️</button>' +
        '<button class="btn btn-secondary" data-action="export-persona" data-persona-id="' + p.id + '">📤</button>' +
      '</div>';

    div.querySelectorAll('button').forEach(function(btn) {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        if (this.dataset.action === 'edit-persona') openPersonaEditor(this.dataset.personaId);
        else if (this.dataset.action === 'export-persona') {
          var pe = A.personas.find(function(x) { return x.id === btn.dataset.personaId; });
          if (pe) downloadFile(JSON.stringify(pe, null, 2), 'persona_' + pe.name + '.json');
        }
      });
    });

    grid.appendChild(div);
  });
}

function importPersonaJSON() {
  openFileDialog('.json', function(data) {
    var items = Array.isArray(data) ? data : [data];
    items.forEach(function(p) { p.id = generateId(); A.personas.push(p); });
    saveState();
    renderPersonaGrid();
    updatePersonaSelect();
    showToast('✅ 导入 ' + items.length + ' 个面具');
  });
}

function exportAllPersonas() {
  if (!A.personas.length) { showToast('❌ 没有面具'); return; }
  downloadFile(JSON.stringify(A.personas, null, 2), 'all_personas.json');
}
