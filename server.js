const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

// 加载 .env 配置（不依赖 dotenv）
try {
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf-8');
    envContent.split('\n').forEach(line => {
      line = line.trim();
      if (!line || line.startsWith('#')) return;
      const idx = line.indexOf('=');
      if (idx > 0) {
        const key = line.substring(0, idx).trim();
        const val = line.substring(idx + 1).trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]) process.env[key] = val;
      }
    });
  }
} catch (e) { /* 忽略 */ }

const PORT = 3456;
const STATIC_DIR = path.join(__dirname);

const OPENAI_KEY = process.env.OPENAI_API_KEY || '';
const OPENAI_BASE_URL = process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

// ===== 文章数据加载 =====
let articlesCache = null;
function loadArticles() {
  if (articlesCache) return articlesCache;
  try {
    const dataContent = fs.readFileSync(path.join(__dirname, 'data.js'), 'utf-8');
    // 从 data.js 中提取 ARTICLES 数组
    const sandbox = {};
    const wrapped = dataContent + '\nmodule.exports = { ARTICLES, CATEGORIES };';
    const m = { exports: {} };
    new Function('module', 'exports', wrapped)(m, m.exports);
    articlesCache = m.exports.ARTICLES || [];
    console.log(`📚 加载了 ${articlesCache.length} 篇文章`);
    return articlesCache;
  } catch (e) {
    console.error('⚠️ 加载 data.js 失败:', e.message);
    return [];
  }
}

// ===== 文本检索（复用前端 searchArticles 逻辑）=====
function searchArticlesServerWithScore(query, topN = 5) {
  const articles = loadArticles();
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return articles.map(a => {
    let score = 0;
    const title = a.title.toLowerCase();
    if (title.includes(q)) score += 10;
    (a.keywords || []).forEach(k => {
      if (k.toLowerCase().includes(q) || q.includes(k.toLowerCase())) score += 6;
    });
    if ((a.summary || '').toLowerCase().includes(q)) score += 3;
    [...q].forEach(ch => { if (ch.trim() && title.includes(ch)) score += 0.4; });
    return { article: a, score };
  }).filter(r => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topN);
}

function searchArticlesServer(query, topN = 5) {
  return searchArticlesServerWithScore(query, topN).map(r => r.article);
}

// ===== System Prompt（统一模式：大模型自行判断是否使用文档）=====
const SYSTEM_PROMPT = `你是 Style3D Assistant，部署在 Style3D Studio 帮助中心的智能助手。

你有两种回答模式，根据用户问题自行判断：

【知识库模式】当问题涉及 Style3D Studio 软件操作、3D服装设计、面料模拟、渲染、版片、缝纫、模特、导入导出等专业话题时：
- 优先参考下方提供的参考文档来回答
- 操作步骤用编号列出，简洁清晰
- 在回答中自然引用相关文档，格式：[[文档标题|文档ID]]
- 不编造不存在的 Style3D 功能
- 如果参考文档不够，可以结合你的通用知识补充

【通用对话模式】当问题与 Style3D 无关（闲聊、通用知识、编程、数学等）时：
- 直接用你的通用知识回答，不需要引用文档
- 友好自然地对话
- 不要生硬地把话题拉回 Style3D

通用规范：
- 默认中文回答，用户用英文则英文回答
- 简洁为主，先给结论再展开`;

