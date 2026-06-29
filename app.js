// Style3D Studio 帮助中心 · 交互逻辑
const app = document.getElementById("app");
const escapeHtml = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const findArticle = (id) => ARTICLES.find((a) => a.id === id);
const catName = (id) => (CATEGORIES.find((c) => c.id === id) || {}).name || "";

// 简易路由 + 浏览器历史记录
let navLock = false; // 防止 popstate 触发时重复 pushState

function navigate(view, param, skipHistory) {
  document.querySelectorAll(".nav-link").forEach((l) =>
    l.classList.toggle("active", l.dataset.view === view));
  window.scrollTo({ top: 0, behavior: "smooth" });

  // 写入浏览器历史（用户主动点击时）
  if (!skipHistory && !navLock) {
    const state = { view, param: param || null };
    history.pushState(state, '', `#${view}${param ? '/' + param : ''}`);
  }

  if (view === "home") renderHome();
  else if (view === "categories") renderCategories();
  else if (view === "category") renderCategories(param);
  else if (view === "guide") renderWizard();
  else if (view === "article") renderArticle(param);
  else if (view === "search") renderSearch(param);
  else if (view === "coming") renderComing(param);

  updateHistBtns();
}

// 浏览器前进/后退事件
window.addEventListener('popstate', (e) => {
  navLock = true;
  if (e.state && e.state.view) {
    navigate(e.state.view, e.state.param, true);
  } else {
    navigate('home', null, true);
  }
  navLock = false;
});

// 前进/后退按钮
const histBackBtn = document.getElementById('histBack');
const histFwdBtn = document.getElementById('histFwd');
histBackBtn.onclick = () => history.back();
histFwdBtn.onclick = () => history.forward();

function updateHistBtns() {
  // 浏览器没有 API 直接查历史长度方向，用 hash 变化间接判断
  // 简单处理：始终可用，让浏览器自己控制边界
  histBackBtn.disabled = false;
  histFwdBtn.disabled = false;
}

// 首页
function renderHome() {
  app.innerHTML = `
    <section class="hero">
      <h1>需要什么帮助，<span class="grad">问就好</span></h1>
      <p>搜索关键词、向 AI 提问，或按分类浏览 Style3D Studio 的功能文档</p>
      <div class="search-wrap">
        <div class="search-box">
          <span class="ico">🔍</span>
          <input id="homeSearch" placeholder="搜索功能、操作或问题，如「面料弹性」" autocomplete="off" />
          <button id="homeSearchBtn">搜索</button>
        </div>
        <div id="suggestBox"></div>
      </div>
      <div class="hot-tags"><span>热门：</span>${HOT_TAGS.map((t) => `<span class="hot-tag">${t}</span>`).join("")}</div>
    </section>
    <section class="channels">
      <div class="section-head center"><h2>选择你需要的帮助方式</h2><p>从以下任一入口开始，找到 Style3D Studio 的答案</p></div>
      <div class="channel-grid">${CHANNELS.map((c) =>
        `<div class="channel-card" data-action="${c.action}">
          ${c.tag ? `<span class="ch-tag">${c.tag}</span>` : ""}
          <div class="ch-ico">${c.icon}</div>
          <h3>${c.title}</h3><p>${c.desc}</p>
          <span class="ch-arrow">进入 →</span>
        </div>`).join("")}</div>
    </section>
    <section class="support">
      <div class="support-inner">
        <div class="support-text">
          <h2>还没找到答案？</h2>
          <p>自助文档没能解决你的问题时，可以通过以下方式联系我们的支持团队。</p>
        </div>
        <div class="support-actions">
          <div class="support-card"><span class="sc-ico">💬</span><div><strong>在线客服</strong><span>工作日 9:00–18:00</span></div></div>
          <div class="support-card"><span class="sc-ico">✉️</span><div><strong>提交工单</strong><span>邮件反馈，专人跟进</span></div></div>
          <div class="support-card"><span class="sc-ico">👥</span><div><strong>用户社区</strong><span>与设计师交流经验</span></div></div>
        </div>
      </div>
    </section>`;
  bindHome();
}

// 搜索引擎：标题/关键词/摘要加权打分
function searchArticles(q) {
  const query = q.trim().toLowerCase();
  if (!query) return [];
  return ARTICLES.map((a) => {
    let score = 0;
    const title = a.title.toLowerCase();
    if (title.includes(query)) score += 10;
    a.keywords.forEach((k) => { if (k.toLowerCase().includes(query) || query.includes(k.toLowerCase())) score += 6; });
    if (a.summary.toLowerCase().includes(query)) score += 3;
    // 单字符拆分模糊匹配
    [...query].forEach((ch) => { if (ch.trim() && title.includes(ch)) score += 0.4; });
    return { a, score };
  }).filter((r) => r.score > 0).sort((x, y) => y.score - x.score).map((r) => r.a);
}

