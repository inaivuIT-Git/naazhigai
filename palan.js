// What tradition says about a chart (chart.js): points it counts as good, and points to take care over.
// Rules kept to widely shared ones. Nothing here foretells a death, an illness or a marriage. No DOM in here.
import { PLANETS, SIGNS, sidereal } from './chart.js';
import { STARS, tamilDate, thithiNo } from './panchang.js';
import { solarDay } from './nazhigai.js';

const DAY = 86400000;
// For each sign: its strengths, and what to watch. [Tamil, English]
const TRAITS = [
  [['துணிவு, முன்னின்று தொடங்கும் ஆற்றல்', 'courage and the drive to begin things'], ['அவசரமும் கோபமும்', 'haste and temper']],
  [['பொறுமை, உறுதி, கலை ரசனை', 'patience, steadiness and a taste for beauty'], ['பிடிவாதம்', 'stubbornness']],
  [['பேச்சுத் திறன், கற்கும் ஆர்வம்', 'a way with words and a love of learning'], ['ஒரே நேரத்தில் பலவற்றில் சிதறும் கவனம்', 'attention spread too thin']],
  [['அன்பு, குடும்பப் பற்று, பரிவு', 'affection, care and love of family'], ['எளிதில் புண்படும் மனம்', 'feelings that are easily hurt']],
  [['தலைமைப் பண்பு, பெருந்தன்மை', 'leadership and generosity'], ['பாராட்டை எதிர்பார்க்கும் மனமும் கர்வமும்', 'pride and a need for praise']],
  [['நுணுக்கம், ஒழுங்கு, சேவை மனம்', 'precision, order and a wish to help'], ['அதிகக் கவலையும் குறை காண்பதும்', 'worry and fault-finding']],
  [['நடுநிலை, இணக்கம், நயம்', 'fairness, harmony and tact'], ['முடிவெடுக்கத் தயக்கம்', 'difficulty in deciding']],
  [['ஆழ்ந்த மன உறுதி, விசுவாசம்', 'deep resolve and loyalty'], ['மனத்தில் வைத்துக்கொள்வதும் சந்தேகமும்', 'holding on to hurts, and suspicion']],
  [['நம்பிக்கை, நேர்மை, உயர்ந்த நோக்கம்', 'optimism, honesty and high aims'], ['யோசிக்காமல் வெளிப்படையாகப் பேசுவது', 'speaking bluntly without thinking']],
  [['கடின உழைப்பு, பொறுப்பு', 'hard work and responsibility'], ['ஓய்வின்றி உழைப்பதும் தனிமையும்', 'overwork and keeping to oneself']],
  [['புதிய சிந்தனை, பொதுநலம்', 'original thought and care for the common good'], ['உணர்வுகளை வெளிக்காட்டாமல் விலகி நிற்பது', 'seeming distant']],
  [['கற்பனை, இரக்கம், ஆன்மிக நாட்டம்', 'imagination, compassion and a spiritual bent'], ['எல்லைகள் வகுக்கத் தயங்குவது', 'difficulty in setting limits']],
];
const AREAS = {
  sun: ['தன்னம்பிக்கை, மதிப்பு', 'confidence and standing'], moon: ['மன அமைதி', 'peace of mind'],
  mars: ['துணிவு, செயல்வேகம்', 'courage and energy'], mercury: ['அறிவு, பேச்சு, கணக்கு', 'intellect, speech and numbers'],
  jupiter: ['ஞானம், நல்வழி', 'wisdom and guidance'], venus: ['அன்பு, கலை', 'affection and the arts'],
  saturn: ['உழைப்பு, பொறுமை', 'discipline and patience'],
};
const EN = { sun: 'The Sun', moon: 'The Moon', mars: 'Mars', mercury: 'Mercury', jupiter: 'Jupiter', venus: 'Venus', saturn: 'Saturn' };
const from = (a, b) => ((a - b + 12) % 12) + 1; // the house of sign a counted from sign b

/** ஏழரைச் சனி: 1–3 for its three parts (விரயம், ஜென்மம், பாதம்), 0 when it is not running. */
export function ezharai(moonSign, now) {
  return [12, 1, 2].indexOf(from(Math.floor(sidereal('saturn', now) / 30), moonSign)) + 1;
}

