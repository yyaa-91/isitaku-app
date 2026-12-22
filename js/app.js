/* =========================================================
   石卓 (SEKITAKU) - メインUIコントローラー
   ========================================================= */
(function (global) {
  'use strict';

  var Store = global.SekitakuStore;
  var CalExport = global.SekitakuCalendarExport;

  var WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'];

  var uiState = {
    viewYear: new Date().getFullYear(),
    viewMonth: new Date().getMonth(), // 0-11
    selectedDate: null, // "YYYY-MM-DD"
    detailMode: 'selected' // 'selected' | 'upcoming'
  };

  /* ---------------------------------------------------------
     ユーティリティ
     --------------------------------------------------------- */
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function parseYMD(ymd) {
    var parts = String(ymd || '').split('-');
    if (parts.length !== 3) return new Date();
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  function formatJapaneseDate(ymd) {
    var d = parseYMD(ymd);
    var w = WEEKDAYS_JA[d.getDay()];
    return d.getFullYear() + '年' + (d.getMonth() + 1) + '月' + d.getDate() + '日 (' + w + ')';
  }

  function formatShortJapaneseDate(ymd) {
    var d = parseYMD(ymd);
    var w = WEEKDAYS_JA[d.getDay()];
    return (d.getMonth() + 1) + '/' + d.getDate() + '(' + w + ')';
  }

  function getTodayYMD() {
    return Store.formatDateYMD(new Date());
  }

  function showToast(message, type) {
    var container = document.getElementById('toast-container');
    if (!container) return;
    var el = document.createElement('div');
    el.className = 'toast' + (type ? ' toast-' + type : '');
    el.textContent = message;
    container.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 260);
    }, 3000);
  }

  function openModal(modalId) {
    var el = document.getElementById(modalId);
    if (!el) return;
    el.classList.remove('hidden');
  }

  function closeModal(modalId) {
    var el = document.getElementById(modalId);
    if (!el) return;
    el.classList.add('hidden');
  }

  function closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach(function (el) {
      el.classList.add('hidden');
    });
  }

  /* ---------------------------------------------------------
     初期選択日の決定（最も近い今後の練習日をデフォルト選択）
     --------------------------------------------------------- */
  function initDefaultSelectedDate() {
    var state = Store.loadState();
    var today = getTodayYMD();
    var sorted = Store.sortPractices(state.practices);
    var nextPractice = sorted.find(function (p) { return p.date >= today; });
    if (nextPractice) {
      uiState.selectedDate = nextPractice.date;
      var d = parseYMD(nextPractice.date);
      uiState.viewYear = d.getFullYear();
      uiState.viewMonth = d.getMonth();
    } else {
      uiState.selectedDate = today;
    }
  }

  /* ---------------------------------------------------------
     ロール（ホスト / メンバー）UI更新
     --------------------------------------------------------- */
  function renderRoleUI() {
    var host = Store.isHost();
    var badge = document.getElementById('role-badge');
    var badgeText = document.getElementById('role-badge-text');
    var btnAuth = document.getElementById('btn-host-auth');
    var btnSettings = document.getElementById('btn-host-settings');
    var hostBanner = document.getElementById('host-banner');

    if (host) {
      badge.classList.remove('role-member');
      badge.classList.add('role-host');
      badgeText.textContent = 'ホスト編集モード';
      btnAuth.innerHTML =
        '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>' +
        '<span>ログアウト</span>';
      btnSettings.classList.remove('hidden');
      hostBanner.classList.remove('hidden');
    } else {
      badge.classList.remove('role-host');
      badge.classList.add('role-member');
      badgeText.textContent = 'メンバー閲覧モード';
      btnAuth.innerHTML =
        '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>' +
        '<span>ホストログイン</span>';
      btnSettings.classList.add('hidden');
      hostBanner.classList.add('hidden');
    }

    document.querySelectorAll('.host-only').forEach(function (el) {
      el.classList.toggle('hidden', !host);
    });
  }

  /* ---------------------------------------------------------
     次回練習ハイライトストリップ描画
     --------------------------------------------------------- */
  function renderNextPracticeStrip(state) {
    var container = document.getElementById('next-practice-card');
    var today = getTodayYMD();
    var upcoming = Store.sortPractices(state.practices).filter(function (p) { return p.date >= today; });

    if (upcoming.length === 0) {
      container.innerHTML =
        '<div class="next-practice-left">' +
          '<span class="next-label">🏓 次回練習</span>' +
          '<span class="next-meta">現在予定されている今後の練習はありません。ホストの更新をお待ちください。</span>' +
        '</div>';
      return;
    }

    var next = upcoming[0];
    var yesCount = (next.rsvps || []).filter(function (r) { return r.status === 'attending'; }).length;
    var coachBadge = next.hasCoach
      ? '<span class="badge badge-coach-yes">🎓 コーチあり</span>'
      : '<span class="badge badge-coach-no">🏓 コーチなし</span>';
    var gcalUrl = CalExport.buildGoogleCalendarUrl(next);

    container.innerHTML =
      '<div class="next-practice-left">' +
        '<span class="next-label">🏓 次回の練習</span>' +
        '<div class="next-info">' +
          '<span class="next-date">' + escapeHtml(formatJapaneseDate(next.date)) + ' ' + escapeHtml(next.startTime) + '〜' + escapeHtml(next.endTime) + '</span>' +
          '<span class="next-meta">📍 ' + escapeHtml(next.location) + '</span>' +
          coachBadge +
          '<span class="count-pill count-yes">参加 ' + yesCount + '名</span>' +
        '</div>' +
      '</div>' +
      '<div class="next-practice-actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-action="focus-practice" data-date="' + escapeHtml(next.date) + '">出欠を申請する</button>' +
        '<a class="btn btn-gcal btn-sm" href="' + escapeHtml(gcalUrl) + '" target="_blank" rel="noopener noreferrer">Googleカレンダーへ</a>' +
      '</div>';
  }

  /* ---------------------------------------------------------
     月間カレンダー描画
     --------------------------------------------------------- */
  function renderCalendar(state) {
    var label = document.getElementById('calendar-month-label');
    var grid = document.getElementById('calendar-grid');
    label.textContent = uiState.viewYear + '年 ' + (uiState.viewMonth + 1) + '月';

    // 日付ごとに練習をマップ化
    var practicesByDate = {};
    Store.sortPractices(state.practices).forEach(function (p) {
      if (!practicesByDate[p.date]) practicesByDate[p.date] = [];
      practicesByDate[p.date].push(p);
    });

    var firstDay = new Date(uiState.viewYear, uiState.viewMonth, 1);
    var startOffset = firstDay.getDay(); // 0 (Sun) - 6 (Sat)
    var gridStart = new Date(uiState.viewYear, uiState.viewMonth, 1 - startOffset);
    var todayYMD = getTodayYMD();

    var html = '';
    for (var i = 0; i < 42; i++) {
      var cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
      var ymd = Store.formatDateYMD(cellDate);
      var isOtherMonth = cellDate.getMonth() !== uiState.viewMonth;
      var isToday = ymd === todayYMD;
      var isSelected = ymd === uiState.selectedDate;
      var dayPractices = practicesByDate[ymd] || [];
      var dow = cellDate.getDay();

      var classes = ['cal-cell'];
      if (isOtherMonth) classes.push('is-other-month');
      if (isToday) classes.push('is-today');
      if (dayPractices.length > 0) classes.push('has-practice');
      if (isSelected) classes.push('is-selected');
      if (dow === 0) classes.push('is-sun');
      if (dow === 6) classes.push('is-sat');

      var pillsHtml = '';
      dayPractices.forEach(function (p) {
        var yesCount = (p.rsvps || []).filter(function (r) { return r.status === 'attending'; }).length;
        var pillClass = p.hasCoach ? 'pill-coach' : 'pill-self';
        var icon = p.hasCoach ? '🎓' : '🏓';
        pillsHtml +=
          '<div class="cal-pill ' + pillClass + '" title="' + escapeHtml(p.startTime + '〜' + p.endTime + ' ' + p.location) + '">' +
            '<span>' + icon + ' ' + escapeHtml(p.startTime) + '</span>' +
            '<span class="cal-pill-count">' + yesCount + '名</span>' +
          '</div>';
      });

      html +=
        '<button type="button" class="' + classes.join(' ') + '" data-cal-date="' + escapeHtml(ymd) + '">' +
          '<div class="cal-day-header">' +
            '<span class="cal-day-num">' + cellDate.getDate() + '</span>' +
            (isToday ? '<span class="cal-today-tag">今日</span>' : '') +
          '</div>' +
          '<div class="cal-events">' + pillsHtml + '</div>' +
        '</button>';
    }

    grid.innerHTML = html;
  }

  /* ---------------------------------------------------------
     練習詳細＆出欠申請カード描画
     --------------------------------------------------------- */
  function buildPracticeCardHtml(practice, host, rememberedName) {
    var rsvps = practice.rsvps || [];
    var attending = rsvps.filter(function (r) { return r.status === 'attending'; });
    var maybe = rsvps.filter(function (r) { return r.status === 'maybe'; });
    var absent = rsvps.filter(function (r) { return r.status === 'absent'; });

    var coachBadge = practice.hasCoach
      ? '<span class="badge badge-coach-yes">🎓 コーチあり</span>'
      : '<span class="badge badge-coach-no">🏓 コーチなし</span>';

    var gcalUrl = CalExport.buildGoogleCalendarUrl(practice);

    // すでに自分の名前で申請済みなら初期選択を合わせる
    var myExisting = null;
    if (rememberedName) {
      var norm = rememberedName.trim().toLowerCase();
      myExisting = rsvps.find(function (r) { return String(r.name || '').trim().toLowerCase() === norm; });
    }
    var defaultStatus = myExisting ? myExisting.status : 'attending';
    var defaultComment = myExisting ? myExisting.comment : '';

    var hostBtnsHtml = host
      ? '<div class="host-item-btns">' +
          '<button type="button" class="btn btn-secondary btn-xs" data-action="edit-practice" data-id="' + escapeHtml(practice.id) + '">✏️ 編集</button>' +
          '<button type="button" class="btn btn-danger-outline btn-xs" data-action="delete-practice" data-id="' + escapeHtml(practice.id) + '">🗑️ 削除</button>' +
        '</div>'
      : '';

    var memoHtml = practice.memo
      ? '<div class="practice-memo">' + escapeHtml(practice.memo) + '</div>'
      : '';

    function renderChips(list, statusClass, statusMark) {
      return list.map(function (r) {
        var canRemove = host || (rememberedName && r.name.trim().toLowerCase() === rememberedName.trim().toLowerCase());
        var commentHtml = r.comment
          ? '<span class="member-chip-comment">(' + escapeHtml(r.comment) + ')</span>'
          : '';
        var delBtn = canRemove
          ? '<button type="button" class="member-chip-del" data-action="remove-rsvp" data-practice-id="' + escapeHtml(practice.id) + '" data-member-name="' + escapeHtml(r.name) + '" title="この回答を取り消す" aria-label="取り消す">×</button>'
          : '';
        return (
          '<span class="member-chip ' + statusClass + '">' +
            '<span>' + statusMark + '</span>' +
            '<span class="member-chip-name">' + escapeHtml(r.name) + '</span>' +
            commentHtml +
            delBtn +
          '</span>'
        );
      }).join('');
    }

    var allChipsHtml =
      renderChips(attending, 'status-attending', '⭕') +
      renderChips(maybe, 'status-maybe', '△') +
      renderChips(absent, 'status-absent', '✕');

    var rsvpListHtml = rsvps.length > 0
      ? '<div class="rsvp-group">' + allChipsHtml + '</div>'
      : '<p class="rsvp-hint" style="margin:0;">まだ出欠の登録がありません。最初の申請をしてみましょう！</p>';

    return (
      '<article class="practice-item" data-practice-id="' + escapeHtml(practice.id) + '">' +
        '<div class="practice-item-top">' +
          '<div class="practice-head-row">' +
            '<h3 class="practice-date-title">' +
              '<span>' + escapeHtml(formatJapaneseDate(practice.date)) + '</span>' +
              coachBadge +
            '</h3>' +
            hostBtnsHtml +
          '</div>' +
          '<div class="practice-info-grid">' +
            '<span class="info-chip">🕒 ' + escapeHtml(practice.startTime) + ' 〜 ' + escapeHtml(practice.endTime) + '</span>' +
            '<span class="info-chip">📍 ' + escapeHtml(practice.location) + '</span>' +
          '</div>' +
          memoHtml +
          '<div class="practice-actions-bar">' +
            '<div class="calendar-export-btns">' +
              '<a class="btn btn-gcal btn-sm" href="' + escapeHtml(gcalUrl) + '" target="_blank" rel="noopener noreferrer">' +
                '📅 Googleカレンダーに追加' +
              '</a>' +
              '<button type="button" class="btn btn-outline btn-sm" data-action="export-single-ics" data-id="' + escapeHtml(practice.id) + '">' +
                '⬇️ .icsファイル保存' +
              '</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="rsvp-section">' +
          '<div class="rsvp-header">' +
            '<h4 class="rsvp-title">🙋 メンバー参加申請（出欠）</h4>' +
            '<div class="rsvp-counts">' +
              '<span class="count-pill count-yes">⭕ 参加 ' + attending.length + '名</span>' +
              '<span class="count-pill count-maybe">△ 未定 ' + maybe.length + '名</span>' +
              '<span class="count-pill count-no">✕ 不参加 ' + absent.length + '名</span>' +
            '</div>' +
          '</div>' +

          '<form class="rsvp-form" data-rsvp-form="' + escapeHtml(practice.id) + '">' +
            '<div class="rsvp-form-grid">' +
              '<input type="text" name="memberName" list="member-name-suggestions" placeholder="お名前（例：山田）" value="' + escapeHtml(rememberedName) + '" required />' +
              '<input type="text" name="comment" placeholder="コメント任意（例：14時から参加します）" value="' + escapeHtml(defaultComment) + '" />' +
            '</div>' +
            '<div class="rsvp-status-radios">' +
              '<label class="rsvp-radio">' +
                '<input type="radio" name="status" value="attending"' + (defaultStatus === 'attending' ? ' checked' : '') + ' />' +
                '<span>⭕ 参加する</span>' +
              '</label>' +
              '<label class="rsvp-radio">' +
                '<input type="radio" name="status" value="maybe"' + (defaultStatus === 'maybe' ? ' checked' : '') + ' />' +
                '<span>△ 未定・途中</span>' +
              '</label>' +
              '<label class="rsvp-radio">' +
                '<input type="radio" name="status" value="absent"' + (defaultStatus === 'absent' ? ' checked' : '') + ' />' +
                '<span>✕ 不参加</span>' +
              '</label>' +
            '</div>' +
            '<div class="rsvp-submit-row">' +
              '<span class="rsvp-hint">※ 同じ名前で再送信すると申請内容を上書き変更できます</span>' +
              '<button type="submit" class="btn btn-primary btn-sm">' + (myExisting ? '申請を更新する' : '出欠を申請する') + '</button>' +
            '</div>' +
          '</form>' +

          '<div class="rsvp-list">' + rsvpListHtml + '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderPracticeDetails(state) {
    var container = document.getElementById('practice-detail-container');
    var titleEl = document.getElementById('detail-section-title');
    var tabSelected = document.getElementById('tab-selected-day');
    var tabUpcoming = document.getElementById('tab-upcoming-list');
    var host = Store.isHost();
    var rememberedName = Store.getRememberedMemberName();
    var sorted = Store.sortPractices(state.practices);

    tabSelected.classList.toggle('active', uiState.detailMode === 'selected');
    tabUpcoming.classList.toggle('active', uiState.detailMode === 'upcoming');

    if (uiState.detailMode === 'upcoming') {
      titleEl.textContent = '今後の練習一覧・出欠申請';
      var today = getTodayYMD();
      var upcoming = sorted.filter(function (p) { return p.date >= today; });
      if (upcoming.length === 0) {
        container.innerHTML =
          '<div class="empty-state">' +
            '<div class="empty-state-icon">🏓</div>' +
            '<p>今後の練習予定がまだ登録されていません。</p>' +
            (host ? '<button type="button" class="btn btn-primary btn-sm" data-action="open-add-practice">＋ 新しい練習を登録</button>' : '') +
          '</div>';
        return;
      }
      container.innerHTML = upcoming.map(function (p) {
        return buildPracticeCardHtml(p, host, rememberedName);
      }).join('');
      return;
    }

    // 選択日の表示
    var selectedDate = uiState.selectedDate || getTodayYMD();
    titleEl.textContent = formatShortJapaneseDate(selectedDate) + ' の練習・出欠申請';
    var dayPractices = sorted.filter(function (p) { return p.date === selectedDate; });

    if (dayPractices.length === 0) {
      container.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-state-icon">🗓️</div>' +
          '<p><strong>' + escapeHtml(formatJapaneseDate(selectedDate)) + '</strong> は練習の登録がありません。</p>' +
          '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">' +
            (host
              ? '<button type="button" class="btn btn-primary btn-sm" data-action="open-add-practice" data-date="' + escapeHtml(selectedDate) + '">＋ この日に練習を追加</button>'
              : '') +
            '<button type="button" class="btn btn-outline btn-sm" data-action="show-upcoming">今後の練習一覧を見る</button>' +
          '</div>' +
        '</div>';
      return;
    }

    container.innerHTML = dayPractices.map(function (p) {
      return buildPracticeCardHtml(p, host, rememberedName);
    }).join('');
  }

  /* ---------------------------------------------------------
     お知らせ・連絡事項描画
     --------------------------------------------------------- */
  function renderNotices(state) {
    var container = document.getElementById('notice-list');
    var host = Store.isHost();
    var notices = Store.sortNotices(state.notices);

    if (notices.length === 0) {
      container.innerHTML =
        '<div class="empty-state">' +
          '<div class="empty-state-icon">📢</div>' +
          '<p>現在お知らせはありません。</p>' +
          (host ? '<button type="button" class="btn btn-primary btn-sm" data-action="open-add-notice">＋ 最初のお知らせを投稿</button>' : '') +
        '</div>';
      return;
    }

    container.innerHTML = notices.map(function (n) {
      var hostActions = host
        ? '<div class="notice-host-actions">' +
            '<button type="button" class="btn btn-secondary btn-xs" data-action="edit-notice" data-id="' + escapeHtml(n.id) + '">✏️ 編集</button>' +
            '<button type="button" class="btn btn-danger-outline btn-xs" data-action="delete-notice" data-id="' + escapeHtml(n.id) + '">🗑️ 削除</button>' +
          '</div>'
        : '';

      return (
        '<article class="notice-item' + (n.pinned ? ' is-pinned' : '') + '">' +
          '<div class="notice-meta-row">' +
            '<div class="notice-badges">' +
              (n.pinned ? '<span class="pin-badge">📌 重要</span>' : '') +
            '</div>' +
            '<span class="notice-date">' + escapeHtml(n.createdAt || '') + '</span>' +
          '</div>' +
          '<h3 class="notice-title">' + escapeHtml(n.title) + '</h3>' +
          '<p class="notice-body">' + escapeHtml(n.body) + '</p>' +
          hostActions +
        '</article>'
      );
    }).join('');
  }

  /* ---------------------------------------------------------
     メンバー名候補（datalist）更新
     --------------------------------------------------------- */
  function renderMemberSuggestions() {
    var datalist = document.getElementById('member-name-suggestions');
    if (!datalist) return;
    var names = Store.getKnownMemberNames();
    datalist.innerHTML = names.map(function (name) {
      return '<option value="' + escapeHtml(name) + '"></option>';
    }).join('');
  }

  /* ---------------------------------------------------------
     全体再描画
     --------------------------------------------------------- */
  function renderAll() {
    var state = Store.loadState();
    renderRoleUI();
    renderNextPracticeStrip(state);
    renderCalendar(state);
    renderPracticeDetails(state);
    renderNotices(state);
    renderMemberSuggestions();
  }

  /* ---------------------------------------------------------
     モーダル起動ヘルパー
     --------------------------------------------------------- */
  function openPracticeModal(practiceOrNull, presetDate) {
    if (!Store.isHost()) {
      showToast('練習日程の編集にはホストログインが必要です', 'error');
      return;
    }
    var state = Store.loadState();
    var titleEl = document.getElementById('practice-modal-title');
    var idEl = document.getElementById('practice-id');
    var dateEl = document.getElementById('practice-date');
    var locEl = document.getElementById('practice-location');
    var startEl = document.getElementById('practice-start');
    var endEl = document.getElementById('practice-end');
    var memoEl = document.getElementById('practice-memo');
    var coachRadios = document.querySelectorAll('input[name="practice-coach"]');

    if (practiceOrNull) {
      titleEl.textContent = '🏓 練習日程を編集';
      idEl.value = practiceOrNull.id;
      dateEl.value = practiceOrNull.date;
      locEl.value = practiceOrNull.location;
      startEl.value = practiceOrNull.startTime;
      endEl.value = practiceOrNull.endTime;
      memoEl.value = practiceOrNull.memo || '';
      coachRadios.forEach(function (r) {
        r.checked = (r.value === (practiceOrNull.hasCoach ? 'yes' : 'no'));
      });
    } else {
      titleEl.textContent = '🏓 新しい練習日程を登録';
      idEl.value = '';
      dateEl.value = presetDate || uiState.selectedDate || getTodayYMD();
      locEl.value = state.settings.defaultLocation || '積水アリーナ';
      startEl.value = '13:00';
      endEl.value = '17:00';
      memoEl.value = '';
      coachRadios.forEach(function (r) {
        r.checked = (r.value === 'yes');
      });
    }

    openModal('modal-practice');
  }

  function openNoticeModal(noticeOrNull) {
    if (!Store.isHost()) {
      showToast('お知らせの投稿にはホストログインが必要です', 'error');
      return;
    }
    var titleEl = document.getElementById('notice-modal-title');
    var idEl = document.getElementById('notice-id');
    var inputTitle = document.getElementById('notice-title');
    var inputBody = document.getElementById('notice-body');
    var inputPinned = document.getElementById('notice-pinned');

    if (noticeOrNull) {
      titleEl.textContent = '📢 お知らせを編集';
      idEl.value = noticeOrNull.id;
      inputTitle.value = noticeOrNull.title;
      inputBody.value = noticeOrNull.body;
      inputPinned.checked = Boolean(noticeOrNull.pinned);
    } else {
      titleEl.textContent = '📢 新しいお知らせを投稿';
      idEl.value = '';
      inputTitle.value = '';
      inputBody.value = '';
      inputPinned.checked = false;
    }

    openModal('modal-notice');
  }

  function openSettingsModal() {
    if (!Store.isHost()) return;
    var state = Store.loadState();
    document.getElementById('setting-default-location').value = state.settings.defaultLocation || '積水アリーナ';
    document.getElementById('new-password').value = '';
    document.getElementById('confirm-password').value = '';
    document.getElementById('password-change-msg').classList.add('hidden');
    openModal('modal-settings');
  }

  /* ---------------------------------------------------------
     イベントリスナー登録
     --------------------------------------------------------- */
  function bindEvents() {
    // ホストログイン／ログアウト
    document.getElementById('btn-host-auth').addEventListener('click', function () {
      if (Store.isHost()) {
        Store.logoutHost();
        renderAll();
        showToast('メンバー閲覧モードに戻りました');
      } else {
        document.getElementById('input-host-password').value = '';
        document.getElementById('login-error').classList.add('hidden');
        openModal('modal-host-login');
        setTimeout(function () {
          document.getElementById('input-host-password').focus();
        }, 50);
      }
    });

    document.getElementById('btn-host-logout').addEventListener('click', function () {
      Store.logoutHost();
      renderAll();
      showToast('ホスト編集モードを終了しました');
    });

    document.getElementById('btn-host-settings').addEventListener('click', openSettingsModal);

    // ログインフォーム送信
    document.getElementById('form-host-login').addEventListener('submit', function (e) {
      e.preventDefault();
      var pw = document.getElementById('input-host-password').value;
      var errEl = document.getElementById('login-error');
      if (Store.loginHost(pw)) {
        closeModal('modal-host-login');
        renderAll();
        showToast('ホスト編集モードに切り替えました', 'success');
      } else {
        errEl.textContent = 'パスワードが違います。もう一度お試しください。';
        errEl.classList.remove('hidden');
      }
    });

    // ホスト用追加ボタン
    ['btn-add-practice-cal', 'btn-banner-add-practice'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () {
        openPracticeModal(null, uiState.selectedDate);
      });
    });

    ['btn-add-notice', 'btn-banner-add-notice'].forEach(function (id) {
      document.getElementById(id).addEventListener('click', function () {
        openNoticeModal(null);
      });
    });

    // カレンダー月切替
    document.getElementById('btn-prev-month').addEventListener('click', function () {
      uiState.viewMonth--;
      if (uiState.viewMonth < 0) {
        uiState.viewMonth = 11;
        uiState.viewYear--;
      }
      renderCalendar(Store.loadState());
    });

    document.getElementById('btn-next-month').addEventListener('click', function () {
      uiState.viewMonth++;
      if (uiState.viewMonth > 11) {
        uiState.viewMonth = 0;
        uiState.viewYear++;
      }
      renderCalendar(Store.loadState());
    });

    document.getElementById('btn-today-month').addEventListener('click', function () {
      var now = new Date();
      uiState.viewYear = now.getFullYear();
      uiState.viewMonth = now.getMonth();
      uiState.selectedDate = getTodayYMD();
      uiState.detailMode = 'selected';
      renderAll();
    });

    // まとめて .ics 出力
    document.getElementById('btn-export-all-ics').addEventListener('click', function () {
      var state = Store.loadState();
      var today = getTodayYMD();
      var upcoming = Store.sortPractices(state.practices).filter(function (p) { return p.date >= today; });
      var target = upcoming.length > 0 ? upcoming : Store.sortPractices(state.practices);
      if (target.length === 0) {
        showToast('出力できる練習予定がありません', 'error');
        return;
      }
      CalExport.downloadIcs(target, 'sekitaku-all-practices.ics');
      showToast(target.length + '件の練習を .ics ファイルで保存しました', 'success');
    });

    // カレンダー日付クリック
    document.getElementById('calendar-grid').addEventListener('click', function (e) {
      var cell = e.target.closest('[data-cal-date]');
      if (!cell) return;
      var ymd = cell.getAttribute('data-cal-date');
      var d = parseYMD(ymd);
      uiState.selectedDate = ymd;
      uiState.viewYear = d.getFullYear();
      uiState.viewMonth = d.getMonth();
      uiState.detailMode = 'selected';
      renderCalendar(Store.loadState());
      renderPracticeDetails(Store.loadState());
    });

    // 詳細表示タブ切替
    document.getElementById('tab-selected-day').addEventListener('click', function () {
      uiState.detailMode = 'selected';
      renderPracticeDetails(Store.loadState());
    });

    document.getElementById('tab-upcoming-list').addEventListener('click', function () {
      uiState.detailMode = 'upcoming';
      renderPracticeDetails(Store.loadState());
    });

    // 動的ボタンのクリック委譲（次回カード・練習詳細・お知らせ）
    document.body.addEventListener('click', function (e) {
      var closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        closeModal(closeBtn.getAttribute('data-close-modal'));
        return;
      }

      var actionBtn = e.target.closest('[data-action]');
      if (!actionBtn) return;

      var action = actionBtn.getAttribute('data-action');
      var state = Store.loadState();

      if (action === 'focus-practice') {
        var targetDate = actionBtn.getAttribute('data-date');
        var d = parseYMD(targetDate);
        uiState.selectedDate = targetDate;
        uiState.viewYear = d.getFullYear();
        uiState.viewMonth = d.getMonth();
        uiState.detailMode = 'selected';
        renderAll();
        document.getElementById('section-detail').scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (action === 'show-upcoming') {
        uiState.detailMode = 'upcoming';
        renderPracticeDetails(state);
      } else if (action === 'open-add-practice') {
        openPracticeModal(null, actionBtn.getAttribute('data-date') || uiState.selectedDate);
      } else if (action === 'edit-practice') {
        var pid = actionBtn.getAttribute('data-id');
        var practice = state.practices.find(function (p) { return p.id === pid; });
        if (practice) openPracticeModal(practice);
      } else if (action === 'delete-practice') {
        var delPid = actionBtn.getAttribute('data-id');
        if (window.confirm('この練習日程を削除しますか？（登録された出欠情報も削除されます）')) {
          Store.deletePractice(delPid);
          renderAll();
          showToast('練習日程を削除しました');
        }
      } else if (action === 'export-single-ics') {
        var expId = actionBtn.getAttribute('data-id');
        var expPractice = state.practices.find(function (p) { return p.id === expId; });
        if (expPractice) {
          var fname = 'sekitaku-' + expPractice.date.replace(/-/g, '') + '.ics';
          CalExport.downloadIcs([expPractice], fname);
          showToast('カレンダーファイル (.ics) を保存しました', 'success');
        }
      } else if (action === 'remove-rsvp') {
        var rsvpPid = actionBtn.getAttribute('data-practice-id');
        var rsvpName = actionBtn.getAttribute('data-member-name');
        if (window.confirm(rsvpName + ' さんの出欠回答を取り消しますか？')) {
          Store.removeRsvp(rsvpPid, rsvpName);
          renderAll();
          showToast(rsvpName + ' さんの回答を取り消しました');
        }
      } else if (action === 'open-add-notice') {
        openNoticeModal(null);
      } else if (action === 'edit-notice') {
        var nid = actionBtn.getAttribute('data-id');
        var notice = state.notices.find(function (n) { return n.id === nid; });
        if (notice) openNoticeModal(notice);
      } else if (action === 'delete-notice') {
        var delNid = actionBtn.getAttribute('data-id');
        if (window.confirm('このお知らせを削除しますか？')) {
          Store.deleteNotice(delNid);
          renderAll();
          showToast('お知らせを削除しました');
        }
      }
    });

    // 出欠申請フォーム送信（イベント委譲）
    document.getElementById('practice-detail-container').addEventListener('submit', function (e) {
      var form = e.target.closest('[data-rsvp-form]');
      if (!form) return;
      e.preventDefault();
      var practiceId = form.getAttribute('data-rsvp-form');
      var name = form.querySelector('input[name="memberName"]').value;
      var comment = form.querySelector('input[name="comment"]').value;
      var checkedStatus = form.querySelector('input[name="status"]:checked');
      var status = checkedStatus ? checkedStatus.value : 'attending';

      try {
        var result = Store.upsertRsvp(practiceId, name, status, comment);
        renderAll();
        showToast(
          result.entry.name + ' さんの出欠を' + (result.isUpdate ? '更新' : '登録') + 'しました！',
          'success'
        );
      } catch (err) {
        showToast(err.message || '申請に失敗しました', 'error');
      }
    });

    // 練習登録・編集フォーム送信
    document.getElementById('form-practice').addEventListener('submit', function (e) {
      e.preventDefault();
      var id = document.getElementById('practice-id').value;
      var date = document.getElementById('practice-date').value;
      var location = document.getElementById('practice-location').value;
      var startTime = document.getElementById('practice-start').value;
      var endTime = document.getElementById('practice-end').value;
      var memo = document.getElementById('practice-memo').value;
      var coachEl = document.querySelector('input[name="practice-coach"]:checked');
      var hasCoach = coachEl ? coachEl.value === 'yes' : false;

      if (startTime >= endTime) {
        showToast('終了時間は開始時間より後に設定してください', 'error');
        return;
      }

      try {
        var saved = Store.savePractice({
          id: id || null,
          date: date,
          location: location,
          startTime: startTime,
          endTime: endTime,
          hasCoach: hasCoach,
          memo: memo
        });
        var d = parseYMD(saved.date);
        uiState.selectedDate = saved.date;
        uiState.viewYear = d.getFullYear();
        uiState.viewMonth = d.getMonth();
        uiState.detailMode = 'selected';
        closeModal('modal-practice');
        renderAll();
        showToast(id ? '練習日程を更新しました' : '新しい練習日程を登録しました', 'success');
      } catch (err) {
        showToast(err.message || '保存に失敗しました', 'error');
      }
    });

    // お知らせ投稿・編集フォーム送信
    document.getElementById('form-notice').addEventListener('submit', function (e) {
      e.preventDefault();
      var id = document.getElementById('notice-id').value;
      var title = document.getElementById('notice-title').value;
      var body = document.getElementById('notice-body').value;
      var pinned = document.getElementById('notice-pinned').checked;

      try {
        Store.saveNotice({
          id: id || null,
          title: title,
          body: body,
          pinned: pinned
        });
        closeModal('modal-notice');
        renderAll();
        showToast(id ? 'お知らせを更新しました' : 'お知らせを投稿しました', 'success');
      } catch (err) {
        showToast(err.message || '投稿に失敗しました', 'error');
      }
    });

    // ホスト設定：デフォルト場所
    document.getElementById('form-default-location').addEventListener('submit', function (e) {
      e.preventDefault();
      var loc = document.getElementById('setting-default-location').value;
      if (Store.updateDefaultLocation(loc)) {
        showToast('デフォルトの練習場所を更新しました', 'success');
      }
    });

    // ホスト設定：パスワード変更
    document.getElementById('form-change-password').addEventListener('submit', function (e) {
      e.preventDefault();
      var p1 = document.getElementById('new-password').value;
      var p2 = document.getElementById('confirm-password').value;
      var msgEl = document.getElementById('password-change-msg');
      if (p1.length < 4) {
        msgEl.textContent = 'パスワードは4文字以上で設定してください。';
        msgEl.classList.remove('hidden');
        return;
      }
      if (p1 !== p2) {
        msgEl.textContent = '確認用パスワードが一致しません。';
        msgEl.classList.remove('hidden');
        return;
      }
      msgEl.classList.add('hidden');
      if (Store.changeHostPassword(p1)) {
        document.getElementById('new-password').value = '';
        document.getElementById('confirm-password').value = '';
        showToast('ホストパスワードを変更しました', 'success');
      }
    });

    // ホスト設定：JSONエクスポート / インポート / 初期化
    document.getElementById('btn-export-json').addEventListener('click', function () {
      var json = Store.exportJsonString();
      var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'sekitaku-backup-' + getTodayYMD() + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast('バックアップJSONを保存しました', 'success');
    });

    document.getElementById('input-import-json').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          Store.importJsonString(reader.result);
          initDefaultSelectedDate();
          renderAll();
          closeModal('modal-settings');
          showToast('バックアップデータを復元しました', 'success');
        } catch (err) {
          showToast('読み込みに失敗しました: ' + err.message, 'error');
        }
      };
      reader.readAsText(file, 'utf-8');
      e.target.value = '';
    });

    document.getElementById('btn-reset-demo').addEventListener('click', function () {
      if (window.confirm('現在の練習日程・出欠・お知らせを初期サンプルデータに戻しますか？（パスワードは維持されます）')) {
        Store.resetToDemo();
        initDefaultSelectedDate();
        renderAll();
        closeModal('modal-settings');
        showToast('サンプルデータに戻しました');
      }
    });

    // モーダル背景クリック＆Escキーで閉じる
    document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) {
          backdrop.classList.add('hidden');
        }
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAllModals();
    });

    // モバイルクイックナビ
    document.querySelectorAll('.mobile-tab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('.mobile-tab').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var target = document.getElementById(btn.getAttribute('data-target'));
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  /* ---------------------------------------------------------
     アプリ起動
     --------------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', function () {
    initDefaultSelectedDate();
    bindEvents();
    renderAll();
  });
})(window);
