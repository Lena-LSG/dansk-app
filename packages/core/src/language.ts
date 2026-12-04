// What the core needs to know about a language, and nothing more: how its letters are typed on a keyboard without
// them, so a typed answer can be judged fairly. Adding a language is adding a profile; nothing else in the core
// assumes Danish.

export interface LanguageProfile {
  /** BCP 47 code, also the key prefix of its words (`w:da:…`). */
  code: string;
  name: string;
  /**
   * Letters people type another way without the right keyboard: each maps to its accepted spellings (Danish æ as
   * "ae"). An answer that matches only through one of these is right but "almost": shown with the proper spelling.
   */
  letters: Readonly<Record<string, readonly string[]>>;
  /** Letters to offer as on-screen buttons next to the answer field. */
  keyboard: readonly string[];
}

export const DANISH: LanguageProfile = {
  code: "da",
  name: "Dansk",
  letters: { "æ": ["ae"], "ø": ["oe", "o"], "å": ["aa", "a"] },
  keyboard: ["æ", "ø", "å"],
};

export const LANGUAGES: Readonly<Record<string, LanguageProfile>> = { da: DANISH };
