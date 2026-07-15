/* ================================================================
   R&D AI Workspace — app.js
   1. watsonx Orchestrate wxoLoader bootstrap  (floating bubble)
   2. Inline Research AI Agent chat panel      (open/close/send)
   3. Quick-launch pill dispatch
   4. Activity log
   5. Toast notifications
================================================================ */

/* ── 1. Orchestrate configuration ───────────────────────────────
   Credentials: au-syd, Research AI Agent
   rootElementID "root" → floating bubble mounts in <div id="root">
─────────────────────────────────────────────────────────────── */
window.wxOConfiguration = {
  orchestrationID:    "b18c053d9c1a42929f92a1001556996c_190a12b7-29f8-409f-8803-e31462114749",
  hostURL:            "https://au-syd.watson-orchestrate.cloud.ibm.com",
  rootElementID:      "root",
  deploymentPlatform: "ibmcloud",
  crn:                "crn:v1:bluemix:public:watsonx-orchestrate:au-syd:a/b18c053d9c1a42929f92a1001556996c:190a12b7-29f8-409f-8803-e31462114749::",
  chatOptions: {
    agentId:            "5f0b6dd7-a2dd-4752-8133-4bd54a2162ad",
    agentEnvironmentId: "1673a7a0-9e2b-406f-b1ca-582594f4ba2e"
  }
};

/* ── 2. wxoLoader bootstrap ──────────────────────────────────────
   Dynamically injects wxoLoader.js from the Orchestrate CDN.
   Mirrors the exact pattern from the provided integration script.
─────────────────────────────────────────────────────────────── */
var wxoReady   = false;   // true once wxoLoader.init() completes
var wxoPending = null;    // prompt queued before SDK was ready

setTimeout(function () {
  var script = document.createElement('script');
  script.src = window.wxOConfiguration.hostURL + '/wxochat/wxoLoader.js?embed=true';

  script.addEventListener('load', function () {
    wxoLoader.init();
    wxoReady = true;
    /* Flush any prompt that was queued before load */
    if (wxoPending) {
      _wxoSend(wxoPending);
      wxoPending = null;
    }
  });

  script.addEventListener('error', function () {
    console.warn('[wxo] wxoLoader.js failed to load — check hostURL / network.');
  });

  document.head.appendChild(script);
}, 0);

/* ── 3. Core send helper ─────────────────────────────────────────
   Tries wxoLoader.sendMessage() first (injects prompt into chat).
   Falls back to wxoLoader.open() if sendMessage is unavailable.
─────────────────────────────────────────────────────────────── */
function _wxoSend(text) {
  try {
    if (typeof wxoLoader !== 'undefined') {
      if (typeof wxoLoader.sendMessage === 'function') {
        wxoLoader.sendMessage(text);
        return true;
      }
      if (typeof wxoLoader.open === 'function') {
        wxoLoader.open();   /* at minimum open the panel */
      }
    }
  } catch (e) {
    console.error('[wxo] send error:', e);
  }
  return false;
}

/* ================================================================
   INLINE RESEARCH AI AGENT CHAT PANEL
   A compact chat UI embedded directly inside the agent card.
   User messages are forwarded to wxoLoader; the Orchestrate
   widget (bottom-right bubble) shows the agent's full reply.
================================================================ */

var chatPanel    = document.getElementById('research-chat-panel');
var chatMessages = document.getElementById('chat-messages');
var chatInput    = document.getElementById('chat-input');
var chatSendBtn  = document.getElementById('chat-send-btn');
var openBtn      = document.getElementById('open-research-chat');
var closeBtn     = document.getElementById('chat-panel-close');

var chatOpen      = false;
var waitingReply  = false;

/* ── Open chat panel ─────────────────────────────────────────── */
function openChatPanel() {
  chatPanel.classList.add('open');
  chatOpen = true;
  openBtn.innerHTML =
    '<svg width="14" height="14" fill="none" viewBox="0 0 14 14">' +
    '<path d="M3 3l8 8M11 3l-8 8" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>' +
    '</svg> Close Chat';
  openBtn.style.background = '#4b5563';

  /* Show greeting only on first open */
  if (chatMessages && chatMessages.children.length === 0) {
    _appendAgent(
      "👋 Hi! I'm your Research AI Agent on watsonx Orchestrate. " +
      "I can search academic repositories, extract paper data, and manage citations. " +
      "What would you like to explore today?"
    );
  }
  if (chatInput) chatInput.focus();
}

