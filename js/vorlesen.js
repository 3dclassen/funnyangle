// Liest Geschichten mit der Stimme des Geräts vor.
const stimme = globalThis.speechSynthesis;
export const vorlesbar = Boolean(stimme && globalThis.SpeechSynthesisUtterance);

// Manche Handys brechen lange Texte ab, deshalb Satz für Satz. „13. November“ bleibt zusammen.
export function saetze(geschichten) {
  return geschichten.flatMap(g => [g.titel, ...g.text.replace(/([a-zäöüß]{3,}[“”"]?[.!?][“”"]?)\s+/gi, '$1\n').split('\n')]).filter(Boolean);
}

let lauf = 0;
let wartend = []; // Chrome räumt sonst auf, bevor es das Ende meldet

export function schweig() {
  lauf++;
  wartend = [];
  stimme?.cancel();
}

export function liesVor(geschichten, fertig) {
  schweig();
  const meiner = lauf, teile = saetze(geschichten);
  const ende = () => { if (meiner === lauf) { schweig(); fertig(); } };
  teile.forEach((text, i) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE';
    u.onerror = ende;
    if (i === teile.length - 1) u.onend = ende;
    wartend.push(u);
    stimme.speak(u);
  });
}
