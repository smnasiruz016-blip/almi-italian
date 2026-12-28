# WHAT SOUNDS THE SAME IN ITALIAN (used by ear-check.py and short-clips.py).
# Compare rule (ours, stated once): capitals and punctuation do not count; a number in digits is the number in words; a letter is its name (B = bi);
# the accent on a one-syllable word is not heard (e / è, si / sì, la / là), nor is the h of ho, hai, ha, hanno. What CAN be heard counts: the double
# consonant (sete / sette), the last vowel (pakistano / pakistana), the stressed end (meta / metà). There is no "nearly right".
import re
import unicodedata

LANG = "it"
LEAD = "Ascolti e ripeta."
# The names help with a sentence; one word alone gets LEAD instead (names do harm there: measured in the French course).
NAMES = "Italiano a Milano. Giulia Rossi, Zainab Qureshi, Imran, Youssef Amrani, Salma, Nora, Marco, la signora Bianchi, la dottoressa Ferrari, il CPIA, Lahore, Karachi, Casablanca, via Padova."
ONES = "zero uno due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove".split()
TENS = "_ _ venti trenta quaranta cinquanta sessanta settanta ottanta novanta".split()
LETTERS = dict(zip("abcdefghijklmnopqrstuvwxyz", "a bi ci di e effe gi acca i ilunga cappa elle emme enne o pi cu erre esse ti u vu doppiavu ics ipsilon zeta".split()))
LETTERS_ALSO = {"ge": "gi", "kappa": "cappa", "qu": "cu", "vi": "vu", "ix": "ics", "x": "ics", "jei": "ilunga", "jota": "ilunga", "zed": "zeta", "eh": "e", "ah": "a", "oh": "o", "uh": "u"}
SAME = ["e è eh", "a ha ah", "o ho oh", "ai hai", "anno hanno", "si sì", "la là", "li lì", "da dà", "ne né", "se sé", "te tè the", "ci c", "di d", "che ché", "perché perchè perche", "zainab zaynab zeinab zainabb zaineb zenab zainàb", "imran imràn emran", "youssef yusef yousef iussef yusuf yussef jussef youssev jusef iusef",
        "qureshi kureshi quresci curesci qureshì koreshi cureshi kureshì", "salma salmà", "giulia julia", "amrani amràni", "halal alal hallal alall", "lahore laore lahor laor", "karachi caraci karaci", "urdu urdù ordu", "tv tivù tivu tivvù", "cricket criket", "ok okay", "lei ley", "euro euri_", "signor signore_", "casablanca casabianca_", "blu blue", "dottoressa dott.ssa", "metro metrò"]


def number(n):
    if n < 20:
        return ONES[n]
    if n < 100:
        t, u = divmod(n, 10)
        return TENS[t] if u == 0 else (TENS[t][:-1] if u in (1, 8) else TENS[t]) + ("tré" if u == 3 else ONES[u])
    if n < 1000:
        h, r = divmod(n, 100)
        return ("" if h == 1 else ONES[h]) + "cento" + ("" if r == 0 else number(r))
    if n < 10000:
        k, r = divmod(n, 1000)
        return ("mille" if k == 1 else ONES[k] + "mila") + ("" if r == 0 else number(r))
    return " ".join(ONES[int(d)] for d in str(n))


CLASS = {}
for group in SAME:
    g = [w for w in group.split() if not w.endswith("_")]
    for w in g:
        CLASS[w] = g[0]


def words(s, digits="number", letters=False):
    """what is heard, as a list of sounds-alike classes"""
    s = unicodedata.normalize("NFC", s).replace("’", "'").replace("\u00a0", " ")
    if letters:  # Z, A, I, N, A, B → the listener writes ZAINAB
        s = re.sub(r"\b[A-Z]{2,}\b", lambda m: " ".join(m[0]), s)
        s = re.sub(r"\bdoppia (?:vu|v)\b|\bvu doppia\b", "doppiavu", re.sub(r"\bi lunga\b", "ilunga", s.lower()))
    s = s.lower().replace("e'", "è")
    s = re.sub(r"\b(dov|com|cos|quand)[eo]? è\b", r"\1'è", s)  # dove è is said dov'è
    for a, b in zip("áíóú", "àìòù"):
        s = s.replace(a, b)
    # a time in digits is read as it stands: 9:30 = nove e trenta. "e mezza" and "e un quarto" must be heard as words
    s = re.sub(r"\b(\d{1,2})[:.](\d\d)\b", lambda m: ("una" if int(m[1]) == 1 else number(int(m[1]))) + ("" if m[2] == "00" else " e " + number(int(m[2]))), s)
    s = re.sub(r"\b1 (?=euro|chilo|minuto)", "un ", s)
    s = re.sub(r"(\d+),(\d\d) ?(?:€|euro)", r"\1 euro e \2", re.sub(r"(\d+) ?€|€ ?(\d+)", lambda m: (m[1] or m[2]) + " euro", s))
    s = re.sub(r"(\d+) ?kg\b", r"\1 chili", re.sub(r"(\d+) ?%", r"\1 per cento", s))
    s = re.sub(r"(?<=\d)[ .](?=\d{3}\b)", "", s)
    s = re.sub(r"\b1[°º]", "primo", re.sub(r"\b1ª", "prima", s))
    s = re.sub(r"\d+", (lambda m: " " + " ".join(ONES[int(d)] for d in m[0]) + " ") if digits == "digits" else (lambda m: " " + number(int(m[0])) + " "), s)
    s = re.sub(r"\bsig\.ra\b", "signora", re.sub(r"\bdott\.ssa\b", "dottoressa", re.sub(r"\bprof\.ssa\b", "professoressa", s)))
    out = []
    for w in re.findall(r"[a-zàèéìòù]+", s):
        w = w.replace("trè", "tré") if w.endswith("trè") else w
        if letters:
            w = LETTERS.get(w, w)
            w = LETTERS_ALSO.get(w, w)
        out.append(CLASS.get(w, w))
    return out


