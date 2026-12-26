import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Battery, BookOpen, Camera, ChevronRight, Home, Languages, Map as MapIcon, MapPin, Music, Search, Settings, Signal, Square, Star, Type, User, Volume2, Wifi, X } from 'lucide-react';
import { translations, ACTIVITIES_DATA, MAP_POINTS_DATA } from './data.js';
import { setMusic } from './music.js';

// ---------- 儲存：全部留在使用者自己的瀏覽器 ----------
const KEY = 'grandpa-story-v1';
const DEFAULTS = {
    lang: 'zh', size: 0, speed: 0, favorites: [], photos: {},
    visits: [{ id: 1, time: '2023-10-24' }, { id: 2, time: '2023-10-25' }],
};
function load() {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return DEFAULTS; }
}
function store(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}

// 照片先縮小再存，避免塞滿瀏覽器的儲存空間
async function shrink(file) {
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * k);
        canvas.height = Math.round(img.naturalHeight * k);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.8);
    } finally { URL.revokeObjectURL(url); }
}

const canSpeak = 'speechSynthesis' in window;
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const pointOf = id => MAP_POINTS_DATA.find(p => p.id === id);

// ---------- 水彩暈染背景 ----------
const WatercolorBg = () => (
    <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-[10%] -left-[10%] w-[70%] h-[40%] bg-[#dcedc8] rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob"></div>
        <div className="absolute top-[5%] -right-[10%] w-[60%] h-[40%] bg-[#fff9c4] rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000"></div>
        <div className="absolute -bottom-[10%] -left-[10%] w-[60%] h-[40%] bg-[#ffe0b2] rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-4000"></div>
        <div className="absolute -bottom-[5%] -right-[10%] w-[70%] h-[40%] bg-[#b2dfdb] rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob"></div>
    </div>
);

const FavButton = ({ on, onClick, t }) => (
    <button type="button" onClick={onClick} aria-pressed={on} className="flex-1 py-2.5 rounded-xl font-bold text-sm border-2 border-[#d7ccc8] text-[#5d4037] bg-white flex items-center justify-center gap-1.5 active:scale-95 transition-transform">
        <Star size={18} className={on ? 'text-[#f9a825]' : 'text-[#8d6e63]'} fill={on ? 'currentColor' : 'none'} />{on ? t('removeFav') : t('addFav')}
    </button>
);

// ---------- 彈窗 ----------
function Modal({ icon, title, label, onClose, t, children }) {
    const box = useRef(null);
    useEffect(() => {
        const before = document.activeElement;
        box.current.focus();
        const onKey = e => {
            if (e.key === 'Escape') onClose();
            if (e.key !== 'Tab') return;
            const all = box.current.querySelectorAll('button:not(:disabled)');
            const first = all[0], last = all[all.length - 1];
            if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        };
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('keydown', onKey); before?.focus?.(); };
    }, []);
    return (
        <div className="absolute inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
            <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label || title} className="bg-[#fff9f0] w-full max-w-xs max-h-full overflow-y-auto scrollbar-hide rounded-3xl shadow-2xl border-4 border-[#8d6e63] animate-fade-in relative outline-none">
                <button type="button" onClick={onClose} aria-label={t('close')} className="absolute top-2 right-2 text-[#6d4c41] hover:text-[#5d4037] bg-white/60 rounded-full p-2"><X size={24} /></button>
                {icon && <div className="bg-[#eaf8e6] p-6 flex flex-col items-center border-b-2 border-[#d7ccc8]">
                    <div className="text-6xl mb-2 drop-shadow-md" aria-hidden="true">{icon}</div>
                    <h3 className="text-2xl font-bold text-[#5d4037] text-center">{title}</h3>
                </div>}
                <div className={icon ? 'p-6' : 'p-6 pt-12'}>{children}</div>
            </div>
        </div>
    );
}

