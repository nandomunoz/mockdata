// Datos sintéticos de Egipto, en árabe: nombres, ciudades y calles. Teléfonos, códigos postales,
// cuentas e identificadores usan formas que no existen (ver README, "Garantía sintética").
// latin: transliteración de nombres y apellidos, para emails y nombres de usuario en ASCII.
export default {
  "id": "eg",
  "name": "Egipto",
  "dataName": "مصر",
  "callingCode": "20",
  "currency": "EGP",
  "twoSurnames": true,
  "firstF": [
    "مريم",
    "فاطمة",
    "سلمى",
    "نور",
    "هبة",
    "ياسمين",
    "منى",
    "رنا"
  ],
  "firstM": [
    "محمد",
    "أحمد",
    "محمود",
    "مصطفى",
    "عمر",
    "يوسف",
    "كريم",
    "إبراهيم"
  ],
  "last": [
    "حسن",
    "إبراهيم",
    "عبد الرحمن",
    "السيد",
    "محمود",
    "علي",
    "عبد الله",
    "مصطفى"
  ],
  "places": [
    [
      "القاهرة",
      "محافظة القاهرة"
    ],
    [
      "الإسكندرية",
      "محافظة الإسكندرية"
    ],
    [
      "الجيزة",
      "محافظة الجيزة"
    ],
    [
      "المنصورة",
      "محافظة الدقهلية"
    ],
    [
      "أسوان",
      "محافظة أسوان"
    ],
    [
      "الأقصر",
      "محافظة الأقصر"
    ]
  ],
  "streets": [
    "التحرير",
    "الهرم",
    "جامعة الدول العربية",
    "النيل",
    "رمسيس",
    "صلاح سالم"
  ],
  "streetFmt": "{num} شارع {street}",
  "postal": "00###",
  "phone": "0# #### ####",
  "taxPattern": "000-###-###",
  "taxLabel": "رقم التسجيل الضريبي",
  "account": "EG00 0000 #### #### #### #### #### #",
  "accountKind": "IBAN",
  "latin": {
    "مريم": "mariam",
    "فاطمة": "fatma",
    "سلمى": "salma",
    "نور": "nour",
    "هبة": "heba",
    "ياسمين": "yasmin",
    "منى": "mona",
    "رنا": "rana",
    "محمد": "mohamed",
    "أحمد": "ahmed",
    "محمود": "mahmoud",
    "مصطفى": "mostafa",
    "عمر": "omar",
    "يوسف": "youssef",
    "كريم": "karim",
    "إبراهيم": "ibrahim",
    "حسن": "hassan",
    "عبد الرحمن": "abdelrahman",
    "السيد": "elsayed",
    "علي": "aly",
    "عبد الله": "abdallah"
  },
  id_doc: { label: "الرقم القومي", make: (rng) => rng.pattern("0#############") },
};
