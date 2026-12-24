/**
 * HOLLYWOOD RISING - Offline Phone Notification Service (REAL EVENTS ONLY)
 * Schedules phone notifications from real game state when the player closes
 * the app:
 *   - FIRST ping 30-45 minutes (Peter, Roadmap 4 #13) after leaving (randomized so it feels human)
 *   - Then one every hour while away (24 slots ≈ a full day, then silence)
 *   - All cancelled the instant the player returns
 * Every notification references a real offer, bid, deadline, feud, market
 * move or stat. Capacitor Local Notifications on Android; no-op on web.
 */

import { SaveData } from '../types/game';
import { collectNotificationItems, buildNudge, buildRepeatSummary, buildBatchMessages } from './notificationEngine';

// 24 slots: first at 30-45 min, then hourly ≈ covers a full day away, then
// it stops (no endless multi-day pinging)
const SCHEDULED_IDS = Array.from({ length: 24 }, (_, i) => 100 + i);
const BATCH_COUNT = 24;
const ROTATION_KEY = 'HR_NOTIF_ROTATION';
export const NOTIF_CHANNEL_ID = 'hollywood_rising_alerts';
export const FIRST_PING_MIN = 30;
export const FIRST_PING_MAX = 45;
/** Peter's window: first popup 30-45 minutes after leaving. */
export function firstPingDelayMinutes(rand: () => number = Math.random): number {
  return FIRST_PING_MIN + Math.floor(rand() * (FIRST_PING_MAX - FIRST_PING_MIN + 1));
}

interface PhoneNotificationInput {
  id: number;
  title: string;
  body: string;
  schedule: { at: Date; allowWhileIdle?: boolean } | { on: { hour: number; minute: number }; repeats: boolean };
  channelId?: string;
  sound?: string;
  extra?: Record<string, unknown>;
}

class NotificationService {
  private latestSave: SaveData | null = null;
  private isCapacitorAvailable: boolean = false;
  private listenersAttached: boolean = false;
  private scheduledCount: number = 0;
  private lastScheduleAt: number = 0;
  private channelReady: boolean = false;

  constructor() {
    this.init();
  }

