/**
 * HOLLYWOOD RISING - Main Menu Screen (Premium)
 * Cinematic red-carpet scene in the same black/gold language as character
 * creation: near-black background, gold title, dark glass cards.
 * The Continue card shows only real save data (see mainMenuModel) —
 * no save, no card, nothing invented. Character creation and all
 * character name pools are untouched.
 */

import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import {
  Play, UserPlus, Settings, HelpCircle, Crown, Map, FileText,
  Users, Star, Wallet, Clapperboard, Trophy, Film,
} from 'lucide-react';
import { THEMES } from '../../theme/colors';
import { Footer } from '../common/Footer';
import { buildContinueCard, formatCompact, formatMoney } from '../../services/mainMenuModel';

const FLASHES = [
  { left: '8%', top: '16%', size: 5, delay: '0s' },
  { left: '18%', top: '30%', size: 3, delay: '1.2s' },
  { left: '86%', top: '14%', size: 6, delay: '0.6s' },
  { left: '76%', top: '32%', size: 3, delay: '2s' },
  { left: '64%', top: '10%', size: 4, delay: '1.6s' },
  { left: '32%', top: '9%', size: 3, delay: '2.6s' },
  { left: '93%', top: '38%', size: 4, delay: '0.3s' },
  { left: '4%', top: '42%', size: 3, delay: '1.9s' },
];

