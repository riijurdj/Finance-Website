const IST_TIME_ZONE = 'Asia/Kolkata';

/** Returns today's date as 'YYYY-MM-DD' in IST — used as a cache/quota key so
 * daily resets happen on the IST calendar day, matching CLAUDE.md's global
 * timezone rule, not the server's local time. */
function getISTDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: IST_TIME_ZONE }).format(date); // en-CA gives YYYY-MM-DD
}

module.exports = { getISTDateKey };