/** { good, careful }: lists of { title, ta, en }. */
export function birthPalan({ lagna, planets: p }, now) {
  const good = [], careful = [];
  const add = (list, title, ta, en) => list.push({ title, ta, en });
  add(good, `${SIGNS[p.moon.sign]} ராசி`, TRAITS[p.moon.sign][0][0], `Strengths: ${TRAITS[p.moon.sign][0][1]}`);
  add(careful, `${SIGNS[p.moon.sign]} ராசி`, TRAITS[p.moon.sign][1][0], `To watch: ${TRAITS[p.moon.sign][1][1]}`);
  if (lagna.sign !== p.moon.sign) {
    add(good, `${SIGNS[lagna.sign]} லக்னம்`, TRAITS[lagna.sign][0][0], `Strengths: ${TRAITS[lagna.sign][0][1]}`);
    add(careful, `${SIGNS[lagna.sign]} லக்னம்`, TRAITS[lagna.sign][1][0], `To watch: ${TRAITS[lagna.sign][1][1]}`);
  }
  for (const key in AREAS) {
    const { name } = PLANETS[key], [ta, en] = AREAS[key];
    if (p[key].state === 'high') add(good, `${name} உச்சம்`, `${ta} சிறக்கும்`, `${EN[key]} is exalted: strong for ${en}`);
    if (p[key].state === 'own') add(good, `${name} ஆட்சி`, `${ta} நிலைத்து நிற்கும்`, `${EN[key]} is in its own sign: steady ${en}`);
    if (p[key].state === 'low') add(careful, `${name} நீசம்`, `${ta} வளரக் கூடுதல் முயற்சி தேவை`, `${EN[key]} is in its weakest sign: ${en} may take more effort`);
  }
  if ([1, 4, 7, 10].includes(from(p.jupiter.sign, p.moon.sign)))
    add(good, 'கஜகேசரி யோகம்', 'சந்திரனுக்குக் கேந்திரத்தில் குரு: நற்பெயரும் மதிப்பும்', 'Jupiter is 1st, 4th, 7th or 10th from the Moon: a good name and respect');
  if (p.sun.sign === p.mercury.sign)
    add(good, 'புதாதித்ய யோகம்', 'சூரியனும் புதனும் ஒரே ராசியில்: கல்வியும் அறிவும்', 'The Sun and Mercury share a sign: learning and a clear mind');
  if ([1, 5, 9].includes(p.jupiter.house))
    add(good, `குரு ${p.jupiter.house}-ஆம் வீட்டில்`, 'திரிகோணத்தில் குரு: நல்வழிகாட்டுதல் கிடைக்கும்', 'Jupiter is in a trine house: good guidance');
  if ([2, 4, 7, 8, 12].includes(p.mars.house)) {
    const eased = [0, 3, 7, 9].includes(p.mars.sign) || [p.jupiter.sign, p.moon.sign].includes(p.mars.sign);
    add(careful, 'செவ்வாய் தோஷம்', eased ? `லக்னத்திலிருந்து ${p.mars.house}-ஆம் வீட்டில் செவ்வாய்; ஆனால் பல நூல்களின்படி இங்கே விலக்கு உண்டு` : `லக்னத்திலிருந்து ${p.mars.house}-ஆம் வீட்டில் செவ்வாய். திருமணப் பொருத்தத்தில் பார்ப்பார்கள்; விலக்குகள் பல உண்டு`,
      eased ? 'Mars is in a house counted for this, but many texts make an exception here' : 'Mars is in a house looked at when matching horoscopes. Texts differ and list many exceptions');
  }
  const part = ezharai(p.moon.sign, now);
  if (part) add(careful, 'ஏழரைச் சனி', `இப்போது ${['முதல்', 'இரண்டாம்', 'மூன்றாம்'][part - 1]} பகுதி. பொறுமையும் திட்டமிடலும் தேவைப்படும் காலம் என்பார்கள்`, `Running now, part ${part} of 3: a time said to ask for patience and planning`);
  return { good, careful };
}

