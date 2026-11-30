// Datos sintéticos de Francia. Teléfonos, códigos postales e identificadores usan
// formas que no existen en la realidad (ver README, apartado "Garantía sintética").
export default {
  "id": "fr",
  "name": "Francia",
  "callingCode": "33",
  "currency": "EUR",
  "twoSurnames": false,
  "firstF": [
    "Louise",
    "Jade",
    "Léa",
    "Chloé",
    "Manon",
    "Camille",
    "Inès",
    "Clara"
  ],
  "firstM": [
    "Gabriel",
    "Louis",
    "Raphaël",
    "Arthur",
    "Hugo",
    "Jules",
    "Lucas",
    "Nathan"
  ],
  "last": [
    "Martin",
    "Bernard",
    "Dubois",
    "Thomas",
    "Robert",
    "Richard",
    "Petit",
    "Durand",
    "Leroy",
    "Moreau"
  ],
  "places": [
    [
      "Paris",
      "Île-de-France"
    ],
    [
      "Lyon",
      "Auvergne-Rhône-Alpes"
    ],
    [
      "Marseille",
      "Provence-Alpes-Côte d’Azur"
    ],
    [
      "Toulouse",
      "Occitanie"
    ],
    [
      "Nantes",
      "Pays de la Loire"
    ],
    [
      "Lille",
      "Hauts-de-France"
    ]
  ],
  "streets": [
    "de la République",
    "Victor Hugo",
    "des Lilas",
    "du Marché",
    "de la Gare",
    "Pasteur"
  ],
  "streetFmt": "{num} rue {street}",
  "postal": "00###",
  "phone": "0 ## ## ## ##",
  "taxPattern": "FR 00 000 ### ###",
  "taxLabel": "TVA",
  "account": "FR00 #### #### #### #### #### ###",
  "accountKind": "IBAN",
  id_doc: { label: "N.º INSEE", make: (rng) => rng.pattern("0 ## ## ## ### ### ##") },
};
