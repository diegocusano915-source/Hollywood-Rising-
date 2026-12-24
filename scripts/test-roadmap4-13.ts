/**
 * Roadmap 4 #13 — all 3 (Peter): Production Hub full UI, music pauses when
 * player leaves/backgrounds, offline phone notifications first popup
 * 30-45 minutes after leaving.
 */
import { readFileSync } from 'fs';
import { firstPingDelayMinutes, FIRST_PING_MIN, FIRST_PING_MAX, NOTIF_CHANNEL_ID } from '../src/services/notificationService';

let pass = 0, fail = 0;
const ok = (name: string, cond: boolean) => { if (cond) { pass++; } else { fail++; console.log('FAIL', name); } };
const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

// --- Notifications: 30-45 window exact ---
ok('window 30-45', FIRST_PING_MIN === 30 && FIRST_PING_MAX === 45);
ok('rand 0 -> 30', firstPingDelayMinutes(() => 0) === 30);
ok('rand ~1 -> 45', firstPingDelayMinutes(() => 0.999) === 45);
ok('rand .5 inside', firstPingDelayMinutes(() => 0.5) >= 30 && firstPingDelayMinutes(() => 0.5) <= 45);
let allIn = true; for (let i = 0; i < 2000; i++) { const d = firstPingDelayMinutes(); if (d < 30 || d > 45) allIn = false; }
ok('2000 samples all 30-45', allIn);
ok('channel id', NOTIF_CHANNEL_ID === 'hollywood_rising_alerts');

const notif = read('src/services/notificationService.ts');
ok('native check real (isNativePlatform)', notif.includes('Capacitor.isNativePlatform()'));
ok('heads-up channel importance 5', notif.includes('importance: 5') && notif.includes('createChannel'));
ok('permission checked before schedule', notif.includes('checkPermissions'));
ok('exact alarm respected', notif.includes('checkExactNotificationSetting') && notif.includes('allowWhileIdle: exact'));
ok('pagehide schedules', notif.includes("addEventListener('pagehide'"));
ok('dedupe triple-fire leave', notif.includes('lastScheduleAt'));
ok('no old 40-60 cadence', !notif.includes('40 + Math.floor') && !notif.includes('40-60'));
ok('channel on every scheduled', (notif.match(/channelId: NOTIF_CHANNEL_ID/g) || []).length >= 2);
const center = read('src/components/modals/NotificationCenterModal.tsx');
ok('center copy 30-45', center.includes('30-45') && !center.includes('40-60'));
ok('exact timing button', center.includes('openExactAlarmSettings'));

// --- Music: leave = pause, return = resume only if was playing ---
const sound = read('src/services/soundService.ts');
ok('visibility listener', sound.includes("document.addEventListener('visibilitychange'"));
ok('pagehide pause', sound.includes("window.addEventListener('pagehide', () => this.pauseForBackground())"));
ok('pageshow resume', sound.includes("window.addEventListener('pageshow'"));
ok('auto-pause flag', sound.includes('autoPausedByBackground'));
ok('resume respects user pause', sound.includes('if (!this.musicEnabled || this.userPaused) return;'));
ok('never start while hidden', (sound.match(/visibilityState === 'hidden'/g) || []).length >= 2);
ok('lifecycle attached at boot', sound.includes('soundService.ensureLifecyclePause();'));
ok('sfx ctx suspended on leave', sound.includes('this.ctx.suspend()'));

// --- Production Hub full UI ---
const hub = read('src/components/modals/BookingModal.tsx');
ok('flashy slate hero', hub.includes('🎬✨ YOUR SLATE'));
ok('big poster slots', hub.includes('h-24 sm:h-36') && hub.includes('SLOT {i+1}'));
ok('progress per slot', hub.includes('progOf(b)') && hub.includes('weeks to wrap'));
ok('queue + demand kept', hub.includes('QUEUE — starts automatically') && hub.includes('FAN DEMAND'));
ok('abandon kept', hub.includes('🚪 Abandon'));
ok('caps copy kept', hub.includes('Part 5') && hub.includes('Season 10'));
const home = read('src/components/screens/GameHomeScreen.tsx');
ok('home hub wide flashy', home.includes('🎬✨ Production Hub') && home.includes('col-span-2'));
ok('home slate count', home.includes('/3 filming'));

console.log(`roadmap4-13: ${pass}/${pass + fail}`);
if (fail) process.exit(1);