function App() {
    const [data, setData] = useState(load);
    const [tab, setTab] = useState('home');
    const [modal, setModal] = useState(null);       // {kind:'point'|'activity', id} 或 {kind:'favorites'|'reset'}
    const [toast, setToast] = useState('');
    const [music, setMusicOn] = useState(false);
    const [speaking, setSpeaking] = useState(false);
    const [now, setNow] = useState(() => new Date());
    const toastTimer = useRef();
    const scroller = useRef(null);

    const t = key => translations[data.lang][key] ?? key;
    const latest = useRef(data);
    const patch = change => {
        const next = { ...latest.current, ...(typeof change === 'function' ? change(latest.current) : change) };
        latest.current = next;
        setData(next);
        return store(next);
    };
    const notify = msg => { clearTimeout(toastTimer.current); setToast(msg); toastTimer.current = setTimeout(() => setToast(''), 3500); };

    useEffect(() => { const id = setInterval(() => setNow(new Date()), 5000); return () => clearInterval(id); }, []);
    useEffect(() => {
        document.documentElement.lang = data.lang === 'zh' ? 'zh-Hant-TW' : 'en';
        document.documentElement.style.fontSize = [16, 18, 20][data.size] + 'px';
    }, [data.lang, data.size]);
    useEffect(() => { if (scroller.current) scroller.current.scrollTop = 0; }, [tab]);

    // 朗讀使用瀏覽器內建語音；關掉彈窗、換語言或離開頁面就停止
    const hush = () => { if (canSpeak) speechSynthesis.cancel(); setSpeaking(false); };
    useEffect(() => { hush(); return hush; }, [modal, data.lang, tab]);
    const speak = text => {
        if (speaking) return hush();
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = data.lang === 'zh' ? 'zh-TW' : 'en-US';
        u.rate = [0.7, 0.95, 1.2][data.speed];
        const voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === u.lang);
        if (voice) u.voice = voice;
        u.onend = u.onerror = () => setSpeaking(false);
        setSpeaking(true);
        speechSynthesis.speak(u);
    };

    const isVisited = id => data.visits.some(v => v.id === id);
    const isFav = key => data.favorites.includes(key);
    const toggleFav = key => patch({ favorites: isFav(key) ? data.favorites.filter(k => k !== key) : [...data.favorites, key] });
    const toggleLang = () => patch({ lang: data.lang === 'zh' ? 'en' : 'zh' });
    const checkIn = point => {
        patch({ visits: [{ id: point.id, time: today() }, ...data.visits] });
        setModal(null);
        notify(`${t('arrivedMsg')}${t(point.nameKey)}${t('arrivedSuffix')}`);
    };
    const addPhoto = async (id, file) => {
        if (!file) return;
        try {
            const image = await shrink(file);
            if (!patch(d => ({ photos: { ...d.photos, [id]: image } }))) notify(t('photoFull'));
        } catch { notify(t('photoBad')); }
    };
    const removePhoto = id => { const photos = { ...data.photos }; delete photos[id]; patch({ photos }); };
    const toggleMusic = () => { setMusic(!music); setMusicOn(!music); };
    const reset = () => { try { localStorage.removeItem(KEY); } catch { /* 無需處理 */ } setMusic(false); setMusicOn(false); latest.current = DEFAULTS; setData(DEFAULTS); setModal(null); setTab('home'); };

    const openPoint = id => setModal({ kind: 'point', id });
    const openActivity = id => setModal({ kind: 'activity', id });
    const point = modal?.kind === 'point' && pointOf(modal.id);
    const activity = modal?.kind === 'activity' && ACTIVITIES_DATA.find(a => a.id === modal.id);

    return (
        <div className="device">
            <div className="screen bg-[#eaf8e6]">
                <div className="statusbar" aria-hidden="true">
                    <div className="w-12 text-center">{now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</div>
                    <div className="flex gap-2 items-center"><Signal size={16} /><Wifi size={16} /><Battery size={20} fill="currentColor" /></div>
                    <div className="island"></div>
                </div>

                <button type="button" onClick={toggleLang} aria-label={t('switchLang')} className="langbtn absolute right-5 z-40 bg-white/90 p-3 rounded-full shadow-md text-[#5d4037] hover:bg-white transition-colors active:scale-95"><Languages size={20} /></button>

                {tab === 'map'
                    ? <MapView onPointClick={openPoint} isVisited={isVisited} t={t} />
                    : <main ref={scroller} className="content flex-1 overflow-y-auto scrollbar-hide">
                        {tab === 'home' && <HomeView t={t} openPoint={openPoint} openActivity={openActivity} />}
                        {tab === 'journal' && <JournalView data={data} t={t} addPhoto={addPhoto} removePhoto={removePhoto} />}
                        {tab === 'settings' && <SettingsView data={data} patch={patch} t={t} music={music} toggleMusic={toggleMusic} toggleLang={toggleLang} open={kind => setModal({ kind })} />}
                    </main>}

                <nav className="navbar absolute bottom-0 w-full bg-white/95 backdrop-blur-md border-t border-[#c6e5c3] flex justify-around items-start pt-2 px-2 z-40">
                    {[['home', Home, 'navHome'], ['map', MapIcon, 'navMap'], ['journal', BookOpen, 'navJournal'], ['settings', Settings, 'navSettings']].map(([key, Icon, label]) => (
                        <button type="button" key={key} onClick={() => setTab(key)} aria-current={tab === key ? 'page' : undefined} className={`flex flex-col items-center justify-center min-w-16 transition-all duration-300 ${tab === key ? 'text-[#4f6b18] -translate-y-0.5' : 'text-gray-500'}`}>
                            <span className={`p-1.5 rounded-2xl ${tab === key ? 'bg-[#eaf8e6] shadow-sm' : ''}`}><Icon size={24} /></span>
                            <span className="text-[12px] leading-4 mt-0.5 font-medium">{t(label)}</span>
                        </button>
                    ))}
                </nav>
                <div className="indicator" aria-hidden="true"></div>

                {point && <Modal icon={point.icon} title={t(point.nameKey)} onClose={() => setModal(null)} t={t}>
                    <p className="text-[#5d4037] text-base leading-relaxed mb-5">{t(point.descKey)}</p>
                    <div className="flex gap-2 mb-3">
                        {canSpeak && <button type="button" onClick={() => speak(`${t(point.nameKey)}。${t(point.descKey)}`)} className="flex-1 py-2.5 rounded-xl font-bold text-sm bg-[#dcedc8] text-[#3e5512] flex items-center justify-center gap-1.5 active:scale-95 transition-transform">{speaking ? <Square size={16} fill="currentColor" /> : <Volume2 size={18} />}{speaking ? t('stop') : t('listen')}</button>}
                        <FavButton on={isFav('p' + point.id)} onClick={() => toggleFav('p' + point.id)} t={t} />
                    </div>
                    <button type="button" onClick={() => checkIn(point)} disabled={isVisited(point.id)} className={`w-full py-3 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-transform ${isVisited(point.id) ? 'bg-[#e0e0e0] text-gray-600' : 'bg-[#795548] text-white shadow-md hover:bg-[#6d4c41] active:scale-95'}`}>{isVisited(point.id) ? t('visited') : t('btnCheckIn')}</button>
                </Modal>}

                {activity && <Modal icon={activity.icon} title={t(activity.titleKey)} onClose={() => setModal(null)} t={t}>
                    <p className="text-[#5d4037] text-base mb-1 flex items-center gap-1.5"><MapPin size={16} />{t(activity.locationKey)}</p>
                    <p className="text-[#4f6b18] font-bold text-sm mb-5">{t(activity.dateKey)} | {t(activity.typeKey)}</p>
                    <div className="flex"><FavButton on={isFav('a' + activity.id)} onClick={() => toggleFav('a' + activity.id)} t={t} /></div>
                </Modal>}

                {modal?.kind === 'favorites' && <Modal label={t('setFavorites')} onClose={() => setModal(null)} t={t}>
                    <h3 className="text-xl font-bold text-[#5d4037] mb-3">{t('setFavorites')}</h3>
                    {data.favorites.length === 0 && <p className="text-[#6d4c41]">{t('noFav')}</p>}
                    <ul>{data.favorites.map(key => {
                        const id = Number(key.slice(1)), place = key[0] === 'p';
                        const item = place ? pointOf(id) : ACTIVITIES_DATA.find(a => a.id === id);
                        return item && <li key={key}><button type="button" onClick={() => (place ? openPoint : openActivity)(id)} className="w-full flex items-center gap-3 py-3 border-b border-[#e6dcd3] text-left text-[#5d4037] font-medium"><span className="text-2xl" aria-hidden="true">{item.icon}</span><span className="flex-1">{t(place ? item.nameKey : item.titleKey)}</span><ChevronRight size={16} /></button></li>;
                    })}</ul>
                </Modal>}

                {modal?.kind === 'reset' && <Modal label={t('reset')} onClose={() => setModal(null)} t={t}>
                    <p className="text-[#5d4037] text-base leading-relaxed mb-5">{t('resetAsk')}</p>
                    <div className="flex gap-2">
                        <button type="button" onClick={() => setModal(null)} className="flex-1 py-3 rounded-xl font-bold border-2 border-[#d7ccc8] text-[#5d4037] bg-white">{t('cancel')}</button>
                        <button type="button" onClick={reset} className="flex-1 py-3 rounded-xl font-bold bg-[#a63d2f] text-white">{t('reset')}</button>
                    </div>
                </Modal>}

                <div role="status" className="absolute inset-x-4 toast z-[80] flex justify-center pointer-events-none">{toast && <div className="bg-[#5d4037] text-white px-4 py-2 rounded-2xl shadow-lg text-sm animate-fade-in">{toast}</div>}</div>
            </div>
        </div>
    );
}