export const MainMenuScreen: React.FC = () => {
  const { setCurrentScreen, setActiveModal, player, releasedMovies, settings } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const card = buildContinueCard(player, releasedMovies);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const hasSavedCharacter = card !== null;

  const stats = card
    ? [
        { icon: Users, label: 'Fans', value: formatCompact(card.fans) },
        { icon: Star, label: 'Fame XP', value: formatCompact(card.fameXp) },
        { icon: Wallet, label: 'Cash', value: formatMoney(card.money) },
        { icon: Clapperboard, label: 'Films', value: String(card.films) },
        { icon: Trophy, label: 'Awards', value: String(card.awards) },
      ]
    : [];

  return (
    <div
      className="relative w-full min-h-full flex flex-col justify-between select-none overflow-y-auto overflow-x-hidden"
      style={{ backgroundColor: '#050505' }}
    >
      <style>{`
        @keyframes hr-flash { 0%, 88%, 100% { opacity: 0; } 90%, 94% { opacity: 1; } }
        @keyframes hr-beam { 0%, 100% { transform: rotate(-4deg); } 50% { transform: rotate(4deg); } }
        @keyframes hr-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
        .hr-rise { animation: hr-rise .7s ease-out both; }
      `}</style>

      {/* ---- Cinematic scene: night sky, spotlights, sign, red carpet ---- */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div className="absolute inset-0 bg-gradient-to-b from-black via-[#0a0810] to-black" />
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[36rem] h-72 rounded-full bg-amber-500/10 blur-3xl" />
        {/* spotlight beams */}
        <div
          className="absolute -top-10 left-[6%] w-24 h-[26rem] origin-top bg-gradient-to-b from-amber-200/25 to-transparent blur-md"
          style={{ clipPath: 'polygon(42% 0, 58% 0, 100% 100%, 0 100%)', animation: 'hr-beam 9s ease-in-out infinite' }}
        />
        <div
          className="absolute -top-10 right-[6%] w-24 h-[26rem] origin-top bg-gradient-to-b from-amber-200/25 to-transparent blur-md"
          style={{ clipPath: 'polygon(42% 0, 58% 0, 100% 100%, 0 100%)', animation: 'hr-beam 11s ease-in-out infinite reverse' }}
        />
        {/* paparazzi flashes */}
        {FLASHES.map((f, i) => (
          <span
            key={i}
            className="absolute rounded-full bg-white shadow-[0_0_18px_6px_rgba(255,255,255,0.85)]"
            style={{
              left: f.left, top: f.top, width: f.size, height: f.size,
              animation: `hr-flash 4.5s linear ${f.delay} infinite`, opacity: 0,
            }}
          />
        ))}
        {/* hills + HOLLYWOOD sign silhouette */}
        <div className="absolute left-0 right-0 top-[2.2%] text-center">
          <span className="text-[11px] sm:text-sm font-black tracking-[0.55em] text-white/25 drop-shadow-[0_0_12px_rgba(255,204,51,0.35)]">
            HOLLYWOOD
          </span>
        </div>
        <div
          className="absolute left-[-10%] right-[-10%] top-[4%] h-24 bg-black/50 blur-xl"
          style={{ clipPath: 'polygon(0 55%, 18% 30%, 38% 48%, 58% 22%, 78% 42%, 100% 28%, 100% 100%, 0 100%)' }}
        />
        {/* red carpet */}
        <div
          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[130%] max-w-3xl h-[46%] bg-gradient-to-t from-red-950 via-red-900/70 to-transparent"
          style={{ clipPath: 'polygon(38% 0, 62% 0, 92% 100%, 8% 100%)' }}
        />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black to-transparent" />
      </div>

      {/* ---- Title ---- */}
      <div className="relative pt-12 p-6 text-center z-10 space-y-3 hr-rise">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-black/50 border border-amber-500/40 text-amber-300 text-[11px] font-bold tracking-[0.25em] uppercase shadow-lg">
          <Crown className="w-4 h-4 text-amber-400" />
          <span>Hollywood Actor Simulator</span>
        </div>
        <h1
          className="text-5xl md:text-7xl font-black leading-[0.95] text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-400 to-amber-700 tracking-tight drop-shadow-2xl"
          style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}
        >
          HOLLYWOOD
          <br />
          RISING
        </h1>
        <p className="text-xs sm:text-sm text-amber-100/80 tracking-[0.3em] uppercase font-medium">
          From nobody to legend
        </p>
      </div>

      {/* ---- Actions ---- */}
      <div className="relative w-full max-w-sm mx-auto space-y-3 z-10 my-auto px-6 pb-4 hr-rise" style={{ animationDelay: '0.15s' }}>
        {card && (
          <div className="rounded-2xl bg-black/55 backdrop-blur-md border border-amber-500/30 shadow-2xl p-4 space-y-3">
            <div className="flex items-center gap-3">
              {card.avatarUrl && !avatarFailed ? (
                <img
                  src={card.avatarUrl}
                  alt=""
                  className="w-14 h-14 rounded-full object-cover border-2 border-amber-400/70 shrink-0"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <div className="w-14 h-14 rounded-full bg-amber-500/15 border-2 border-amber-400/70 flex items-center justify-center shrink-0">
                  <Star className="w-6 h-6 text-amber-400" />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[10px] font-bold tracking-[0.25em] uppercase text-amber-400">Continue your story</p>
                <p className="text-lg font-black text-white truncate">{card.name}</p>
                <p className="text-[11px] text-gray-300">
                  Season {card.seasonNumber} · {card.seasonTitle}
                  {card.age ? ` · Age ${card.age}` : ''} · Week {card.week}, {card.year}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-5 gap-1 text-center">
              {stats.map(({ icon: Icon, label, value }) => (
                <div key={label} className="rounded-xl bg-white/5 border border-white/10 py-2 px-0.5">
                  <Icon className="w-3.5 h-3.5 mx-auto text-amber-400" />
                  <p className="text-[12px] font-black text-white leading-tight mt-0.5">{value}</p>
                  <p className="text-[9px] uppercase tracking-wide text-gray-400">{label}</p>
                </div>
              ))}
            </div>
            <p className="flex items-center gap-1.5 text-[11px] text-gray-300">
              <Film className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              {card.latestFilm ? (
                <span className="truncate">
                  Latest film: <span className="text-white font-bold">{card.latestFilm}</span>
                  {card.latestFilmInCinemas ? ' · in cinemas now' : ''}
                </span>
              ) : (
                <span>No film released yet — your first premiere is still ahead.</span>
              )}
            </p>
          </div>
        )}

        {hasSavedCharacter ? (
          <>
            <button
              onClick={() => setCurrentScreen('game_home')}
              className="w-full py-4 rounded-2xl font-black text-sm tracking-widest transition-all flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
              style={{
                backgroundColor: theme.primary,
                color: '#000000',
                boxShadow: `0 0 34px ${theme.primaryGlow}, 0 14px 30px rgba(0,0,0,0.55)`,
              }}
            >
              <Play className="w-5 h-5 fill-current" />
              CONTINUE CAREER
            </button>
            <button
              onClick={() => setCurrentScreen('character_creation')}
              className="w-full py-3 rounded-2xl font-bold text-xs tracking-widest bg-black/50 hover:bg-black/70 text-gray-200 border border-white/20 backdrop-blur-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-amber-400" />
              NEW CAREER
            </button>
          </>
        ) : (
          <button
            onClick={() => setCurrentScreen('character_creation')}
            className="w-full py-4 rounded-2xl font-black text-sm tracking-widest transition-all flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
            style={{
              backgroundColor: theme.primary,
              color: '#000000',
              boxShadow: `0 0 34px ${theme.primaryGlow}, 0 14px 30px rgba(0,0,0,0.55)`,
            }}
          >
            <UserPlus className="w-5 h-5" />
            START GAME (CREATE CHARACTER)
          </button>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setActiveModal('how_to_play')}
            className="py-3 rounded-xl font-bold text-xs bg-black/50 hover:bg-black/70 text-gray-300 border border-white/10 backdrop-blur-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-amber-400" />
            <span>HOW TO PLAY</span>
          </button>
          <button
            onClick={() => setActiveModal('settings')}
            className="py-3 rounded-xl font-bold text-xs bg-black/50 hover:bg-black/70 text-gray-300 border border-white/10 backdrop-blur-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-amber-400" />
            <span>SETTINGS</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setActiveModal('roadmap')}
            className="py-2.5 rounded-xl font-bold text-[11px] bg-black/40 hover:bg-black/60 text-amber-300/90 border border-amber-500/25 backdrop-blur-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Map className="w-3.5 h-3.5 text-amber-400" />
            <span>ROADMAP</span>
          </button>
          <button
            onClick={() => setActiveModal('changelog')}
            className="py-2.5 rounded-xl font-bold text-[11px] bg-black/40 hover:bg-black/60 text-gray-300 border border-white/10 backdrop-blur-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-amber-400" />
            <span>PATCH NOTES</span>
          </button>
        </div>
      </div>

      <Footer className="relative z-10 mt-6" />
    </div>
  );
};
