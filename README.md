# 9toWhy

Mobile-first PWA work time tracker with clean, modern UX, lightweight performance, local-first data, flex banking, reports, and zero subscription drama; it runs directly from the GitHub Pages website with no extra packaging needed.

Open-source, so anyone can wrap it in Electron, pay Apple $99/year, and heroically sell it back to you as "premium productivity."

Because apparently every time tracker must choose one:

- beautiful but expensive
- affordable but painful
- free but looks like a 2009 admin panel

`9toWhy` is a mobile-first PWA time tracker that tries to be the rude exception.

## What It Does

- Track work with a live timer
- Add/edit day entries from calendar view
- Configure your daily work time independently of default entry times (for example, 07:30)
- Use flex time directly from selected time range
- See reports and a flex bank transaction view
- Save everything locally in IndexedDB (your data stays on your device)

## Workday calculations

In **Settings**, set **Total work time (HH:MM)** to your daily target, such as `07:30`. Valid changes save automatically. Default start and end times only prefill calendar entries; they do not set the target. Existing users keep their saved target, and new installations default to `08:00`.

The target includes breaks. Work above the target earns flex using the configured rounding; an uncovered short day does not debit the bank. A full day off costs the target minus one break, while days containing both work and flex use the full target. The weekly target assumes five workdays. Completion actions fill the exact target even when it is not a multiple of the rounding interval. Excel shows the raw work-minus-target balance; the app rounds daily flex using your rounding setting.

This is one global target: changing it recalculates past reports, Excel targets and flex balances using the new value. It does not change recorded entry durations.

## Install As PWA

### iOS (Safari)

1. Open the app URL in Safari.
2. Tap Share.
3. Tap **Add to Home Screen**.
4. Launch from home screen for full-screen app mode.

### Android (Chrome)

1. Open the app URL in Chrome.
2. Tap the menu (or install prompt).
3. Tap **Install app** / **Add to Home Screen**.
4. Launch from app drawer/home screen.

## Showcase

Here's a sample workday in light and dark mode. All six screenshots use the same demo data.

<p align="center">
  <img src=".github/assets/timer.png" alt="Running timer with 7h 45m logged today and 15 minutes of flex earned" width="31%" />
  <img src=".github/assets/calendar.png" alt="September calendar showing workdays, early finishes and two days off" width="31%" />
  <img src=".github/assets/report.png" alt="September report with daily entries and progress toward the weekly target" width="31%" />
</p>

<p align="center">
  <img src=".github/assets/bank.png" alt="Flex bank with 17h 30m available and a history of time earned and used" width="31%" />
  <img src=".github/assets/analytics.png" alt="Work analytics showing monthly hours and average hours by weekday" width="31%" />
  <img src=".github/assets/settings.png" alt="Workday settings with a 7h 30m target and 15-minute rounding" width="31%" />
</p>

## Local Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```