// ---------- 首頁 ----------
function HomeView({ t, openPoint, openActivity }) {
    const [query, setQuery] = useState('');
    const [all, setAll] = useState(false);
    const q = query.trim().toLowerCase();
    const hit = (...keys) => keys.some(k => t(k).toLowerCase().includes(q));
    const activities = q ? ACTIVITIES_DATA.filter(a => hit(a.titleKey, a.locationKey, a.typeKey)) : all ? ACTIVITIES_DATA : ACTIVITIES_DATA.slice(0, 3);
    const places = q ? MAP_POINTS_DATA.filter(p => hit(p.nameKey, p.descKey)) : [];
    return (
        <div className="relative min-h-full px-6 py-4 pb-8">
            <WatercolorBg />
            <div className="relative z-10">
                <div className="flex flex-col items-center mb-8 animate-fade-in">
                    <h1 className="text-4xl font-black text-[#3e2723] tracking-[0.15em] drop-shadow-md my-4 mt-8">阿公講古</h1>
                    <p className="text-[#6d4c41] font-medium text-xs mt-1 tracking-widest text-center">{t('subtitle')}</p>
                </div>
                <div className="relative mb-8 group">
                    <input type="search" value={query} onChange={e => setQuery(e.target.value)} aria-label={t('searchPlaceholder')} placeholder={t('searchPlaceholder')} className="w-full bg-white/90 h-12 rounded-full pl-10 pr-4 shadow-sm border-2 border-transparent focus:border-[#7a9b3a] focus:outline-none transition-all text-[#5d4037] placeholder-gray-500 text-base" />
                    <div className="absolute left-3 top-0 h-12 flex items-center text-gray-500 pointer-events-none"><Search size={18} /></div>
                </div>

                {q && activities.length + places.length === 0 && <p className="text-center text-[#6d4c41] mt-10">{t('noResult')}</p>}

                {activities.length > 0 && <>
                    <div className="mb-4 flex justify-between items-center">
                        <h2 className="text-lg font-bold text-[#5d4037]">{t('recentActivities')}</h2>
                        {!q && <button type="button" onClick={() => setAll(!all)} aria-expanded={all} className="text-sm text-[#4f6b18] font-bold py-2 pl-4">{all ? t('collapse') : t('viewAll')}</button>}
                    </div>
                    <div className="space-y-4 pb-4">{activities.map(a => <Card key={a.id} icon={a.icon} title={t(a.titleKey)} sub={t(a.locationKey)} tag={`${t(a.dateKey)} | ${t(a.typeKey)}`} onClick={() => openActivity(a.id)} />)}</div>
                </>}
                {places.length > 0 && <>
                    <h2 className="text-lg font-bold text-[#5d4037] my-4">{t('places')}</h2>
                    <div className="space-y-4 pb-4">{places.map(p => <Card key={p.id} icon={p.icon} title={t(p.nameKey)} sub={t(p.descKey)} onClick={() => openPoint(p.id)} />)}</div>
                </>}
            </div>
        </div>
    );
}

