/**
 * HOLLYWOOD RISING — STAR MATCH (Relationships rebuild, Option A)
 * Swipe deck with FIXED traits + real compatibility, dual-meter rolodex,
 * energy-priced conversations (no free spam), the full stage ladder with
 * live gate checklists, prenup clause builder, weeks-gated proposal &
 * wedding, and real pregnancy — conceive, carry 36-40 weeks, give birth
 * to a named child. Stages advance ONLY through the engine's gates.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { X, Heart, XCircle, Gift, Scale, Crown, Baby, ChevronLeft } from 'lucide-react';
import { GIFT_ITEMS, generateNpcProfiles } from '../../database/storageService';
import { Gender, GiftItem, NpcProfile, PrenupTerms } from '../../types/game';
import { RelationshipEngine, RELATIONSHIP_ACTIVITIES, CONVERSATION_TOPICS, SCHOOL_WEEKLY_COST, SCHOOL_EFFECT, WEDDING_VENUES, WEDDING_HALLS, WEDDING_RECEPTIONS, RING_STYLES, DRESS_STYLES, GIFT_REGISTRIES, ENGAGEMENT_WEEKS, MARRIAGE_WEEKS, KIDS_AFTER_MARRIAGE_WEEKS, MAX_CHILDREN } from '../../services/relationshipService';
import { NetworkService, getWealthBreakdown } from '../../services/networkService';

const STAGE_LADDER = ['Acquaintance', 'Friend', 'Close Friend', 'Dating', 'Exclusive', 'Partner', 'Engaged', 'Married'] as const;

const STAGE_GATES: Record<string, { aff: number; tru: number; wks: number; comp?: number }> = {
  Acquaintance: { aff: 30, tru: 25, wks: 2 },
  Friend: { aff: 50, tru: 40, wks: 4 },
  'Close Friend': { aff: 65, tru: 55, wks: 4, comp: 45 },
  Dating: { aff: 75, tru: 70, wks: 6 },
  Exclusive: { aff: 85, tru: 80, wks: 8 },
};

const TOPIC_COST_ENERGY = 5;

export const RelationshipsModal: React.FC = () => {
  const game = useGame();
  const { setActiveModal, player, relationships, setupDatingProfile, interactNpc, sendGiftToNpc, updateSave, saveData } = game;

  const [tab, setTab] = useState<'DISCOVER' | 'PEOPLE' | 'TALK' | 'GIFTS' | 'MARRIAGE' | 'FAMILY'>('DISCOVER');
  const [selectedNpcId, setSelectedNpcId] = useState<string | null>(relationships.find((r) => r.stage !== 'Stranger')?.id || null);
  const [fb, setFb] = useState<string | null>(null);
  const [fbOk, setFbOk] = useState(true);
  const [view, setView] = useState<'PROFILE' | 'DATES' | 'HISTORY'>('PROFILE');

  // dating profile form
  const [prefGender, setPrefGender] = useState<Gender>('Male');
  const [prefType, setPrefType] = useState<'Men' | 'Women' | 'Everyone'>('Everyone');
  const [prefCountry, setPrefCountry] = useState('United States');

  // marriage form
  const [venue, setVenue] = useState<'Church' | 'Beach' | 'Luxury Hotel' | 'Private Estate'>('Luxury Hotel');
  const [ringCost, setRingCost] = useState(50000);
  const [prenup, setPrenup] = useState<PrenupTerms>({
    protectCash: true, protectSavings: true, protectBusinesses: true, protectRealEstate: true,
    protectInvestments: true, protectRoyalties: true, protectLuxuryAssets: false,
    protectFutureEarnings: true, protectInheritance: true, protectDebtResponsibility: true,
    status: 'NOT_STARTED',
  });

  const [chatText, setChatText] = useState('');
  const [plan, setPlan] = useState({ hall: 'Beverly Ballroom', reception: 'Classic Banquet', guestsInvited: 120, ringStyle: 'Diamond Solitaire', dressStyle: 'Designer Couture', giftRegistry: 'Home & Living' });
  const [heirId, setHeirId] = useState('');
  const [equalShares, setEqualShares] = useState(true);

  // pregnancy form
  const [babyName, setBabyName] = useState('');
  const [babyGender, setBabyGender] = useState<'Male' | 'Female' | 'Non-Binary'>('Female');

  const showFb = (msg: string, ok = true) => { setFbOk(ok); setFb(msg); setTimeout(() => setFb(null), 5000); };

  const selectedNpc = relationships.find((r) => r.id === selectedNpcId);
  const candidates = relationships.filter((r) => r.stage === 'Stranger');
  const activeContacts = relationships.filter((r) => r.stage !== 'Stranger');
  const partner = relationships.find((r) => r.stage === 'Married') || selectedNpc;

  const updateNpc = (updated: NpcProfile, updatedPlayer?: any) => {
    updateSave({
      ...saveData,
      player: updatedPlayer ? { ...saveData.player, ...updatedPlayer } : saveData.player,
      relationships: relationships.map((r) => (r.id === updated.id ? updated : r)),
    });
  };

  // ---------- actions ----------
  const handleMatch = (c: NpcProfile, superLike = false) => {
    if (superLike && (player.energy || 0) < 10) { showFb('Super Like costs 10⚡ — rest first.', false); return; }
    const res = RelationshipEngine.processMatchAttempt(player, c, {
      hasSpouse: relationships.some((r) => r.stage === 'Married' || r.stage === 'Family'),
      hasPartner: relationships.some((r) => ['Exclusive', 'Partner', 'Engaged'].includes(r.stage)),
      superLike,
    });
    if (superLike && res.status === 'ACCEPTED') {
      updateNpc(res.updatedNpc, { energy: Math.max(0, (player.energy || 0) - 10) });
      setSelectedNpcId(c.id); setTab('TALK'); showFb(res.message); return;
    }
    if (res.status === 'ACCEPTED') { updateNpc(res.updatedNpc); setSelectedNpcId(c.id); }
    else {
      const fresh = generateNpcProfiles(1, { preference: player.datingProfile?.preference, excludeNames: relationships.map((r) => r.name) })[0];
      updateSave({ ...saveData, relationships: [...relationships.filter((r) => r.id !== c.id), fresh] });
    }
    showFb(res.message, res.status === 'ACCEPTED');
  };

  const handlePass = (c: NpcProfile) => {
    interactNpc(c.id, 'Pass');
    showFb(`Passed on ${c.name}. A new candidate arrives next week.`);
  };

  const handleActivity = (act: typeof RELATIONSHIP_ACTIVITIES[0]) => {
    if (!selectedNpc) return;
    const res = RelationshipEngine.performActivity(player, selectedNpc, act, { filming: (saveData.bookedProjects || []).some((b: any) => !b.isFilmingComplete && b.status === 'Filming'), socialFollowers: game.socialFollowers || 0 });
    if (!res.success) { showFb(res.message, false); return; }
    if (res.updatedNpc) updateNpc(res.updatedNpc, res.updatedPlayer);
    showFb(res.message);
  };

  const handleTopic = (opt: any) => {
    if (!selectedNpc) return;
    if ((player.energy || 0) < TOPIC_COST_ENERGY) {
      showFb(`Conversations cost ${TOPIC_COST_ENERGY}⚡ — rest first (you have ${player.energy || 0}).`, false);
      return;
    }
    const res = RelationshipEngine.handleConversationOption(player, selectedNpc, opt);
    updateNpc(res.updatedNpc, { energy: (player.energy || 0) - TOPIC_COST_ENERGY });
    showFb(`${selectedNpc.name}: ${res.message}`);
  };

  const handleAdvance = () => {
    if (!selectedNpc) return;
    const res = RelationshipEngine.advanceStage(player, selectedNpc);
    showFb(res.message, res.success);
    if (res.success && res.updatedNpc) updateNpc(res.updatedNpc);
  };

  const handleGift = (gift: GiftItem) => {
    if (!selectedNpc) { showFb('Select a person first.', false); return; }
    const res: any = sendGiftToNpc(selectedNpc.id, gift);
    showFb(res.message, res.success);
  };

  const handlePrenup = () => {
    if (!selectedNpc) return;
    const res = RelationshipEngine.evaluatePrenupReaction(selectedNpc, prenup);
    setPrenup(res.updatedTerms);
    updateNpc({ ...selectedNpc, prenupTerms: res.updatedTerms, trustLevel: Math.max(0, Math.min(100, (selectedNpc.trustLevel || 50) + res.trustChange)) });
    showFb(`Prenup ${res.status}: ${res.npcFeedback} (trust ${res.trustChange >= 0 ? '+' : ''}${res.trustChange})`, res.status === 'AGREED');
  };

  const handlePropose = () => {
    if (!selectedNpc) return;
    if (!['AGREED', 'SKIPPED'].includes(selectedNpc.prenupTerms?.status || 'NOT_STARTED')) {
      showFb('Decide the prenup first — agree terms or explicitly skip (skip = half your assets at risk in divorce).', false);
      return;
    }
    if (relationships.some((r) => r.stage === 'Married' || r.stage === 'Family')) { showFb('You already have a spouse.', false); return; }
    if (player.money < ringCost) { showFb(`Ring costs $${ringCost.toLocaleString()}.`, false); return; }
    const res = RelationshipEngine.evaluateProposal(player, selectedNpc, ringCost);
    if (!res.accepted) { showFb(res.message, false); return; }
    updateNpc({
      ...selectedNpc,
      stage: 'Engaged',
      weeksInCurrentStage: 0,
      relationshipLevel: 100,
      trustLevel: Math.min(100, (selectedNpc.trustLevel || 80) + 10),
      history: [...(selectedNpc.history || []), {
        id: `prop_${Date.now()}`, type: 'PROPOSAL' as any, title: 'Engagement Proposal Accepted!',
        description: `Proposed with a $${ringCost.toLocaleString()} ring.`, timestamp: `Week ${player.dateWeek}, ${player.dateYear}`,
      }],
    }, { money: player.money - ringCost });
    showFb(`💍 ${res.message}`);
  };

  const handleWedding = () => {
    if (!selectedNpc) return;
    const res = RelationshipEngine.hostWedding(player, selectedNpc, venue, {
      hasSpouse: relationships.some((r) => r.id !== selectedNpc.id && (r.stage === 'Married' || r.stage === 'Family')),
      socialFollowers: game.socialFollowers || 0,
      plan,
    });
    showFb(res.message, res.success);
    if (res.success && res.updatedNpc) updateNpc(res.updatedNpc, res.updatedPlayer);
  };

  const handlePublicToggle = (status: 'secret' | 'public') => {
    if (!selectedNpc) return;
    const res = RelationshipEngine.setPublicStatus(player, selectedNpc, status, game.socialFollowers || 0);
    showFb(res.message, res.success);
    if (res.success && res.updatedNpc) updateNpc(res.updatedNpc, { fans: Math.max(0, (player.fans || 0) + res.fansDelta), fameXp: Math.max(0, (player.fameXp || 0) + res.fameDelta) });
  };

  const handleDivorce = () => {
    if (!selectedNpc) return;
    if (!window.confirm(`Divorce ${selectedNpc.name}? Settlement honours your prenup (${selectedNpc.prenupTerms?.status || 'none'}); custody/support apply if you have kids.`)) return;
    let assets = player.money;
    try { assets = Math.max(player.money, getWealthBreakdown(NetworkService.getState(), player.money).total); } catch { /* cash only */ }
    const res = RelationshipEngine.processDivorce(player, selectedNpc, { socialFollowers: game.socialFollowers || 0, assets });
    showFb(res.message, res.success);
    if (res.success && res.updatedNpc) updateNpc(res.updatedNpc, res.updatedPlayer);
  };

  const handleSkipPrenup = () => {
    if (!selectedNpc) return;
    const skipped: PrenupTerms = { protectCash: false, protectSavings: false, protectBusinesses: false, protectRealEstate: false, protectInvestments: false, protectRoyalties: false, protectLuxuryAssets: false, protectFutureEarnings: false, protectInheritance: false, protectDebtResponsibility: false, status: 'SKIPPED', npcNotes: 'No prenup — divorce would split marital assets ~50/50.' };
    setPrenup(skipped);
    updateNpc({ ...selectedNpc, prenupTerms: skipped });
    showFb('Prenup skipped. Romantic — and expensive if it ends.', false);
  };

  const handleConceive = () => {
    if (!partner) { showFb('No spouse selected.', false); return; }
    const res = RelationshipEngine.tryConceive(player, partner, babyName, babyGender);
    showFb(res.message, res.success);
    if (res.updatedNpc) updateNpc(res.updatedNpc);
  };

  // ---------- setup gate ----------
  if (!player.datingProfile?.created) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/90 backdrop-blur-md">
        <div className="w-full max-w-2xl rounded-3xl border border-rose-500/30 p-6 text-center space-y-4" style={{ background: 'linear-gradient(170deg,#1a0f18,#0d0710)' }}>
          <div className="w-16 h-16 mx-auto rounded-3xl bg-rose-500/15 border-2 border-rose-500/40 flex items-center justify-center">
            <Heart className="w-8 h-8 text-rose-400 fill-current animate-bounce" />
          </div>
          <h3 className="text-xl font-black text-white">Create Your Star Match Profile</h3>
          <p className="text-[10px] text-gray-400 leading-relaxed">Hollywood's premier singles network. Every bond earned — traits are fixed, matches can decline, stages are gated.</p>
          <div className="space-y-2 text-left">
            <select value={prefGender} onChange={(e) => setPrefGender(e.target.value as Gender)} className="w-full p-3 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-bold">
              <option value="Male">I am: Male</option><option value="Female">Female</option><option value="Non-Binary">Non-Binary</option>
            </select>
            <select value={prefType} onChange={(e) => setPrefType(e.target.value as any)} className="w-full p-3 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-bold">
              <option value="Women">Seeking: Women</option><option value="Men">Men</option><option value="Everyone">Everyone</option>
            </select>
          </div>
          <button onClick={() => setupDatingProfile(prefGender, 26, prefCountry, prefType)} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 to-rose-700 text-white font-black text-xs cursor-pointer shadow-lg shadow-rose-500/30">
            LAUNCH PROFILE
          </button>
          <button onClick={() => setActiveModal('none')} className="text-[10px] text-gray-500 cursor-pointer">cancel</button>
        </div>
      </div>
    );
  }

  // ---------- gate checklist renderer ----------
  const GateCheck = ({ npc }: { npc: NpcProfile }) => {
    const stage = npc.stage;
    if (stage === 'Partner' || stage === 'Engaged' || stage === 'Married') {
      return <p className="text-[8px] text-gray-500 leading-relaxed px-1">{stage === 'Partner' ? 'Propose in the Marriage tab (prenup + weeks gates apply).' : stage === 'Engaged' ? 'Host the wedding in the Marriage tab (4+ wks engaged).' : 'Family tab unlocked — pregnancy & children.'}</p>;
    }
    const gate = STAGE_GATES[stage];
    if (!gate) return null;
    const aff = npc.relationshipLevel || 0;
    const tru = npc.trustLevel || 0;
    const wks = npc.weeksInCurrentStage || 0;
    const comp = npc.compatibilityScore || 50;
    const lines = [
      { label: `Affinity ${gate.aff}`, ok: aff >= gate.aff, val: `${aff}/${gate.aff}` },
      { label: `Trust ${gate.tru}`, ok: tru >= gate.tru, val: `${tru}/${gate.tru}` },
      ...(gate.comp ? [{ label: `Compatibility ${gate.comp}`, ok: comp >= gate.comp, val: `${comp}/${gate.comp}` }] : []),
      { label: `Weeks as ${stage} (${gate.wks}+)`, ok: wks >= gate.wks, val: `${wks}/${gate.wks}` },
    ];
    return (
      <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 p-2.5 space-y-1">
        <b className="text-[8px] font-black text-rose-300 tracking-wider block">ADVANCE TO NEXT STAGE — GATES</b>
        {lines.map((l) => (
          <div key={l.label} className="flex justify-between text-[8.5px]">
            <span className="text-gray-400">{l.label}</span>
            <b className={`font-mono ${l.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{l.ok ? '✓' : '✕'} {l.val}</b>
          </div>
        ))}
        <button onClick={handleAdvance} className="w-full mt-1.5 py-2 rounded-lg bg-gradient-to-r from-rose-500 to-rose-700 text-white text-[9px] font-black cursor-pointer">
          {lines.every((l) => l.ok) ? '♥ ADVANCE STAGE' : 'REQUIREMENTS NOT MET'}
        </button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4 bg-black/90 backdrop-blur-md">
      <div className="w-full max-w-3xl h-[96vh] max-h-[96vh] rounded-3xl overflow-hidden flex flex-col border border-rose-500/25" style={{ background: 'linear-gradient(170deg,#1a0f18,#0d0710)' }}>
        {/* header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-black/40">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-rose-800 flex items-center justify-center shadow-lg shadow-rose-500/30">
              <Heart className="w-4.5 h-4.5 w-4 h-4 text-white fill-current" />
            </div>
            <div>
              <b className="text-white text-sm block">Relationships</b>
              <span className="text-[7px] text-gray-500 tracking-[2px]">FIND YOUR PERSON · EARNED, NEVER FAKED</span>
            </div>
          </div>
          <button onClick={() => setActiveModal('none')} className="p-2 rounded-xl text-gray-400 hover:text-white cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        {/* tabs — Discover / Partner / Family first (mockup), rest kept */}
        <div className="flex gap-1.5 px-3 py-2 border-b border-white/10 bg-black/30">
          {([['DISCOVER','Discover'],['PEOPLE','Partner'],['FAMILY','Family']] as const).map(([t,lab])=>(
            <button key={t} onClick={()=>setTab(t as any)} className={`flex-1 py-2.5 rounded-full text-[11px] font-black cursor-pointer ${tab===t?'bg-rose-400 text-white':'bg-white/5 text-gray-400 border border-white/10'}`}>{lab}</button>
          ))}
        </div>
        <div className="flex gap-1 px-3 py-1.5 border-b border-white/10 bg-black/20">
          {([['TALK','💬 Talk'],['GIFTS','🎁 Gifts'],['MARRIAGE','💍 Marriage']] as const).map(([t,lab])=>(
            <button key={t} onClick={()=>setTab(t as any)} className={`flex-1 py-1.5 rounded-lg text-[9px] font-black cursor-pointer ${tab===t?'bg-rose-500/80 text-white':'bg-white/5 text-gray-500 border border-white/10'}`}>{lab}</button>
          ))}
        </div>

        {fb && <div className={`mx-3 mt-2 p-2.5 rounded-xl border text-[10px] font-bold ${fbOk ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-300' : 'bg-rose-500/10 border-rose-400/30 text-rose-300'}`}>{fb}</div>}

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* ================= DISCOVER ================= */}
          {tab === 'DISCOVER' && (
            <>
            <div className="flex items-center gap-1.5 rounded-xl bg-black/40 border border-white/10 px-2.5 py-2">
              <span className="text-[7.5px] font-black text-gray-400">SEEKING</span>
              {(['Women', 'Men', 'Everyone'] as const).map((pref) => (
                <button key={pref} onClick={() => { setupDatingProfile(player.gender, player.age, player.country, pref); showFb(`Pool refreshed — now seeking ${pref}.`); }}
                  className={`flex-1 py-1.5 rounded-lg text-[8px] font-black cursor-pointer ${player.datingProfile?.preference === pref ? 'bg-rose-500 text-white' : 'bg-white/5 text-gray-400 border border-white/10'}`}>{pref}</button>
              ))}
            </div>
            {candidates.length === 0 ? (
              <div className="text-center py-12">
                <Heart className="w-10 h-10 mx-auto text-gray-700 animate-pulse" />
                <p className="text-[11px] text-gray-400 font-bold mt-3">Reviewed everyone for now.</p>
                <p className="text-[8.5px] text-gray-600 mt-1">New singles arrive as you advance weeks (and when you pass).</p>
              </div>
            ) : (
              (() => {
                const prep = RelationshipEngine.ensureNpcTraits(candidates[0]);
                const breakdown = RelationshipEngine.compatibilityBreakdown(player, prep);
                const comp = breakdown.score;
                return (
                  <div className="rounded-2xl overflow-hidden border border-white/12">
                    <div className="h-[52vh] min-h-80 relative" style={{ background: 'linear-gradient(150deg,#2d1a26,#140a10)' }}>
                      <img src={prep.avatar} alt="" className="w-full h-full object-cover opacity-80" />
                      <div className="absolute top-3 right-3 w-14 h-14 rounded-full flex items-center justify-center" style={{ background: `conic-gradient(#f43f5e 0deg ${Math.round((comp / 100) * 360)}deg, rgba(255,255,255,0.15) ${Math.round((comp / 100) * 360)}deg 360deg)` }}>
                        <span className="w-11 h-11 rounded-full bg-[#1a0f18] flex flex-col items-center justify-center">
                          <b className="text-[13px] text-rose-400">{comp}</b>
                          <span className="text-[5px] text-gray-500">FIT</span>
                        </span>
                      </div>
                      <div className="absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-[#0d0710] to-transparent flex items-end justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-lg font-black text-white truncate">{prep.name}, <span className="text-rose-400">{prep.age}</span></h3>
                          <p className="text-[8.5px] text-gray-300 truncate">{prep.occupation} · {prep.country} · {prep.gender} · {prep.fameTier} fame</p>
                        </div>
                        <span className="px-2.5 py-1.5 rounded-full bg-amber-400 text-black text-[10px] font-black shrink-0">{comp}% match</span>
                      </div>
                    </div>
                    <div className="p-3 bg-black/40 space-y-2">
                      <div className="flex gap-1.5 flex-wrap">
                        {(prep.personalityTraits || []).map((t) => (
                          <span key={t} className="text-[7px] font-black px-2.5 py-1 rounded-full bg-rose-500/12 text-rose-300 border border-rose-500/30">{t}</span>
                        ))}
                        <span className="text-[7px] font-black px-2.5 py-1 rounded-full bg-white/5 text-gray-400 border border-white/10">{prep.relationshipGoals}</span>
                      </div>
                      <p className="text-[9px] text-gray-400 italic leading-relaxed">"{prep.biography}"</p>
                      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-2 space-y-0.5">
                        <b className="text-[7px] font-black text-rose-300 tracking-wider block">WHY {comp}% FIT — REAL REASONS</b>
                        {breakdown.reasons.map((r) => <p key={r} className="text-[7.5px] text-gray-400">• {r}</p>)}
                        <p className="text-[7px] text-gray-600">Values: {(prep.values || []).join(' · ')} · Seeking: {prep.orientation} · Your preference: {player.datingProfile?.preference}</p>
                      </div>
                      {(()=>{const fameClose=Math.max(5,Math.min(98,Math.round(100-Math.abs(Math.log10((player.fameXp||0)+10)-Math.log10((prep.fameXp||0)+10))*35)));const bars=[['Chemistry',breakdown.chemistry],['Compatibility',comp],['Affinity',prep.relationshipLevel||0],['Fame closeness',fameClose]] as const;return(
                      <div className="rounded-xl bg-white/[0.03] border border-white/10 p-2.5 space-y-1.5">
                        <b className="text-[7px] font-black text-rose-300 tracking-wider block">COMPATIBILITY — FROM REAL TRAITS</b>
                        {bars.map(([lab,v])=>(<div key={lab} className="flex items-center gap-2"><span className="w-24 text-[8px] text-gray-400">{lab}</span><span className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden"><i className="block h-full rounded-full bg-rose-400" style={{width:`${Math.max(0,Math.min(100,v))}%`}}/></span><b className="w-8 text-right text-[8px] text-white">{Math.round(v)}%</b></div>))}
                      </div>);})()}
                      <div className="pt-1">
                        <b className="text-[7px] font-black text-gray-500 tracking-wider block mb-1.5">RELATIONSHIP STAGES</b>
                        <div className="flex items-start">{['Talking','Dates','Exclusive','Engaged','Married'].map((st,i)=>(<div key={st} className="flex-1 flex flex-col items-center gap-1"><span className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-black ${i===0?'bg-rose-400 text-white':'bg-white/10 text-gray-500'}`}>{i===0?'♥':i+1}</span><span className={`text-[7px] ${i===0?'text-rose-300 font-bold':'text-gray-500'}`}>{st}</span></div>))}</div>
                      </div>
                      <div className="flex gap-4 justify-center pt-1">
                        <button onClick={() => handlePass(prep)} className="w-12 h-12 rounded-full bg-white/8 border border-white/15 flex items-center justify-center cursor-pointer hover:bg-white/15">
                          <XCircle className="w-5 h-5 text-gray-400" />
                        </button>
                        <button onClick={() => handleMatch(prep, true)} title="Super Like (10⚡, +25% match chance)" className="w-12 h-12 rounded-full bg-amber-400 flex items-center justify-center cursor-pointer hover:scale-110 transition-transform text-black text-lg font-black shadow-lg shadow-amber-500/40">★</button>
                        <button onClick={() => handleMatch(prep)} className="h-12 px-6 rounded-full flex items-center gap-2 cursor-pointer bg-rose-400 shadow-lg shadow-rose-500/40 hover:scale-105 transition-transform text-white text-xs font-black">
                          <Heart className="w-5 h-5 fill-current" /> Ask on a date
                        </button>
                      </div>
                      <p className="text-[6.5px] text-gray-600 text-center">★ SUPER LIKE = 10⚡, +25% MATCH CHANCE · DECLINES ARE REAL · PORTRAIT, NAME & GENDER ALWAYS MATCH</p>
                      <p className="text-[8px] text-gray-400 bg-white/[0.03] border border-white/10 rounded-xl px-2.5 py-2">Family: {partner&&partner.stage==='Married'?`married to ${partner.name}`:'single'} · {partner?.children?.length?`${partner.children.length} kid(s)`:'no kids yet'} · prenup available before marriage</p>
                    </div>
                  </div>
                );
              })()
            )}
            </>
          )}

          {/* ================= PEOPLE ================= */}
          {tab === 'PEOPLE' && (
            <>
              <div className="flex gap-1.5">
                {(['PROFILE', 'DATES', 'HISTORY'] as const).map((v) => (
                  <button key={v} onClick={() => setView(v)} className={`flex-1 py-1.5 rounded-lg text-[8px] font-black cursor-pointer ${view === v ? 'bg-rose-500 text-white' : 'bg-white/5 text-gray-400 border border-white/10'}`}>{v}</button>
                ))}
              </div>
              {activeContacts.length === 0 ? (
                <p className="text-center text-[10px] text-gray-500 py-10">No connections yet — match someone in Discover.</p>
              ) : (
                <div className="space-y-1.5">
                  {activeContacts.map((npc) => {
                    const sel = npc.id === selectedNpcId;
                    return (
                      <button key={npc.id} onClick={() => { setSelectedNpcId(npc.id); setView('PROFILE'); }}
                        className={`w-full flex gap-2.5 items-center rounded-2xl border px-3 py-2.5 cursor-pointer text-left ${sel ? 'border-rose-500/60 bg-rose-500/10' : 'border-white/10 bg-black/40 hover:border-white/20'}`}>
                        <img src={npc.avatar} alt="" className="w-10 h-10 rounded-xl object-cover shrink-0 border border-white/15" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <b className="text-[10.5px] text-white truncate">{npc.name}</b>
                            {npc.pregnancy && <span className="text-[6px] font-black bg-amber-400/15 text-amber-300 border border-amber-400/30 px-1.5 py-0.5 rounded-full shrink-0">🤰 {npc.pregnancy.weeksUntilBirth}WK</span>}
                          </div>
                          <span className="text-[6.5px] font-black uppercase tracking-wider block" style={{ color: npc.stage === 'Married' ? '#f5b942' : '#fb7185' }}>
                            {RelationshipEngine.stageLabel(npc)} · together {RelationshipEngine.weeksTogether(player, npc)} wks · {npc.weeksInCurrentStage || 0} WKS in stage{npc.children?.length ? ` · ${npc.children.length} kid${npc.children.length > 1 ? 's' : ''}` : ''}
                          </span>
                          <div className="flex gap-2 mt-1">
                            <span className="flex-1 h-[3px] rounded-full bg-white/10 overflow-hidden"><i className="block h-full bg-rose-500" style={{ width: `${npc.relationshipLevel || 0}%` }} /></span>
                            <span className="flex-1 h-[3px] rounded-full bg-white/10 overflow-hidden"><i className="block h-full bg-emerald-400" style={{ width: `${npc.trustLevel || 0}%` }} /></span>
                          </div>
                        </div>
                        <b className="text-[9px] text-rose-400 font-mono shrink-0">{npc.relationshipLevel || 0}%</b>
                      </button>
                    );
                  })}
                </div>
              )}

              {relationships.filter((r) => r.isEx).length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-black/40 p-3 space-y-1.5">
                  <b className="text-[8px] font-black text-gray-400 tracking-wider block">EXES — THEY REMEMBER</b>
                  {relationships.filter((r) => r.isEx).map((ex) => (
                    <div key={ex.id} className="flex gap-2 items-center">
                      <img src={ex.avatar} alt="" className="w-8 h-8 rounded-lg object-cover border border-white/15" />
                      <div className="flex-1 min-w-0">
                        <b className="text-[9px] text-white block truncate">{ex.name}</b>
                        <span className="text-[6.5px] text-gray-500">{ex.exMemory?.wasMarried ? 'Ex-spouse' : 'Ex'} · {ex.exMemory?.reason} · hostility {ex.exMemory?.hostility}{ex.childSupportWeekly ? ` · support $${ex.childSupportWeekly.toLocaleString()}/wk` : ''}</span>
                      </div>
                      <button onClick={() => { const res = RelationshipEngine.rekindle(player, ex); showFb(res.message, res.success); if (res.success && res.updatedNpc) { updateNpc(res.updatedNpc); setSelectedNpcId(ex.id); } }}
                        className="px-2 py-1 rounded bg-rose-500/20 text-rose-300 border border-rose-400/30 text-[7px] font-black cursor-pointer shrink-0">REKINDLE?</button>
                    </div>
                  ))}
                </div>
              )}
              {/* ladder + gates for the selected person */}
              {selectedNpc && (
                <>
                  <div className="flex gap-1">
                    {STAGE_LADDER.map((s) => {
                      const idx = STAGE_LADDER.indexOf(selectedNpc.stage as any);
                      const my = STAGE_LADDER.indexOf(s);
                      return <span key={s} className={`flex-1 text-center text-[5.5px] font-black py-1.5 rounded ${my === idx ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40' : my < idx ? 'bg-rose-500/15 text-rose-300' : 'bg-white/5 text-gray-600'}`}>{s.split(' ')[0].toUpperCase()}</span>;
                    })}
                  </div>
                  <GateCheck npc={selectedNpc} />
                </>
              )}

              {selectedNpc && view === 'PROFILE' && (
                <div className="rounded-2xl border border-white/10 bg-black/40 p-3 space-y-2">
                  <b className="text-[10px] text-white block">{selectedNpc.name}, {selectedNpc.age}</b>
                  <p className="text-[8.5px] text-gray-400 italic">"{selectedNpc.biography}"</p>
                  <div className="flex gap-1.5 flex-wrap">
                    {(selectedNpc.personalityTraits || []).map((t) => <span key={t} className="text-[7px] font-bold px-2 py-0.5 rounded-md bg-white/5 text-gray-300 border border-white/10">{t}</span>)}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center">
                    <div className="bg-black/40 rounded-lg p-2"><span className="text-[6px] text-gray-500 block">AFFINITY</span><b className="text-[12px] text-rose-400">{selectedNpc.relationshipLevel || 0}%</b></div>
                    <div className="bg-black/40 rounded-lg p-2"><span className="text-[6px] text-gray-500 block">TRUST</span><b className="text-[12px] text-emerald-400">{selectedNpc.trustLevel || 0}%</b></div>
                    <div className="bg-black/40 rounded-lg p-2"><span className="text-[6px] text-gray-500 block">COMPAT</span><b className="text-[12px] text-sky-400">{selectedNpc.compatibilityScore || 50}%</b></div>
                  </div>
                  {(selectedNpc.compatibilityReasons || []).length > 0 && <p className="text-[7.5px] text-gray-500">Fit: {selectedNpc.compatibilityReasons!.join(' · ')}</p>}
                  <p className="text-[7.5px] text-gray-500">{selectedNpc.occupation} · {selectedNpc.fameTier} · values {(selectedNpc.values || []).join(', ')} · {selectedNpc.publicStatus === 'public' ? `📣 Public${selectedNpc.shipName ? ` — ship "${selectedNpc.shipName}"` : ''}` : selectedNpc.publicStatus === 'secret' ? '🤫 Secret (paparazzi risk)' : 'Private'}</p>
                  {['Dating', 'Exclusive', 'Partner', 'Engaged', 'Married'].includes(selectedNpc.stage) && (
                    <div className="flex gap-1.5">
                      <button onClick={() => handlePublicToggle('public')} className="flex-1 py-2 rounded-lg bg-sky-500/20 text-sky-300 border border-sky-400/30 text-[8px] font-black cursor-pointer">📣 GO PUBLIC</button>
                      <button onClick={() => handlePublicToggle('secret')} className="flex-1 py-2 rounded-lg bg-white/5 text-gray-300 border border-white/15 text-[8px] font-black cursor-pointer">🤫 KEEP SECRET</button>
                    </div>
                  )}
                  {selectedNpc.stage === 'Married' && (
                    <button onClick={handleDivorce} className="w-full py-2 rounded-lg bg-red-950/70 text-red-300 border border-red-500/30 text-[8.5px] font-black cursor-pointer">DIVORCE (settlement per prenup: {selectedNpc.prenupTerms?.status || 'none'})</button>
                  )}
                  <button onClick={() => { if (window.confirm(`End things with ${selectedNpc.name}? Lasting consequences.`)) { const res = RelationshipEngine.processBreakup(player, selectedNpc, 'Personal Differences'); updateNpc(res.updatedNpc); showFb(res.message); } }}
                    className="w-full py-2 rounded-lg bg-rose-950/60 text-rose-300 border border-rose-500/25 text-[8.5px] font-black cursor-pointer">
                    END RELATIONSHIP
                  </button>
                </div>
              )}

              {selectedNpc && view === 'DATES' && (
                <div className="space-y-1.5">
                  {RELATIONSHIP_ACTIVITIES.map((act) => (
                    <div key={act.id} className="flex gap-2 items-center rounded-xl bg-black/40 border border-white/10 px-3 py-2.5">
                      <div className="flex-1 min-w-0">
                        <b className="text-[9.5px] text-white block">{act.name}</b>
                        <span className="text-[7px] text-gray-500">+{act.affinityGain} AFF · +{act.trustGain} TRU</span>
                      </div>
                      <span className="text-[8px] font-mono text-amber-300 shrink-0">${act.cost.toLocaleString()}</span>
                      <span className="text-[8px] font-mono text-sky-300 shrink-0">{act.energyCost}⚡</span>
                      <button onClick={() => handleActivity(act)} className="px-2.5 py-1.5 rounded-lg bg-rose-500 text-white text-[8px] font-black cursor-pointer shrink-0">GO</button>
                    </div>
                  ))}
                </div>
              )}

              {selectedNpc && view === 'HISTORY' && (
                <div className="space-y-1.5">
                  {(selectedNpc.history || []).length === 0 ? <p className="text-[9px] text-gray-600 text-center py-6">No history yet.</p> :
                    (selectedNpc.history || []).slice().reverse().map((ev) => (
                      <div key={ev.id} className="rounded-xl bg-black/40 border border-white/10 px-3 py-2">
                        <div className="flex justify-between"><b className="text-[8.5px] text-rose-300">{ev.title}</b><span className="text-[6.5px] text-gray-600">{ev.timestamp}</span></div>
                        <p className="text-[7.5px] text-gray-400">{ev.description}</p>
                      </div>
                    ))}
                </div>
              )}
            </>
          )}

          {/* ================= TALK ================= */}
          {tab === 'TALK' && (
            !selectedNpc ? <p className="text-center text-[10px] text-gray-500 py-10">Select a person in My People first.</p> : (
              <div className="space-y-2">
                <div className="rounded-2xl border border-white/10 bg-black/50 p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <img src={selectedNpc.avatar} alt="" className="w-10 h-10 rounded-full object-cover border-2 border-rose-400/60" />
                    <div><b className="text-[11px] text-white block">{selectedNpc.name}</b>
                    <span className="text-[7px] text-gray-500">{RelationshipEngine.stageLabel(selectedNpc)} · {selectedNpc.occupation}</span></div>
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {(selectedNpc.messages || []).length === 0 && <p className="text-[8.5px] text-gray-500 text-center py-3">Say hello — messages are saved in this thread.</p>}
                    {(selectedNpc.messages || []).map((m) => (
                      <div key={m.id} className={`flex ${m.from === 'player' ? 'justify-end' : 'justify-start'}`}>
                        <span className={`max-w-[80%] px-3 py-2 rounded-2xl text-[9.5px] leading-snug ${m.from === 'player' ? 'bg-rose-500 text-white rounded-br-sm' : 'bg-white/10 text-gray-100 rounded-bl-sm'}`}>{m.text}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input value={chatText} onChange={(e) => setChatText(e.target.value)} placeholder={`Message ${selectedNpc.name.split(' ')[0]}…`}
                      onKeyDown={(e) => { if (e.key === 'Enter' && chatText.trim()) { const r = RelationshipEngine.sendMessage(player, selectedNpc, chatText); updateNpc(r.updatedNpc); setChatText(''); } }}
                      className="flex-1 p-2.5 rounded-full bg-black/60 border border-white/15 text-white text-[10px] outline-none" />
                    <button onClick={() => { if (!chatText.trim()) return; const r = RelationshipEngine.sendMessage(player, selectedNpc, chatText); updateNpc(r.updatedNpc); setChatText(''); }}
                      className="px-4 rounded-full bg-rose-500 text-white text-[10px] font-black cursor-pointer">SEND</button>
                  </div>
                  <div className="flex gap-1.5 flex-wrap">
                    {['Coffee this week?', 'You were amazing in your last project', 'Sorry, filming ate my week', 'Dinner Friday?'].map((q) => (
                      <button key={q} onClick={() => { const r = RelationshipEngine.sendMessage(player, selectedNpc, q); updateNpc(r.updatedNpc); }}
                        className="px-2.5 py-1.5 rounded-full bg-white/5 border border-white/15 text-gray-300 text-[8px] font-bold cursor-pointer">{q}</button>
                    ))}
                  </div>
                </div>
                <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-3">
                  <div className="flex justify-between items-center mb-1.5">
                    <b className="text-[10px] text-rose-300">💬 TALKING TO {selectedNpc.name.toUpperCase()}</b>
                    <span className="text-[7px] text-gray-500 font-mono">{TOPIC_COST_ENERGY}⚡ PER TOPIC · YOU: {player.energy || 0}⚡</span>
                  </div>
                  <p className="text-[7.5px] text-gray-500 leading-relaxed">Trait matches are shown BEFORE you pick — pick topics that match {selectedNpc.name.split(' ')[0]}'s traits for bonuses. No free spam: every topic costs energy.</p>
                </div>
                {CONVERSATION_TOPICS.map((topic) => (
                  <div key={topic.id} className="rounded-xl bg-black/40 border border-white/10 p-2.5">
                    <b className="text-[9px] text-rose-300 block mb-1.5">{topic.topic}</b>
                    {topic.options.map((opt, i) => {
                      const npcTraits = selectedNpc.personalityTraits || [];
                      const matches = opt.traitPreference.filter((t) => npcTraits.includes(t));
                      return (
                        <button key={i} onClick={() => handleTopic(opt)} className="w-full flex gap-2 items-center text-left rounded-lg bg-black/50 border border-white/10 hover:border-rose-500/40 px-2.5 py-2 mb-1 cursor-pointer">
                          <p className="flex-1 text-[8.5px] text-gray-200 leading-snug">{opt.text}</p>
                          {matches.length > 0 && <span className="text-[6px] font-black text-emerald-300 bg-emerald-400/10 border border-emerald-400/25 px-1.5 py-0.5 rounded shrink-0">⚡ TRAIT ×{matches.length}</span>}
                          <span className="text-[6.5px] font-mono text-gray-500 shrink-0">{opt.affinityDelta >= 0 ? '+' : ''}{opt.affinityDelta} AFF</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )
          )}

          {/* ================= GIFTS ================= */}
          {tab === 'GIFTS' && (
            <div className="space-y-1.5">
              <p className="text-[8px] text-gray-500 px-1">To: <b className="text-rose-300">{selectedNpc?.name || 'select in My People'}</b> — gifts raise AFFINITY ONLY; stages advance via the gates.</p>
              {GIFT_ITEMS.map((gift) => (
                <div key={gift.id} className="flex gap-2 items-center rounded-xl bg-black/40 border border-white/10 px-3 py-2.5">
                  <div className="flex-1 min-w-0">
                    <b className="text-[9.5px] text-white block">{gift.name}</b>
                    <span className="text-[7px] text-gray-500">+{gift.affinityBoost} affinity</span>
                  </div>
                  <span className="text-[8.5px] font-mono text-amber-300 shrink-0">${gift.price.toLocaleString()}</span>
                  <button onClick={() => handleGift(gift)} className="px-3 py-1.5 rounded-lg bg-rose-500 text-white text-[8px] font-black cursor-pointer shrink-0">SEND</button>
                </div>
              ))}
            </div>
          )}

          {/* ================= MARRIAGE ================= */}
          {tab === 'MARRIAGE' && (
            !selectedNpc ? <p className="text-center text-[10px] text-gray-500 py-10">Select your partner in My People first.</p> : (
              <div className="space-y-2.5">
                {/* prenup */}
                <div className="rounded-2xl border border-amber-400/25 bg-amber-400/4 p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <b className="text-[10px] text-amber-300 flex items-center gap-1.5"><Scale className="w-3.5 h-3.5" /> PRENUP — REQUIRED BEFORE PROPOSING</b>
                    <span className={`text-[6.5px] font-black px-2 py-1 rounded ${prenup.status === 'AGREED' || selectedNpc.prenupTerms?.status === 'AGREED' ? 'bg-emerald-400/15 text-emerald-300' : 'bg-white/5 text-gray-400'}`}>
                      {(selectedNpc.prenupTerms?.status) || prenup.status}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {[
                      ['protectCash', 'Cash'], ['protectSavings', 'Savings'], ['protectBusinesses', 'Businesses'],
                      ['protectRealEstate', 'Real Estate'], ['protectInvestments', 'Investments'], ['protectRoyalties', 'Royalties'],
                      ['protectLuxuryAssets', 'Luxury Assets'], ['protectFutureEarnings', 'Future Earnings'],
                      ['protectInheritance', 'Inheritance'], ['protectDebtResponsibility', 'Debt Split'],
                    ].map(([k, label]) => (
                      <label key={k} className="flex items-center gap-1.5 text-[7.5px] text-gray-300 cursor-pointer">
                        <input type="checkbox" checked={(prenup as any)[k]} onChange={(e) => setPrenup({ ...prenup, [k]: e.target.checked })} className="accent-amber-400 w-3 h-3" />
                        {label}
                      </label>
                    ))}
                  </div>
                  <button onClick={handlePrenup} className="w-full py-2 rounded-lg bg-amber-400 text-black text-[8.5px] font-black cursor-pointer">SUBMIT TERMS TO PARTNER</button>
                  <button onClick={handleSkipPrenup} className="w-full py-1.5 rounded-lg bg-white/5 text-gray-400 border border-white/10 text-[7.5px] font-black cursor-pointer">SKIP PRENUP (divorce = ~50% of assets)</button>
                  {selectedNpc.prenupTerms?.npcNotes && <p className="text-[7.5px] text-gray-400 italic">{selectedNpc.prenupTerms.npcNotes}</p>}
                </div>

                {/* proposal gates */}
                <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-3 space-y-1.5">
                  <b className="text-[10px] text-rose-300 block">💍 PROPOSAL — {selectedNpc.name}</b>
                  {[
                    { label: 'Stage Partner/Exclusive', ok: ['Partner', 'Exclusive'].includes(selectedNpc.stage) },
                    { label: `Weeks together (8+ as Partner / 12+ as Exclusive)`, ok: (selectedNpc.weeksInCurrentStage || 0) >= (selectedNpc.stage === 'Partner' ? 8 : 12), val: `${selectedNpc.weeksInCurrentStage || 0}` },
                    { label: 'Affinity 80+', ok: (selectedNpc.relationshipLevel || 0) >= 80, val: `${selectedNpc.relationshipLevel || 0}` },
                    { label: 'Trust 75+', ok: (selectedNpc.trustLevel || 0) >= 75, val: `${selectedNpc.trustLevel || 0}` },
                    { label: `Together ~1 year (${ENGAGEMENT_WEEKS} wks)`, ok: RelationshipEngine.weeksTogether(player, selectedNpc) >= ENGAGEMENT_WEEKS, val: `${RelationshipEngine.weeksTogether(player, selectedNpc)}/${ENGAGEMENT_WEEKS}` },
                    { label: 'Prenup agreed or skipped', ok: ['AGREED', 'SKIPPED'].includes(selectedNpc.prenupTerms?.status || '') },
                  ].map((g) => (
                    <div key={g.label} className="flex justify-between text-[8.5px]">
                      <span className="text-gray-400">{g.label}</span>
                      <b className={`font-mono ${g.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{g.ok ? '✓' : '✕'} {g.val || ''}</b>
                    </div>
                  ))}
                  <div className="grid grid-cols-2 gap-1.5">
                    {Object.entries(RING_STYLES).map(([style, price]) => (
                      <button key={style} onClick={() => { setRingCost(price); setPlan({ ...plan, ringStyle: style }); }}
                        className={`py-2 rounded-lg text-[8px] font-black cursor-pointer border ${plan.ringStyle === style ? 'bg-amber-400 text-black border-amber-300' : 'bg-white/5 text-gray-300 border-white/15'}`}>
                        💍 {style}<br />${price.toLocaleString()}
                      </button>
                    ))}
                  </div>
                  <p className="text-[8px] text-amber-300 font-black text-center">{plan.ringStyle} — ${ringCost.toLocaleString()}</p>
                  <button onClick={handlePropose} className="w-full py-2.5 rounded-lg bg-gradient-to-r from-rose-500 to-rose-700 text-white text-[9px] font-black cursor-pointer">PROPOSE</button>
                </div>

                {/* wedding */}
                <div className="rounded-2xl border border-amber-400/25 bg-black/40 p-3 space-y-1.5">
                  <b className="text-[10px] text-amber-300 block">💒 WEDDING — 4+ WEEKS ENGAGED</b>
                  <div className="flex justify-between text-[8.5px]">
                    <span className="text-gray-400">Stage engaged</span>
                    <b className={`font-mono ${selectedNpc.stage === 'Engaged' ? 'text-emerald-400' : 'text-rose-400'}`}>{selectedNpc.stage === 'Engaged' ? '✓' : '✕'} {selectedNpc.stage}</b>
                  </div>
                  <div className="flex justify-between text-[8.5px]">
                    <span className="text-gray-400">Weeks engaged (4+)</span>
                    <b className={`font-mono ${(selectedNpc.weeksInCurrentStage || 0) >= 4 && selectedNpc.stage === 'Engaged' ? 'text-emerald-400' : 'text-rose-400'}`}>{selectedNpc.stage === 'Engaged' ? `${selectedNpc.weeksInCurrentStage || 0}/4` : '—'}</b>
                  </div>
                  <div className="flex justify-between text-[8.5px]">
                    <span className="text-gray-400">Together ~2 years ({MARRIAGE_WEEKS} wks)</span>
                    <b className={`font-mono ${RelationshipEngine.weeksTogether(player, selectedNpc) >= MARRIAGE_WEEKS ? 'text-emerald-400' : 'text-rose-400'}`}>{RelationshipEngine.weeksTogether(player, selectedNpc)}/{MARRIAGE_WEEKS}</b>
                  </div>
                  <label className="text-[7px] font-black text-gray-500 block">WEDDING HALL</label>
                  <select value={plan.hall} onChange={(e) => setPlan({ ...plan, hall: e.target.value })} className="w-full p-2.5 rounded-xl bg-black/50 border border-white/15 text-white text-[9px] font-bold">
                    {Object.entries(WEDDING_HALLS).map(([h, v]) => <option key={h} value={h}>{h} — ${v.cost.toLocaleString()} · holds {v.capacity}</option>)}
                  </select>
                  <label className="text-[7px] font-black text-gray-500 block">RECEPTION</label>
                  <select value={plan.reception} onChange={(e) => setPlan({ ...plan, reception: e.target.value })} className="w-full p-2.5 rounded-xl bg-black/50 border border-white/15 text-white text-[9px] font-bold">
                    {Object.entries(WEDDING_RECEPTIONS).map(([r, v]) => <option key={r} value={r}>{r} — ${v.perGuest}/guest</option>)}
                  </select>
                  <label className="text-[7px] font-black text-gray-500 block">GUESTS INVITED: {plan.guestsInvited}</label>
                  <input type="range" min={20} max={WEDDING_HALLS[plan.hall]?.capacity || 250} step={10} value={plan.guestsInvited} onChange={(e) => setPlan({ ...plan, guestsInvited: Number(e.target.value) })} className="w-full accent-amber-400" />
                  <label className="text-[7px] font-black text-gray-500 block">DRESS / SUIT</label>
                  <select value={plan.dressStyle} onChange={(e) => setPlan({ ...plan, dressStyle: e.target.value })} className="w-full p-2.5 rounded-xl bg-black/50 border border-white/15 text-white text-[9px] font-bold">
                    {Object.entries(DRESS_STYLES).map(([d, v]) => <option key={d} value={d}>{d} — ${v.toLocaleString()}</option>)}
                  </select>
                  <label className="text-[7px] font-black text-gray-500 block">GIFT REGISTRY</label>
                  <select value={plan.giftRegistry} onChange={(e) => setPlan({ ...plan, giftRegistry: e.target.value })} className="w-full p-2.5 rounded-xl bg-black/50 border border-white/15 text-white text-[9px] font-bold">
                    {GIFT_REGISTRIES.map((g) => <option key={g} value={g}>{g}</option>)}
                  </select>
                  <p className="text-[9px] text-amber-300 font-black text-center">Total plan: ${RelationshipEngine.weddingPlanCost(plan).toLocaleString()} · guests bring gifts back</p>
                  <button onClick={handleWedding} className="w-full py-2.5 rounded-lg bg-amber-400 text-black text-[9px] font-black cursor-pointer">HOST WEDDING</button>
                </div>
              </div>
            )
          )}

          {/* ================= FAMILY ================= */}
          {tab === 'FAMILY' && (
            !partner || partner.stage !== 'Married' ? (
              <div className="rounded-2xl border border-white/10 bg-black/40 p-6 text-center space-y-2">
                <Baby className="w-8 h-8 mx-auto text-gray-600" />
                <p className="text-[10px] text-gray-400 font-bold">Family unlocks after marriage.</p>
                <p className="text-[8px] text-gray-600">Meet someone → match → date → propose (prenup + weeks gates) → wed → grow the family.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {/* pregnancy status / conception */}
                {partner.pregnancy ? (
                  <div className="rounded-2xl border border-amber-400/35 bg-amber-400/8 p-4 text-center space-y-2">
                    <span className="text-3xl block">🤰</span>
                    <b className="text-[11px] text-amber-300 block">{partner.name} is expecting!</b>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <i className="block h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400" style={{ width: `${((partner.pregnancy.totalWeeks - partner.pregnancy.weeksUntilBirth) / partner.pregnancy.totalWeeks) * 100}%` }} />
                    </div>
                    <p className="text-[9px] text-gray-300 font-mono">{partner.pregnancy.weeksUntilBirth} week{partner.pregnancy.weeksUntilBirth === 1 ? '' : 's'} until delivery</p>
                    <p className="text-[8px] text-gray-500">Baby {partner.pregnancy.childName} ({partner.pregnancy.childGender}) — conceived WK {partner.pregnancy.conceivedWeek}, {partner.pregnancy.conceivedYear} · carrying {partner.pregnancy.totalWeeks} weeks. The birth fires automatically with an inbox announcement.</p>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-3 space-y-2">
                    <b className="text-[10px] text-rose-300 block">🍼 TRY FOR A BABY — {partner.name}</b>
                    <p className="text-[7.5px] text-gray-500 leading-relaxed">Conception is a real roll (higher affinity = higher odds). Kids unlock after ~1 year of marriage, max 5. Pregnancy lasts 36-40 weeks, then the birth happens automatically.</p>
                    <input value={babyName} onChange={(e) => setBabyName(e.target.value)} placeholder="Baby name (optional — auto-named if blank)"
                      className="w-full p-2.5 rounded-xl bg-black/50 border border-white/15 text-white text-[9px] outline-none" />
                    <select value={babyGender} onChange={(e) => setBabyGender(e.target.value as any)} className="w-full p-2.5 rounded-xl bg-black/50 border border-white/15 text-white text-[9px] font-bold">
                      <option value="Female">Girl</option><option value="Male">Boy</option><option value="Non-Binary">Non-Binary</option>
                    </select>
                    <button onClick={handleConceive} className="w-full py-2.5 rounded-lg bg-gradient-to-r from-rose-500 to-rose-700 text-white text-[9px] font-black cursor-pointer">TRY TO CONCEIVE</button>
                  </div>
                )}

                <div className="rounded-2xl border border-white/10 bg-black/40 p-3">
                  <b className="text-[8px] font-black text-gray-400 tracking-wider block">FAMILY FINANCES / WEEK</b>
                  <p className="text-[8px] text-gray-400">{RelationshipEngine.familyWeeklyEconomics(partner).breakdown.join(' · ') || 'No family costs yet.'}</p>
                  <p className="text-[8px] font-black" style={{ color: RelationshipEngine.familyWeeklyEconomics(partner).moneyDelta >= 0 ? '#34d399' : '#fb7185' }}>
                    Net {RelationshipEngine.familyWeeklyEconomics(partner).moneyDelta >= 0 ? '+' : ''}${RelationshipEngine.familyWeeklyEconomics(partner).moneyDelta.toLocaleString()}/week · {partner.name} still works as {partner.occupation}
                  </p>
                </div>
                {/* family tree + will / dynasty */}
                <div className="rounded-2xl border border-amber-400/25 bg-black/40 p-3 space-y-2">
                  <b className="text-[9px] font-black text-amber-300 tracking-wider block">🌳 FAMILY TREE — GENERATION {player.dynasty?.generation || 1}</b>
                  {(player.dynasty?.ancestors || []).map((a) => (
                    <p key={a.generation} className="text-[8px] text-gray-500 text-center">🕊️ {a.name} (gen {a.generation}, passed at {a.ageAtDeath}, {a.year})</p>
                  ))}
                  <div className="flex justify-center gap-3 items-center">
                    <div className="text-center"><img src={player.avatarUrl || partner.avatar} alt="" className="w-12 h-12 rounded-full object-cover border-2 border-amber-400/60 mx-auto" /><b className="text-[8px] text-white block">{player.firstName} {player.lastName}</b><span className="text-[6.5px] text-gray-500">age {player.age}</span></div>
                    <span className="text-rose-400">♥</span>
                    <div className="text-center"><img src={partner.avatar} alt="" className="w-12 h-12 rounded-full object-cover border-2 border-rose-400/60 mx-auto" /><b className="text-[8px] text-white block">{partner.name}</b><span className="text-[6.5px] text-gray-500">{partner.occupation}</span></div>
                  </div>
                  {(partner.children || []).length > 0 && <div className="w-px h-4 bg-amber-400/50 mx-auto" />}
                  <div className="flex justify-center gap-2 flex-wrap">
                    {(partner.children || []).map((c) => (
                      <div key={c.id} className="text-center px-2 py-1.5 rounded-xl bg-white/[0.04] border border-white/10">
                        <b className="text-[8.5px] text-white block">{c.name}</b>
                        <span className="text-[6.5px] text-gray-500">age {c.age} · {c.schoolType}</span>
                        {player.dynasty?.heirChildId === c.id && <span className="text-[6.5px] text-amber-300 font-black block">👑 HEIR</span>}
                      </div>
                    ))}
                  </div>
                  {(partner.children || []).length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <b className="text-[8px] font-black text-gray-400 block">📜 WILL {player.dynasty?.willFinalized ? '— FINALIZED ✓' : '— NOT FINALIZED (kids may fight over property)'}</b>
                      <select value={heirId || player.dynasty?.heirChildId || ''} onChange={(e) => setHeirId(e.target.value)} className="w-full p-2.5 rounded-xl bg-black/50 border border-white/15 text-white text-[9px] font-bold">
                        <option value="">Choose heir…</option>
                        {(partner.children || []).map((c) => <option key={c.id} value={c.id}>{c.name} (age {c.age})</option>)}
                      </select>
                      <label className="flex items-center gap-2 text-[8.5px] text-gray-300 cursor-pointer">
                        <input type="checkbox" checked={equalShares} onChange={(e) => setEqualShares(e.target.checked)} className="accent-amber-400" />
                        Equal shares for all kids {equalShares ? '' : '(heir gets 60%, rest split)'}
                      </label>
                      <button onClick={() => {
                        const kids = partner.children || [];
                        const heir = heirId || player.dynasty?.heirChildId || kids[0]?.id;
                        const shares: Record<string, number> = {};
                        kids.forEach((c) => { shares[c.id] = equalShares ? 100 / kids.length : (c.id === heir ? 60 : 40 / Math.max(1, kids.length - 1)); });
                        const res = RelationshipEngine.finalizeWill(player, heir, shares);
                        showFb(res.message, res.success);
                        if (res.success && res.updatedPlayer) updateSave({ ...saveData, player: { ...saveData.player, ...res.updatedPlayer } });
                      }} className="w-full py-2.5 rounded-lg bg-amber-400 text-black text-[9px] font-black cursor-pointer">FINALIZE WILL WITH LAWYER ($5,000)</button>
                      <p className="text-[7px] text-gray-600">When your time comes, your heir takes over the family tree and continues the dynasty.</p>
                    </div>
                  )}
                </div>

                {/* children list */}
                <div className="rounded-2xl border border-white/10 bg-black/40 p-3 space-y-1.5">
                  <b className="text-[9px] font-black text-gray-400 tracking-wider block">YOUR CHILDREN ({partner.children?.length || 0}/{MAX_CHILDREN}) — kids after ~1yr married</b>
                  {(partner.children || []).length === 0 ? <p className="text-[8px] text-gray-600">No children yet.</p> :
                    (partner.children || []).map((child) => (
                      <div key={child.id} className="flex justify-between items-center rounded-lg bg-white/[0.03] border border-white/8 px-2.5 py-2">
                        <div className="flex-1 min-w-0">
                          <b className="text-[9px] text-white block">{child.name}, {child.age}</b>
                          <span className="text-[6.5px] text-gray-500">{child.gender} · born WK {child.birthWeek}, {child.birthYear} · acting interest {child.actingInterest ?? 10} · nepo head-start {child.nepoAdvantage ?? 0}</span>
                          <select value={child.schoolType} onChange={(e) => {
                            const res = RelationshipEngine.setChildSchool(child, e.target.value as any);
                            showFb(res.message, res.success);
                            if (res.success && res.child) updateNpc({ ...partner, children: (partner.children || []).map((c) => c.id === child.id ? res.child! : c) });
                          }} className="mt-1 w-full p-1.5 rounded bg-black/60 border border-white/15 text-white text-[7.5px] font-bold">
                            {(Object.keys(SCHOOL_WEEKLY_COST) as Array<keyof typeof SCHOOL_WEEKLY_COST>).map((st) => (
                              <option key={st} value={st}>{st} — ${SCHOOL_WEEKLY_COST[st].toLocaleString()}/wk · {SCHOOL_EFFECT[st].label}</option>
                            ))}
                          </select>
                        </div>
                        <span className="text-[7px] text-rose-300 font-bold shrink-0">{child.personality}</span>
                      </div>
                    ))}
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
};
