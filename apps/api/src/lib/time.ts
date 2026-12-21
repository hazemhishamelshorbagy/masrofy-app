/** Masrofy is Egypt-only: "today" and "this month" are in Cairo. */
export const APP_TIME_ZONE = 'Africa/Cairo';

/** "Now". Tests pass a fixed date so results are predictable. */
export type Clock = () => Date;