function bindHome() {
  const input = document.getElementById("homeSearch");
  const box = document.getElementById("suggestBox");
  const go = () => { if (input.value.trim()) navigate("search", input.value.trim()); };
  document.getElementById("homeSearchBtn").onclick = go;
  let hlIdx = -1;
  input.oninput = () => {
    const res = searchArticles(input.value).slice(0, 5);
    hlIdx = -1;
    if (!res.length) { box.innerHTML = ""; return; }
    box.innerHTML = `<div class="search-suggest">${res.map((a) =>
      `<div class="s-item" data-id="${a.id}"><span>🔍</span><span>${a.title}</span><span class="s-cat">${catName(a.cat)}</span></div>`).join("")}</div>`;
    box.querySelectorAll(".s-item").forEach((el) => el.onclick = () => navigate("article", el.dataset.id));
  };
  input.onkeydown = (e) => {
    const items = box.querySelectorAll(".s-item");
    if (e.key === "Enter") { if (hlIdx >= 0 && items[hlIdx]) navigate("article", items[hlIdx].dataset.id); else go(); }
    else if (e.key === "ArrowDown") { hlIdx = Math.min(hlIdx + 1, items.length - 1); }
    else if (e.key === "ArrowUp") { hlIdx = Math.max(hlIdx - 1, 0); }
    items.forEach((el, i) => el.classList.toggle("hl", i === hlIdx));
  };
  document.querySelectorAll(".hot-tag").forEach((t) => t.onclick = () => navigate("search", t.textContent));
  document.querySelectorAll(".channel-card").forEach((c) => c.onclick = () => handleChannel(c.dataset.action));
}

// 频道分发：已实现的进入对应视图，未实现的给占位提示
function handleChannel(action) {
  if (action === "chat") return openChat();
  if (["categories", "guide"].includes(action)) return navigate(action);
  navigate("coming", action);
}

// 分类页
function renderCategories(catId) {
  if (!catId) {
    // 顶级分类列表
    app.innerHTML = `<div class="section-head" style="margin-top:40px"><h2>功能分类</h2>
      <p>按模块系统浏览 Style3D Studio 的功能与教程</p></div>
      <div class="cat-grid">${CATEGORIES.map((c) => {
        const count = ARTICLES.filter((a) => a.cat === c.id).length;
        return `<div class="cat-card" data-cat="${c.id}"><div class="c-top"><div class="c-ico">${c.icon}</div>
          <div><h3>${c.name}</h3><span class="c-count">${count} 篇文档</span></div></div></div>`;
      }).join("")}</div>`;
    app.querySelectorAll(".cat-card[data-cat]").forEach((el) => el.onclick = () => navigate("category", el.dataset.cat));
  } else {
    // 展示某个分类/子分类的层级内容
    renderCategoryTree(catId);
  }
}

function renderCategoryTree(nodeId) {
  // 找到当前节点的文章（如果有）
  const currentArticle = ARTICLES.find(a => a.id === nodeId);
  // 找到直接子节点
  const children = ARTICLES.filter(a => a.parentId === nodeId);
  
  // 面包屑导航
  const breadcrumb = buildBreadcrumb(nodeId);
  const bcHtml = breadcrumb.map((b, i) => {
    if (i === breadcrumb.length - 1) return `<span class="bc-current">${escapeHtml(b.title)}</span>`;
    return `<a class="bc-link" data-nav="${b.id}">${escapeHtml(b.title)}</a>`;
  }).join(' <span class="bc-sep">›</span> ');
  
  // 当前节点标题
  const title = currentArticle ? currentArticle.title : (CATEGORIES.find(c => c.id === nodeId) || {}).name || nodeId;
  const catInfo = CATEGORIES.find(c => c.id === nodeId);
  const icon = catInfo ? catInfo.icon : '📁';
  
  let contentHtml = '';
  
  if (children.length > 0) {
    // 有子节点：展示树状列表
    contentHtml = `<div class="tree-list">${children.map(child => {
      const grandchildren = ARTICLES.filter(a => a.parentId === child.id);
      const hasChildren = grandchildren.length > 0;
      const childIcon = hasChildren ? '📂' : '📄';
      const countBadge = hasChildren ? `<span class="tree-count">${grandchildren.length} 项</span>` : '';
      return `<div class="tree-item ${hasChildren ? 'has-children' : 'leaf'}" data-id="${child.id}">
        <span class="tree-icon">${childIcon}</span>
        <span class="tree-title">${escapeHtml(child.title)}</span>
        ${countBadge}
      </div>`;
    }).join("")}</div>`;
  }
  
  // 如果当前节点自身也有正文内容
  if (currentArticle && currentArticle.body && !currentArticle.body.includes('sub-pages')) {
    contentHtml += `<div class="tree-body">${currentArticle.body}</div>`;
  }
  
  if (!contentHtml) {
    contentHtml = `<p style="color:var(--muted);padding:20px;">该分类暂无内容</p>`;
  }
  
  app.innerHTML = `<div class="tree-page">
    <div class="tree-breadcrumb">${bcHtml}</div>
    <div class="tree-header"><span class="tree-header-icon">${icon}</span><h2>${escapeHtml(title)}</h2></div>
    ${contentHtml}
  </div>`;
  
  // 绑定事件
  app.querySelectorAll(".bc-link[data-nav]").forEach(el => {
    el.onclick = () => {
      const navId = el.dataset.nav;
      if (CATEGORIES.find(c => c.id === navId)) navigate("category", navId);
      else navigate("category", navId);
    };
  });
  
  app.querySelectorAll(".tree-item").forEach(el => {
    el.onclick = () => {
      const id = el.dataset.id;
      const hasKids = ARTICLES.some(a => a.parentId === id);
      if (hasKids) navigate("category", id);
      else navigate("article", id);
    };
  });
}

