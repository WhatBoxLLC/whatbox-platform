// Name hints for fake profiles (Jeff, Dec 21 2026). From twenty-plus years of running the sites:
//  - A profile name that is a full first and last name ("Mary Johnson", "mary_johnson", "MaryJohnson") is usually a
//    fake. Real women almost never put their full name on a dating profile because it isn't safe, so on a woman's
//    profile it goes to review on its own; on anyone else's it is a note that needs another hint.
//  - Romance scammers (mostly West African rings) like old-fashioned English first names ("Mary", "Agnes", "Mildred").
//    Plenty of real people have them, so this is only ever a note that adds to another hint.
// Flag only, never a suspension. Scored with the other possible-scammer hints in network-risk.ts, so it can move with
// them into a separate metered service. Plain functions, no database. Unit tested in test/name-check.test.ts.
import type { Gender } from './types';

export type NameCode = 'full_name' | 'full_name_note' | 'old_name';

/** Common English first names and nicknames (US and UK birth records), lower case. Used to tell a person's name
 *  from a handle. Not complete: a name missing from here is simply not flagged. */
const FIRST = 'aaron abby abigail adam adrian adrienne agnes aimee alan albert alex alexander alexandra alexis alfred alice alicia alison allen allison alma amanda amber amelia amy andrea andrew angela angelica angie anita ann anna anne annette annie anthony april arlene arnold arthur ashley audrey austin barbara barry beatrice becky ben benjamin bernard bernice bertha beth bethany betty beverly bill billy blanche bob bobbie bobby bonnie brad bradley brandon brandy brenda brent brett brian bridget brittany brooke bruce bryan caitlin calvin cameron candace carl carla carlos carmen carol carole caroline carolyn carrie casey cassandra catherine cathy cecil cecilia chad charlene charles charlie charlotte chelsea cheryl chris christian christina christine christopher christy cindy claire clara clarence claudia clifford clyde cody colleen connie constance cora corey courtney craig crystal curtis cynthia daisy dale dan dana daniel danielle danny darlene darren dave david dawn dean deanna debbie deborah debra denise dennis derek diana diane dianne dolores don donald donna dora doris dorothy doug douglas duane dustin dwight earl ed eddie edgar edith edna edward edwin eileen elaine eleanor elizabeth ella ellen elmer eloise elsie emily emma eric erica erik erin ernest esther ethan ethel eugene eunice eva evelyn faith fannie florence frances francis frank franklin fred freda frederick gabriel gail gary gene geneva george georgia gerald geraldine gertrude gilbert gina gladys glen glenda glenn gloria gordon grace greg gregory gwendolyn hannah harold harriet harry harvey hazel heather heidi helen henry herbert herman hilda holly howard hugh ian ida irene iris isaac isabel jack jackie jacob jacqueline jake james jamie jan jane janet janice jared jasmine jason jay jean jeanette jeanne jeff jeffrey jenna jennifer jenny jeremy jerome jerry jesse jessica jill jim jimmy jo joan joann joanna joanne jodi jody joe joel john johnny jon jonathan jordan joseph josephine josh joshua joy joyce juanita judith judy julia julie june justin kara karen kari karl kate katherine kathleen kathryn kathy katie katrina kay kayla keith kelly ken kenneth kent kerry kevin kim kimberly kirk kristen kristin kristina kurt kyle lana larry laura lauren laurie lawrence leah lee leigh leila lena leo leon leona leonard leroy leslie lester lillian lilly lily linda lindsay lindsey lisa lloyd lois lori lorraine louis louise lucille lucy luke lydia lynn mabel mae maggie mandy marcia marcus margaret margie maria marian marie marilyn marion marjorie mark marlene marsha martha martin marvin mary matt matthew maureen max maxine megan melanie melinda melissa melvin meredith michael michele michelle mike mildred milton mindy miranda misty mitchell molly monica myrtle nancy naomi natalie natasha nathan neil nellie nicholas nick nicole nina nora norma norman olive olivia oscar pam pamela patricia patrick patsy patty paul paula pauline pearl peggy penny percy peter phil philip phyllis priscilla rachel ralph randall randy ray raymond rebecca regina renee rhonda richard rick ricky rita rob robert roberta robin rodney roger ron ronald ronnie rosa rose rosemary ross roy ruby russell ruth ryan sally sam samantha samuel sandra sandy sara sarah scott sean shannon sharon shawn sheila shelby shelly sherri sherry shirley sidney sophia stacey stacy stanley stella stephanie stephen steve steven sue susan suzanne sylvia tamara tammy tanya tara ted teresa terri terry thelma theresa thomas tiffany tim timothy tina todd tom tommy toni tony tonya tracey tracy travis troy tyler valerie vanessa vera vernon veronica vicki vickie victor victoria viola violet virginia vivian wade walter wanda warren wayne wendy wesley willard william willie wilma winifred yolanda yvonne zachary';
export const FIRST_NAMES = new Set(FIRST.split(' '));

/** The most common US and UK surnames (census lists), lower case, for names typed with no space ("maryjohnson"). */
const LAST = 'adams alexander allen anderson bailey baker barnes bell bennett brooks brown bryant butler campbell carter clark cole coleman collins cook cooper cox davis diaz edwards evans fisher flores foster garcia gibson gonzalez graham gray green griffin hall hamilton harris hayes henderson hernandez hill howard hughes jackson james jenkins johnson jones jordan kelly kennedy king lee lewis long lopez martin martinez mason mcdonald miller mitchell moore morgan morris murphy myers nelson owens parker patterson perez perry peterson phillips powell price ramirez reed reynolds richardson rivera roberts robinson rodriguez rogers ross russell sanchez sanders scott simmons smith stewart sullivan taylor thomas thompson torres turner walker wallace ward washington watson webb wells west white williams wilson wood woods wright young';
export const LAST_NAMES = new Set(LAST.split(' '));