const Card = ({ icon, title, sub, tag, onClick }) => (
    <button type="button" onClick={onClick} className="w-full text-left bg-white/90 p-4 rounded-2xl shadow-sm border-b-4 border-[#c6e5c3] flex items-center gap-4 transition-transform active:scale-95">
        <span className="w-14 h-14 bg-[#f1f8e9] rounded-xl flex items-center justify-center text-2xl shadow-inner flex-shrink-0" aria-hidden="true">{icon}</span>
        <span className="flex-1 min-w-0">
            <span className="block font-bold text-[#5d4037] text-base">{title}</span>
            <span className="flex items-center text-gray-600 text-xs mt-1"><MapPin size={12} className="mr-1 flex-shrink-0" /><span className="truncate">{sub}</span></span>
            {tag && <span className="text-[#4f6b18] text-xs font-bold mt-2 bg-[#eaf8e6] inline-block px-2 py-1 rounded-md">{tag}</span>}
        </span>
    </button>
);

// ---------- 地圖 ----------
const ROUTE = 'M 20 85 C 50 85, 50 75, 80 65 C 90 60, 80 50, 60 50 C 40 50, 20 45, 30 40 C 40 35, 70 25, 80 15';
function MapView({ onPointClick, isVisited, t }) {
    const dots = useMemo(() => Array.from({ length: 20 }, () => ({ width: Math.random() * 6 + 2, height: Math.random() * 6 + 2, top: Math.random() * 100 + '%', left: Math.random() * 100 + '%' })), []);
    return (
        <main className="absolute inset-0 bg-[#eaf8e6] overflow-hidden">
            <div className="maphead absolute left-6 z-10">
                <h2 className="text-2xl font-bold text-[#5d4037]">{t('mapTitle')}</h2>
                <p className="text-xs text-[#6d4c41]">{t('mapSubtitle')}</p>
            </div>
            <div className="absolute inset-0 opacity-30 pointer-events-none">{dots.map((style, i) => <div key={i} className="absolute bg-white rounded-full" style={style} />)}</div>
            <div className="maparea absolute w-full left-0">
                <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-40" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" stroke="#c5e1a5" strokeWidth="0.5" aria-hidden="true">
                    {['M -20 30 Q 30 20 60 0', 'M -10 40 Q 30 30 50 0', 'M 0 50 Q 30 40 40 0', 'M 40 100 Q 60 70 110 80', 'M 50 100 Q 70 80 110 90', 'M 10 70 C 40 60, 60 80, 90 40', 'M 0 80 C 30 70, 50 90, 100 50'].map(d => <path key={d} d={d} />)}
                    <ellipse cx="20" cy="20" rx="10" ry="5" transform="rotate(-20 20 20)" /><ellipse cx="80" cy="80" rx="15" ry="8" transform="rotate(10 80 80)" />
                </svg>
                <svg className="absolute top-0 left-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden="true">
                    <path d={ROUTE} stroke="#aed581" strokeWidth="6" strokeLinecap="round" opacity="0.6" />
                    <path d={ROUTE} stroke="#ffffff" strokeWidth="0.8" strokeDasharray="2 2" opacity="0.5" />
                </svg>
                {MAP_POINTS_DATA.map(p => {
                    const seen = isVisited(p.id);
                    return (
                        <div key={p.id} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${p.x}%`, top: `${p.y}%` }}>
                            <button type="button" onClick={() => onPointClick(p.id)} className="flex flex-col items-center transition-transform duration-300 hover:scale-105 active:scale-95">
                                <span aria-hidden="true" className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow-lg border-2 border-white ${seen ? 'bg-[#ffecb3] animate-float' : 'bg-[#8d6e63] grayscale opacity-90'}`}>{p.icon}</span>
                                <span className={`-mt-2 z-10 px-2 rounded-md text-xs font-bold whitespace-nowrap shadow-sm ${seen ? 'bg-white text-[#5d4037]' : 'bg-[#5d4037] text-white'}`}>{t(p.nameKey)}</span>
                            </button>
                        </div>
                    );
                })}
            </div>
        </main>
    );
}

