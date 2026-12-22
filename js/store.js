/* =========================================================
   石卓 (SEKITAKU) - データ管理 & ホストパスワード認証
   ========================================================= */
(function (global) {
  'use strict';

  var STORAGE_KEY = 'sekitaku_app_state_v1';
  var HOST_SESSION_KEY = 'sekitaku_host_unlocked_v1';
  var MEMBER_NAME_KEY = 'sekitaku_member_name_v1';
  var DEFAULT_HOST_PASSWORD = 'sekitaku2026';

  /**
   * file:// 環境でも安定動作する Pure JS SHA-256
   */
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }

    var utf8 = unescape(encodeURIComponent(ascii));
    var mathPow = Math.pow;
    var maxWord = mathPow(2, 32);
    var lengthProperty = 'length';
    var i, j;
    var result = '';
    var words = [];
    var asciiBitLength = utf8[lengthProperty] * 8;

    var hash = [];
    var k = [];
    var primeCounter = 0;

    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (i = 0; i < 313; i += candidate) {
          isComposite[i] = candidate;
        }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    utf8 += '\x80';
    while ((utf8[lengthProperty] % 64) - 56) utf8 += '\x00';
    for (i = 0; i < utf8[lengthProperty]; i++) {
      j = utf8.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words[lengthProperty]] = (asciiBitLength / maxWord) | 0;
    words[words[lengthProperty]] = asciiBitLength;

    for (j = 0; j < words[lengthProperty]; ) {
      var w = words.slice(j, (j += 16));
      var oldHash = hash;
      hash = hash.slice(0, 8);

      for (i = 0; i < 64; i++) {
        var w15 = w[i - 15];
        var w2 = w[i - 2];

        var a = hash[0];
        var e = hash[4];
        var temp1 =
          hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ (~e & hash[6])) +
          k[i] +
          (w[i] =
            i < 16
              ? w[i]
              : (w[i - 16] +
                  (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                  w[i - 7] +
                  (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
                0);
        var temp2 =
          (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }

      for (i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    for (i = 0; i < 8; i++) {
      for (j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += (b < 16 ? '0' : '') + b.toString(16);
      }
    }
    return result;
  }

  function generateId(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  function formatDateYMD(dateObj) {
    var y = dateObj.getFullYear();
    var m = String(dateObj.getMonth() + 1).padStart(2, '0');
    var d = String(dateObj.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }

  function addDays(baseDate, offset) {
    var d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    d.setDate(d.getDate() + offset);
    return d;
  }

  /**
   * 初期表示用のサンプルデータを作成（現在日付を基準に自動生成）
   */
  function createDemoState() {
    var today = new Date();
    var p1Date = formatDateYMD(addDays(today, 3));
    var p2Date = formatDateYMD(addDays(today, 7));
    var p3Date = formatDateYMD(addDays(today, 12));
    var p4Date = formatDateYMD(addDays(today, 18));

    return {
      version: 1,
      settings: {
        clubName: '石卓',
        defaultLocation: '積水アリーナ',
        hostPasswordHash: sha256(DEFAULT_HOST_PASSWORD)
      },
      practices: [
        {
          id: 'prac_demo_1',
          date: p1Date,
          startTime: '13:00',
          endTime: '17:00',
          location: '積水アリーナ',
          hasCoach: true,
          memo: '卓球台4台予約済みです。前半はコーチによるフットワーク＆多球練習、後半はゲーム練習を予定しています！',
          rsvps: [
            { name: '佐藤', status: 'attending', comment: '最初から参加します！', updatedAt: new Date().toISOString() },
            { name: '鈴木', status: 'attending', comment: 'よろしくお願いします', updatedAt: new Date().toISOString() },
            { name: '高橋', status: 'maybe', comment: '14時頃から行けそうです', updatedAt: new Date().toISOString() },
            { name: '田中', status: 'absent', comment: '今回所用のため休みます', updatedAt: new Date().toISOString() }
          ]
        },
        {
          id: 'prac_demo_2',
          date: p2Date,
          startTime: '18:00',
          endTime: '21:00',
          location: '積水アリーナ',
          hasCoach: false,
          memo: '夜間の通常練習です。課題練習とダブルスの試合を中心に回しましょう。',
          rsvps: [
            { name: '佐藤', status: 'attending', comment: '', updatedAt: new Date().toISOString() },
            { name: '渡辺', status: 'attending', comment: '仕事終わりに向かいます', updatedAt: new Date().toISOString() }
          ]
        },
        {
          id: 'prac_demo_3',
          date: p3Date,
          startTime: '09:00',
          endTime: '12:00',
          location: '積水アリーナ',
          hasCoach: true,
          memo: 'コーチ指導日です。サーブ・レシーブ強化の予定。参加できる方は早めに出欠入力をお願いします！',
          rsvps: [
            { name: '鈴木', status: 'attending', comment: 'サーブ教わりたいです！', updatedAt: new Date().toISOString() }
          ]
        },
        {
          id: 'prac_demo_4',
          date: p4Date,
          startTime: '13:00',
          endTime: '17:00',
          location: '積水アリーナ',
          hasCoach: false,
          memo: '自由練習＆シングルスリーグ戦（希望者のみ）',
          rsvps: []
        }
      ],
      notices: [
        {
          id: 'notice_demo_1',
          title: '積水アリーナ利用時のお願い',
          body: '・室内用卓球シューズを必ずご持参ください。\n・終了10分前には卓球台の片付け・モップ掛けにご協力お願いします。\n・出欠に変更が出た場合は、同じ名前で再申請すると更新されます。',
          pinned: true,
          createdAt: formatDateYMD(today),
          updatedAt: new Date().toISOString()
        },
        {
          id: 'notice_demo_2',
          title: '今後の練習日程をカレンダーに掲載しました！',
          body: '今月〜来月の積水アリーナでの練習日程を登録しました。\nコーチが来る日もわかるようになっているので、各練習日から参加可否の申請をお願いします🏓',
          pinned: false,
          createdAt: formatDateYMD(today),
          updatedAt: new Date().toISOString()
        }
      ]
    };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        var initial = createDemoState();
        saveState(initial);
        return initial;
      }
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.practices) || !Array.isArray(parsed.notices)) {
        throw new Error('Invalid state structure');
      }
      if (!parsed.settings) {
        parsed.settings = {
          clubName: '石卓',
          defaultLocation: '積水アリーナ',
          hostPasswordHash: sha256(DEFAULT_HOST_PASSWORD)
        };
      }
      if (!parsed.settings.hostPasswordHash) {
        parsed.settings.hostPasswordHash = sha256(DEFAULT_HOST_PASSWORD);
      }
      return parsed;
    } catch (e) {
      var fallback = createDemoState();
      saveState(fallback);
      return fallback;
    }
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function sortPractices(practices) {
    return practices.slice().sort(function (a, b) {
      var cmpDate = (a.date || '').localeCompare(b.date || '');
      if (cmpDate !== 0) return cmpDate;
      return (a.startTime || '').localeCompare(b.startTime || '');
    });
  }

  function sortNotices(notices) {
    return notices.slice().sort(function (a, b) {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
    });
  }

  // ホスト認証関連
  function isHost() {
    return sessionStorage.getItem(HOST_SESSION_KEY) === '1';
  }

  function loginHost(password) {
    var state = loadState();
    var hashed = sha256(String(password || ''));
    if (hashed === state.settings.hostPasswordHash) {
      sessionStorage.setItem(HOST_SESSION_KEY, '1');
      return true;
    }
    return false;
  }

  function logoutHost() {
    sessionStorage.removeItem(HOST_SESSION_KEY);
  }

  function changeHostPassword(newPassword) {
    if (!isHost()) return false;
    var state = loadState();
    state.settings.hostPasswordHash = sha256(String(newPassword));
    saveState(state);
    return true;
  }

  function updateDefaultLocation(location) {
    if (!isHost()) return false;
    var state = loadState();
    state.settings.defaultLocation = String(location || '積水アリーナ').trim() || '積水アリーナ';
    saveState(state);
    return true;
  }

  // 練習CRUD（ホスト専用）
  function savePractice(payload) {
    if (!isHost()) throw new Error('ホスト権限が必要です');
    var state = loadState();
    if (payload.id) {
      var idx = state.practices.findIndex(function (p) { return p.id === payload.id; });
      if (idx !== -1) {
        state.practices[idx] = Object.assign({}, state.practices[idx], {
          date: payload.date,
          startTime: payload.startTime,
          endTime: payload.endTime,
          location: payload.location.trim(),
          hasCoach: Boolean(payload.hasCoach),
          memo: (payload.memo || '').trim()
        });
        saveState(state);
        return state.practices[idx];
      }
    }
    var created = {
      id: generateId('prac'),
      date: payload.date,
      startTime: payload.startTime,
      endTime: payload.endTime,
      location: payload.location.trim(),
      hasCoach: Boolean(payload.hasCoach),
      memo: (payload.memo || '').trim(),
      rsvps: []
    };
    state.practices.push(created);
    saveState(state);
    return created;
  }

  function deletePractice(practiceId) {
    if (!isHost()) throw new Error('ホスト権限が必要です');
    var state = loadState();
    state.practices = state.practices.filter(function (p) { return p.id !== practiceId; });
    saveState(state);
  }

  // メンバー出欠申請（全員利用可能）
  function upsertRsvp(practiceId, name, status, comment) {
    var cleanName = String(name || '').trim();
    if (!cleanName) throw new Error('お名前を入力してください');
    var state = loadState();
    var practice = state.practices.find(function (p) { return p.id === practiceId; });
    if (!practice) throw new Error('対象の練習が見つかりません');
    if (!Array.isArray(practice.rsvps)) practice.rsvps = [];

    var normalized = cleanName.toLowerCase();
    var existingIdx = practice.rsvps.findIndex(function (r) {
      return String(r.name || '').trim().toLowerCase() === normalized;
    });

    var entry = {
      name: cleanName,
      status: status, // 'attending' | 'maybe' | 'absent'
      comment: String(comment || '').trim(),
      updatedAt: new Date().toISOString()
    };

    var isUpdate = existingIdx !== -1;
    if (isUpdate) {
      practice.rsvps[existingIdx] = entry;
    } else {
      practice.rsvps.push(entry);
    }
    saveState(state);
    setRememberedMemberName(cleanName);
    return { entry: entry, isUpdate: isUpdate };
  }

  function removeRsvp(practiceId, memberName) {
    var state = loadState();
    var practice = state.practices.find(function (p) { return p.id === practiceId; });
    if (!practice || !Array.isArray(practice.rsvps)) return false;
    var target = String(memberName || '').trim().toLowerCase();
    var before = practice.rsvps.length;
    practice.rsvps = practice.rsvps.filter(function (r) {
      return String(r.name || '').trim().toLowerCase() !== target;
    });
    saveState(state);
    return practice.rsvps.length < before;
  }

  // お知らせCRUD（ホスト専用）
  function saveNotice(payload) {
    if (!isHost()) throw new Error('ホスト権限が必要です');
    var state = loadState();
    var nowIso = new Date().toISOString();
    var todayStr = formatDateYMD(new Date());

    if (payload.id) {
      var idx = state.notices.findIndex(function (n) { return n.id === payload.id; });
      if (idx !== -1) {
        state.notices[idx] = Object.assign({}, state.notices[idx], {
          title: payload.title.trim(),
          body: payload.body.trim(),
          pinned: Boolean(payload.pinned),
          updatedAt: nowIso
        });
        saveState(state);
        return state.notices[idx];
      }
    }
    var created = {
      id: generateId('notice'),
      title: payload.title.trim(),
      body: payload.body.trim(),
      pinned: Boolean(payload.pinned),
      createdAt: todayStr,
      updatedAt: nowIso
    };
    state.notices.unshift(created);
    saveState(state);
    return created;
  }

  function deleteNotice(noticeId) {
    if (!isHost()) throw new Error('ホスト権限が必要です');
    var state = loadState();
    state.notices = state.notices.filter(function (n) { return n.id !== noticeId; });
    saveState(state);
  }

  // メンバー名の記憶＆候補リスト
  function getRememberedMemberName() {
    return localStorage.getItem(MEMBER_NAME_KEY) || '';
  }

  function setRememberedMemberName(name) {
    if (name && name.trim()) {
      localStorage.setItem(MEMBER_NAME_KEY, name.trim());
    }
  }

  function getKnownMemberNames() {
    var state = loadState();
    var set = {};
    var remembered = getRememberedMemberName();
    if (remembered) set[remembered] = true;
    state.practices.forEach(function (p) {
      (p.rsvps || []).forEach(function (r) {
        if (r.name) set[r.name] = true;
      });
    });
    return Object.keys(set).sort();
  }

  // バックアップ・復元・初期化
  function exportJsonString() {
    return JSON.stringify(loadState(), null, 2);
  }

  function importJsonString(jsonText) {
    if (!isHost()) throw new Error('ホスト権限が必要です');
    var parsed = JSON.parse(jsonText);
    if (!parsed || !Array.isArray(parsed.practices) || !Array.isArray(parsed.notices)) {
      throw new Error('データ形式が正しくありません');
    }
    if (!parsed.settings || !parsed.settings.hostPasswordHash) {
      var current = loadState();
      parsed.settings = Object.assign({}, current.settings, parsed.settings || {});
    }
    saveState(parsed);
    return parsed;
  }

  function resetToDemo() {
    if (!isHost()) throw new Error('ホスト権限が必要です');
    var current = loadState();
    var demo = createDemoState();
    // パスワードは現在の設定を維持
    demo.settings.hostPasswordHash = current.settings.hostPasswordHash;
    saveState(demo);
    return demo;
  }

  global.SekitakuStore = {
    loadState: loadState,
    sortPractices: sortPractices,
    sortNotices: sortNotices,
    formatDateYMD: formatDateYMD,
    isHost: isHost,
    loginHost: loginHost,
    logoutHost: logoutHost,
    changeHostPassword: changeHostPassword,
    updateDefaultLocation: updateDefaultLocation,
    savePractice: savePractice,
    deletePractice: deletePractice,
    upsertRsvp: upsertRsvp,
    removeRsvp: removeRsvp,
    saveNotice: saveNotice,
    deleteNotice: deleteNotice,
    getRememberedMemberName: getRememberedMemberName,
    getKnownMemberNames: getKnownMemberNames,
    exportJsonString: exportJsonString,
    importJsonString: importJsonString,
    resetToDemo: resetToDemo
  };
})(window);