function buildBreadcrumb(nodeId) {
  const crumbs = [];
  let currentId = nodeId;
  let safety = 10;
  while (currentId && safety-- > 0) {
    const article = ARTICLES.find(a => a.id === currentId);
    const cat = CATEGORIES.find(c => c.id === currentId);
    const title = (article && article.title) || (cat && cat.name) || currentId;
    crumbs.unshift({ id: currentId, title });
    // 找父节点
    if (article && article.parentId) currentId = article.parentId;
    else if (article && article.cat && article.cat !== currentId) { crumbs.unshift({ id: article.cat, title: (CATEGORIES.find(c => c.id === article.cat) || {}).name || article.cat }); break; }
    else break;
  }
  return crumbs;
}

// 搜索结果页
function renderSearch(q) {
  const res = searchArticles(q);
  const hl = (txt) => {
    const i = txt.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return escapeHtml(txt);
    return escapeHtml(txt.slice(0, i)) + "<mark>" + escapeHtml(txt.slice(i, i + q.length)) + "</mark>" + escapeHtml(txt.slice(i + q.length));
  };
  app.innerHTML = `<div class="section-head" style="margin-top:40px"><h2>“${escapeHtml(q)}” 的搜索结果</h2>
    <p>共找到 ${res.length} 篇相关文档</p></div>
    ${res.length ? `<div class="result-list">${res.map((a) =>
      `<div class="result-item" data-id="${a.id}"><h3>${hl(a.title)}</h3><p>${escapeHtml(a.summary)}</p>
        <span class="r-cat">📁 ${catName(a.cat)}</span></div>`).join("")}</div>`
    : `<div class="empty">😕 没有找到相关文档<br/>试试其他关键词，或<a style="color:var(--brand);cursor:pointer" id="toChat">问问 AI 助手</a></div>`}`;
  app.querySelectorAll(".result-item").forEach((el) => el.onclick = () => navigate("article", el.dataset.id));
  const toChat = document.getElementById("toChat");
  if (toChat) toChat.onclick = () => { openChat(); sendToChat(q); };
}

// 频道占位页（视频/社区/开发者，原型阶段未接入真实内容）
function renderComing(action) {
  const ch = CHANNELS.find((c) => c.action === action) || { icon: "🚧", title: "敬请期待", desc: "" };
  app.innerHTML = `<div class="coming">
    <div class="coming-ico">${ch.icon}</div>
    <h2>${ch.title}</h2>
    <p>${ch.desc}</p>
    <div class="coming-badge">该频道正在建设中，敬请期待</div>
    <p class="coming-hint">在此之前，你可以先<a id="cmCat">浏览知识文档</a>，或向 <a id="cmChat">AI 助手</a>提问。</p>
  </div>`;
  document.getElementById("cmCat").onclick = () => navigate("categories");
  document.getElementById("cmChat").onclick = () => openChat();
}

// 文章页
function renderArticle(id) {
  const a = findArticle(id);
  if (!a) { renderHome(); return; }
  const related = ARTICLES.filter((x) => x.cat === a.cat && x.id !== a.id).slice(0, 3);
  app.innerHTML = `<div class="crumb"><a id="cHome">首页</a> / <a id="cCat">${catName(a.cat)}</a> / ${a.title}</div>
    <article class="article"><h1>${a.title}</h1>
      <div class="meta">📁 ${catName(a.cat)} · 阅读约 2 分钟</div>
      ${a.body}
      ${related.length ? `<h2>相关文档</h2><ul>${related.map((r) =>
        `<li><a style="color:var(--brand);cursor:pointer" data-id="${r.id}">${r.title}</a></li>`).join("")}</ul>` : ""}
    </article>`;
  document.getElementById("cHome").onclick = () => navigate("home");
  document.getElementById("cCat").onclick = () => navigate("categories");
  app.querySelectorAll("a[data-id]").forEach((el) => el.onclick = () => navigate("article", el.dataset.id));
}