// ---------- 遊記 ----------
function JournalView({ data, t, addPhoto, removePhoto }) {
    const text = id => id === 1 ? t('initJournalContent') : id === 2 ? t('secondJournalContent') : `${t('newJournalContentPrefix')}${t(pointOf(id).nameKey)}${t('newJournalContentSuffix')}`;
    return (
        <div className="relative min-h-full px-6 py-4 pb-10 pt-8">
            <WatercolorBg />
            <div className="relative z-10">
                <div className="flex items-center gap-3 mb-6 pr-12 flex-wrap">
                    <h2 className="text-2xl font-bold text-[#5d4037]">{t('journalTitle')}</h2>
                    <div className="bg-[#fff3e0] text-[#a34f00] px-3 py-1 rounded-full text-xs font-bold">{t('journalCollected')} {data.visits.length} {t('journalCountSuffix')}</div>
                </div>
                <div className="relative border-l-4 border-[#c6e5c3] ml-1 space-y-8">
                    {data.visits.map(({ id, time }) => {
                        const p = pointOf(id), name = t(p.nameKey), photo = data.photos[id];
                        return (
                            <article key={id} className="relative pl-6">
                                <div className="absolute -left-[14px] top-0 w-6 h-6 bg-[#aed581] border-4 border-white rounded-full shadow-sm"></div>
                                <div className="bg-white/90 rounded-2xl p-5 shadow-sm border-b-4 border-[#e0e0e0]">
                                    <div className="flex justify-between items-start gap-2 mb-3">
                                        <div className="flex items-center gap-2"><span className="text-2xl" aria-hidden="true">{p.icon}</span><h3 className="font-bold text-[#5d4037] text-base">{name}</h3></div>
                                        <span className="text-xs text-gray-600 bg-gray-100 px-2 py-1 rounded-md whitespace-nowrap">{time}</span>
                                    </div>
                                    <p className="text-[#6d4c41] text-sm leading-relaxed">{text(id)}</p>
                                    {photo
                                        ? <div className="relative mt-4"><img src={photo} alt={name + t('photoOf')} className="w-full rounded-xl" /><button type="button" onClick={() => removePhoto(id)} aria-label={t('removePhoto')} className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-2"><X size={18} /></button></div>
                                        : <label className="photo mt-4 h-28 bg-gray-100/50 rounded-xl flex items-center justify-center text-gray-600 border-2 border-dashed border-gray-300 hover:bg-gray-50 transition-colors cursor-pointer"><Camera size={20} className="mr-2" /><span className="text-sm">{t('addPhoto')}</span><input type="file" accept="image/*" className="sr-only" onChange={e => { addPhoto(id, e.target.files[0]); e.target.value = ''; }} /></label>}
                                </div>
                            </article>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

// ---------- 設定 ----------
function SettingsView({ data, patch, t, music, toggleMusic, toggleLang, open }) {
    return (
        <div className="relative min-h-full px-6 py-4 pb-10 pt-8">
            <WatercolorBg />
            <div className="relative z-10">
                <h2 className="text-2xl font-bold text-[#5d4037] mb-6">{t('settingsTitle')}</h2>
                <div className="bg-[#5d4037] rounded-2xl p-6 text-white mb-8 flex items-center gap-4 shadow-lg">
                    <div className="w-14 h-14 bg-white/20 rounded-full flex items-center justify-center"><User size={28} /></div>
                    <div><h3 className="font-bold text-lg">{t('accountName')}</h3><p className="text-white/80 text-xs">{t('accountLevel')}</p></div>
                </div>
                <div className="bg-white/90 rounded-2xl shadow-sm overflow-hidden">
                    <Item icon={Type} title={t('setFontSize')} value={t('sizes')[data.size]} onClick={() => patch({ size: (data.size + 1) % 3 })} />
                    {canSpeak && <Item icon={Volume2} title={t('setSpeed')} value={t('speeds')[data.speed]} onClick={() => patch({ speed: (data.speed + 1) % 3 })} />}
                    <Item icon={Music} title={t('setBgMusic')} value={music ? t('setValueMusic') : t('off')} onClick={toggleMusic} toggle={music} />
                    <Item icon={Star} title={t('setFavorites')} value={String(data.favorites.length)} onClick={() => open('favorites')} arrow />
                    <Item icon={BookOpen} title={t('setLanguage')} value={t('setValueLang')} onClick={toggleLang} />
                </div>
                <div className="mt-8 text-center">
                    <button type="button" onClick={() => open('reset')} className="text-[#5d4037] font-bold text-sm bg-[#eaf8e6] px-6 py-3 rounded-full hover:bg-[#dcedd9] transition-colors shadow-sm">{t('reset')}</button>
                    <p className="text-xs text-gray-600 mt-4">{t('version')}</p>
                </div>
            </div>
        </div>
    );
}

const Item = ({ icon: Icon, title, value, onClick, toggle, arrow }) => (
    <button type="button" onClick={onClick} aria-pressed={toggle} className="w-full flex items-center justify-between gap-3 p-4 border-b border-gray-100 last:border-0 hover:bg-gray-50 transition-colors text-left">
        <span className="flex items-center gap-3 text-[#5d4037]"><Icon size={18} className="text-[#7a9b3a] flex-shrink-0" /><span className="font-medium text-sm">{title}</span></span>
        <span className="flex items-center gap-2 text-sm text-gray-600">{value}
            {toggle !== undefined && <span className={`w-9 h-5 rounded-full relative transition-colors ${toggle ? 'bg-[#7a9b3a]' : 'bg-gray-400'}`}><span className={`absolute top-1 w-3 h-3 bg-white rounded-full transition-all ${toggle ? 'right-1' : 'right-5'}`}></span></span>}
            {arrow && <ChevronRight size={16} />}
        </span>
    </button>
);

// 電腦與平板顯示 iPhone 外框，視窗較矮時等比例縮小；手機直接全螢幕
function fit() {
    const framed = innerWidth >= 520 && innerHeight >= 500;
    document.documentElement.classList.toggle('framed', framed);
    document.documentElement.style.setProperty('--fit', framed ? Math.min(1, (innerHeight - 24) / 852) : 1);
}
fit();
addEventListener('resize', fit);
createRoot(document.getElementById('root')).render(<App />);