/**
 * அடைப்பு (தனிஷ்டா பஞ்சமி): months for the star at the time of passing, 0 for none. The list of 13 found in most
 * Tamil almanacs. Others exist: an old verse gives 6, 3, 1½, 1 month and 15 days for அவிட்டம் to ரேவதி.
 */
const ADAIPPU = { 3: 4, 2: 3, 11: 3, 4: 2, 6: 2, 13: 2, 15: 2, 20: 2, 22: 6, 23: 6, 24: 6, 25: 6, 26: 6 };
export const adaippu = (star) => ADAIPPU[star] ?? 0;

/** For a passing: only what tradition says of the moment, never of the person or the family's future. */
export function passingPalan({ planets: p }, thithi) {
  const good = [];
  if (p.sun.sign >= 9 || p.sun.sign <= 2) good.push({ title: 'உத்தராயணம்', ta: 'சூரியன் வடக்கு நோக்கிச் செல்லும் காலம். பீஷ்மர் இதற்காகக் காத்திருந்தார் என்கிறது மகாபாரதம்', en: 'The half-year when the Sun moves north, which Bhishma waits for in the Mahabharata' });
  if (thithi <= 15) good.push({ title: 'வளர்பிறை', ta: 'நிலா வளரும் பட்சம்; ஒளியின் பாதை எனப்படும்', en: 'The waxing Moon, called the path of light' });
  if (thithi % 15 === 11) good.push({ title: 'ஏகாதசி', ta: 'திருமாலுக்கு உகந்த புனிதத் திதி', en: 'A day sacred to Vishnu' });
  return { good, careful: [] };
}

/** What to show under அடைப்பு for the Moon's place at a passing. Always an answer, also when there is none. */
export function adaippuNote({ star, paadam }) {
  const months = adaippu(star), half = star === 22 && paadam < 3, name = STARS[star];
  if (!months) return { months, title: 'அடைப்பு இல்லை', ta: `${name} நட்சத்திரம் பஞ்சாங்கங்களின் அடைப்புப் பட்டியலில் இல்லை`, en: 'This star is not among the 13 that almanacs commonly list' };
  return {
    months, title: `${months} மாதம்`,
    ta: `${name} நட்சத்திரத்துக்குப் பஞ்சாங்கங்களில் பரவலாகச் சொல்லப்படும் காலம். ${half ? 'சில நூல்கள் அவிட்டத்தின் பின்பாதியை மட்டுமே சேர்க்கின்றன. ' : ''}குடும்பத்துக்குக் குடும்பம் வழக்கம் மாறும்; வீட்டுப் பெரியவர்களைக் கேளுங்கள்`,
    en: `The period almanacs commonly give for this star: ${months} months.${half ? ' Some texts count only the second half of அவிட்டம்.' : ''} Customs differ between families, so ask your elders`,
  };
}

/**
 * The next days of remembrance (திவசம்): the same Tamil month and திதி, on the day the திதி holds in the
 * early afternoon (அபராண்ணம்). If a month has two, the later one. A year whose month has none is left out.
 */
export function remembrance(at, place, now, count = 3) {
  const { lat, lng } = place, want = thithiNo(at), found = [];
  const died = solarDay(at, lat, lng), month = tamilDate(died, place).month;
  for (let day = Math.max(+now, +at + 300 * DAY), end = day + (count + 2) * 366 * DAY; day < end && found.length < count; day += DAY) {
    const s = solarDay(new Date(day), lat, lng);
    if (!s || tamilDate(s, place).month !== month) continue;
    let pick = null, spare = null, last = s;
    for (; ; day += DAY) { // through this Tamil month
      const d = solarDay(new Date(day), lat, lng);
      if (!d || tamilDate(d, place).month !== month) break;
      const part = (x) => new Date(+d.sunrise + x * (d.sunset - d.sunrise));
      if (thithiNo(part(0.7)) === want) pick = d;
      else if ([0, 0.6, 0.8, 1].some((x) => thithiNo(part(x)) === want)) spare = d;
      last = d;
    }
    const d = pick ?? spare;
    if (d && d.sunset > now) found.push({ date: d.sunrise, tamil: { ...tamilDate(d, place) } });
    day = Math.max(day, +last.sunset);
  }
  return found;
}
