import { sites } from "./landmarks";

const arts = {
  FR: [
    "Quel peintre a créé les Nymphéas ?",
    "Who painted the Water Lilies?",
    "Monet",
    "Manet",
    "Renoir",
  ],
  JP: [
    "Quel est l’art du pliage de papier ?",
    "What is the art of paper folding?",
    "Origami",
    "Ikebana",
    "Kintsugi",
  ],
  IT: [
    "Quel volcan a enseveli Pompéi ?",
    "Which volcano buried Pompeii?",
    "Vésuve",
    "Etna",
    "Stromboli",
  ],
  DE: [
    "Qui a composé la Neuvième Symphonie avec l’Ode à la joie ?",
    "Who composed the Ninth Symphony with the Ode to Joy?",
    "Beethoven",
    "Bach",
    "Brahms",
  ],
  US: [
    "Quel État abrite Hollywood, à Los Angeles ?",
    "Which state is home to Hollywood in Los Angeles?",
    "California",
    "Florida",
    "Texas",
  ],
  ES: [
    "Dans quelle ville se trouve la Sagrada Família ?",
    "Where is the Sagrada Família?",
    "Barcelona",
    "Madrid",
    "Valencia",
  ],
  GB: [
    "Quel groupe de Liverpool a enregistré Abbey Road ?",
    "Which Liverpool band recorded Abbey Road?",
    "The Beatles",
    "The Clash",
    "Queen",
  ],
  BE: ["Qui a créé Tintin ?", "Who created Tintin?", "Hergé", "Peyo", "Franquin"],
  MX: [
    "Quelle artiste vivait à la Casa Azul ?",
    "Who lived in the Casa Azul?",
    "Frida Kahlo",
    "Leonora Carrington",
    "Remedios Varo",
  ],
  AR: [
    "Quelle danse est née sur les rives du Río de la Plata ?",
    "Which dance originated on the Río de la Plata?",
    "Tango",
    "Samba",
    "Salsa",
  ],
  CA: [
    "Quel arbre figure sur le drapeau ?",
    "Which tree appears on the flag?",
    "Érable",
    "Bouleau",
    "Pin",
  ],
  BR: [
    "Quel style musical est né à Rio dans les années 1950 ?",
    "Which style was born in Rio in the 1950s?",
    "Bossa nova",
    "Tango",
    "Reggae",
  ],
  CH: [
    "Quelle ville accueille le siège du CIO ?",
    "Which city hosts the IOC headquarters?",
    "Lausanne",
    "Genève",
    "Zürich",
  ],
  NL: [
    "Qui a peint La Jeune Fille à la perle ?",
    "Who painted Girl with a Pearl Earring?",
    "Vermeer",
    "Rembrandt",
    "Van Gogh",
  ],
  PT: [
    "Quel chant est associé aux quartiers de Lisbonne ?",
    "Which music is associated with Lisbon’s districts?",
    "Fado",
    "Flamenco",
    "Calypso",
  ],
  GR: [
    "Où se tenaient les Jeux olympiques antiques ?",
    "Where were the ancient Olympics held?",
    "Olympie",
    "Delphes",
    "Athènes",
  ],
  CN: [
    "Quelle ville abrite l’armée de terre cuite ?",
    "Which city is home to the Terracotta Army?",
    "Xi’an",
    "Shanghai",
    "Chengdu",
  ],
  IN: [
    "Dans quelle ville se trouve le Taj Mahal ?",
    "Which city is home to the Taj Mahal?",
    "Agra",
    "Jaipur",
    "Mumbai",
  ],
  EG: ["Quel fleuve passe à Louxor ?", "Which river flows through Luxor?", "Nil", "Niger", "Congo"],
  AU: [
    "Dans quelle ville se trouve l’opéra de Jørn Utzon ?",
    "Which city has Jørn Utzon’s Opera House?",
    "Sydney",
    "Perth",
    "Melbourne",
  ],
};
const translations = {
  Érable: "Maple",
  Bouleau: "Birch",
  Pin: "Pine",
  Olympie: "Olympia",
  Delphes: "Delphi",
  Athènes: "Athens",
  Vésuve: "Vesuvius",
  Nil: "Nile",
};
const codes = Object.keys(sites);
const regions = {
  Europe: "Europe",
  Asia: "Asie",
  Americas: "Amériques",
  Africa: "Afrique",
  Oceania: "Océanie",
  Antarctic: "Antarctique",
};

// Each local question has three short options. Multiplayer uses the server instead.
export function facts({ iso2, region }, lang) {
  const fr = lang === "fr";
  const at = codes.indexOf(iso2);
  function choice(prompt, answers, offset) {
    const n = (at + offset) % 3;
    const options = answers.slice(n).concat(answers.slice(0, n));
    return {
      kind: "knowledge",
      title: fr ? "Culture G" : "General knowledge",
      answer_type: "choice",
      prompt,
      answer: answers[0],
      options,
    };
  }
  const site = choice(
    fr ? "Quel site se trouve ici ?" : "Which place is here?",
    [0, 47, 105].map((i) => sites[codes[(at + i) % codes.length]]),
    2
  );
  const local = arts[iso2];
  const nearby = Object.keys(regions).filter((r) => r !== region);
  const regionQuiz = choice(
    fr ? "Dans quelle région du monde ?" : "Which world region?",
    [region, nearby[at % 5], nearby[(at + 3) % 5]].map((r) => (fr ? regions[r] : r)),
    1
  );
  const culture = local
    ? choice(
        local[fr ? 0 : 1],
        local.slice(2).map((s) => (fr ? s : (translations[s] ?? s))),
        1
      )
    : regionQuiz;
  return local ? [culture, site] : [site, culture];
}
