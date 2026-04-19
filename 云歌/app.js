/* ============================================
   app.js - 应用初始化入口
   
   这是最后加载的文件，负责启动整个应用
   ============================================ */

async function initApp() {
  // 1. 检查开场动画
  checkSplashScreen();

  // 2. 从数据库加载数据
  await loadFromDatabase();

  // 3. 加载插件
  PluginManager.load();
  PluginManager.initAll();

  // 4. 应用主题
  applyTheme();
  applyAppearance();

  // 5. 恢复UI状态
  restoreUIState();

  // 6. 确保至少有一个对话
  if (!A.chats.length) createChat();

  // 7. 渲染所有模块
  renderAllModules();
  
    // 7.5 渲染音乐库
  renderMusicLibrary();

  // 8. 绑定所有事件
  bindAllEvents();

  // 9. 更新撤销/重做按钮
  UndoManager.updateButtons();

  // 10. 自动备份提醒
  checkBackupReminder();
  setInterval(checkBackupReminder, 30 * 60 * 1000);

  console.log('⛰️ 云歌 v2.0 已启动');
}

// 页面加载完成后启动
document.addEventListener('DOMContentLoaded', function() {
  initApp();
});