// 向导（问题树）
let wizPath = ["root"];
function renderWizard() { wizPath = ["root"]; drawWizard(); }
function drawWizard() {
  const node = WIZARD[wizPath[wizPath.length - 1]];
  app.innerHTML = `<div class="wizard">
    <div class="w-step">第 ${wizPath.length} 步 · 引导式向导</div>
    <h2>${node.q}</h2>
    <div class="wiz-options">${node.options.map((o, i) =>
      `<div class="wiz-opt" data-i="${i}"><span class="o-ico">${o.icon}</span>
        <span class="o-text"><strong>${o.title}</strong><span>${o.desc}</span></span>
        <span class="o-arrow">→</span></div>`).join("")}</div>
    ${wizPath.length > 1 ? `<button class="wiz-back">← 返回上一步</button>` : ""}</div>`;
  app.querySelectorAll(".wiz-opt").forEach((el) => el.onclick = () => {
    const o = node.options[+el.dataset.i];
    if (o.next) { wizPath.push(o.next); drawWizard(); }
    else if (o.articles) showWizResult(o);
  });
  const back = app.querySelector(".wiz-back");
  if (back) back.onclick = () => { wizPath.pop(); drawWizard(); };
}
function showWizResult(o) {
  const arts = o.articles.map(findArticle).filter(Boolean);
  app.querySelector(".wizard").insertAdjacentHTML("beforeend",
    `<div class="wiz-result"><h3>✅ 为你找到以下文档：</h3>
      <div class="result-list">${arts.map((a) =>
        `<div class="result-item" data-id="${a.id}"><h3>${a.title}</h3><p>${a.summary}</p></div>`).join("")}</div></div>`);
  app.querySelectorAll(".wiz-result .result-item").forEach((el) =>
    el.onclick = () => navigate("article", el.dataset.id));
}

// ===== AI 智能问答（双后端：优先 OpenAI，回退 Coze）=====
const COZE_BOT_ID = "7647750877515825188";
const COZE_API_URL = "/api/coze/v3/chat";
const COZE_TOKEN = "pat_WF7De8lv7mE9tSG8W0kq10fV8GS9Ahi0Nimwf8X4uITep9AiceessxBEVQQNqIJG";

const OPENAI_CHAT_URL = "/api/chat";

const chatPanel = document.getElementById("chatPanel");
const chatBody = document.getElementById("chatBody");
const chatHeader = document.querySelector(".chat-header");
let chatStarted = false;
let chatSending = false;
let useOpenAI = true; // 默认尝试 OpenAI，失败后自动回退 Coze
// 多轮对话历史（OpenAI 模式）
let chatHistory = [];
// 会话ID（Coze 模式）
let cozeConversationId = null;

function openChat() {
  if (chatMinimized) {
    // 从最小化恢复：不重置位置，直接显示
    chatMinimized = false;
    chatPanel.hidden = false;
  } else {
    // 首次打开：复位到默认位置
    chatPanel.style.right = '28px';
    chatPanel.style.bottom = '100px';
    chatPanel.style.left = 'auto';
    chatPanel.style.top = 'auto';
    chatPanel.hidden = false;
  }
  if (!chatStarted) {
    chatStarted = true;
    addMsg("bot", `你好 👋 我是 Style3D Assistant。<br/>描述你遇到的问题，我会从帮助文档中为你找答案。
      <div class="quick-chips">${HOT_TAGS.slice(0, 4).map((t) => `<span class="quick-chip">${t}</span>`).join("")}</div>`);
    bindChips();
  }
}
function addMsg(role, html) {
  const div = document.createElement("div");
  div.className = "msg " + role;
  div.innerHTML = html;
  chatBody.appendChild(div);
  chatBody.scrollTop = chatBody.scrollHeight;
  return div;
}
function bindChips() {
  chatBody.querySelectorAll(".quick-chip").forEach((c) =>
    c.onclick = () => sendToChat(c.textContent));
}

// ===== 聊天窗口可拖动 =====
let chatPinned = false;

document.getElementById("chatClear").onclick = () => {
  chatBody.innerHTML = '';
  chatHistory = [];
  cozeConversationId = null;
  chatStarted = false;
  // 重新显示欢迎消息
  chatStarted = true;
  addMsg("bot", `你好 👋 我是 Style3D Assistant。<br/>描述你遇到的问题，我会从帮助文档中为你找答案。
    <div class="quick-chips">${HOT_TAGS.slice(0, 4).map((t) => `<span class="quick-chip">${t}</span>`).join("")}</div>`);
  bindChips();
};

document.getElementById("chatPin").onclick = () => {
  chatPinned = !chatPinned;
  chatPanel.classList.toggle("pinned", chatPinned);
};

