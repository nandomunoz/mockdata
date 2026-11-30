// Datos sintéticos de Argentina. Teléfonos, códigos postales e identificadores usan
// formas que no existen en la realidad (ver README, apartado "Garantía sintética").
export default {
  "id": "ar",
  "name": "Argentina",
  "callingCode": "54",
  "currency": "ARS",
  "twoSurnames": false,
  "firstF": [
    "Camila",
    "Julieta",
    "Agustina",
    "Florencia",
    "Milagros",
    "Candela",
    "Lucila",
    "Abril"
  ],
  "firstM": [
    "Mateo",
    "Thiago",
    "Facundo",
    "Joaquín",
    "Nicolás",
    "Franco",
    "Bautista",
    "Lautaro"
  ],
  "last": [
    "González",
    "Rodríguez",
    "Gómez",
    "Fernández",
    "López",
    "Díaz",
    "Martínez",
    "Pérez",
    "Romero",
    "Sosa"
  ],
  "places": [
    [
      "Buenos Aires",
      "CABA"
    ],
    [
      "Córdoba",
      "Córdoba"
    ],
    [
      "Rosario",
      "Santa Fe"
    ],
    [
      "Mendoza",
      "Mendoza"
    ],
    [
      "Salta",
      "Salta"
    ],
    [
      "La Plata",
      "Buenos Aires"
    ]
  ],
  "streets": [
    "San Martín",
    "Belgrano",
    "Rivadavia",
    "Sarmiento",
    "Mitre",
    "Alberdi"
  ],
  "streetFmt": "{street} {num}",
  "postal": "0###",
  "phone": "0# ####-####",
  "taxPattern": "30-0000####-#",
  "taxLabel": "CUIT",
  "account": "0000000 ############# #",
  "accountKind": "CBU",
  id_doc: { label: "DNI", make: (rng) => rng.pattern("0000####") },
};
