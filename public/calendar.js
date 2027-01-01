// Makes a repeating calendar event from the address, such as calendar.html?days=024&at=1020&for=30&lang=en. Only these numbers are read.
function workoutEvent(search, now) {
  const q = new URLSearchParams(search); const zh = q.get('lang') === 'zh';
  const days = [...new Set((q.get('days') || '').split(''))].filter((d) => /^[0-6]$/.test(d)).map(Number).sort();
  const at = Number(q.get('at')); const mins = Number(q.get('for')); if (!days.length || !(at >= 0 && at < 1440) || !(mins >= 5 && mins <= 240)) return null;
  const two = (n) => String(n).padStart(2, '0'); const stamp = (d) => `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}T${two(d.getHours())}${two(d.getMinutes())}00`;
  let first = null; for (let i = 0; i < 8 && !first; i++) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, Math.floor(at / 60), at % 60); if (days.includes((d.getDay() + 6) % 7) && d > now) first = d; }
  const title = zh ? '训练：练好吃好' : 'Workout: Good Habits'; const note = zh ? '打开“练好吃好”，今天的训练已经准备好了。' : "Open Good Habits. Today's workout is ready.";
  // No time zone on the start, so it stays at the same clock time wherever she is.
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Good Habits//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:workouts-${days.join('')}-${at}@rep-and-bowl`, `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${stamp(first)}`, `DURATION:PT${Math.round(mins)}M`,
    `RRULE:FREQ=WEEKLY;BYDAY=${days.map((d) => ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'][d]).join(',')}`, `SUMMARY:${title}`, `DESCRIPTION:${note.replace(/([,;])/g, '\\$1')}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:-PT15M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
  const names = zh ? ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  return { zh, text: `${lines.join('\r\n')}\r\n`, when: `${days.map((d) => names[d]).join(zh ? '、' : ', ')}${zh ? '，' : ' at '}${first.toLocaleTimeString(zh ? 'zh-CN' : undefined, { hour: 'numeric', minute: '2-digit' })}` };
}
if (typeof document !== 'undefined') {
  const e = workoutEvent(location.search, new Date()); const zh = e ? e.zh : /^zh/.test(navigator.language); const put = (id, t) => { document.getElementById(id).textContent = t; };
  document.documentElement.lang = zh ? 'zh-Hans' : 'en'; document.title = zh ? '练好吃好' : 'Good Habits';
  put('title', zh ? '把训练加入日历' : 'Add your workouts to Calendar');
  if (!e) { put('when', zh ? '这个链接不完整。请回到应用，再点一次按钮。' : 'This link is incomplete. Go back to the app and tap the button again.'); document.getElementById('add').hidden = true; } else {
    put('when', e.when); put('add', zh ? '加入日历' : 'Add to Calendar'); put('then', zh ? '点“全部添加”或“添加”，然后关闭此页面，回到主屏幕上的应用。提醒会在训练前 15 分钟出现。' : 'Tap Add All or Add, then close this page and go back to the app on your Home Screen. The alert comes 15 minutes before each workout.');
    const a = document.getElementById('add'); a.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(e.text)}`; a.download = 'workouts.ics';
  }
}
