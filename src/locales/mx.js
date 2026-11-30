// Datos sintéticos de México. Teléfonos, códigos postales e identificadores usan
// formas que no existen en la realidad (ver README, apartado "Garantía sintética").
export default {
  "id": "mx",
  "name": "México",
  "callingCode": "52",
  "currency": "MXN",
  "twoSurnames": true,
  "firstF": [
    "Ximena",
    "Valeria",
    "Daniela",
    "Fernanda",
    "Regina",
    "Mariana",
    "Renata",
    "Camila"
  ],
  "firstM": [
    "Santiago",
    "Mateo",
    "Emiliano",
    "Diego",
    "Leonardo",
    "Iker",
    "Rodrigo",
    "Ángel"
  ],
  "last": [
    "Hernández",
    "García",
    "Martínez",
    "López",
    "González",
    "Pérez",
    "Rodríguez",
    "Ramírez",
    "Flores",
    "Cruz"
  ],
  "places": [
    [
      "Ciudad de México",
      "CDMX"
    ],
    [
      "Guadalajara",
      "Jalisco"
    ],
    [
      "Monterrey",
      "Nuevo León"
    ],
    [
      "Puebla",
      "Puebla"
    ],
    [
      "Mérida",
      "Yucatán"
    ],
    [
      "Querétaro",
      "Querétaro"
    ]
  ],
  "streets": [
    "Juárez",
    "Reforma",
    "Hidalgo",
    "Morelos",
    "Insurgentes",
    "Allende"
  ],
  "streetFmt": "Calle {street} {num}",
  "postal": "00###",
  "phone": "0# #### ####",
  "taxPattern": "???000000???",
  "taxLabel": "RFC",
  "account": "000 ### ########### #",
  "accountKind": "CLABE",
  id_doc: { label: "CURP", make: (rng) => rng.pattern("????000000??????##") },
};
