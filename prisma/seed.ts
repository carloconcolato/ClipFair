import { createPrismaClient } from "../lib/prisma-client";

const prisma = createPrismaClient();

export const gameTemplates = [
  {
    name: "Impostor",
    slug: "impostor",
    description: "Alle kennen den geheimen Begriff – bis auf eine Person.",
    rules:
      "Jede Person sagt reihum einen Hinweis zum gemeinsamen Begriff. Der Impostor kennt ihn nicht und versucht, unauffällig mitzuhalten. Nach einer Runde wird abgestimmt; wird der Impostor erkannt, darf er den Begriff erraten.",
    minPlayers: 4,
    maxPlayers: 10,
    duration: 10,
    category: "Social Deduction",
    clipIdea: "Hook: Wer verrät sich mit nur einem Wort?",
  },
  {
    name: "Number Impostor",
    slug: "number-impostor",
    description: "Eine Zahlenfrage, ähnliche Antworten und eine ahnungslose Person.",
    rules:
      "Alle außer dem Impostor sehen dieselbe Schätzfrage. Gleichzeitig nennt jede Person eine Zahl und erklärt sie knapp. Die Gruppe versucht anschließend, den Impostor anhand seiner Antwort zu erkennen.",
    minPlayers: 4,
    maxPlayers: 10,
    duration: 8,
    category: "Social Deduction",
    clipIdea: "Alle zeigen gleichzeitig ihre Zahl – wer lag verdächtig daneben?",
  },
  {
    name: "Impostor × Wavelength",
    slug: "impostor-wavelength",
    description: "Geheime Skala trifft auf Bluff und Menschenkenntnis.",
    rules:
      "Die Gruppe erhält zwei Gegensätze und eine geheime Zielposition auf der Skala. Der Impostor kennt nur die Gegensätze. Alle geben Hinweise zur Zielposition; danach wird abgestimmt, wer ohne Zielwissen argumentiert hat.",
    minPlayers: 4,
    maxPlayers: 10,
    duration: 12,
    category: "Social Deduction",
    clipIdea: "Wie gut kann jemand eine Skala bluffen, deren Ziel er nicht kennt?",
  },
  {
    name: "Silent Impostor",
    slug: "silent-impostor",
    description: "Impostor-Erkennung nur mit Gestik, Mimik oder Zeichnungen.",
    rules:
      "Alle außer dem Impostor kennen eine gemeinsame Aktion oder Situation. Ohne zu sprechen stellt jede Person einen passenden Hinweis dar. Danach zeigt die Gruppe gleichzeitig auf die verdächtigste Person.",
    minPlayers: 4,
    maxPlayers: 10,
    duration: 8,
    category: "Social Deduction",
    clipIdea: "Kein Wort erlaubt: Wer spielt nur nach, was die anderen vormachen?",
  },
  {
    name: "Gesprochenes Wavelength",
    slug: "gesprochenes-wavelength",
    description: "Gemeinsam die Position eines Hinweises zwischen zwei Extremen finden.",
    rules:
      "Eine Person erhält eine Zielposition zwischen zwei Gegensätzen und nennt einen passenden Hinweis. Die anderen diskutieren und legen gemeinsam fest, wo der Hinweis auf der Skala liegt. Danach wird die Zielposition aufgedeckt.",
    minPlayers: 3,
    maxPlayers: 10,
    duration: 10,
    category: "Diskussion",
    clipIdea: "Kontroverser Hinweis plus sichtbare Skala für einen schnellen Reveal.",
  },
  {
    name: "Thermostat Game",
    slug: "thermostat-game",
    description: "Ein Begriff wird auf einer frei gewählten Skala eingeordnet.",
    rules:
      "Eine Person nennt eine Skala von kalt bis heiß und heimlich eine Zahl von eins bis zehn. Sie gibt einen Begriff, der zu dieser Stärke passt. Die Gruppe schätzt die Zahl; die tatsächliche Position wird anschließend enthüllt.",
    minPlayers: 3,
    maxPlayers: 10,
    duration: 8,
    category: "Diskussion",
    clipIdea: "Wie heiß ist dieser Take wirklich? Zahl am Ende einblenden.",
  },
  {
    name: "Tone Challenge",
    slug: "tone-challenge",
    description: "Derselbe Satz muss in einer geheimen Stimmung gesprochen werden.",
    rules:
      "Eine Person zieht eine Emotion oder Sprechweise und sagt einen neutralen Satz in diesem Ton. Die anderen dürfen genau einen Tipp abgeben. Danach wird die Vorgabe gezeigt und die nächste Person ist dran.",
    minPlayers: 3,
    maxPlayers: 12,
    duration: 8,
    category: "Improvisation",
    clipIdea: "Ein neutraler Satz, fünf völlig verschiedene Emotionen.",
  },
  {
    name: "Don’t Say the Same Answer",
    slug: "dont-say-the-same-answer",
    description: "Alle antworten gleichzeitig – doppelte Antworten scheiden aus.",
    rules:
      "Eine Kategorie wird genannt. Nach kurzem Countdown antworten alle gleichzeitig. Jede Antwort, die mehrfach vorkommt, zählt nicht; einzigartige passende Antworten bringen einen Punkt oder bleiben im Spiel.",
    minPlayers: 3,
    maxPlayers: 10,
    duration: 7,
    category: "Reaktion",
    clipIdea: "Schneller Countdown und Split-Reaction beim Antwort-Reveal.",
  },
  {
    name: "Mind Meld / Gleiches Wort",
    slug: "mind-meld",
    description: "Zwei Gedanken sollen sich schrittweise in einem Wort treffen.",
    rules:
      "Zwei Personen nennen gleichzeitig je ein Wort. In der nächsten Runde suchen beide ein neues Wort, das die beiden vorherigen verbindet. Das geht weiter, bis beide im selben Moment dasselbe Wort sagen.",
    minPlayers: 2,
    maxPlayers: 8,
    duration: 6,
    category: "Wortspiel",
    clipIdea: "Wie viele Versuche brauchen zwei Kollegen bis zum gleichen Wort?",
  },
  {
    name: "Wie viele schaffst du?",
    slug: "wie-viele-schaffst-du",
    description: "Vorhersagen, bieten und unter Zeitdruck Begriffe liefern.",
    rules:
      "Zu einer Kategorie schätzen die Personen nacheinander, wie viele passende Begriffe sie in der Zeit nennen können. Wer das höchste glaubhafte Gebot macht, muss es innerhalb des Countdowns erfüllen.",
    minPlayers: 2,
    maxPlayers: 10,
    duration: 8,
    category: "Wissen",
    clipIdea: "Großes Gebot am Anfang, sichtbarer Countdown bis zum Ergebnis.",
  },
  {
    name: "Nenne 3 in 5 Sekunden",
    slug: "nenne-3-in-5-sekunden",
    description: "Drei passende Antworten, nur fünf Sekunden Zeit.",
    rules:
      "Eine Person erhält eine Aufgabe wie „Nenne drei Dinge …“. Mit dem Vorlesen startet ein Fünf-Sekunden-Countdown. Nur drei unterschiedliche, passende Antworten vor Ablauf der Zeit zählen.",
    minPlayers: 2,
    maxPlayers: 12,
    duration: 6,
    category: "Reaktion",
    clipIdea: "Timer und Antwortzähler sorgen für sofort verständliche Spannung.",
  },
  {
    name: "Vier Buchstaben, ein Wort",
    slug: "vier-buchstaben-ein-wort",
    description: "Aus vier Vorgaben spontan ein passendes Wort bilden.",
    rules:
      "Eine Person nennt vier Buchstaben. Die nächste muss innerhalb der Zeit ein gültiges Wort finden, das die vereinbarte Bedingung erfüllt, etwa alle Buchstaben enthält. Danach liefert sie die nächsten vier Buchstaben.",
    minPlayers: 2,
    maxPlayers: 8,
    duration: 8,
    category: "Wortspiel",
    clipIdea: "Buchstaben groß einblenden und beim Denken mitlaufen lassen.",
  },
  {
    name: "Geheime Regel",
    slug: "geheime-regel",
    description: "Die Gruppe errät das Muster hinter erlaubten Aussagen.",
    rules:
      "Eine Person legt eine einfache geheime Regel fest. Die anderen nennen Beispiele und erfahren jeweils nur, ob sie zur Regel passen. Wer die Regel erkannt hat, erklärt sie oder beweist sie mit einem neuen Beispiel.",
    minPlayers: 3,
    maxPlayers: 10,
    duration: 12,
    category: "Wissen",
    clipIdea: "Drei rätselhafte Beispiele, dann der überraschende Regel-Reveal.",
  },
  {
    name: "Wer kennt mich besser?",
    slug: "wer-kennt-mich-besser",
    description: "Zwei Personen beantworten Fragen über eine dritte.",
    rules:
      "Eine Person ist Mittelpunkt und beantwortet vorab eine persönliche, harmlose Frage. Zwei Mitspielende schreiben unabhängig ihre vermutete Antwort auf. Übereinstimmungen werden aufgedeckt und kurz erklärt.",
    minPlayers: 3,
    maxPlayers: 8,
    duration: 10,
    category: "Kennenlernen",
    clipIdea: "Antworttafeln gleichzeitig umdrehen und Reaktion festhalten.",
  },
  {
    name: "Er/Sie ist eine 10, aber …",
    slug: "eine-10-aber",
    description: "Kurze Szenarien werden spontan neu bewertet.",
    rules:
      "Eine Person nennt eine fiktive Eigenschaft nach dem Muster „Eine 10, aber …“. Alle anderen zeigen gleichzeitig ihre neue Bewertung von eins bis zehn und begründen starke Abweichungen kurz.",
    minPlayers: 3,
    maxPlayers: 10,
    duration: 8,
    category: "Diskussion",
    clipIdea: "Bewertungen gleichzeitig zeigen – ideal für kontroverse Kommentare.",
  },
  {
    name: "20 Fragen",
    slug: "20-fragen",
    description: "Ein geheimer Begriff wird nur mit Ja- oder Nein-Fragen erraten.",
    rules:
      "Eine Person denkt an einen bekannten Gegenstand, Ort oder eine Figur. Die Gruppe darf zusammen höchstens zwanzig Ja- oder Nein-Fragen stellen und jederzeit einen Lösungsversuch abgeben.",
    minPlayers: 2,
    maxPlayers: 10,
    duration: 10,
    category: "Wissen",
    clipIdea: "Fragenzähler im Bild und Auflösung mit der letzten erlaubten Frage.",
  },
  {
    name: "Wer bin ich?",
    slug: "wer-bin-ich",
    description: "Eine Person errät ihre geheime Identität durch Fragen.",
    rules:
      "Die Gruppe wählt für jede Person eine bekannte Identität, die diese selbst nicht sieht. Reihum darf eine Ja- oder Nein-Frage gestellt werden. Bei einem Nein wechselt der Zug; ein richtiger Lösungsversuch beendet die Runde.",
    minPlayers: 3,
    maxPlayers: 10,
    duration: 12,
    category: "Wissen",
    clipIdea: "Publikum sieht den Namen von Anfang an und fiebert bei jeder Frage mit.",
  },
  {
    name: "Zwei Wahrheiten, eine Lüge",
    slug: "zwei-wahrheiten-eine-luege",
    description: "Drei Aussagen, von denen genau eine erfunden ist.",
    rules:
      "Eine Person nennt drei kurze Aussagen über sich. Genau zwei sind wahr. Die anderen beraten oder stimmen direkt ab, welche Aussage gelogen ist; danach folgt die Auflösung mit kurzer Geschichte.",
    minPlayers: 3,
    maxPlayers: 10,
    duration: 10,
    category: "Kennenlernen",
    clipIdea: "Alle drei Aussagen als Text zeigen und Zuschauer mitraten lassen.",
  },
  {
    name: "Ja/Nein verboten",
    slug: "ja-nein-verboten",
    description: "Fragen beantworten, ohne zwei sehr naheliegende Wörter zu benutzen.",
    rules:
      "Eine Person beantwortet schnelle Fragen, darf dabei aber weder „Ja“ noch „Nein“ sagen. Wer eines der Wörter nutzt oder zu lange zögert, verliert die Runde; anschließend wechselt die befragte Person.",
    minPlayers: 2,
    maxPlayers: 10,
    duration: 6,
    category: "Reaktion",
    clipIdea: "Schnelle Fragenfolge und sofortiger Sound beim verbotenen Wort.",
  },
  {
    name: "Wortkette",
    slug: "wortkette",
    description: "Das nächste Wort beginnt mit dem letzten Buchstaben.",
    rules:
      "Eine Person beginnt mit einem gültigen Wort. Reihum muss das nächste Wort mit dem letzten Buchstaben des vorherigen beginnen. Wiederholungen und zu langes Zögern sind nicht erlaubt.",
    minPlayers: 2,
    maxPlayers: 12,
    duration: 7,
    category: "Wortspiel",
    clipIdea: "Kette als laufenden Text aufbauen, bis jemand hängen bleibt.",
  },
  {
    name: "Kategorienkette",
    slug: "kategorienkette",
    description: "Reihum neue Begriffe aus derselben Kategorie nennen.",
    rules:
      "Eine Kategorie wird festgelegt. Reihum nennt jede Person einen noch nicht verwendeten passenden Begriff. Wer wiederholt, falsch antwortet oder den Countdown überschreitet, scheidet für diese Runde aus.",
    minPlayers: 3,
    maxPlayers: 12,
    duration: 8,
    category: "Wissen",
    clipIdea: "Tempo stetig erhöhen und alle bisherigen Antworten einblenden.",
  },
  {
    name: "Gemeinsam bis 20",
    slug: "gemeinsam-bis-20",
    description: "Ohne feste Reihenfolge gemeinsam zählen – gleichzeitig sprechen setzt zurück.",
    rules:
      "Die Gruppe versucht, von eins bis zwanzig zu zählen. Es gibt keine abgesprochene Reihenfolge. Sagen zwei Personen gleichzeitig die nächste Zahl, beginnt die Gruppe wieder bei eins.",
    minPlayers: 3,
    maxPlayers: 12,
    duration: 8,
    category: "Reaktion",
    clipIdea: "Spannung kurz vor 20, dann der unvermeidliche Doppelruf.",
  },
  {
    name: "Geschichte Wort für Wort",
    slug: "geschichte-wort-fuer-wort",
    description: "Eine spontane Geschichte entsteht mit genau einem Wort pro Person.",
    rules:
      "Die Gruppe erzählt reihum eine Geschichte. Pro Zug darf exakt ein Wort ergänzt werden; Satzzeichen entstehen durch Sprechpausen. Die Geschichte endet nach einer festgelegten Zeit oder mit einem gemeinsam erkennbaren Abschluss.",
    minPlayers: 3,
    maxPlayers: 10,
    duration: 7,
    category: "Improvisation",
    clipIdea: "Jedes neue Wort als Untertitel ergänzen – Chaos inklusive.",
  },
  {
    name: "Wer würde eher …?",
    slug: "wer-wuerde-eher",
    description: "Die Gruppe stimmt gleichzeitig über harmlose Szenarien ab.",
    rules:
      "Eine Person liest eine „Wer würde eher …?“-Frage vor. Nach dem Countdown zeigen alle gleichzeitig auf eine Person. Auffällige oder geteilte Ergebnisse werden kurz begründet.",
    minPlayers: 3,
    maxPlayers: 12,
    duration: 8,
    category: "Kennenlernen",
    clipIdea: "Freeze-Frame beim gleichzeitigen Zeigen und Stimmen auszählen.",
  },
  {
    name: "Ich habe noch nie",
    slug: "ich-habe-noch-nie",
    description: "Harmlose Erfahrungen vergleichen und Geschichten entdecken.",
    rules:
      "Alle starten mit derselben Anzahl sichtbarer Finger. Reihum nennt jemand eine harmlose Erfahrung, die er oder sie noch nie gemacht hat. Wer sie gemacht hat, senkt einen Finger und kann freiwillig kurz erzählen.",
    minPlayers: 3,
    maxPlayers: 12,
    duration: 10,
    category: "Kennenlernen",
    clipIdea: "Unerwartete Reaktionen auf eine einzige gut gewählte Aussage.",
  },
  {
    name: "Mörder durch Zuzwinkern",
    slug: "moerder-durch-zuzwinkern",
    description: "Ein geheimer Mörder eliminiert unbemerkt per Blickkontakt.",
    rules:
      "Eine Person wird geheim zum Mörder bestimmt. Sie eliminiert andere durch deutliches Zuzwinkern; Betroffene warten kurz und scheiden sichtbar aus. Die übrigen dürfen eine begrenzte Zahl von Verdächtigungen äußern.",
    minPlayers: 5,
    maxPlayers: 15,
    duration: 12,
    category: "Social Deduction",
    clipIdea: "Zuschauer kennen den Mörder und beobachten jeden Blick.",
  },
  {
    name: "Werwolf/Mafia",
    slug: "werwolf-mafia",
    description: "Geheime Teams diskutieren, täuschen und stimmen ab.",
    rules:
      "Eine Moderation verteilt heimlich Dorf- und Mafiarollen. In der Nacht wählt die Mafia ein Ziel; am Tag diskutiert die Gruppe und stimmt über eine verdächtige Person ab. Das Dorf gewinnt nach Enttarnung der Mafia, sonst die Mafia bei Stimmenmehrheit.",
    minPlayers: 6,
    maxPlayers: 16,
    duration: 25,
    category: "Social Deduction",
    clipIdea: "Kurze Verdächtigungsrunde mit Abstimmung und Rollen-Reveal.",
  },
] as const;

async function main() {
  for (const game of gameTemplates) {
    await prisma.gameTemplate.upsert({
      where: { slug: game.slug },
      create: game,
      update: game,
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