// ===== 聊天窗口拖动 + 缩放统一处理 =====
(function makeDragAndResize() {
  const MIN_W = 300, MIN_H = 360;
  const EDGE = 8; // 边缘检测像素
  let mode = null; // 'drag' | 'resize'
  let dir = '';
  let startX, startY, startRect;

  // 检测 header 上鼠标位置 → 判断是 resize 还是 drag
  function detectHeaderEdge(e) {
    const rect = chatPanel.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const w = rect.width;
    let d = '';
    if (y < EDGE) d += 'n';
    if (x < EDGE) d += 'w';
    else if (x > w - EDGE) d += 'e';
    return d; // '' = 不在边缘 → drag；'n' / 'nw' / 'ne' → resize
  }

  // header 上的 mousemove → 动态切换光标
  chatHeader.addEventListener('mousemove', (e) => {
    if (mode) return;
    if (e.target.tagName === 'BUTTON' || e.target.closest('button')) {
      chatHeader.style.cursor = 'pointer';
      return;
    }
    const d = detectHeaderEdge(e);
    if (d === 'n') chatHeader.style.cursor = 'n-resize';
    else if (d === 'nw') chatHeader.style.cursor = 'nw-resize';
    else if (d === 'ne') chatHeader.style.cursor = 'ne-resize';
    else chatHeader.style.cursor = chatPinned ? 'default' : 'grab';
  });

  chatHeader.addEventListener('mouseleave', () => {
    if (!mode) chatHeader.style.cursor = chatPinned ? 'default' : 'grab';
  });

  // header mousedown → 分流
  chatHeader.addEventListener('mousedown', (e) => {
    if (e.target.tagName === 'BUTTON' || e.target.closest('button')) return;
    const d = detectHeaderEdge(e);
    startRect = chatPanel.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    chatPanel.style.transition = 'none';
    document.body.style.userSelect = 'none';
    // 统一切到 left/top 定位
    chatPanel.style.right = 'auto';
    chatPanel.style.bottom = 'auto';
    chatPanel.style.left = startRect.left + 'px';
    chatPanel.style.top = startRect.top + 'px';

    if (d) {
      mode = 'resize';
      dir = d;
    } else if (!chatPinned) {
      mode = 'drag';
    }
    e.preventDefault();
  });

  // 底部 + 左右的 resize handle
  chatPanel.querySelectorAll('.chat-resize-handle').forEach(h => {
    h.addEventListener('mousedown', (e) => {
      mode = 'resize';
      dir = h.dataset.dir;
      startX = e.clientX;
      startY = e.clientY;
      startRect = chatPanel.getBoundingClientRect();
      chatPanel.style.right = 'auto';
      chatPanel.style.bottom = 'auto';
      chatPanel.style.left = startRect.left + 'px';
      chatPanel.style.top = startRect.top + 'px';
      chatPanel.style.transition = 'none';
      document.body.style.userSelect = 'none';
      e.preventDefault();
      e.stopPropagation();
    });
  });

  document.addEventListener('mousemove', (e) => {
    if (!mode) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;

    if (mode === 'drag') {
      chatPanel.style.left = (startRect.left + dx) + 'px';
      chatPanel.style.top = (startRect.top + dy) + 'px';
      return;
    }

    // resize
    let newW = startRect.width, newH = startRect.height;
    let newLeft = startRect.left, newTop = startRect.top;

    if (dir.includes('e')) newW = Math.max(MIN_W, startRect.width + dx);
    if (dir.includes('w')) {
      newW = Math.max(MIN_W, startRect.width - dx);
      newLeft = startRect.left + (startRect.width - newW);
    }
    if (dir.includes('s')) newH = Math.max(MIN_H, startRect.height + dy);
    if (dir.includes('n')) {
      newH = Math.max(MIN_H, startRect.height - dy);
      newTop = startRect.top + (startRect.height - newH);
    }

    chatPanel.style.width = newW + 'px';
    chatPanel.style.height = newH + 'px';
    chatPanel.style.left = newLeft + 'px';
    chatPanel.style.top = newTop + 'px';
  });

  document.addEventListener('mouseup', () => {
    if (mode) {
      mode = null;
      dir = '';
      chatPanel.style.transition = '';
      document.body.style.userSelect = '';
    }
  });
})();

