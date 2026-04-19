/* ============================================
   splash.js - 开场动画（水墨风）
   ============================================ */

var _guideStep = 0;

var GUIDE_STEPS = [
  { icon: '👋', title: '欢迎来到云歌', text: '这是一个沉浸式AI文字冒险引擎。\n你可以与AI角色对话、探索故事、\n体验不同的世界。' },
  { icon: '🔌', title: '配置 API', text: '首先需要配置AI接口。\n点击侧边栏「🔌 API设置」，\n填入你的API地址和密钥。' },
  { icon: '🎭', title: '创建角色', text: '在「🎭 角色卡」中创建AI角色，\n设定TA的性格、外貌、身份。\n也可以导入别人分享的角色卡。' },
  { icon: '💬', title: '开始对话', text: '一切准备就绪！\n在输入框中输入你想说的话，\n按发送键开始你的冒险旅程。' },
  { icon: '⛰️', title: '准备就绪', text: '云歌已为你敞开山门。\n\n愿你在这里写下属于自己的故事。' }
];

function createPetals() {
  var container = document.getElementById('petals');
  if (!container) return;
  for (var i = 0; i < 15; i++) {
    var petal = document.createElement('div');
    petal.className = 'petal';
    petal.style.left = Math.random() * 100 + '%';
    petal.style.top = '-10px';
    petal.style.animationDuration = (8 + Math.random() * 12) + 's';
    petal.style.animationDelay = (Math.random() * 10) + 's';
    petal.style.width = (5 + Math.random() * 6) + 'px';
    petal.style.height = (5 + Math.random() * 6) + 'px';
    petal.style.opacity = 0.2 + Math.random() * 0.3;
    container.appendChild(petal);
  }
}

function checkSplashScreen() {
  var shown = localStorage.getItem('yunge-splash-shown');
  if (shown) {
    document.getElementById('splash-screen').style.display = 'none';
    return;
  }
  document.getElementById('splash-screen').style.display = 'block';
  createPetals();

  // 绑定进入按钮
  document.getElementById('enter-btn').addEventListener('click', function(e) {
    e.stopPropagation();
    var scrollL = document.getElementById('scroll-left');
    var scrollR = document.getElementById('scroll-right');
    if (scrollL) scrollL.classList.add('roll');
    if (scrollR) scrollR.classList.add('roll');

    var splash = document.getElementById('splash-screen');
    setTimeout(function() {
      splash.style.opacity = '0';
      setTimeout(function() {
        splash.style.display = 'none';
        localStorage.setItem('yunge-splash-shown', '1');
        _guideStep = 0;
        document.getElementById('guide-overlay').classList.add('show');
        renderGuideStep();
      }, 1000);
    }, 300);
  });
}

function renderGuideStep() {
  var step = GUIDE_STEPS[_guideStep];
  var total = GUIDE_STEPS.length;

  var dotsEl = document.getElementById('guide-dots');
  dotsEl.innerHTML = '';
  for (var i = 0; i < total; i++) {
    dotsEl.innerHTML += '<div class="guide-dot ' + (i === _guideStep ? 'active' : '') + '"></div>';
  }

  var contentEl = document.getElementById('guide-content');
  contentEl.innerHTML =
    '<div class="guide-icon">' + step.icon + '</div>' +
    '<div class="guide-title">' + step.title + '</div>' +
    '<div class="guide-text">' + step.text.replace(/\n/g, '<br>') + '</div>';

  var actionsEl = document.getElementById('guide-actions');
  if (_guideStep === 0) {
    actionsEl.innerHTML = '<button class="guide-btn guide-btn-next" id="guide-next">开始引导</button>';
  } else if (_guideStep === total - 1) {
    actionsEl.innerHTML =
      '<button class="guide-btn guide-btn-prev" id="guide-prev">上一步</button>' +
      '<button class="guide-btn guide-btn-next" id="guide-finish">开始使用</button>';
  } else {
    actionsEl.innerHTML =
      '<button class="guide-btn guide-btn-prev" id="guide-prev">上一步</button>' +
      '<button class="guide-btn guide-btn-next" id="guide-next">下一步</button>';
  }

  // 绑定按钮
  var nextBtn = document.getElementById('guide-next');
  if (nextBtn) nextBtn.addEventListener('click', function() { if (_guideStep < total - 1) { _guideStep++; renderGuideStep(); } });
  var prevBtn = document.getElementById('guide-prev');
  if (prevBtn) prevBtn.addEventListener('click', function() { if (_guideStep > 0) { _guideStep--; renderGuideStep(); } });
  var finishBtn = document.getElementById('guide-finish');
  if (finishBtn) finishBtn.addEventListener('click', closeGuide);
}

function closeGuide() {
  var overlay = document.getElementById('guide-overlay');
  overlay.style.transition = 'opacity 0.5s ease';
  overlay.style.opacity = '0';
  setTimeout(function() {
    overlay.classList.remove('show');
    overlay.style.opacity = '';
    overlay.style.transition = '';
  }, 500);
}

// 跳过引导
document.getElementById('guide-skip').addEventListener('click', closeGuide);
