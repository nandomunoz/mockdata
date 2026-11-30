// Datos sintéticos de Colombia. Teléfonos, códigos postales e identificadores usan
// formas que no existen en la realidad (ver README, apartado "Garantía sintética").
export default {
  "id": "co",
  "name": "Colombia",
  "callingCode": "57",
  "currency": "COP",
  "twoSurnames": true,
  "firstF": [
    "Valentina",
    "Sara",
    "Mariana",
    "Isabella",
    "Salomé",
    "Luciana",
    "Gabriela",
    "Manuela"
  ],
  "firstM": [
    "Santiago",
    "Samuel",
    "Mateo",
    "Sebastián",
    "Emmanuel",
    "Tomás",
    "Esteban",
    "Andrés"
  ],
  "last": [
    "Rodríguez",
    "Gómez",
    "Martínez",
    "López",
    "Hernández",
    "Ramírez",
    "Torres",
    "Vargas",
    "Castro",
    "Ospina"
  ],
  "places": [
    [
      "Bogotá",
      "Cundinamarca"
    ],
    [
      "Medellín",
      "Antioquia"
    ],
    [
      "Cali",
      "Valle del Cauca"
    ],
    [
      "Barranquilla",
      "Atlántico"
    ],
    [
      "Cartagena",
      "Bolívar"
    ],
    [
      "Bucaramanga",
      "Santander"
    ]
  ],
  "streets": [
    "Carrera 7",
    "Calle 72",
    "Avenida 68",
    "Carrera 15",
    "Calle 10",
    "Transversal 5"
  ],
  "streetFmt": "{street} #{num}",
  "postal": "00####",
  "phone": "0## ### ####",
  "taxPattern": "000.###.###-#",
  "taxLabel": "NIT",
  "account": "0000 #### #### ####",
  "accountKind": "Cuenta",
  id_doc: { label: "Cédula", make: (rng) => rng.pattern("00########") },
};
