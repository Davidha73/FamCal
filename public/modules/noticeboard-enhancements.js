// JustUs - Noticeboard Enhancements Module
// Category filter dropdown, toggleable search bar, compact cards + fullscreen detail modal,
// checklist reset, and reminder-to-calendar action.
(function () {
  'use strict';

  const FILTER_KEY = 'famcal-noticeboard-filter';
  let activeFilter = localStorage.getItem(FILTER_KEY) || 'All';
  let searchQuery = '';
  let activeDetailId = null;

  function escapeHtml(str) {
    return (str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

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

  function getFilter() {
    return activeFilter;
  }

  function filterNotes(notes) {
    if (!Array.isArray(notes)) return [];
    const q = (searchQuery || '').trim().toLowerCase();

    return notes.filter((note) => {
      const isList = note.type === 'list';
      const category = note.category || (isList ? 'List' : 'Note');

      if (activeFilter !== 'All') {
        if (activeFilter === 'Pinned' && !note.pinned) return false;
        if (activeFilter === 'List' && !isList) return false;
        if (activeFilter === 'Christmas' && category !== 'Christmas') return false;
        if (activeFilter !== 'Pinned' && activeFilter !== 'List' && activeFilter !== 'Christmas' && (isList || category !== activeFilter)) return false;
      }

      if (q) {
        const text = (note.text || '').toLowerCase();
        const title = (note.title || '').toLowerCase();
        const author = (note.author || '').toLowerCase();
        const itemsText = Array.isArray(note.items) ? note.items.map((it) => (it.text || '').toLowerCase()).join(' ') : '';
        if (!text.includes(q) && !title.includes(q) && !author.includes(q) && !itemsText.includes(q)) {
          return false;
        }
      }

      return true;
    });
  }

  async function resetChecklist(listId) {
    if (!listId) return;
    try {
      const db = await getDb();
      if (!db) return;
      const ref = db.collection('noticeboard_notes').doc(listId);
      const snap = await ref.get();
      if (!snap.exists) return;
      const data = snap.data();
      if (!Array.isArray(data.items)) return;
      const resetItems = data.items.map((it) => ({ ...it, done: false }));
      await ref.update({ items: resetItems, completed: false });
    } catch (err) {
      console.warn('Failed to reset checklist:', err);
    }
  }

  function promoteToCalendar(noteText) {
    const clean = (noteText || '').trim();
    if (!clean) return;
    closeDetailModal();
    if (window.FamCalNav && typeof window.FamCalNav.switchTab === 'function') {
      window.FamCalNav.switchTab('calendar');
    } else {
      const calTab = document.getElementById('tab-nav-calendar');
      if (calTab) calTab.click();
    }
    setTimeout(() => {
      if (typeof window.FamCalOpenEventForm === 'function') {
        window.FamCalOpenEventForm({ summary: clean });
      }
    }, 120);
  }

  function closeDetailModal() {
    const backdrop = document.getElementById('notice-detail-backdrop');
    if (!backdrop) return;
    backdrop.classList.add('hidden');
    backdrop.setAttribute('aria-hidden', 'true');
    activeDetailId = null;
  }

  function renderDetailModal(noteId) {
    const backdrop = document.getElementById('notice-detail-backdrop');
    const dotEl = document.getElementById('notice-detail-dot');
    const authorEl = document.getElementById('notice-detail-author');
    const timeEl = document.getElementById('notice-detail-time');
    const bodyEl = document.getElementById('notice-detail-body');
    const actionsEl = document.getElementById('notice-detail-actions');
    if (!backdrop || !bodyEl || !actionsEl) return;

    const allNotes = typeof window.FamCalGetNotes === 'function' ? window.FamCalGetNotes() : [];
    const note = allNotes.find((n) => n.id === noteId);
    if (!note) {
      closeDetailModal();
      return;
    }

    activeDetailId = noteId;
    const currentProfile = getActiveUser();
    const authorKey = (note.author || 'other').toLowerCase();
    const isAuthor = authorKey === currentProfile.toLowerCase();
    const isList = note.type === 'list';
    const allowOthersEdit = typeof note.allowOthersEdit === 'boolean' ? note.allowOthersEdit : isList;
    const canEdit = isAuthor || allowOthersEdit;
    const category = note.category || (isList ? 'List' : 'Note');
    const isCompleted = Boolean(note.completed);
    const likes = Array.isArray(note.likes) ? note.likes : [];
    const likedByMe = likes.includes(currentProfile);

    if (dotEl) dotEl.className = `member-dot dot-${authorKey}`;
    if (authorEl) authorEl.textContent = note.author || 'Family Member';
    if (timeEl) {
      const dt = note.createdAt?.toDate ? note.createdAt.toDate() : (note.createdAt ? new Date(note.createdAt) : null);
      timeEl.textContent = dt ? dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    }

    // Body content
    const bodyParts = [];
    if (isList) {
      const items = Array.isArray(note.items) ? note.items : [];
      const isChristmasList = category === 'Christmas';
      const hideClaims = isChristmasList && isAuthor;
      const doneCount = items.filter((it) => it.done).length;
      const pillLabel = hideClaims
        ? `${items.length} item${items.length === 1 ? '' : 's'}`
        : `${doneCount}/${items.length} ${isChristmasList ? 'claimed' : 'done'}`;
      bodyParts.push(
        `<div class="notice-detail-title-row">` +
          `<h3 class="notice-detail-title">${escapeHtml(note.title || 'Checklist')}</h3>` +
          `<span class="list-progress-pill">${pillLabel}</span>` +
        `</div>`
      );
      bodyParts.push(
        '<ul class="list-items-checklist">' +
          items.map((it) => {
            if (hideClaims) {
              return `<li class="list-checklist-item">` +
                `<div class="list-checkbox-label">` +
                  `<span class="material-symbols-rounded" aria-hidden="true">card_giftcard</span>` +
                  `<span class="list-item-text">${escapeHtml(it.text)}</span>` +
                `</div>` +
              `</li>`;
            }
            return `<li class="list-checklist-item ${it.done ? 'is-done' : ''}">` +
              `<label class="list-checkbox-label">` +
                `<input type="checkbox" class="list-checkbox-input" data-detail-list-id="${escapeHtml(note.id)}" data-detail-item-id="${escapeHtml(it.id)}" ${it.done ? 'checked' : ''}>` +
                `<span class="list-checkbox-custom"></span>` +
                `<span class="list-item-text">${escapeHtml(it.text)}</span>` +
              `</label>` +
            `</li>`;
          }).join('') +
        '</ul>'
      );
    } else {
      if (note.imageUrl) {
        bodyParts.push(`<img src="${escapeHtml(note.imageUrl)}" alt="Attached photo" class="notice-detail-image">`);
      }
      bodyParts.push(`<p class="notice-detail-text">${escapeHtml(note.text || '')}</p>`);
      if (note.reminderTime) {
        bodyParts.push(`<div class="notice-reminder-badge"><span class="material-symbols-rounded">alarm</span><span>Remind: ${escapeHtml(note.reminderTime)}</span></div>`);
      }
      if (note.recipient) {
        bodyParts.push(`<div class="notice-love-badge"><span>For ${escapeHtml(note.recipient)}</span></div>`);
      }
    }
    bodyEl.innerHTML = bodyParts.join('');

    // Actions row (all controls live here)
    const actionBtns = [];
    if (isList) {
      const items = Array.isArray(note.items) ? note.items : [];
      const isChristmasList = category === 'Christmas';
      if (!(isChristmasList && isAuthor) && items.some((it) => it.done)) {
        actionBtns.push(
          `<button type="button" class="notice-detail-action-btn is-accent" data-detail-action="reset-list" data-id="${escapeHtml(note.id)}">` +
            `<span class="material-symbols-rounded">restart_alt</span><span>Reset</span></button>`
        );
      }
    } else if (category === 'Reminder') {
      actionBtns.push(
        `<button type="button" class="notice-detail-action-btn is-accent" data-detail-action="to-calendar" data-summary="${escapeHtml(note.text || '')}">` +
          `<span class="material-symbols-rounded">event</span><span>Add to Calendar</span></button>`
      );
    }

    actionBtns.push(
      `<button type="button" class="notice-detail-action-btn" data-detail-action="complete" data-id="${escapeHtml(note.id)}">` +
        `<span class="material-symbols-rounded">${isCompleted ? 'check_circle' : 'radio_button_unchecked'}</span>` +
        `<span>${isCompleted ? 'Completed' : 'Complete'}</span></button>`
    );

    actionBtns.push(
      `<button type="button" class="notice-detail-action-btn ${likedByMe ? 'is-liked' : ''}" data-detail-action="like" data-id="${escapeHtml(note.id)}">` +
        `<span class="material-symbols-rounded">${likedByMe ? 'favorite' : 'favorite_border'}</span>` +
        `<span>${likes.length > 0 ? likes.length : 'Like'}</span></button>`
    );

    if (canEdit) {
      actionBtns.push(
        `<button type="button" class="notice-detail-action-btn is-accent" data-detail-action="edit" data-id="${escapeHtml(note.id)}" data-is-list="${isList ? 'true' : 'false'}">` +
          `<span class="material-symbols-rounded">edit</span><span>Edit</span></button>`
      );
    }

    if (isAuthor) {
      actionBtns.push(
        `<button type="button" class="notice-detail-action-btn ${allowOthersEdit ? 'is-accent' : ''}" data-detail-action="toggle-shared-edit" data-id="${escapeHtml(note.id)}" data-current="${allowOthersEdit ? 'true' : 'false'}" title="Toggle whether others can edit">` +
          `<span class="material-symbols-rounded">${allowOthersEdit ? 'lock_open' : 'lock'}</span>` +
          `<span>${allowOthersEdit ? 'Shared' : 'Locked'}</span></button>`
      );
      actionBtns.push(
        `<button type="button" class="notice-detail-action-btn is-danger" data-detail-action="delete" data-id="${escapeHtml(note.id)}">` +
          `<span class="material-symbols-rounded">delete</span><span>Delete</span></button>`
      );
    }

    actionsEl.innerHTML = actionBtns.join('');
    backdrop.classList.remove('hidden');
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function triggerFeedAction(noteId, selector) {
    const card = document.querySelector(`#noticeboard-grid .notice-card[data-note-id="${noteId}"]`);
    const btn = card ? card.querySelector(selector) : null;
    if (btn) btn.click();
  }

  function init(onFilterChange) {
    const filterSelect = document.getElementById('noticeboard-filter-select');
    const searchToggleBtn = document.getElementById('noticeboard-search-toggle-btn');
    const searchBar = document.getElementById('noticeboard-search-bar');
    const searchInput = document.getElementById('noticeboard-search-input');
    const searchClear = document.getElementById('noticeboard-search-clear');
    const grid = document.getElementById('noticeboard-grid');
    const detailBackdrop = document.getElementById('notice-detail-backdrop');
    const detailCloseBtn = document.getElementById('notice-detail-close-btn');
    const detailActions = document.getElementById('notice-detail-actions');
    const detailBody = document.getElementById('notice-detail-body');

    if (filterSelect) {
      filterSelect.value = activeFilter;
      filterSelect.addEventListener('change', () => {
        activeFilter = filterSelect.value || 'All';
        try { localStorage.setItem(FILTER_KEY, activeFilter); } catch (_) {}
        if (typeof onFilterChange === 'function') onFilterChange();
      });
    }

    if (searchToggleBtn && searchBar && searchInput) {
      searchToggleBtn.addEventListener('click', () => {
        const isHidden = searchBar.classList.contains('hidden');
        searchBar.classList.toggle('hidden', !isHidden);
        if (isHidden) {
          setTimeout(() => searchInput.focus(), 50);
        } else {
          searchInput.value = '';
          searchQuery = '';
          if (searchClear) searchClear.classList.add('hidden');
          if (typeof onFilterChange === 'function') onFilterChange();
        }
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value || '';
        if (searchClear) searchClear.classList.toggle('hidden', searchQuery.length === 0);
        if (typeof onFilterChange === 'function') onFilterChange();
      });
    }

    if (searchClear && searchInput) {
      searchClear.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        searchClear.classList.add('hidden');
        if (typeof onFilterChange === 'function') onFilterChange();
        searchInput.focus();
      });
    }

    if (grid) {
      grid.addEventListener('click', (e) => {
        // Let interactive controls inside cards behave normally
        if (e.target.closest('button, input, label, a, img, .notice-linked-pill')) return;
        const card = e.target.closest('.notice-card');
        if (card && card.dataset.noteId) {
          renderDetailModal(card.dataset.noteId);
        }
      });
    }

    if (detailCloseBtn) detailCloseBtn.addEventListener('click', closeDetailModal);
    if (detailBackdrop) {
      detailBackdrop.addEventListener('click', (e) => {
        if (e.target === detailBackdrop) closeDetailModal();
      });
    }

    if (detailBody) {
      detailBody.addEventListener('change', async (e) => {
        const cb = e.target.closest('[data-detail-list-id]');
        if (!cb) return;
        const listId = cb.dataset.detailListId;
        const itemId = cb.dataset.detailItemId;
        try {
          const db = await getDb();
          if (!db) return;
          const ref = db.collection('noticeboard_notes').doc(listId);
          const snap = await ref.get();
          if (!snap.exists) return;
          const items = Array.isArray(snap.data().items) ? snap.data().items : [];
          const updated = items.map((it) => (it.id === itemId ? { ...it, done: cb.checked } : it));
          await ref.update({ items: updated });
          setTimeout(() => {
            if (activeDetailId === listId) renderDetailModal(listId);
          }, 180);
        } catch (err) {
          console.warn('Checklist toggle error:', err);
        }
      });
    }

    if (detailActions) {
      detailActions.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-detail-action]');
        if (!btn) return;
        const action = btn.dataset.detailAction;
        const id = btn.dataset.id;

        if (action === 'reset-list') {
          resetChecklist(id).then(() => {
            setTimeout(() => {
              if (activeDetailId === id) renderDetailModal(id);
            }, 180);
          });
        } else if (action === 'to-calendar') {
          promoteToCalendar(btn.dataset.summary || '');
        } else if (action === 'like') {
          triggerFeedAction(id, '[data-action="like"]');
          setTimeout(() => {
            if (activeDetailId === id) renderDetailModal(id);
          }, 180);
        } else if (action === 'complete') {
          triggerFeedAction(id, '[data-action="toggle-complete"]');
          setTimeout(() => {
            if (activeDetailId === id) renderDetailModal(id);
          }, 180);
        } else if (action === 'edit') {
          const isList = btn.dataset.isList === 'true';
          closeDetailModal();
          triggerFeedAction(id, isList ? '[data-action="edit-list"]' : '[data-action="edit-note"]');
        } else if (action === 'toggle-shared-edit') {
          const nextVal = btn.dataset.current !== 'true';
          getDb().then((db) => {
            if (!db) return;
            db.collection('noticeboard_notes').doc(id).update({ allowOthersEdit: nextVal }).then(() => {
              setTimeout(() => {
                if (activeDetailId === id) renderDetailModal(id);
              }, 180);
            });
          }).catch((err) => console.warn('Toggle shared edit error:', err));
        } else if (action === 'delete') {
          closeDetailModal();
          triggerFeedAction(id, '[data-action="delete"]');
        }
      });
    }
  }

  window.FamCalNoticeboardEnhancements = {
    init,
    getFilter,
    filterNotes,
    resetChecklist,
    promoteToCalendar,
    openDetail: renderDetailModal,
    closeDetail: closeDetailModal
  };
})();
