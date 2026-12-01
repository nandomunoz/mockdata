// Datos sintéticos de Marruecos, en árabe: nombres, ciudades y calles. Teléfonos, códigos postales,
// cuentas e identificadores usan formas que no existen (ver README, "Garantía sintética").
// latin: transliteración de nombres y apellidos, para emails y nombres de usuario en ASCII.
export default {
  "id": "ma",
  "name": "Marruecos",
  "dataName": "المغرب",
  "callingCode": "212",
  "currency": "MAD",
  "twoSurnames": false,
  "firstF": [
    "خديجة",
    "سلمى",
    "إيمان",
    "هاجر",
    "مريم",
    "سارة",
    "نهى",
    "ياسمين"
  ],
  "firstM": [
    "محمد",
    "يوسف",
    "أمين",
    "حمزة",
    "مهدي",
    "إلياس",
    "عثمان",
    "أيوب"
  ],
  "last": [
    "العلوي",
    "بنعلي",
    "الإدريسي",
    "التازي",
    "بناني",
    "الفاسي",
    "الأنصاري",
    "برادة"
  ],
  "places": [
    [
      "الدار البيضاء",
      "الدار البيضاء-سطات"
    ],
    [
      "الرباط",
      "الرباط-سلا-القنيطرة"
    ],
    [
      "فاس",
      "فاس-مكناس"
    ],
    [
      "مراكش",
      "مراكش-آسفي"
    ],
    [
      "طنجة",
      "طنجة-تطوان-الحسيمة"
    ],
    [
      "أكادير",
      "سوس-ماسة"
    ]
  ],
  "streets": [
    "محمد الخامس",
    "الحسن الثاني",
    "الجيش الملكي",
    "الزرقطوني",
    "أنفا",
    "الأمير مولاي عبد الله"
  ],
  "streetFmt": "{num} شارع {street}",
  "postal": "00###",
  "phone": "0## ######",
  "taxPattern": "000############",
  "taxLabel": "التعريف الموحد للمقاولة (ICE)",
  "account": "000 ### ################ ##",
  "accountKind": "RIB",
  "latin": {
    "خديجة": "khadija",
    "سلمى": "salma",
    "إيمان": "imane",
    "هاجر": "hajar",
    "مريم": "meryem",
    "سارة": "sara",
    "نهى": "noha",
    "ياسمين": "yasmine",
    "محمد": "mohamed",
    "يوسف": "youssef",
    "أمين": "amine",
    "حمزة": "hamza",
    "مهدي": "mehdi",
    "إلياس": "ilyas",
    "عثمان": "othmane",
    "أيوب": "ayoub",
    "العلوي": "alaoui",
    "بنعلي": "benali",
    "الإدريسي": "idrissi",
    "التازي": "tazi",
    "بناني": "bennani",
    "الفاسي": "elfassi",
    "الأنصاري": "ansari",
    "برادة": "berrada"
  },
  id_doc: { label: "البطاقة الوطنية للتعريف (CIN)", make: (rng) => rng.pattern("00######") },
};