const server = http.createServer((req, res) => {
  // CORS 头
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // ===== /api/chat（OpenAI 后端 + 智能检索）=====
  if (req.url === '/api/chat' && req.method === 'POST') {
    if (!OPENAI_KEY) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: '未配置 OPENAI_API_KEY，请在 .env 中设置' }));
      return;
    }

    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      let parsed;
      try { parsed = JSON.parse(body); } catch (e) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: '请求体 JSON 解析失败' }));
        return;
      }

      const userQuestion = parsed.question || '';
      const chatHistory = parsed.history || [];

      handleChat(userQuestion, chatHistory, res).catch(err => {
        console.error('handleChat error:', err.message);
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
    });
    return;
  }

  // ===== 旧 API 代理：/api/coze → https://api.coze.cn（保留兼容）=====
  if (req.url.startsWith('/api/coze')) {
    const targetPath = req.url.replace('/api/coze', '');
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      const options = {
        hostname: 'api.coze.cn',
        port: 443,
        path: targetPath,
        method: req.method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': req.headers['authorization'] || '',
        },
      };

      const proxyReq = https.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode, {
          'Content-Type': proxyRes.headers['content-type'] || 'text/event-stream',
          'Cache-Control': 'no-cache',
          'Connection': 'keep-alive',
          'Access-Control-Allow-Origin': '*',
        });
        proxyRes.pipe(res);
      });

      proxyReq.on('error', (err) => {
        res.writeHead(502);
        res.end(JSON.stringify({ error: err.message }));
      });

      if (body) proxyReq.write(body);
      proxyReq.end();
    });
    return;
  }

  // 静态文件服务
  let filePath = path.join(STATIC_DIR, req.url === '/' ? 'index.html' : req.url);
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
});

