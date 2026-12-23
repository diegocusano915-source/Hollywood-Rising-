/** Roadmap 3 #3 — Photo Mode: offline canvas press cards, earned scenes,
 *  real PNG download, album + posting to Instagram/X. No online images. */
import React, { useMemo, useRef, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { photoScenes, computeCareerStats, PhotoRecord } from '../../services/legacyEngine';
import { X, Camera, Download, Lock, Check } from 'lucide-react';
import { THEMES } from '../../theme/colors';
const FILTERS = ['GOLD', 'NOIR', 'CYBER', 'GLOW', 'VINTAGE'] as const;
const filterCss: Record<string, string> = {
  GOLD: 'sepia(.25) saturate(1.25)', NOIR: 'grayscale(1) contrast(1.25)',
  CYBER: 'hue-rotate(70deg) saturate(1.8)', GLOW: 'brightness(1.12) saturate(1.5)', VINTAGE: 'sepia(.55) contrast(.92)',
};
export const PhotoModeModal: React.FC = () => {
  const { setActiveModal, player, saveData, settings, legacy, saveLegacyPhoto, postLegacyPhoto } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const stats = computeCareerStats(saveData.releasedMovies || [], saveData.bookedProjects || [], saveData.trophies || [], saveData.awardHistory || [], player.awardsWon || 0);
  const scenes = useMemo(() => photoScenes({
    released: stats.released, awardsWon: stats.awardsWon, nominations: stats.nominations,
    studioOwned: !!player.empire?.indieStudioOwned, properties: player.empire?.realEstateUnits || 0,
    fameXp: player.fameXp || 0, partner: !!player.activeRelationshipId,
  }), [stats.released, stats.awardsWon, stats.nominations, player]);
  const [sceneId, setSceneId] = useState('STREET');
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('GOLD');
  const [caption, setCaption] = useState(`${player.firstName} ${player.lastName} — Hollywood Rising`);
  const [msg, setMsg] = useState<string | null>(null);
  const [lastPhotoId, setLastPhotoId] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scene = scenes.find((s) => s.id === sceneId && s.unlocked) || scenes[0];

  const draw = async (w = 1080, h = 1350): Promise<HTMLCanvasElement> => {
    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, scene.gradient[0]); grad.addColorStop(0.55, scene.gradient[1]); grad.addColorStop(1, scene.gradient[2]);
    ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    // spotlight beams + bokeh (all drawn offline)
    ctx.globalAlpha = 0.16; ctx.fillStyle = '#ffffff';
    for (const x of [w * 0.18, w * 0.5, w * 0.82]) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - w * 0.16, h * 0.78); ctx.lineTo(x + w * 0.16, h * 0.78); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 0.25;
    for (let i = 0; i < 42; i++) {
      const x = ((i * 173) % w); const y = ((i * 291) % Math.floor(h * 0.7)); const r = 6 + (i % 5) * 7;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.font = `${Math.floor(w * 0.16)}px serif`; ctx.textAlign = 'center';
    ctx.fillText(scene.emoji, w / 2, h * 0.34);
    // avatar (local/data URL only; failure just skips the portrait)
    try {
      const img = new Image();
      await new Promise<void>((resolve) => { img.onload = () => resolve(); img.onerror = () => resolve(); img.src = player.avatarUrl || ''; setTimeout(resolve, 900); });
      if (img.naturalWidth > 0) {
        ctx.save(); ctx.beginPath(); ctx.arc(w / 2, h * 0.52, w * 0.17, 0, Math.PI * 2); ctx.clip();
        ctx.filter = filterCss[filter];
        ctx.drawImage(img, w / 2 - w * 0.17, h * 0.52 - w * 0.17, w * 0.34, w * 0.34);
        ctx.restore(); ctx.filter = 'none';
        ctx.lineWidth = 10; ctx.strokeStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(w / 2, h * 0.52, w * 0.17, 0, Math.PI * 2); ctx.stroke();
      }
    } catch { /* portrait optional */ }
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    const barY = h * 0.76; ctx.fillRect(48, barY, w - 96, h * 0.17);
    ctx.strokeStyle = 'rgba(251,191,36,0.7)'; ctx.lineWidth = 3; ctx.strokeRect(48, barY, w - 96, h * 0.17);
    ctx.fillStyle = '#fbbf24'; ctx.font = `900 ${Math.floor(w * 0.032)}px system-ui`;
    ctx.fillText('HOLLYWOOD RISING™ PRESS', w / 2, barY + h * 0.045);
    ctx.fillStyle = '#ffffff'; ctx.font = `900 ${Math.floor(w * 0.045)}px system-ui`;
    ctx.fillText(scene.title.toUpperCase(), w / 2, barY + h * 0.095);
    ctx.fillStyle = '#fde68a'; ctx.font = `italic 600 ${Math.floor(w * 0.03)}px system-ui`;
    const cap = caption.length > 64 ? caption.slice(0, 64) + '…' : caption;
    ctx.fillText(`"${cap}"`, w / 2, barY + h * 0.14);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = `700 ${Math.floor(w * 0.026)}px system-ui`;
    ctx.fillText(`${player.firstName} ${player.lastName} · Week ${player.dateWeek}, ${player.dateYear} · ${filter}`, w / 2, h * 0.97);
    return canvas;
  };

  const makePhoto = async (): Promise<PhotoRecord> => {
    const canvas = await draw(540, 675);
    const thumb = canvas.toDataURL('image/jpeg', 0.72);
    return {
      id: `photo_${Date.now()}`, sceneId: scene.id, sceneTitle: scene.title, filter,
      caption, week: player.dateWeek, year: player.dateYear, thumbDataUrl: thumb, postedTo: [],
    };
  };
  const handleDownload = async () => {
    const canvas = await draw(1080, 1350);
    const a = document.createElement('a');
    a.download = `hollywood-rising-${scene.id.toLowerCase()}-w${player.dateWeek}.png`;
    a.href = canvas.toDataURL('image/png');
    document.body.appendChild(a); a.click(); a.remove();
    const photo = await makePhoto();
    saveLegacyPhoto(photo); setLastPhotoId(photo.id);
    setMsg('📸 PNG downloaded and saved to your album + Career History.');
  };
  const handleSaveOnly = async () => {
    const photo = await makePhoto();
    const r = saveLegacyPhoto(photo); setLastPhotoId(photo.id); setMsg(r.message);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/90 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-3xl rounded-3xl flex flex-col overflow-hidden border shadow-2xl max-h-[92vh]" style={{ backgroundColor: theme.cards, borderColor: theme.borderPrimary }}>
        <div className="p-4 flex items-center justify-between border-b shrink-0" style={{ backgroundColor: theme.headers, borderColor: theme.borderDark }}>
          <div className="flex items-center gap-3 text-amber-400">
            <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-400/30"><Camera className="w-5 h-5" /></div>
            <div><h2 className="text-base font-black text-white uppercase tracking-wider">Photo Mode & Press Capture</h2>
            <p className="text-[10px] text-amber-300">Offline press cards. Scenes unlock from your real career.</p></div>
          </div>
          <button onClick={() => setActiveModal('none')} className="p-1.5 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="relative rounded-3xl overflow-hidden border-2 border-amber-400/50 min-h-[300px] flex flex-col justify-between p-5"
            style={{ background: `linear-gradient(135deg, ${scene.gradient[0]}, ${scene.gradient[1]} 55%, ${scene.gradient[2]})`, filter: filterCss[filter] }}>
            <div className="flex justify-between"><span className="px-3 py-1.5 rounded-2xl bg-black/70 border border-amber-400/40 text-white font-black">👑 HOLLYWOOD RISING™ PRESS</span>
            <span className="px-3 py-1 rounded-xl bg-black/70 text-amber-300 font-mono font-bold">{player.dateYear} • Wk {player.dateWeek}</span></div>
            <div className="text-center"><div className="text-6xl">{scene.emoji}</div>
              {player.avatarUrl && <img src={player.avatarUrl} alt={player.firstName} className="w-28 h-28 rounded-full object-cover border-4 border-amber-400 mx-auto mt-2" />}
              <div className="inline-block mt-2 px-3 py-1 rounded-full bg-amber-400 text-black font-black uppercase">{player.firstName} {player.lastName}</div></div>
            <div className="p-4 rounded-2xl bg-black/80 border border-white/20 text-center">
              <h3 className="font-black text-white uppercase">{scene.title}</h3>
              <p className="text-amber-300 italic">"{caption}"</p></div>
          </div>
          <div>
            <span className="font-extrabold text-gray-300 uppercase block mb-2">Scene — earned unlocks only:</span>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {scenes.map((s) => (
                <button key={s.id} disabled={!s.unlocked} onClick={() => { setSceneId(s.id); setCaption(`${s.title} — ${player.firstName} ${player.lastName}`); }}
                  className={`p-2.5 rounded-2xl border text-left font-bold cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${scene.id === s.id ? 'bg-amber-400 text-black border-amber-300' : 'bg-black/40 text-gray-300 border-white/10'}`}>
                  <div>{s.emoji} {s.label}</div>
                  <div className="text-[10px] font-medium flex items-center gap-1">{s.unlocked ? <><Check className="w-3 h-3" />Unlocked</> : <><Lock className="w-3 h-3" />{s.requirement}</>}</div>
                </button>))}
            </div>
          </div>
          <div className="flex gap-2">{FILTERS.map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`flex-1 py-2 rounded-xl font-black border cursor-pointer ${filter === f ? 'bg-amber-400 text-black border-amber-300' : 'bg-black/40 text-gray-400 border-white/10'}`}>{f}</button>))}</div>
          <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={90}
            className="w-full bg-black/60 text-white border border-white/10 rounded-2xl px-3.5 py-2 focus:outline-none focus:border-amber-400" placeholder="Press caption…" />
          {msg && <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold">{msg}</div>}
          <div className="grid grid-cols-2 gap-2">
            <button onClick={handleDownload} className="py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-black font-black uppercase cursor-pointer flex items-center justify-center gap-2"><Download className="w-4 h-4" />Download PNG</button>
            <button onClick={handleSaveOnly} className="py-3.5 rounded-2xl bg-white/10 border border-white/20 text-white font-black uppercase cursor-pointer">Save to Album</button>
          </div>
          {lastPhotoId && <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setMsg(postLegacyPhoto(lastPhotoId, 'instagram').message)} className="py-2.5 rounded-2xl bg-pink-600 text-white font-black cursor-pointer">📸 Post to Instagram</button>
            <button onClick={() => setMsg(postLegacyPhoto(lastPhotoId, 'twitter').message)} className="py-2.5 rounded-2xl bg-black border border-white/30 text-white font-black cursor-pointer">𝕏 Post to X</button>
          </div>}
          {legacy.photos.length > 0 && <div>
            <span className="font-extrabold text-gray-300 uppercase block mb-2">📁 Album ({legacy.photos.length})</span>
            <div className="flex gap-2 overflow-x-auto pb-1">{legacy.photos.map((ph) => (
              <div key={ph.id} className="shrink-0 w-24">
                {ph.thumbDataUrl ? <img src={ph.thumbDataUrl} alt={ph.sceneTitle} className="w-24 h-30 object-cover rounded-xl border border-white/20" /> : <div className="w-24 h-30 rounded-xl bg-black/50 border border-white/20 grid place-items-center text-2xl">📸</div>}
                <div className="text-[10px] text-gray-400 mt-1 truncate">{ph.sceneTitle} · Wk {ph.week}{(ph.postedTo || []).length ? ` · posted ${(ph.postedTo || []).join('/')}` : ''}</div>
              </div>))}</div>
          </div>}
          <canvas ref={canvasRef} className="hidden" />
        </div>
      </div>
    </div>);
};