// 格式化 Bot 回复：Markdown → HTML + 文档引用 [[标题|ID]] + 文档链接匹配
function formatBotReply(text) {
  const lines = text.split("\n");
  let html = "";
  let inList = false;

  for (let line of lines) {
    let processed = escapeHtml(line);

    // 加粗 **text**
    processed = processed.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");

    // Markdown 链接 [text](url)
    processed = processed.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text, url) => {
      return `<a href="${url}" target="_blank" class="chat-link">${text}</a>`;
    });

    // 裸 URL（http/https 开头）
    processed = processed.replace(/(^|[^"=])(https?:\/\/[^\s<]+)/g, (_, pre, url) => {
      return `${pre}<a href="${url}" target="_blank" class="chat-link">${url}</a>`;
    });

    // 无序列表 - / • / ·
    if (/^\s*[-•·]\s+/.test(line)) {
      if (!inList) { html += '<ul class="chat-list">'; inList = true; }
      html += `<li>${processed.replace(/^\s*[-•·]\s+/, "")}</li>`;
      continue;
    }
    // 有序列表 1. 2. 3.
    if (/^\s*\d+[.)]\s+/.test(line)) {
      if (!inList) { html += '<ol class="chat-list">'; inList = true; }
      html += `<li>${processed.replace(/^\s*\d+[.)]\s+/, "")}</li>`;
      continue;
    }

    if (inList) {
      html += inList ? "</ul>" : "</ol>";
      inList = false;
    }

    if (!processed.trim()) {
      html += "<br/>";
      continue;
    }

    html += processed + "<br/>";
  }

  if (inList) html += "</ul>";

  // 解析文档引用 [[标题|ID]] → 可点击链接（跳转到 demo 内文章页）
  html = html.replace(/\[\[([^|]+)\|([^\]]+)\]\]/g, (_, title, id) => {
    const article = findArticle(id.trim());
    if (article) {
      return `<a class="doc-link" data-article-id="${id.trim()}" title="查看文档：${escapeHtml(title.trim())}">${title.trim()}</a>`;
    }
    return title.trim();
  });

  // 兜底：自动匹配本地文档
  const matchedArticles = findRelatedArticles(text);
  if (matchedArticles.length > 0) {
    html += '<div class="chat-refs"><b>📚 相关文档</b>';
    for (const a of matchedArticles) {
      html += `<a class="doc-link chat-ref-link" data-article-id="${a.id}">› ${a.title}</a>`;
    }
    html += "</div>";
  }

  return html;
}

// 从 AI 回答中匹配本地文档库里的文章
function findRelatedArticles(text) {
  const matched = [];
  const seen = new Set();
  for (const a of ARTICLES) {
    if (a.title.length >= 4 && text.includes(a.title) && !seen.has(a.id)) {
      matched.push(a);
      seen.add(a.id);
    }
    if (matched.length >= 3) break;
  }
  return matched;
}

// 点击聊天区域内的 doc-link → 跳转到 demo 内文章页
chatBody.addEventListener('click', (e) => {
  const link = e.target.closest('.doc-link');
  if (link) {
    e.preventDefault();
    const id = link.dataset.articleId;
    if (id && findArticle(id)) {
      chatMinimized = true;
      chatPanel.hidden = true;
      navigate('article', id);
    }
  }
});

// ===== 思考动画 =====
function createThinkingMsg() {
  const div = document.createElement("div");
  div.className = "msg bot";
  div.innerHTML = `<div class="thinking-block">
    <div class="thinking-header" onclick="this.querySelector('.thinking-arrow').classList.toggle('open');this.nextElementSibling.classList.toggle('open')">
      <span class="thinking-icon spinning"></span>
      <span class="thinking-label">思考中...</span>
      <span class="thinking-arrow">▶</span>
    </div>
    <div class="thinking-content"></div>
  </div>
  <div class="thinking-answer"></div>`;
  chatBody.appendChild(div);
  chatBody.scrollTop = chatBody.scrollHeight;
  return div;
}

function finishThinking(msgDiv) {
  const icon = msgDiv.querySelector('.thinking-icon');
  const label = msgDiv.querySelector('.thinking-label');
  if (icon) { icon.classList.remove('spinning'); icon.classList.add('done'); }
  if (label) label.textContent = '已完成思考';
}

// ===== 发送按钮 loading 状态 =====
const chatSendBtn = document.getElementById("chatSend");
const chatInputEl = document.getElementById("chatInput");
function setSending(on) {
  chatSendBtn.disabled = on;
  chatSendBtn.innerHTML = on ? '<span class="send-spinner"></span>' : '发送';
  chatInputEl.disabled = on;
}

// ===== 发送消息（自动选择后端）=====
async function sendToChat(text) {
  if (chatSending) return;
  chatSending = true;
  setSending(true);
  addMsg("user", escapeHtml(text));

  if (useOpenAI) {
    await sendToOpenAI(text);
  } else {
    await sendToCoze(text);
  }
  chatSending = false;
  setSending(false);
}

