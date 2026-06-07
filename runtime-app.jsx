// Runtime app: keeps the original visual language while wiring real interactions.

function dateFields(now = new Date()) {
  const pad = (value) => String(value).padStart(2, '0');
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    weekday: weekdays[now.getDay()],
    header: `${now.getFullYear()} · ${['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][now.getMonth()]} · ${pad(now.getDate())}`,
  };
}

function createEntry(draft, poem, hasPoem) {
  const now = new Date();
  const meta = dateFields(now);
  return {
    id: `entry-${now.getTime().toString(36)}`,
    title: String(draft.title || poem.title || '未题').trim().slice(0, 120),
    body: String(draft.body || '').trim(),
    mood: String(draft.mood || ''),
    place: String(draft.place || '未记录地点').trim(),
    date: meta.date,
    time: meta.time,
    weekday: meta.weekday,
    createdAt: now.toISOString(),
    flag: !!draft.flag,
    paper: draft.paper || 'plain',
    hasPoem: !!hasPoem,
    poem,
    photos: [],
    tags: [],
    notes: [],
    inlineNotes: [],
  };
}

function AppFrame({ children }) {
  const [scale, setScale] = React.useState(1);
  React.useEffect(() => {
    const fit = () => setScale(Math.min(1, window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'radial-gradient(circle at 50% 20%, #f7f4ec, #dedbd2)',
      overflow: 'hidden',
    }}>
      <div style={{ width: W * scale, height: H * scale, position: 'relative' }}>
        <div style={{
          width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'top left',
          overflow: 'hidden', boxShadow: '0 24px 80px rgba(47,43,35,.18)',
        }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function SyncPill({ theme, sync, demo }) {
  const label = sync.mode === 'loading' ? '连接中' : sync.mode === 'firebase' ? '云同步' : '本地保存';
  return (
    <div style={{
      display: 'inline-flex', gap: 5, alignItems: 'center', padding: '4px 8px',
      borderRadius: 12, background: theme.surface, color: theme.textMute,
      fontSize: 9.5, letterSpacing: 1,
    }}>
      <span style={{ width: 5, height: 5, borderRadius: 4, background: sync.mode === 'firebase' ? theme.accent : theme.textMute }} />
      {demo ? '示例预览' : label}
    </div>
  );
}

function LiveHome({ theme, entries, demo, sync, onOpen, onSearch, onTab }) {
  const today = entries[0];
  const rest = entries.slice(1);
  const now = dateFields();
  return (
    <Screen theme={theme} tab="home" onTab={onTab}>
      <div style={{ padding: '64px 24px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 11, letterSpacing: 3, color: theme.textMute, fontWeight: 500 }}>{now.header}</div>
          <div className="serif" style={{ fontSize: 30, fontWeight: 600, letterSpacing: -0.5, marginTop: 4, color: theme.text }}>今日</div>
        </div>
        <button onClick={onSearch} style={{
          width: 40, height: 40, borderRadius: 20, border: 'none', background: theme.surface,
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
        }}><IconSearch color={theme.textSoft} size={17} /></button>
      </div>

      <div style={{ padding: '4px 24px 8px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <SyncPill theme={theme} sync={sync} demo={demo} />
        {demo && <span style={{ fontSize: 10.5, color: theme.textMute }}>写下第一篇后，示例会自动消失</span>}
      </div>

      <div style={{ padding: '8px 20px 0' }}>
        <TodayCard theme={theme} entry={today} onClick={() => onOpen(today.id)} />
      </div>

      <div style={{ padding: '32px 24px 8px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ fontSize: 10, letterSpacing: 4, color: theme.textMute, fontWeight: 600 }}>往 日</div>
        <div style={{ flex: 1, height: 0.5, background: theme.line }} />
        <div style={{ fontSize: 11, color: theme.textMute }}>{rest.length} 篇</div>
      </div>
      <div style={{ padding: '0 24px 120px' }}>
        {rest.map((entry, index) => (
          <PastRow key={entry.id} entry={entry} theme={theme} onClick={() => onOpen(entry.id)}
            isLast={index === rest.length - 1} />
        ))}
      </div>
    </Screen>
  );
}

function LiveSearch({ theme, entries, onClose, onOpen }) {
  const [query, setQuery] = React.useState('');
  const normalized = query.trim().toLowerCase();
  const results = normalized ? entries.filter((entry) => [
    entry.body, entry.place, entry.title, entry.poem?.title, ...(entry.tags || []),
  ].join(' ').toLowerCase().includes(normalized)) : entries;
  return (
    <Screen theme={theme} noTab>
      <div style={{ padding: '60px 20px 0', display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1, height: 40, borderRadius: 20, background: theme.surface, display: 'flex', alignItems: 'center', padding: '0 14px', gap: 8 }}>
          <IconSearch color={theme.textSoft} size={16} />
          <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索日记、地点或诗名"
            style={{ border: 'none', outline: 'none', background: 'transparent', flex: 1, color: theme.text, fontSize: 14, fontFamily: 'inherit' }} />
        </div>
        <button onClick={onClose} style={{ border: 'none', background: 'transparent', color: theme.textSoft, fontSize: 15, fontFamily: 'inherit', cursor: 'pointer' }}>取消</button>
      </div>
      <div style={{ padding: '24px 24px 8px', fontSize: 10, letterSpacing: 4, color: theme.textMute, fontWeight: 600 }}>
        {results.length} 篇{normalized ? ` · 关于「${query.trim()}」` : ' · 全部日记'}
      </div>
      <div style={{ padding: '0 24px 120px' }}>
        {results.map((entry, index) => <PastRow key={entry.id} entry={entry} theme={theme}
          onClick={() => onOpen(entry.id)} isLast={index === results.length - 1} />)}
        {results.length === 0 && <div className="serif" style={{ padding: '80px 0', textAlign: 'center', color: theme.textMute, letterSpacing: 2 }}>没有找到这一页往事</div>}
      </div>
    </Screen>
  );
}

const PAPER_OPTIONS = [
  ['plain', '空白'], ['ruled', '横格'], ['grid', '方格'], ['columns', '朱丝栏'], ['dots', '点阵'],
];

function LiveCompose({ theme, initial, busy, error, onClose, onSave, onPoem }) {
  const [draft, setDraft] = React.useState(initial || {
    title: '', body: '', mood: '☕', place: '', flag: false, paper: 'plain',
  });
  const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const valid = draft.body.trim().length >= 2;
  const paperStyle = paperBg(draft.paper, theme);
  return (
    <Screen theme={theme} bg={theme.paper} noTab>
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', ...paperStyle }} />
      <div className="no-scroll" style={{ position: 'absolute', inset: 0, overflowY: 'auto', paddingBottom: 176 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '60px 20px 0' }}>
          <button onClick={() => onClose(draft)} style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 8 }}><IconClose color={theme.textSoft} size={20} /></button>
          <div style={{ fontSize: 12, color: theme.textSoft, fontWeight: 500 }}>新日记</div>
          <PaperBadge kind={draft.paper} theme={theme} />
        </div>

        <div style={{ padding: '16px 28px 0', color: theme.textMute, fontSize: 12 }}>
          <div>{dateFields().date.replace(/-/g, '.')} · {dateFields().weekday} · {dateFields().time}</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 9 }}>
            <IconPin color={theme.textMute} size={11} />
            <input value={draft.place} onChange={(event) => update('place', event.target.value)} placeholder="写下此刻所在的地方"
              style={{ flex: 1, border: 'none', borderBottom: `0.5px solid ${theme.line}`, outline: 'none', background: 'transparent', color: theme.textSoft, fontFamily: 'inherit', padding: '4px 0' }} />
          </div>
          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 10.5, letterSpacing: 1.5, marginRight: 2 }}>心 情</span>
            {['☕', '🌙', '🌸', '🌊', '✨'].map((mood) => (
              <button key={mood} onClick={() => update('mood', mood)} style={{
                width: 30, height: 30, borderRadius: 15, cursor: 'pointer',
                background: draft.mood === mood ? theme.seal + '22' : theme.surface,
                border: draft.mood === mood ? `1px solid ${theme.seal}88` : `0.5px solid ${theme.line}`,
              }}>{mood}</button>
            ))}
          </div>
        </div>

        <div style={{ padding: '22px 28px 0' }}>
          <input value={draft.title} onChange={(event) => update('title', event.target.value)} placeholder="题目可以以后再写"
            className="serif" style={{ width: '100%', border: 'none', outline: 'none', background: 'transparent', color: theme.text, fontSize: 21, letterSpacing: 2, padding: '4px 0 12px', borderBottom: `0.5px solid ${theme.line}` }} />
          <textarea autoFocus value={draft.body} onChange={(event) => update('body', event.target.value)}
            placeholder="今天，" className="serif" style={{
              width: '100%', minHeight: 350, resize: 'none', border: 'none', outline: 'none',
              background: 'transparent', color: theme.text, fontSize: 17, lineHeight: draft.paper === 'ruled' ? '34px' : 1.95,
              letterSpacing: 0.5, padding: '18px 0', fontFamily: "'Noto Serif SC', serif",
            }} />
        </div>

        <div style={{ padding: '4px 28px 0' }}>
          <div style={{ fontSize: 10, letterSpacing: 3, color: theme.textMute, marginBottom: 10 }}>信 纸</div>
          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            {PAPER_OPTIONS.map(([key, label]) => <button key={key} onClick={() => update('paper', key)} style={{
              border: draft.paper === key ? `1px solid ${theme.accent}` : `0.5px solid ${theme.line}`,
              background: draft.paper === key ? theme.surface : 'transparent', color: theme.textSoft,
              borderRadius: 14, padding: '6px 10px', fontFamily: 'inherit', cursor: 'pointer', fontSize: 11,
            }}>{label}</button>)}
          </div>
          <button onClick={() => update('flag', !draft.flag)} style={{
            marginTop: 16, height: 38, padding: '0 14px', borderRadius: 19, border: 'none',
            background: draft.flag ? theme.seal + '22' : theme.surface, color: draft.flag ? theme.seal : theme.textSoft,
            display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontFamily: 'inherit',
          }}><FlagDot theme={theme} size={11} />里程碑</button>
          {error && <div style={{ marginTop: 16, color: theme.seal, fontSize: 12.5, lineHeight: 1.5 }}>{error}</div>}
        </div>
      </div>

      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 3, padding: '16px 16px 34px', background: `linear-gradient(to top, ${theme.paper} 84%, ${theme.paper}00)` }}>
        <div style={{ textAlign: 'right', fontSize: 11, color: theme.textMute, marginBottom: 9 }}>{draft.body.length} 字</div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button disabled={!valid || busy} onClick={() => onPoem(draft)} style={{
            flex: 1.2, height: 46, borderRadius: 23, border: `1px solid ${valid ? theme.seal + 'aa' : theme.line}`,
            background: 'transparent', color: valid ? theme.seal : theme.textMute, fontFamily: "'Noto Serif SC', serif",
            cursor: valid && !busy ? 'pointer' : 'not-allowed', letterSpacing: 1.5,
          }}><IconShake color={valid ? theme.seal : theme.textMute} size={16} /> 摇签求诗</button>
          <button disabled={!valid || busy} onClick={() => onSave(draft)} style={{
            flex: 1, height: 46, borderRadius: 23, border: 'none', background: valid ? theme.text : theme.surfaceSoft,
            color: valid ? theme.bg : theme.textMute, fontFamily: 'inherit', cursor: valid && !busy ? 'pointer' : 'not-allowed',
            fontWeight: 600, letterSpacing: 3,
          }}>保 存</button>
        </div>
      </div>
    </Screen>
  );
}

function PoemShake({ theme, entry, state, error, onCancel, onAccept, onRegen }) {
  const poem = entry.poem;
  const [c1, c2] = sealChars(poem.title);
  return (
    <Screen theme={theme} noTab>
      <div style={{ padding: '60px 28px 0' }}>
        <div style={{ fontSize: 11, letterSpacing: 3, color: theme.textMute, fontWeight: 600 }}>本 篇 日 记</div>
        <div style={{ fontSize: 13, color: theme.textSoft, marginTop: 8, lineHeight: 1.55, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{entry.body}</div>
      </div>
      {state === 'generating' ? (
        <div style={{ minHeight: 560, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div className="anim-shake" style={{ width: 104, height: 148, borderRadius: '8px 8px 16px 16px', background: theme.surface, border: `1px solid ${theme.line}`, position: 'relative', boxShadow: `0 10px 28px ${theme.text}22` }}>
            {[-14, -6, 2, 10, 18].map((left, index) => <div key={left} style={{
              position: 'absolute', left: 42 + left, top: -34 + Math.abs(left) / 4, width: 6, height: 92,
              borderRadius: 4, background: index === 2 ? theme.seal : theme.accent, transform: `rotate(${left / 3}deg)`,
            }} />)}
          </div>
          <div className="serif" style={{ fontSize: 18, color: theme.text, letterSpacing: 4, marginTop: 36 }}>DeepSeek 正在读这一日</div>
          <div style={{ fontSize: 11, color: theme.textMute, marginTop: 14, letterSpacing: 2 }}>只写诗 · 不替你续写日记</div>
        </div>
      ) : state === 'done' ? (
        <div className="anim-rise" style={{ padding: '76px 32px 0', textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: 10, letterSpacing: 4, color: theme.textMute, fontWeight: 600 }}>今 日 之 诗 <span style={{ marginLeft: 8 }}>{poem.form}</span></div>
            <Seal char1={c1} char2={c2} theme={theme} size={40} rotate={-4} />
          </div>
          <div className="serif" style={{ fontSize: 32, color: theme.text, letterSpacing: 8, marginTop: 18, paddingLeft: '0.5em' }}>{poem.title}</div>
          <div style={{ width: 32, height: 1, background: theme.accent, margin: '20px auto 28px' }} />
          <PoemBody lines={poem.lines} size={24} theme={theme} />
          <div style={{ fontSize: 11, color: theme.textMute, marginTop: 36, letterSpacing: 1.5 }}>根据本篇日记生成 · DEEPSEEK</div>
        </div>
      ) : (
        <div style={{ minHeight: 560, padding: '0 34px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
          <Seal char1="再" char2="摇" theme={theme} size={52} rotate={-4} />
          <div className="serif" style={{ fontSize: 20, color: theme.text, letterSpacing: 3, marginTop: 28 }}>这一签没有落稳</div>
          <div style={{ fontSize: 12.5, color: theme.textSoft, lineHeight: 1.7, marginTop: 14 }}>{error || 'DeepSeek 暂时没有回应，请重新摇一次。'}</div>
        </div>
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '14px 20px 36px', display: 'flex', gap: 10 }}>
        {state === 'done' ? <>
          <button onClick={onRegen} style={{ flex: 1, height: 50, borderRadius: 25, border: `0.5px solid ${theme.line}`, background: theme.surface, color: theme.text, fontFamily: 'inherit', cursor: 'pointer' }}>重新摇签</button>
          <button onClick={onAccept} style={{ flex: 1.6, height: 50, borderRadius: 25, border: 'none', background: theme.text, color: theme.bg, fontFamily: 'inherit', cursor: 'pointer', fontWeight: 600 }}>就是这一首</button>
        </> : state === 'error' ? <>
          <button onClick={onCancel} style={{ flex: 1, height: 50, borderRadius: 25, border: `0.5px solid ${theme.line}`, background: theme.surface, color: theme.text, fontFamily: 'inherit', cursor: 'pointer' }}>回去修改</button>
          <button onClick={onRegen} style={{ flex: 1.6, height: 50, borderRadius: 25, border: 'none', background: theme.text, color: theme.bg, fontFamily: 'inherit', cursor: 'pointer', fontWeight: 600 }}>重新摇签</button>
        </> : <button onClick={onCancel} style={{ margin: '0 auto', border: 'none', background: 'transparent', color: theme.textMute, fontFamily: 'inherit', cursor: 'pointer', letterSpacing: 2 }}>取消</button>}
      </div>
    </Screen>
  );
}

function LiveDetail({ theme, entry, onBack }) {
  const [c1, c2] = sealChars(entry.poem.title);
  return (
    <Screen theme={theme} noTab>
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: '50px 16px 0', zIndex: 20 }}>
        <button onClick={onBack} style={{ width: 40, height: 40, borderRadius: 20, border: 'none', background: theme.surface + 'dd', cursor: 'pointer' }}><IconChevron color={theme.text} dir="left" size={14} /></button>
      </div>
      {entry.hasPoem ? <div style={{ padding: '110px 32px 36px', background: theme.paper, borderBottom: `0.5px solid ${theme.line}`, textAlign: 'center' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 10, letterSpacing: 4, color: theme.textMute, fontWeight: 600 }}>诗 签 <span style={{ marginLeft: 8 }}>{entry.poem.form}</span></div>
          <Seal char1={c1} char2={c2} theme={theme} size={42} rotate={-4} />
        </div>
        <div className="serif" style={{ fontSize: 28, color: theme.text, letterSpacing: 8, marginTop: 16, paddingLeft: '0.5em' }}>{entry.poem.title}</div>
        <div style={{ width: 28, height: 1, background: theme.accent, margin: '18px auto 24px' }} />
        <PoemBody lines={entry.poem.lines} size={21} theme={theme} />
        <div style={{ fontSize: 11, color: theme.textMute, marginTop: 28, letterSpacing: 1.5 }}>根据本篇日记生成 · DEEPSEEK</div>
      </div> : <div style={{ padding: '116px 32px 32px', background: theme.paper, borderBottom: `0.5px solid ${theme.line}` }}>
        <div style={{ fontSize: 10, letterSpacing: 4, color: theme.textMute, fontWeight: 600 }}>本 篇 尚 未 求 诗</div>
        <div className="serif" style={{ fontSize: 17, color: theme.textSoft, lineHeight: 1.85, marginTop: 16 }}>没有也没关系，日记本身已是这一日的诗。</div>
      </div>}
      <div style={{ padding: '20px 32px 0', display: 'flex', flexWrap: 'wrap', gap: '6px 14px', color: theme.textSoft, fontSize: 12 }}>
        <span style={{ fontSize: 17 }}>{entry.mood}</span><span>{entry.date.replace(/-/g, '.')}</span><span>·</span><span>{entry.weekday}</span><span>·</span><span>{entry.time}</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><IconPin color={theme.textSoft} size={11} />{entry.place}</span>
      </div>
      <div style={{ padding: '28px 32px 100px' }}>
        {entry.title && <div className="serif" style={{ fontSize: 22, color: theme.text, letterSpacing: 2, marginBottom: 18 }}>{entry.title}</div>}
        <div style={{ fontSize: 10, letterSpacing: 4, color: theme.textMute, fontWeight: 600, marginBottom: 14 }}>日 记 正 文</div>
        <div className="serif" style={{ fontSize: 16, lineHeight: 2, color: theme.text, letterSpacing: 0.4, whiteSpace: 'pre-wrap' }}>{entry.body}</div>
      </div>
    </Screen>
  );
}

function LiveSettings({ theme, themeKey, onTheme, sync, demo, onTab }) {
  return (
    <Screen theme={theme} tab="settings" onTab={onTab}>
      <div style={{ padding: '64px 24px 24px' }}>
        <div style={{ fontSize: 11, letterSpacing: 3, color: theme.textMute }}>SETTINGS</div>
        <div className="serif" style={{ fontSize: 30, fontWeight: 600, marginTop: 4 }}>我</div>
      </div>
      <div style={{ margin: '0 18px 22px', background: theme.paper, border: `0.5px solid ${theme.line}`, borderRadius: 18, padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: 22, background: theme.accent, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>签</div>
          <div>
            <div style={{ fontSize: 15, color: theme.text }}>匿名日记账户</div>
            <div style={{ fontSize: 11.5, color: theme.textMute, marginTop: 4 }}>{demo ? '当前正在浏览示例' : sync.mode === 'firebase' ? 'Firebase 云同步已开启' : '当前保存在本机浏览器'}</div>
          </div>
        </div>
      </div>
      <div style={{ padding: '0 24px 9px', fontSize: 10, letterSpacing: 4, color: theme.textMute }}>主 题 皮 肤</div>
      <div style={{ margin: '0 16px 22px', background: theme.surface, borderRadius: 16, padding: 14, display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 9 }}>
        {[['celadon', '青瓷'], ['macaron', '马卡龙'], ['mandela', '曼德拉']].map(([key, label]) => {
          const swatch = window.THEMES[key];
          return <button key={key} onClick={() => onTheme(key)} style={{ border: themeKey === key ? `1.5px solid ${theme.text}` : `0.5px solid ${theme.line}`, borderRadius: 13, background: swatch.paper, padding: '16px 5px', color: swatch.text, cursor: 'pointer', fontFamily: 'inherit' }}>
            <div className="serif" style={{ fontSize: 18, color: swatch.accent }}>诗</div><div style={{ fontSize: 11, marginTop: 8 }}>{label}</div>
          </button>;
        })}
      </div>
      <div style={{ padding: '0 24px 9px', fontSize: 10, letterSpacing: 4, color: theme.textMute }}>连 接 状 态</div>
      <div style={{ margin: '0 16px', background: theme.surface, borderRadius: 16, overflow: 'hidden' }}>
        <StatusRow theme={theme} label="日记保存" value={sync.mode === 'firebase' ? 'Firebase' : sync.mode === 'loading' ? '连接中' : '本地存储'} />
        <StatusRow theme={theme} label="摇签求诗" value={sync.deepseekEnabled === false ? '未配置 DeepSeek' : 'DeepSeek'} />
        <a href="/design.html" target="_blank" style={{ textDecoration: 'none' }}><StatusRow theme={theme} label="查看原始设计画布" value="打开" last /></a>
      </div>
      <div style={{ height: 110 }} />
    </Screen>
  );
}

function StatusRow({ theme, label, value, last }) {
  return <div style={{ minHeight: 52, padding: '0 18px', display: 'flex', alignItems: 'center', borderBottom: last ? 'none' : `0.5px solid ${theme.line}` }}>
    <div style={{ flex: 1, color: theme.text, fontSize: 14 }}>{label}</div><div style={{ color: theme.textMute, fontSize: 12 }}>{value}</div>
  </div>;
}

function RuntimeApp() {
  const samples = React.useMemo(() => window.ENTRIES.map((entry) => ({ ...entry, hasPoem: true })), []);
  const [themeKey, setThemeKey] = React.useState(() => localStorage.getItem('poem-diary.theme') || 'celadon');
  const [entries, setEntries] = React.useState(samples);
  const [demo, setDemo] = React.useState(true);
  const [sync, setSync] = React.useState({ mode: 'loading', deepseekEnabled: true });
  const [route, setRoute] = React.useState({ name: 'home' });
  const [composeDraft, setComposeDraft] = React.useState(null);
  const [pending, setPending] = React.useState(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const theme = window.THEMES[themeKey] || window.THEMES.celadon;

  React.useEffect(() => {
    window.DiaryServices.init().then((result) => {
      setSync(result);
      if (result.entries && result.entries.length) {
        setEntries(result.entries);
        setDemo(false);
      }
    });
  }, []);

  const changeTheme = (key) => {
    localStorage.setItem('poem-diary.theme', key);
    setThemeKey(key);
  };

  const save = async (entry) => {
    setBusy(true);
    setError('');
    try {
      await window.DiaryServices.saveEntry(entry);
      setEntries((current) => demo ? [entry] : [entry, ...current.filter((item) => item.id !== entry.id)]);
      setDemo(false);
      setComposeDraft(null);
      setPending(null);
      setRoute({ name: 'home' });
    } catch (saveError) {
      setError(`保存失败：${saveError.message}`);
      setRoute({ name: 'compose' });
    } finally {
      setBusy(false);
    }
  };

  const saveWithoutPoem = (draft) => {
    const placeholder = { title: draft.title.trim() || '未题', form: '未求诗', lines: ['日记本身已是诗'] };
    save(createEntry(draft, placeholder, false));
  };

  const requestPoem = async (draft, reuseEntry) => {
    const base = reuseEntry || createEntry(draft, { title: '候签', form: '五绝', lines: ['风来翻旧页', '墨静候新诗', '灯下存心事', '此时尚未知'] }, true);
    setComposeDraft(draft);
    setPending({ entry: base, state: 'generating', error: '' });
    setRoute({ name: 'shake' });
    try {
      const poem = await window.DiaryServices.generatePoem(base);
      setPending({ entry: { ...base, title: draft.title.trim() || poem.title, poem, hasPoem: true }, state: 'done', error: '' });
    } catch (poemError) {
      setPending({ entry: base, state: 'error', error: poemError.message });
    }
  };

  const onTab = (name) => {
    setError('');
    if (name === 'compose') {
      setComposeDraft(null);
      setRoute({ name: 'compose' });
    } else {
      setRoute({ name });
    }
  };

  let screen;
  if (route.name === 'search') {
    screen = <LiveSearch theme={theme} entries={entries} onClose={() => setRoute({ name: 'home' })} onOpen={(id) => setRoute({ name: 'detail', id })} />;
  } else if (route.name === 'compose') {
    screen = <LiveCompose theme={theme} initial={composeDraft} busy={busy} error={error}
      onClose={(draft) => { setComposeDraft(draft); setRoute({ name: 'home' }); }}
      onSave={saveWithoutPoem} onPoem={(draft) => requestPoem(draft)} />;
  } else if (route.name === 'shake' && pending) {
    screen = <PoemShake theme={theme} {...pending}
      onCancel={() => setRoute({ name: 'compose' })}
      onRegen={() => requestPoem(composeDraft, pending.entry)}
      onAccept={() => save(pending.entry)} />;
  } else if (route.name === 'detail') {
    const entry = entries.find((item) => item.id === route.id) || entries[0];
    screen = <LiveDetail theme={theme} entry={entry} onBack={() => setRoute({ name: 'home' })} />;
  } else if (route.name === 'timeline') {
    screen = <Timeline theme={theme} entries={entries} onOpen={(id) => setRoute({ name: 'detail', id })} onTab={onTab} />;
  } else if (route.name === 'hex') {
    screen = <Hexagrams theme={theme} onTab={onTab} />;
  } else if (route.name === 'settings') {
    screen = <LiveSettings theme={theme} themeKey={themeKey} onTheme={changeTheme} sync={sync} demo={demo} onTab={onTab} />;
  } else {
    screen = <LiveHome theme={theme} entries={entries} demo={demo} sync={sync}
      onOpen={(id) => setRoute({ name: 'detail', id })} onSearch={() => setRoute({ name: 'search' })} onTab={onTab} />;
  }
  return <AppFrame>{screen}</AppFrame>;
}

ReactDOM.createRoot(document.getElementById('root')).render(<RuntimeApp />);
