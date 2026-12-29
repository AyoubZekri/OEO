/** The hours as they are said, in classical Arabic and in the dialect (after «ال», spelled as normalised below) */
const HOURS: Record<string, number> = {
  واحده: 1, وحده: 1, ثانيه: 2, زوج: 2, ثالثه: 3, ثلاثه: 3, تلاته: 3, رابعه: 4, اربعه: 4, ربعه: 4, خامسه: 5, خمسه: 5, سادسه: 6, سته: 6,
  سابعه: 7, سبعه: 7, ثامنه: 8, ثمانيه: 8, ثمنيه: 8, تمنيه: 8, تاسعه: 9, تسعه: 9, عاشره: 10, عشره: 10, حداش: 11, حداعش: 11, طناش: 12, اثناعش: 12,
};
const WORD = `حاديه عشره?|ثانيه عشره?|${Object.keys(HOURS).join('|')}`;
const MINUTES: Record<string, number> = { نصف: 30, نص: 30, ربع: 15, ثلث: 20 };
const END = '(?![\\u0621-\\u064A\\d])';

const plain = (s: string) => s
  .replace(/[\u064B-\u0652\u0640]/g, '')
  .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/\s+/g, ' ');

/**
 * The time said in a voice note, in minutes of the day: «الساعة 10 ونصف», «على الثلاثة», «14:30»… or null. A bare
 * number is not a time («5 لاعبين»). Morning or evening not said: 1 to 6 are the afternoon's; `after` (minutes, for
 * today): a morning hour already past is the evening's.
 */
export const spokenTime = (said: string, after = -1): number | null => {
  const s = plain(said);
  let hour: number;
  let minute = 0;
  let rest: string;
  const digits = new RegExp(`(?:^|[^\\d])([01]?\\d|2[0-3]):([0-5]\\d)${END}`).exec(s);
  if (digits) {
    hour = Number(digits[1]);
    minute = Number(digits[2]);
    rest = s.slice(digits.index + digits[0].length);
  } else {
    const m = new RegExp(`(?:الساعه|ساعه) (?:على )?([01]?\\d|2[0-3])${END}`).exec(s)
      || new RegExp(`(?:الساعه|ساعه|على|مع) (?:على )?ال(${WORD})${END}`).exec(s)
      || new RegExp(`(?:^| )([01]?\\d|2[0-3])(?= ?(?:و ?(?:نصف|نص|ربع) )?(?:صباحا|مساء|تاع الصباح|تاع العشيه|تاع الليل)${END})`).exec(s);
    if (!m) return null;
    const w = m[1];
    hour = /^\d/.test(w) ? Number(w) : w.startsWith('حاديه عشر') ? 11 : w.startsWith('ثانيه عشر') ? 12 : HOURS[w];
    rest = s.slice(m.index + m[0].length);
    const more = new RegExp(`^ ?(و|الا) ?(?:ال)?(نصف|نص|ربع|ثلث|[0-5]?\\d)${END}`).exec(rest);
    if (more) {
      const n = MINUTES[more[2]] ?? Number(more[2]);
      minute = more[1] === 'و' ? n : -n;
    }
  }
  const morning = /صباح/.test(rest);
  const evening = /مساء|عشيه|الليل|ليلا|بعد الظهر|المغرب/.test(rest);
  if (morning && hour === 12) hour = 0;
  else if (evening && hour < 12) hour += 12;
  else if (!morning && !evening && hour >= 1 && hour <= 6 && !/^0/.test(digits?.[1] ?? '')) hour += 12;
  let at = hour * 60 + minute;
  if (!morning && !evening && at <= after && hour < 12) at += 720;
  return at >= 0 && at < 1440 ? at : null;
};