// ===== OpenAI 后端 =====
async function sendToOpenAI(text) {
  const msgDiv = createThinkingMsg();
  const thinkingContent = msgDiv.querySelector('.thinking-content');
  const answerDiv = msgDiv.querySelector('.thinking-answer');

  // 模拟思考过程（显示检索信息）
  thinkingContent.textContent = '正在检索知识库相关文档...';
  chatBody.scrollTop = chatBody.scrollHeight;

  try {
    const resp = await fetch(OPENAI_CHAT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: text, history: chatHistory })
    });

    // 如果后端未配置 key，自动回退 Coze
    if (resp.status === 500) {
      const err = await resp.json().catch(() => ({}));
      if (err.error && err.error.includes('OPENAI_API_KEY')) {
        console.warn('OpenAI 未配置，回退到 Coze');
        useOpenAI = false;
        msgDiv.remove();
        await sendToCoze(text);
        return;
      }
    }

    if (!resp.ok) {
      finishThinking(msgDiv);
      thinkingContent.textContent = '请求失败';
      answerDiv.innerHTML = `请求失败（${resp.status}），请稍后再试。`;
      return;
    }

    thinkingContent.textContent = '正在检索知识库相关文档...\n已找到相关文档，正在生成回答...';

    // 解析 OpenAI SSE 流（含自定义 retrieval 事件）
    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let fullAnswer = "";
    let buffer = "";
    let firstToken = true;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop();

      let currentEvent = null;
      for (const line of lines) {
        if (line.startsWith("event:")) {
          currentEvent = line.slice(6).trim();
          continue;
        }
        if (line.startsWith("data:")) {
          const dataStr = line.slice(5).trim();

          // 处理 retrieval 元数据事件
          if (currentEvent === 'retrieval') {
            try {
              const meta = JSON.parse(dataStr);
              if (meta.mode === 'rag' && meta.count > 0) {
                const docList = meta.docs.map(d => `  › ${d.title}`).join('\n');
                thinkingContent.textContent = `检索到 ${meta.count} 篇相关文档：\n${docList}\n\n正在基于文档生成回答...`;
              } else {
                thinkingContent.textContent = '未匹配到相关文档，切换为通用对话模式...';
              }
              chatBody.scrollTop = chatBody.scrollHeight;
            } catch (e) { /* ignore */ }
            currentEvent = null;
            continue;
          }
          currentEvent = null;

          if (dataStr === "[DONE]") continue;
          try {
            const data = JSON.parse(dataStr);
            const delta = data.choices && data.choices[0] && data.choices[0].delta;
            if (delta && delta.content) {
              if (firstToken) {
                finishThinking(msgDiv);
                firstToken = false;
              }
              fullAnswer += delta.content;
              answerDiv.innerHTML = formatBotReply(fullAnswer);
              chatBody.scrollTop = chatBody.scrollHeight;
            }
          } catch (e) { /* 忽略解析错误 */ }
        }
      }
    }

    if (!fullAnswer) {
      finishThinking(msgDiv);
      answerDiv.innerHTML = "抱歉，暂时无法获取回答，请稍后再试。";
    } else {
      chatHistory.push({ role: "user", content: text });
      chatHistory.push({ role: "assistant", content: fullAnswer });
      if (chatHistory.length > 20) chatHistory = chatHistory.slice(-20);
    }

  } catch (err) {
    finishThinking(msgDiv);
    thinkingContent.textContent = '请求出错';
    answerDiv.innerHTML = `网络错误：${escapeHtml(err.message)}<br/>请检查网络连接后重试。`;
  }
}

// ===== Coze 后端（回退用）=====
async function sendToCoze(text) {
  const msgDiv = createThinkingMsg();
  const thinkingContent = msgDiv.querySelector('.thinking-content');
  const answerDiv = msgDiv.querySelector('.thinking-answer');

  thinkingContent.textContent = '正在检索知识库相关文档...';

  try {
    const body = {
      bot_id: COZE_BOT_ID,
      user_id: "helpcenter_user_" + Math.random().toString(36).slice(2, 8),
      stream: true,
      auto_save_history: false,
      additional_messages: [
        { role: "user", content: text, content_type: "text" }
      ]
    };
    if (cozeConversationId) {
      body.conversation_id = cozeConversationId;
    }

    const resp = await fetch(COZE_API_URL, {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + COZE_TOKEN,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(body)
    });

    if (!resp.ok) {
      finishThinking(msgDiv);
      answerDiv.innerHTML = `请求失败（${resp.status}），请稍后再试。`;
      return;
    }

    thinkingContent.textContent = '正在检索知识库相关文档...\n已找到相关文档，正在生成回答...';

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let fullAnswer = "";
    let buffer = "";
    let firstToken = true;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop();

      for (const line of lines) {
        if (line.startsWith("data:")) {
          const dataStr = line.slice(5).trim();
          if (dataStr === '"[DONE]"') continue;
          try {
            const data = JSON.parse(dataStr);
            if (data.conversation_id && !cozeConversationId) {
              cozeConversationId = data.conversation_id;
            }
            if (data.role === "assistant" && data.type === "answer" && data.content) {
              if (firstToken) {
                finishThinking(msgDiv);
                firstToken = false;
              }
              fullAnswer = data.content;
              answerDiv.innerHTML = formatBotReply(fullAnswer);
              chatBody.scrollTop = chatBody.scrollHeight;
            }
          } catch (e) { /* 忽略解析错误 */ }
        }
      }
    }

    if (!fullAnswer) {
      finishThinking(msgDiv);
      answerDiv.innerHTML = "抱歉，暂时无法获取回答，请稍后再试。";
    }

  } catch (err) {
    finishThinking(msgDiv);
    thinkingContent.textContent = '请求出错';
    answerDiv.innerHTML = `网络错误：${escapeHtml(err.message)}<br/>请检查网络连接后重试。`;
  }
}

