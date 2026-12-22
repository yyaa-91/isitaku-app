/* =========================================================
   石卓 (SEKITAKU) - Googleカレンダー & iCalendar (.ics) 転送
   ========================================================= */
(function (global) {
  'use strict';

  function formatCompactDateTime(dateStr, timeStr) {
    // dateStr: "YYYY-MM-DD", timeStr: "HH:MM" -> "YYYYMMDDTHHMM00"
    var d = (dateStr || '').replace(/-/g, '');
    var t = (timeStr || '00:00').replace(/:/g, '');
    if (t.length === 4) t += '00';
    return d + 'T' + t;
  }

  function escapeIcsText(text) {
    return String(text || '')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/\r?\n/g, '\\n');
  }

  function buildEventTitle(practice) {
    var coachLabel = practice.hasCoach ? 'コーチあり' : 'コーチなし';
    return '【石卓】卓球練習（' + coachLabel + '）';
  }

  function buildEventDescription(practice) {
    var lines = [
      '卓球サークル「石卓」の練習日程です。',
      '場所: ' + practice.location,
      '時間: ' + practice.startTime + ' 〜 ' + practice.endTime,
      'コーチ: ' + (practice.hasCoach ? 'あり（指導あり）' : 'なし（通常練習）')
    ];
    if (practice.memo && practice.memo.trim()) {
      lines.push('');
      lines.push('【補足・メニュー】');
      lines.push(practice.memo.trim());
    }
    return lines.join('\n');
  }

  /**
   * Googleカレンダーの予定追加画面URLを生成
   */
  function buildGoogleCalendarUrl(practice) {
    var start = formatCompactDateTime(practice.date, practice.startTime);
    var end = formatCompactDateTime(practice.date, practice.endTime);
    var params = new URLSearchParams({
      action: 'TEMPLATE',
      text: buildEventTitle(practice),
      dates: start + '/' + end,
      ctz: 'Asia/Tokyo',
      location: practice.location || '積水アリーナ',
      details: buildEventDescription(practice)
    });
    return 'https://calendar.google.com/calendar/render?' + params.toString();
  }

  /**
   * RFC 5545準拠の iCalendar (.ics) 文字列を生成
   */
  function buildIcsContent(practices) {
    var now = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var dtStamp =
      now.getUTCFullYear() +
      pad(now.getUTCMonth() + 1) +
      pad(now.getUTCDate()) + 'T' +
      pad(now.getUTCHours()) +
      pad(now.getUTCMinutes()) +
      pad(now.getUTCSeconds()) + 'Z';

    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Sekitaku Table Tennis Club//Practice Calendar//JA',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:石卓 練習カレンダー',
      'X-WR-TIMEZONE:Asia/Tokyo',
      'BEGIN:VTIMEZONE',
      'TZID:Asia/Tokyo',
      'BEGIN:STANDARD',
      'DTSTART:19700101T000000',
      'TZOFFSETFROM:+0900',
      'TZOFFSETTO:+0900',
      'TZNAME:JST',
      'END:STANDARD',
      'END:VTIMEZONE'
    ];

    practices.forEach(function (practice) {
      var start = formatCompactDateTime(practice.date, practice.startTime);
      var end = formatCompactDateTime(practice.date, practice.endTime);
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + escapeIcsText(practice.id + '@sekitaku.club'));
      lines.push('DTSTAMP:' + dtStamp);
      lines.push('DTSTART;TZID=Asia/Tokyo:' + start);
      lines.push('DTEND;TZID=Asia/Tokyo:' + end);
      lines.push('SUMMARY:' + escapeIcsText(buildEventTitle(practice)));
      lines.push('LOCATION:' + escapeIcsText(practice.location || '積水アリーナ'));
      lines.push('DESCRIPTION:' + escapeIcsText(buildEventDescription(practice)));
      lines.push('END:VEVENT');
    });

    lines.push('END:VCALENDAR');
    return lines.join('\r\n') + '\r\n';
  }

  /**
   * .icsファイルをダウンロード
   */
  function downloadIcs(practices, filename) {
    if (!practices || practices.length === 0) return false;
    var content = buildIcsContent(practices);
    var blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename || 'sekitaku-schedule.ics';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    return true;
  }

  global.SekitakuCalendarExport = {
    buildGoogleCalendarUrl: buildGoogleCalendarUrl,
    buildIcsContent: buildIcsContent,
    downloadIcs: downloadIcs
  };
})(window);
