// Datos sintéticos de Alemania. Teléfonos, códigos postales e identificadores usan
// formas que no existen en la realidad (ver README, apartado "Garantía sintética").
export default {
  "id": "de",
  "name": "Alemania",
  "callingCode": "49",
  "currency": "EUR",
  "twoSurnames": false,
  "firstF": [
    "Mia",
    "Emma",
    "Hannah",
    "Sophie",
    "Lea",
    "Lena",
    "Johanna",
    "Marie"
  ],
  "firstM": [
    "Noah",
    "Leon",
    "Paul",
    "Finn",
    "Elias",
    "Jonas",
    "Luca",
    "Felix"
  ],
  "last": [
    "Müller",
    "Schmidt",
    "Schneider",
    "Fischer",
    "Weber",
    "Meyer",
    "Wagner",
    "Becker",
    "Hoffmann",
    "Schulz"
  ],
  "places": [
    [
      "Berlin",
      "Berlin"
    ],
    [
      "Hamburg",
      "Hamburg"
    ],
    [
      "München",
      "Bayern"
    ],
    [
      "Köln",
      "Nordrhein-Westfalen"
    ],
    [
      "Leipzig",
      "Sachsen"
    ],
    [
      "Stuttgart",
      "Baden-Württemberg"
    ]
  ],
  "streets": [
    "Hauptstraße",
    "Gartenstraße",
    "Bahnhofstraße",
    "Schulstraße",
    "Bergstraße",
    "Lindenweg"
  ],
  "streetFmt": "{street} {num}",
  "postal": "00###",
  "phone": "0### #######",
  "taxPattern": "DE0########",
  "taxLabel": "USt-IdNr.",
  "account": "DE00 #### #### #### #### ##",
  "accountKind": "IBAN",
  id_doc: { label: "Steuer-ID", make: (rng) => rng.pattern("0##########") },
};