// 全局事件 — FAB 按钮可拖动 + 点击开关
(function makeFabDraggable() {
  const fab = document.getElementById("chatFab");
  let isDragging = false, hasMoved = false, startX, startY, startLeft, startTop;

  fab.addEventListener('mousedown', (e) => {
    isDragging = true;
    hasMoved = false;
    const rect = fab.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    startLeft = rect.left;
    startTop = rect.top;
    fab.style.transition = 'none';
    e.preventDefault();
  });

  document.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) hasMoved = true;
    fab.style.right = 'auto';
    fab.style.bottom = 'auto';
    fab.style.left = (startLeft + dx) + 'px';
    fab.style.top = (startTop + dy) + 'px';
  });

  // FAB 吸边：松手后自动吸附到最近的左/右边缘
  function snapFab() {
    const rect = fab.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const vw = window.innerWidth;
    const margin = 20;
    fab.style.transition = 'left 0.25s ease, right 0.25s ease, top 0.15s ease';
    // 垂直方向夹在可视区内
    const clampedTop = Math.max(margin, Math.min(rect.top, window.innerHeight - rect.height - margin));
    fab.style.top = clampedTop + 'px';
    if (centerX < vw / 2) {
      // 吸左
      fab.style.left = margin + 'px';
      fab.style.right = 'auto';
    } else {
      // 吸右
      fab.style.left = 'auto';
      fab.style.right = margin + 'px';
    }
    setTimeout(() => { fab.style.transition = ''; }, 300);
  }

  document.addEventListener('mouseup', () => {
    if (isDragging) {
      isDragging = false;
      fab.style.transition = '';
      if (!hasMoved) {
        // 没拖动 = 点击，开关聊天窗口
        if (chatPanel.hidden) {
          openChat();
        } else {
          chatMinimized = true;
          chatPanel.hidden = true;
        }
      } else {
        snapFab();
      }
    }
  });

  // 触摸支持（手机端）
  fab.addEventListener('touchstart', (e) => {
    isDragging = true;
    hasMoved = false;
    const touch = e.touches[0];
    const rect = fab.getBoundingClientRect();
    startX = touch.clientX;
    startY = touch.clientY;
    startLeft = rect.left;
    startTop = rect.top;
    fab.style.transition = 'none';
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!isDragging) return;
    const touch = e.touches[0];
    const dx = touch.clientX - startX, dy = touch.clientY - startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) hasMoved = true;
    fab.style.right = 'auto';
    fab.style.bottom = 'auto';
    fab.style.left = (startLeft + dx) + 'px';
    fab.style.top = (startTop + dy) + 'px';
  }, { passive: true });

  document.addEventListener('touchend', () => {
    if (isDragging) {
      isDragging = false;
      fab.style.transition = '';
      if (!hasMoved) {
        if (chatPanel.hidden) openChat();
        else { chatMinimized = true; chatPanel.hidden = true; }
      } else {
        snapFab();
      }
    }
  });
})();
// 最小化：隐藏窗口但保留对话，再次点 FAB 恢复原位
let chatMinimized = false;
document.getElementById("chatMinimize").onclick = () => {
  chatMinimized = true;
  chatPanel.hidden = true;
};
// 关闭：隐藏窗口（等同最小化，对话保留）
document.getElementById("chatClose").onclick = () => {
  chatMinimized = true;
  chatPanel.hidden = true;
};
function chatSend() {
  const inp = document.getElementById("chatInput");
  if (inp.value.trim()) { sendToChat(inp.value.trim()); inp.value = ""; }
}
document.getElementById("chatSend").onclick = chatSend;
document.getElementById("chatInput").onkeydown = (e) => { if (e.key === "Enter") chatSend(); };
document.getElementById("homeLink").onclick = (e) => { e.preventDefault(); navigate("home"); };
document.querySelectorAll(".nav-link[data-view]").forEach((l) =>
  l.onclick = (e) => { e.preventDefault(); navigate(l.dataset.view); });

// 主题切换
const themeBtn = document.getElementById("themeToggle");
themeBtn.onclick = () => {
  const dark = document.body.getAttribute("data-theme") === "dark";
  document.body.setAttribute("data-theme", dark ? "light" : "dark");
  themeBtn.textContent = dark ? "🌙" : "☀️";
};

// 启动：从 URL hash 恢复，或默认首页
(function initRoute() {
  const hash = location.hash.replace('#', '');
  if (hash) {
    const [view, ...rest] = hash.split('/');
    const param = rest.join('/') || null;
    history.replaceState({ view, param }, '', `#${hash}`);
    navigate(view, param, true);
  } else {
    history.replaceState({ view: 'home', param: null }, '', '#home');
    navigate("home", null, true);
  }
})();





