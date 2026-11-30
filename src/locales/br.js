import { brCpfInvalid } from '../core/checksums.js';

// Datos sintéticos de Brasil. Teléfonos, códigos postales e identificadores usan
// formas que no existen en la realidad (ver README, apartado "Garantía sintética").
export default {
  "id": "br",
  "name": "Brasil",
  "callingCode": "55",
  "currency": "BRL",
  "twoSurnames": false,
  "firstF": [
    "Helena",
    "Alice",
    "Laura",
    "Manuela",
    "Valentina",
    "Heloísa",
    "Luiza",
    "Beatriz"
  ],
  "firstM": [
    "Miguel",
    "Arthur",
    "Heitor",
    "Théo",
    "Davi",
    "Gabriel",
    "Bernardo",
    "Samuel"
  ],
  "last": [
    "Silva",
    "Santos",
    "Oliveira",
    "Souza",
    "Rodrigues",
    "Ferreira",
    "Alves",
    "Pereira",
    "Lima",
    "Gomes"
  ],
  "places": [
    [
      "São Paulo",
      "SP"
    ],
    [
      "Rio de Janeiro",
      "RJ"
    ],
    [
      "Belo Horizonte",
      "MG"
    ],
    [
      "Curitiba",
      "PR"
    ],
    [
      "Porto Alegre",
      "RS"
    ],
    [
      "Salvador",
      "BA"
    ]
  ],
  "streets": [
    "das Flores",
    "Sete de Setembro",
    "XV de Novembro",
    "das Palmeiras",
    "Tiradentes",
    "da Paz"
  ],
  "streetFmt": "Rua {street}, {num}",
  "postal": "00000-###",
  "phone": "0# 0####-####",
  "taxPattern": "00.000.###/####-##",
  "taxLabel": "CNPJ",
  "account": "0000 #### ## ########",
  "accountKind": "Cuenta",
  id_doc: { label: "CPF", make: (rng) => brCpfInvalid(rng) },
};
