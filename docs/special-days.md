# Special days

Birthdays, anniversaries or any date you want to mark. On that day the clock
shows a greeting across the top, and at the top of every hour (when no verse
matches the time) it shows a verse chosen for the day.

The list is private to your copy: it lives in `web/data/special-days.js`, which
is git-ignored, so names and dates are never committed. Create the file and
rebuild the app (or reload the page):

```js
window.SPECIAL_DAYS = [
  { kind: 'birthday', name: 'Ann', month: 2, day: 3, year: 1975 },
  { kind: 'birthday', name: 'Ben', month: 11, day: 6, age: true, year: 1962,
    verses: ['Psalm 90:17', 'Numbers 6:24-26'] },
  { kind: 'anniversary', name: 'Ann & Ben', month: 6, day: 21 },
  { message: 'Merry Christmas', month: 12, day: 25, verses: ['Luke 2:11'] }
];
```

| Field | Meaning |
|---|---|
| `month`, `day` | The date (month 1–12). Required. |
| `kind` | `'birthday'` (the default) or `'anniversary'`. Leave it out when you give a `message`. |
| `emoji` | A small emoji either side of the greeting (🎉 for birthdays, 💝 for anniversaries). `emoji: ''` for none. |
| `name` | Who it is for: "Happy Birthday, Ann". Two birthdays on one day read "Ann & Ben". |
| `year` and `age: true` | Birth year; with `age: true` the greeting reads "Happy 55th Birthday, Ann". |
| `message` | Your own greeting, used instead of the standard one. |
| `verses` | Verses for the day, such as `'John 3:16'` (Psalms use Septuagint numbering). A birthday with none uses a few blessings. |

To see a day without waiting for it, open Settings and use **Try a time or day**.
