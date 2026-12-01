// Datos sintéticos de Emiratos Árabes Unidos, en árabe: nombres, ciudades y calles. Teléfonos, códigos postales,
// cuentas e identificadores usan formas que no existen (ver README, "Garantía sintética").
// latin: transliteración de nombres y apellidos, para emails y nombres de usuario en ASCII.
export default {
  "id": "ae",
  "name": "Emiratos Árabes Unidos",
  "dataName": "الإمارات العربية المتحدة",
  "callingCode": "971",
  "currency": "AED",
  "twoSurnames": false,
  "firstF": [
    "فاطمة",
    "مريم",
    "عائشة",
    "شما",
    "حصة",
    "موزة",
    "ميثاء",
    "علياء"
  ],
  "firstM": [
    "محمد",
    "أحمد",
    "سعيد",
    "راشد",
    "حمدان",
    "منصور",
    "خليفة",
    "سلطان"
  ],
  "last": [
    "المنصوري",
    "الكعبي",
    "الظاهري",
    "النعيمي",
    "الشامسي",
    "المهيري",
    "السويدي",
    "الفلاسي"
  ],
  "places": [
    [
      "أبوظبي",
      "إمارة أبوظبي"
    ],
    [
      "دبي",
      "إمارة دبي"
    ],
    [
      "الشارقة",
      "إمارة الشارقة"
    ],
    [
      "العين",
      "إمارة أبوظبي"
    ],
    [
      "عجمان",
      "إمارة عجمان"
    ],
    [
      "رأس الخيمة",
      "إمارة رأس الخيمة"
    ]
  ],
  "streets": [
    "الشيخ زايد",
    "الشيخ خليفة",
    "الكورنيش",
    "المطار",
    "الوحدة",
    "الاتحاد"
  ],
  "streetFmt": "شارع {street}، {num}",
  "postal": "00###",
  "phone": "0# ### ####",
  "taxPattern": "000############",
  "taxLabel": "رقم التسجيل الضريبي (TRN)",
  "account": "AE00 0### #### #### #### ###",
  "accountKind": "IBAN",
  "latin": {
    "فاطمة": "fatima",
    "مريم": "maryam",
    "عائشة": "aisha",
    "شما": "shamma",
    "حصة": "hessa",
    "موزة": "moza",
    "ميثاء": "maitha",
    "علياء": "alia",
    "محمد": "mohammed",
    "أحمد": "ahmed",
    "سعيد": "saeed",
    "راشد": "rashid",
    "حمدان": "hamdan",
    "منصور": "mansour",
    "خليفة": "khalifa",
    "سلطان": "sultan",
    "المنصوري": "almansoori",
    "الكعبي": "alkaabi",
    "الظاهري": "aldhaheri",
    "النعيمي": "alnuaimi",
    "الشامسي": "alshamsi",
    "المهيري": "almheiri",
    "السويدي": "alsuwaidi",
    "الفلاسي": "alfalasi"
  },
  id_doc: { label: "بطاقة الهوية الإماراتية", make: (rng) => rng.pattern("000-0000-#######-#") },
};