def same(want, heard, voice=""):
    a = words(want)
    if a in (words(heard), words(heard, "digits")):
        return True
    # the same sounds with the border of an elision elsewhere: c'è → cè, l'amico → lamico, dov'è → dove è
    # and where the border between two words is written cannot be heard: capo turno → capoturno, È davanti → Ed avanti, giri a sinistra → giria sinistra
    run = lambda w: "".join(w).replace("è", "e").replace("é", "e")
    if run(a) == run(words(heard)):
        return True
    # the listener sometimes writes a short sentence twice; the clip's length is measured, so a clip that really says it twice fails there
    if any(len(b) == k * len(a) and b == a * k for b in (words(heard), words(heard, "digits")) for k in (2, 3)):
        return True
    spelled = re.search(r"\b[A-Z][-,.] ?[A-Z]\b", want)
    if words(want, letters=True) == words(heard, letters=True) and (spelled or len(want.strip(" .!?")) == 1):
        return True
    # letters said one by one may be written as one word: Z, A, I, N, A, B → ZAINAB
    if spelled:
        raw = lambda s: re.sub(r"[^a-z]", "", s.lower())
        return raw(want) == raw(heard)
    return False


RULES = [  # want, heard, is it the same sound?
    ("Mi chiamo Zainab.", "Mi chiamo Zaynab.", True), ("Dov'è la fermata?", "Dov'è la fermata", True), ("C'è un parco?", "C'è un parco?", True), ("ventitré", "23", True), ("ventuno euro", "21 €", True), ("ventotto", "28", True), ("Sono le nove e trenta.", "Sono le 9:30.", True), ("tre euro e cinquanta", "3,50 €", True), ("millenovecento", "1900", True), ("duemila", "2000", True),
    ("Z, A, I, N, A, B.", "ZAINAB", True), ("Z, A, I, N, A, B.", "Z-A-I-N-A-B", True), ("B", "Bi.", True), ("H", "Acca.", True), ("tè", "te", True), ("sì", "Si.", True), ("Ho fame.", "O fame.", True), ("Hanno due figli.", "Anno due figli.", True), ("l'amico", "Lamico.", True), ("città", "Città.", True), ("È grande!", "E grande.", True), ("tv", "TV", True),
    ("sete", "sette", False), ("nono", "nonno", False), ("Sono pakistana.", "Sono pakistano.", False), ("Sono le nove e mezza.", "Sono le 9:30.", False), ("la casa", "la cassa", False), ("il pane", "le pane", False), ("Ho fame.", "Ho fame, grazie.", False), ("sessanta", "settanta", False), ("sedici", "tredici", False), ("la penna", "la pena", False),
    ("Dove abita?", "Dove abiti?", False), ("caldo", "cardo", False), ("il libro", "i libri", False), ("prima", "primo", False), ("Mi fa male la testa.", "Mi fa male", False), ("meta", "metà", False), ("carne", "cane", False), ("B", "D", False), ("un'amica", "un amico", False), ("Dov'è?", "Dove?", True), ("Dov'è la fermata del tram?", "Dove è la fermata del tram?", True), ("Fa il capo turno.", "Fa il capoturno.", True), ("È davanti alla stazione.", "Ed avanti alla stazione.", True), ("Imran ha sete.", "Imrana sete.", True), ("Ho fame.", "Ho fame. Ho fame.", True),
    ("la seconda porta a destra", "la seconda porta destra", False), ("gioca a cricket nel parco", "gioca cricket nel parco", False), ("Che cosa ha?", "Che cosa?", False), ("Ha il passaporto?", "Hai il passaporto?", False), ("Ho fame. Ho sete.", "Ho fame. Ho fame.", False), ("È lontana?", "E lontano?", False),
]