// ===== 智能检索：LLM 提取搜索关键词 =====
function callLLMSync(messages, maxTokens = 150) {
  return new Promise((resolve, reject) => {
    const url = new URL(OPENAI_BASE_URL + '/chat/completions');
    const postData = JSON.stringify({
      model: OPENAI_MODEL,
      messages,
      temperature: 0,
      max_tokens: maxTokens,
    });
    const reqOptions = {
      hostname: url.hostname,
      port: url.port || (url.protocol === 'https:' ? 443 : 80),
      path: url.pathname,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_KEY}`,
        'Content-Length': Buffer.byteLength(postData),
      },
      timeout: 8000,
    };
    const requester = url.protocol === 'https:' ? https : http;
    const r = requester.request(reqOptions, (resp) => {
      let body = '';
      resp.on('data', c => body += c);
      resp.on('end', () => {
        try {
          const j = JSON.parse(body);
          resolve(j.choices?.[0]?.message?.content || '');
        } catch (e) { reject(e); }
      });
    });
    r.on('error', reject);
    r.on('timeout', () => { r.destroy(); reject(new Error('timeout')); });
    r.write(postData);
    r.end();
  });
}

async function extractSearchKeywords(question) {
  try {
    const resp = await callLLMSync([
      { role: 'system', content: `你是一个搜索关键词提取器。用户会问 Style3D Studio（3D服装设计软件）帮助中心的问题。

你的任务：
1. 判断问题是否与 Style3D Studio 软件使用相关
2. 如果相关，提取 3-6 个搜索关键词（中英文都要），用于在帮助文档中检索
3. 如果不相关（闲聊/通用问题），返回空数组

重要：关键词要覆盖同义词和相关概念。比如用户问"怎么做衬衫"，关键词应包含：衬衫、shirt、制作、版片、缝纫、教程

只返回 JSON 数组，不要其他内容。示例：
用户："如何制作一件衬衫" → ["衬衫","shirt","制作方法","版片","缝纫","教程"]
用户："拉链怎么加" → ["拉链","zipper","辅料","素材","工具"]  
用户："今天天气怎么样" → []
用户："how to export file" → ["export","导出","文件","导入导出","渲染"]` },
      { role: 'user', content: question }
    ], 100);

    // 解析 JSON 数组
    const cleaned = resp.trim().replace(/```json\n?/g, '').replace(/```/g, '').trim();
    const keywords = JSON.parse(cleaned);
    if (Array.isArray(keywords)) {
      console.log(`  🔍 检索关键词: [${keywords.join(', ')}]`);
      return keywords;
    }
    return [];
  } catch (err) {
    console.warn('  ⚠️ 关键词提取失败，回退直接检索:', err.message);
    return null; // null 表示回退到直接检索
  }
}

// ===== 主聊天处理 =====
async function handleChat(userQuestion, chatHistory, res) {
  // 1. 智能检索
  let relevant = [];
  const searchKeywords = await extractSearchKeywords(userQuestion);

  if (searchKeywords && searchKeywords.length > 0) {
    // 多关键词检索，分数累加
    const scoreMap = new Map();
    for (const kw of searchKeywords) {
      const results = searchArticlesServerWithScore(kw, 8);
      for (const r of results) {
        const existing = scoreMap.get(r.article.id);
        if (existing) existing.score += r.score;
        else scoreMap.set(r.article.id, { article: r.article, score: r.score });
      }
    }
    // 也用原始问题检索
    const directResults = searchArticlesServerWithScore(userQuestion, 5);
    for (const r of directResults) {
      const existing = scoreMap.get(r.article.id);
      if (existing) existing.score += r.score;
      else scoreMap.set(r.article.id, { article: r.article, score: r.score });
    }

    relevant = [...scoreMap.values()]
      .filter(r => r.score >= 2)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map(r => r.article);
  } else if (searchKeywords === null) {
    // 回退：直接用原始问题检索
    relevant = searchArticlesServerWithScore(userQuestion, 5)
      .filter(r => r.score >= 3).map(r => r.article);
  }
  // searchKeywords === [] 空数组 → 不检索，通用对话

  console.log(`  📚 检索到 ${relevant.length} 篇相关文档`);

  // 2. 构造上下文
  const contextText = relevant.length > 0 ? relevant.map((a, i) =>
    `[文档${i + 1}] ID: ${a.id} | 标题: ${a.title}\n${(a.summary || '').slice(0, 300)}`
  ).join('\n\n') : '';

  const retrievalMeta = {
    count: relevant.length,
    docs: relevant.map(a => ({ id: a.id, title: a.title })),
    mode: relevant.length > 0 ? 'rag' : 'chat'
  };

  // 3. 组装 messages
  let systemContent = SYSTEM_PROMPT;
  if (contextText) {
    systemContent += '\n\n--- 参考文档（仅在问题相关时使用）---\n' + contextText;
  }

  const messages = [
    { role: 'system', content: systemContent },
    ...chatHistory.slice(-10),
    { role: 'user', content: userQuestion }
  ];

  // 4. 流式调 OpenAI
  const url = new URL(OPENAI_BASE_URL + '/chat/completions');
  const postData = JSON.stringify({
    model: OPENAI_MODEL,
    messages,
    stream: true,
    temperature: 0.3,
  });

  const reqOptions = {
    hostname: url.hostname,
    port: url.port || (url.protocol === 'https:' ? 443 : 80),
    path: url.pathname,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENAI_KEY}`,
      'Content-Length': Buffer.byteLength(postData),
    },
  };

  const requester = url.protocol === 'https:' ? https : http;

  return new Promise((resolve, reject) => {
    const proxyReq = requester.request(reqOptions, (proxyRes) => {
      if (proxyRes.statusCode !== 200) {
        let errBody = '';
        proxyRes.on('data', c => errBody += c);
        proxyRes.on('end', () => {
          res.writeHead(proxyRes.statusCode, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: `OpenAI API 错误 (${proxyRes.statusCode})`, detail: errBody }));
          resolve();
        });
        return;
      }

      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });
      res.write(`event: retrieval\ndata: ${JSON.stringify(retrievalMeta)}\n\n`);
      proxyRes.pipe(res);
      proxyRes.on('end', resolve);
    });

    proxyReq.on('error', (err) => {
      if (!res.headersSent) { res.writeHead(502); res.end(JSON.stringify({ error: err.message })); }
      resolve();
    });

    proxyReq.write(postData);
    proxyReq.end();
  });
}

server.listen(PORT, () => {
  console.log(`✅ Style3D Help Center running at http://localhost:${PORT}`);
  if (OPENAI_KEY) {
    console.log(`🤖 AI 后端已启用 (${OPENAI_MODEL} via ${OPENAI_BASE_URL})`);
  } else {
    console.log(`⚠️  未配置 OPENAI_API_KEY，AI 聊天将回退到 Coze`);
  }
});
