export interface ReminderOptions {
  ntfyUrl: string;
  ntfyTopic: string;
  ntfyToken: string | null;
  /** Base URL of the web app, used for the notification's click target. */
  publicUrl: string | null;
  afterHours: number;
  intervalMinutes?: number;
  now?: () => number;
  log?: (message: string) => void;
}
