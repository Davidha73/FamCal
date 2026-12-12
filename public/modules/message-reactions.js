// JustUs - Press-and-Hold Message Emoji Reactions Module
(function () {
  'use strict';

  const EMOJIS = ['❤️', '👍', '😂', '😮', '😢', '🙏'];
  const LONG_PRESS_MS = 380;

  let pickerBackdrop = null;
  let pickerPill = null;
  let longPressTimer = null;
  let touchMoved = false;

  function getActiveUser() {
    return localStorage.getItem('famcal-user-profile') || 'Dad';
  }

  async function getDb() {
    if (typeof window.FamCalGetFirebase === 'function') {
      const fb = await window.FamCalGetFirebase();
      return fb.db;
    }
    if (typeof firebase !== 'undefined' && firebase.firestore) {
      return firebase.firestore();
    }
    return null;
  }

  function renderReactionsHtml(msg) {
    const reactions = msg && msg.reactions;
    if (!reactions || typeof reactions !== 'object') return '';
    const me = getActiveUser();
    const entries = Object.entries(reactions).filter(([, users]) => Array.isArray(users) && users.length > 0);
    if (entries.length === 0) return '';

    const pills = entries.map(([emoji, users]) => {
      const isMine = users.includes(me);
      const safeId = String(msg.id || '').replace(/"/g, '&quot;');
      return `<button type="button" class="chat-reaction-pill ${isMine ? 'is-mine' : ''}" data-reaction-msg-id="${safeId}" data-reaction-emoji="${emoji}" aria-label="${emoji} ${users.length}">` +
        `<span>${emoji}</span><span>${users.length}</span></button>`;
    });

    return `<div class="chat-reactions-row">${pills.join('')}</div>`;
  }

  async function toggleReaction(msgId, emoji) {
    if (!msgId || !emoji) return;
    try {
      const db = await getDb();
      if (!db) return;
      const me = getActiveUser();
      const ref = db.collection('family_messages').doc(msgId);
      const snap = await ref.get();
      if (!snap.exists) return;

      const data = snap.data() || {};
      const reactions = (data.reactions && typeof data.reactions === 'object') ? { ...data.reactions } : {};
      const currentUsers = Array.isArray(reactions[emoji]) ? [...reactions[emoji]] : [];
      const idx = currentUsers.indexOf(me);
      const isAdding = idx < 0;

      if (isAdding) {
        currentUsers.push(me);
      } else {
        currentUsers.splice(idx, 1);
      }

      if (currentUsers.length > 0) {
        reactions[emoji] = currentUsers;
      } else {
        delete reactions[emoji];
      }

      await ref.update({ reactions });

      // Notify the message author when someone else adds a reaction
      const author = (data.author || '').trim();
      if (isAdding && author && author.toLowerCase() !== me.toLowerCase()) {
        const senderToken = localStorage.getItem('famcal_fcm_token') || null;
        const snippet = data.text ? `"${data.text.slice(0, 60)}"` : 'your photo';
        fetch('/api/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: `${me} reacted ${emoji}`,
            body: `To ${snippet}`,
            sender: me,
            senderToken,
            mentions: [author],
            url: '/?tab=messages',
            tab: 'messages'
          })
        }).catch((err) => console.warn('Reaction notification error:', err));
      }
    } catch (err) {
      console.warn('Failed to toggle reaction:', err);
    }
  }

  function closePicker() {
    if (pickerBackdrop) pickerBackdrop.classList.add('hidden');
    if (pickerPill) {
      pickerPill.remove();
      pickerPill = null;
    }
  }

  function openPicker(msgId, anchorEl) {
    if (!msgId || !anchorEl) return;
    closePicker();

    if (!pickerBackdrop) {
      pickerBackdrop = document.createElement('div');
      pickerBackdrop.className = 'reaction-picker-backdrop hidden';
      pickerBackdrop.addEventListener('click', closePicker);
      document.body.appendChild(pickerBackdrop);
    }

    pickerPill = document.createElement('div');
    pickerPill.className = 'reaction-picker-pill';
    pickerPill.innerHTML = EMOJIS.map((emoji) =>
      `<button type="button" class="reaction-emoji-btn" data-pick-emoji="${emoji}" aria-label="React ${emoji}">${emoji}</button>`
    ).join('');

    pickerPill.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-emoji]');
      if (!btn) return;
      const emoji = btn.dataset.pickEmoji;
      closePicker();
      toggleReaction(msgId, emoji);
    });

    pickerBackdrop.classList.remove('hidden');
    document.body.appendChild(pickerPill);

    const rect = anchorEl.getBoundingClientRect();
    const pillWidth = pickerPill.offsetWidth || 260;
    const pillHeight = pickerPill.offsetHeight || 50;

    let left = rect.left + rect.width / 2 - pillWidth / 2;
    left = Math.max(12, Math.min(left, window.innerWidth - pillWidth - 12));
    let top = rect.top - pillHeight - 8;
    if (top < 16) top = rect.bottom + 8;

    pickerPill.style.left = `${left}px`;
    pickerPill.style.top = `${top}px`;
  }

  function init() {
    const feed = document.getElementById('messages-feed');
    if (!feed) return;

    feed.addEventListener('click', (e) => {
      const pill = e.target.closest('.chat-reaction-pill');
      if (!pill) return;
      e.preventDefault();
      e.stopPropagation();
      toggleReaction(pill.dataset.reactionMsgId, pill.dataset.reactionEmoji);
    });

    feed.addEventListener('contextmenu', (e) => {
      const row = e.target.closest('.chat-message-row');
      if (!row || !row.dataset.messageId) return;
      e.preventDefault();
      const bubble = row.querySelector('.chat-bubble') || row;
      openPicker(row.dataset.messageId, bubble);
    });

    feed.addEventListener('touchstart', (e) => {
      const row = e.target.closest('.chat-message-row');
      if (!row || !row.dataset.messageId) return;
      if (e.target.closest('button, a, img')) return;
      touchMoved = false;
      const msgId = row.dataset.messageId;
      const bubble = row.querySelector('.chat-bubble') || row;
      longPressTimer = setTimeout(() => {
        if (!touchMoved) {
          if (navigator.vibrate) {
            try { navigator.vibrate(15); } catch (_) {}
          }
          openPicker(msgId, bubble);
        }
      }, LONG_PRESS_MS);
    }, { passive: true });

    feed.addEventListener('touchmove', () => {
      touchMoved = true;
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    }, { passive: true });

    feed.addEventListener('touchend', () => {
      if (longPressTimer) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    }, { passive: true });
  }

  window.FamCalReactions = {
    renderReactionsHtml,
    toggleReaction,
    openPicker,
    closePicker
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