/* ── Close chat panel ────────────────────────────────────────── */
function closeChatPanel() {
  chatPanel.classList.remove('open');
  chatOpen = false;
  openBtn.innerHTML =
    '<svg width="14" height="14" fill="none" viewBox="0 0 14 14">' +
    '<path d="M1 1h12v9H8l-3 3v-3H1z" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>' +
    '</svg> Open Research Agent Chat';
  openBtn.style.background = '#2563eb';
}

if (openBtn)  openBtn.addEventListener('click',  function () { chatOpen ? closeChatPanel() : openChatPanel(); });
if (closeBtn) closeBtn.addEventListener('click', closeChatPanel);

/* ── Bubble builders ─────────────────────────────────────────── */
function _appendUser(text) {
  var b = document.createElement('div');
  b.className = 'chat-bubble user';
  b.textContent = text;
  chatMessages.appendChild(b);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function _appendAgent(text, typing) {
  var b = document.createElement('div');
  b.className = 'chat-bubble agent' + (typing ? ' typing' : '');
  b.textContent = text;
  chatMessages.appendChild(b);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return b;
}

/* ── Send a message ──────────────────────────────────────────── */
function sendMessage(text) {
  text = (text || (chatInput && chatInput.value) || '').trim();
  if (!text || waitingReply) return;

  if (chatInput)   chatInput.value = '';
  _appendUser(text);

  /* Disable input while waiting */
  if (chatInput)   chatInput.disabled   = true;
  if (chatSendBtn) chatSendBtn.disabled = true;
  waitingReply = true;

  /* Typing indicator */
  var indicator = _appendAgent('Research AI Agent is thinking…', true);

  /* Forward to Orchestrate */
  var dispatched = false;
  if (wxoReady) {
    dispatched = _wxoSend(text);
  } else {
    wxoPending = text;
  }

  /*
   * wxoLoader embed does not expose an async reply callback —
   * the full agent response surfaces in the Orchestrate floating
   * bubble (bottom-right). We acknowledge this clearly.
   */
  setTimeout(function () {
    if (indicator && indicator.parentNode) indicator.parentNode.removeChild(indicator);

    if (dispatched) {
      _appendAgent(
        "✅ Sent to Research AI Agent via watsonx Orchestrate. " +
        "See the full response in the chat bubble at the bottom-right corner of your screen."
      );
      logActivity('Research query dispatched');
    } else {
      _appendAgent(
        "⏳ Connecting to watsonx Orchestrate… Your prompt has been queued and will dispatch automatically once the connection is ready."
      );
    }

    if (chatInput)   { chatInput.disabled   = false; chatInput.focus(); }
    if (chatSendBtn)   chatSendBtn.disabled = false;
    waitingReply = false;
  }, 1100);
}

/* ── Chat send button & Enter key ────────────────────────────── */
if (chatSendBtn) {
  chatSendBtn.addEventListener('click', function () { sendMessage(); });
}
if (chatInput) {
  chatInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });
}

/* ================================================================
   QUICK-LAUNCH PILLS
   Clicking a pill: opens the inline panel, pre-fills the prompt,
   sends it, and also dispatches it to the wxoLoader bubble.
================================================================ */
document.querySelectorAll('.launch-pill').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var query = btn.getAttribute('data-query');
    if (!query) return;

    if (!chatOpen) openChatPanel();

    if (chatInput) chatInput.value = '';
    sendMessage(query);
  });
});

/* ================================================================
   ACTIVITY LOG
================================================================ */
function logActivity(label) {
  var log = document.getElementById('activity-log');
  if (!log) return;
  var item = document.createElement('li');
  item.className = 'activity-item new';
  item.innerHTML =
    '<span class="activity-text">▶ ' + label + '</span>' +
    '<span class="activity-time">just now</span>';
  log.insertBefore(item, log.firstChild);
}

/* ================================================================
   TOAST
================================================================ */
var _toastTimer;
function showToast(msg) {
  var t = document.getElementById('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(function () { t.classList.remove('show'); }, 3500);
}
