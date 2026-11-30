// Datos sintéticos de Chile. Teléfonos, códigos postales e identificadores usan
// formas que no existen en la realidad (ver README, apartado "Garantía sintética").
export default {
  "id": "cl",
  "name": "Chile",
  "callingCode": "56",
  "currency": "CLP",
  "twoSurnames": true,
  "firstF": [
    "Antonella",
    "Javiera",
    "Catalina",
    "Fernanda",
    "Constanza",
    "Francisca",
    "Martina",
    "Trinidad"
  ],
  "firstM": [
    "Benjamín",
    "Matías",
    "Vicente",
    "Tomás",
    "Cristóbal",
    "Joaquín",
    "Maximiliano",
    "Felipe"
  ],
  "last": [
    "González",
    "Muñoz",
    "Rojas",
    "Díaz",
    "Pérez",
    "Soto",
    "Contreras",
    "Silva",
    "Martínez",
    "Sepúlveda"
  ],
  "places": [
    [
      "Santiago",
      "Región Metropolitana"
    ],
    [
      "Valparaíso",
      "Valparaíso"
    ],
    [
      "Concepción",
      "Biobío"
    ],
    [
      "La Serena",
      "Coquimbo"
    ],
    [
      "Temuco",
      "La Araucanía"
    ],
    [
      "Antofagasta",
      "Antofagasta"
    ]
  ],
  "streets": [
    "Los Aromos",
    "O’Higgins",
    "Providencia",
    "Los Leones",
    "Pedro de Valdivia",
    "Las Condes"
  ],
  "streetFmt": "{street} {num}",
  "postal": "0######",
  "phone": "0 #### ####",
  "taxPattern": "0#.###.###-#",
  "taxLabel": "RUT",
  "account": "0000 #### #### ####",
  "accountKind": "Cuenta",
  id_doc: { label: "RUT", make: (rng) => rng.pattern("0#.###.###-#") },
};