  private async init() {
    if (typeof window === 'undefined') return;
    try {
      // Roadmap 4 #13 fix: importing the plugin succeeds on WEB too, so the
      // old check lied ("native available" in browser, test claimed sent).
      const { Capacitor } = await import('@capacitor/core');
      this.isCapacitorAvailable = Capacitor.isNativePlatform();
    } catch {
      this.isCapacitorAvailable = false;
    }

    if (this.listenersAttached) return;
    this.listenersAttached = true;

    // Player closes / backgrounds the app -> schedule real notifications
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        this.scheduleAwayNotifications();
      } else {
        this.cancelPendingNotifications();
      }
    });
    window.addEventListener('pagehide', () => {
      this.scheduleAwayNotifications();
    });
    window.addEventListener('beforeunload', () => {
      this.scheduleAwayNotifications();
    });
  }

  /** GameContext pushes the latest save so scheduling always uses current state. */
  public refreshContext(save: SaveData | null) {
    this.latestSave = save;
  }

  /** Heads-up popup channel (Android 8+): high importance = pops on phone. */
  private async ensureChannel(LocalNotifications: any) {
    if (this.channelReady) return;
    try {
      await LocalNotifications.createChannel({
        id: NOTIF_CHANNEL_ID,
        name: 'Hollywood Rising Alerts',
        description: 'Real game alerts while you are away — offers, deadlines, court, market moves.',
        importance: 5,
        visibility: 1,
        vibration: true,
        lights: true,
        lightColor: '#FACC15',
      });
      this.channelReady = true;
    } catch {}
  }
  /** Exact-alarm state (Android 12+); inexact still delivers, just softer timing. */
  public async exactAlarmGranted(): Promise<boolean> {
    if (!this.isCapacitorAvailable) return false;
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const st = await LocalNotifications.checkExactNotificationSetting();
      return st.exact_alarm === 'granted';
    } catch { return false; }
  }
  public async openExactAlarmSettings(): Promise<boolean> {
    if (!this.isCapacitorAvailable) return false;
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      const st = await LocalNotifications.changeExactNotificationSetting();
      return st.exact_alarm === 'granted';
    } catch { return false; }
  }

  public async requestPermissions(): Promise<boolean> {
    if (typeof window === 'undefined') return false;
    if (this.isCapacitorAvailable) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const perm = await LocalNotifications.requestPermissions();
        if (perm.display === 'granted') await this.ensureChannel(LocalNotifications);
        return perm.display === 'granted';
      } catch {
        return false;
      }
    }
    if ('Notification' in window) {
      try {
        return (await Notification.requestPermission()) === 'granted';
      } catch {
        return false;
      }
    }
    return false;
  }

  /** Fires one test notification ~2 seconds from now (for settings preview). */
  public async sendTestNotification(): Promise<boolean> {
    if (!this.isCapacitorAvailable) return false;
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      await this.ensureChannel(LocalNotifications);
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 999,
            title: '📬 Notifications are live',
            body: 'This is a test — from now on your first alert lands 30-45 minutes after you leave, then one every hour while you\u2019re away. All real events: bids, feuds, market moves, deadlines.',
            schedule: { at: new Date(Date.now() + 2000), allowWhileIdle: await this.exactAlarmGranted() },
            channelId: NOTIF_CHANNEL_ID,
            sound: 'default',
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  /** Schedule real-event phone notifications when the player leaves the app. */
  public async scheduleAwayNotifications() {
    const save = this.latestSave;
    if (!save?.player) return;
    // visibilitychange + pagehide + beforeunload can all fire on one leave —
    // schedule once, not three times.
    if (Date.now() - this.lastScheduleAt < 8000) return;
    this.lastScheduleAt = Date.now();

    // Player turned phone notifications off
    if (save.settings?.offlineNotifications === false) {
      await this.cancelPendingNotifications();
      return;
    }

    // 1. Native Capacitor scheduling (real Android builds)
    if (this.isCapacitorAvailable) {
      try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const perm = await LocalNotifications.checkPermissions();
        if (perm.display !== 'granted') { this.scheduledCount = 0; return; }
        await this.ensureChannel(LocalNotifications);
        const exact = await this.exactAlarmGranted();
        await LocalNotifications.cancel({ notifications: SCHEDULED_IDS.map((id) => ({ id })) });

        // Rotating content: advance the start offset every time the player leaves
        let offset = 0;
        try { offset = Number(localStorage.getItem(ROTATION_KEY) || '0'); } catch {}
        const batch = buildBatchMessages(save, BATCH_COUNT, offset);
        try { localStorage.setItem(ROTATION_KEY, String((offset + 1) % 8)); } catch {}

        // Cadence (Peter): first popup 30-45 min after leaving, then hourly
        const firstDelayMin = firstPingDelayMinutes();
        const list: PhoneNotificationInput[] = batch.map((msg, i) => ({
          id: 100 + i,
          title: msg.title,
          body: msg.body,
          channelId: NOTIF_CHANNEL_ID,
          sound: 'default',
          schedule: { at: new Date(Date.now() + (firstDelayMin + i * 60) * 60 * 1000), allowWhileIdle: exact },
        }));

        await LocalNotifications.schedule({ notifications: list });
        this.scheduledCount = list.length;
        return;
      } catch (e) {
        console.warn('Capacitor LocalNotifications schedule failed', e);
      }
    }

    // 2. Web fallback: nothing reliable to schedule in-browser across sessions — no-op.
    this.scheduledCount = 0;
  }

  /** Clear all pending phone notifications (player is back online). */
  public async cancelPendingNotifications() {
    this.lastScheduleAt = 0;
    if (!this.isCapacitorAvailable) return;
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications');
      await LocalNotifications.cancel({ notifications: SCHEDULED_IDS.map((id) => ({ id })) });
      await LocalNotifications.cancel({ notifications: [{ id: 999 }] });
      this.scheduledCount = 0;
    } catch {}
  }

  public isNativeAvailable(): boolean {
    return this.isCapacitorAvailable;
  }
}

export const notificationService = new NotificationService();
