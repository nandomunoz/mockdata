// Datos sintéticos de Arabia Saudí, en árabe: nombres, ciudades y calles. Teléfonos, códigos postales,
// cuentas e identificadores usan formas que no existen (ver README, "Garantía sintética").
// latin: transliteración de nombres y apellidos, para emails y nombres de usuario en ASCII.
export default {
  "id": "sa",
  "name": "Arabia Saudí",
  "dataName": "المملكة العربية السعودية",
  "callingCode": "966",
  "currency": "SAR",
  "twoSurnames": false,
  "firstF": [
    "نورة",
    "سارة",
    "ريم",
    "لمى",
    "جود",
    "هيا",
    "فاطمة",
    "دانة"
  ],
  "firstM": [
    "محمد",
    "عبدالله",
    "فهد",
    "خالد",
    "سلطان",
    "فيصل",
    "تركي",
    "سعود"
  ],
  "last": [
    "العتيبي",
    "القحطاني",
    "الشمري",
    "الحربي",
    "الدوسري",
    "الغامدي",
    "الزهراني",
    "المطيري"
  ],
  "places": [
    [
      "الرياض",
      "منطقة الرياض"
    ],
    [
      "جدة",
      "منطقة مكة المكرمة"
    ],
    [
      "مكة المكرمة",
      "منطقة مكة المكرمة"
    ],
    [
      "المدينة المنورة",
      "منطقة المدينة المنورة"
    ],
    [
      "الدمام",
      "المنطقة الشرقية"
    ],
    [
      "أبها",
      "منطقة عسير"
    ]
  ],
  "streets": [
    "الملك فهد",
    "الملك عبدالعزيز",
    "الأمير سلطان",
    "التحلية",
    "العليا",
    "الأمير محمد بن عبدالعزيز"
  ],
  "streetFmt": "طريق {street}، {num}",
  "postal": "00###",
  "phone": "0# ### ####",
  "taxPattern": "0##############",
  "taxLabel": "الرقم الضريبي (VAT)",
  "account": "SA00 00## #### #### #### ####",
  "accountKind": "IBAN",
  "latin": {
    "نورة": "noura",
    "سارة": "sara",
    "ريم": "reem",
    "لمى": "lama",
    "جود": "jood",
    "هيا": "haya",
    "فاطمة": "fatimah",
    "دانة": "dana",
    "محمد": "mohammed",
    "عبدالله": "abdullah",
    "فهد": "fahad",
    "خالد": "khalid",
    "سلطان": "sultan",
    "فيصل": "faisal",
    "تركي": "turki",
    "سعود": "saud",
    "العتيبي": "alotaibi",
    "القحطاني": "alqahtani",
    "الشمري": "alshammari",
    "الحربي": "alharbi",
    "الدوسري": "aldosari",
    "الغامدي": "alghamdi",
    "الزهراني": "alzahrani",
    "المطيري": "almutairi"
  },
  id_doc: { label: "الهوية الوطنية", make: (rng) => rng.pattern("0#########") },
};