/** Words that follow a first name in handles but are not surnames ("MaryLovesDogs", "Kate Sweet", "John Texas"). */
const NOT_SURNAME = new Set(('love loves lover lady girl gurl boy guy man men woman gal babe baby honey sweet sweetie cutie cute pie angel heart '
  + 'kiss hugs smile sunshine star dream dreams doll bear bunny kitty cat dog dogs rose bud pal fan fun funny happy shy nice kind '
  + 'good real true only one single looking here new hot sexy fine sassy classy country city town home life lifestyle mom dad '
  + 'mama papa grandma nana texas dallas houston florida ohio jersey york la nyc usa uk tx ca fl ny the and of in for from '
  + 'two three dancer rider biker cowboy cowgirl farmer teacher nurse doc ok yes no hi hey hello lil little big tall short small').split(' '));

/** Old-fashioned English first names that turn up again and again on romance-scam profiles (Jeff, Dec 21 2026:
 *  "they'll put something like their name is Mary"). Real people have them too, so they only ever add to other hints. */
const OLD = 'mary agnes mildred gladys edna ethel bertha mabel myrtle gertrude hilda winifred blanche eunice beatrice harriet '
  + 'florence dorothy margaret elizabeth esther martha edith lillian marjorie doris irene clara hazel helen ruth bernice '
  + 'albert walter harold herbert ernest clarence wilfred cecil percy elmer lester willard';
export const OLD_NAMES = new Set(OLD.split(' '));

/** Splits a display name into word tokens: spaces, _ . - and camelCase ("MaryJohnson") all break words; digits go. */
function tokens(name: string): { words: string[]; spaced: boolean } {
  const spaced = /\s/.test(name.trim());
  const words = name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z]+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
  return { words, spaced };
}

/** Endings most surnames share and few handle words do: Johnson, Hansen, Lopez, Kowalski, Ashley, Hamilton, Bradford. */
const SURNAME_SHAPE = /^[a-z]{2,}(son|sen|sson|ez|ski|sky|ova|ovic|stein|berg|ton|ley|ford|field|worth)$/;
const isSurname = (w: string) => w.length >= 3 && !NOT_SURNAME.has(w) && !FIRST_NAMES.has(w);

/**
 * The first and last name a display name looks like, or null. Matches "Mary Johnson", "Mary J. Johnson",
 * "mary_johnson", "MaryJohnson72", and all-lower "maryjohnson" when the surname is a common one.
 * A double first name ("Mary Ann") or a first name plus a word ("MaryLovesDogs", "John Texas") is not a full name.
 */
export function fullName(name: string | undefined): { first: string; last: string } | null {
  if (!name) return null;
  const { words, spaced } = tokens(name);
  if (words.length === 1) {
    // all one word: "maryjohnson" = first name + a common surname
    const w = words[0];
    for (let i = 3; i <= w.length - 4; i++) {
      const a = w.slice(0, i), b = w.slice(i);
      if (FIRST_NAMES.has(a) && LAST_NAMES.has(b)) return { first: a, last: b };
    }
    return null;
  }
  // a middle initial may sit between them ("Mary J Johnson")
  const parts = words.length === 3 && words[1].length === 1 ? [words[0], words[2]] : words;
  if (parts.length !== 2) return null;
  const [a, b] = parts;
  if (!FIRST_NAMES.has(a)) return null;
  // a common surname counts even when it is also a first name ("Mary Thomas"). Otherwise, written with a space
  // ("Mary Kowalczyk") any word that isn't a handle word or another first name counts; run together ("MikeRides",
  // "kate_dances") only a surname-shaped word does, since there is no telling a surname from a word there.
  if (LAST_NAMES.has(b)) return { first: a, last: b };
  if (isSurname(b) && (spaced || SURNAME_SHAPE.test(b))) return { first: a, last: b };
  return null;
}

/** The old-fashioned first name the display name starts with ("Mary", "Mary1965", "mary_k"), or null. */
export function oldName(name: string | undefined): string | null {
  if (!name) return null;
  const first = tokens(name).words[0];
  return first && OLD_NAMES.has(first) ? first : null;
}

const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
/** Women's profiles: a full name goes to review on its own. Trans women count as women. */
const WOMEN = new Set<Gender>(['woman', 'trans_mtf']);

export function nameHints(m: { displayName?: string; gender?: Gender }): { code: NameCode; text: string }[] {
  const out: { code: NameCode; text: string }[] = [];
  const full = fullName(m.displayName);
  if (full) {
    const woman = !!m.gender && WOMEN.has(m.gender);
    out.push(woman
      ? { code: 'full_name', text: `Profile name "${m.displayName}" looks like a full first and last name (${cap(full.first)} ${cap(full.last)}). Real women almost never put their full name on a dating profile, so this is a common sign of a fake.` }
      : { code: 'full_name_note', text: `Profile name "${m.displayName}" looks like a full first and last name (${cap(full.first)} ${cap(full.last)}), which fake profiles often use.` });
  }
  const old = oldName(m.displayName);
  if (old) out.push({ code: 'old_name', text: `Profile name "${m.displayName}" uses an old-fashioned first name (${cap(old)}) that romance scammers often pick. Many real people have it too, so this only counts with another hint.` });
  return out;
}
