// Sinónimos de búsqueda: el mismo concepto se encuentra con el nombre que tenga en cada país o idioma
// (DNI, cédula, CNI, SSN, CURP, RUT, CPF… son todos «documento de identidad»; teléfono = móvil = celular = phone).
const NATIONAL_ID = 'id identidad identificacion documento documento nacional de identidad dni cni nie cedula cedula de ciudadania ssn nino curp cpf rut insee steuer-id steuer id nif nric carte nationale identite national id identity card dui';

const GROUPS = [
  { ids: ['persona.documento', 'documentos.dni', 'documentos.nie', 'documentos.ssn', 'documentos.nino'], terms: NATIONAL_ID },
  { ids: ['persona.tipo_documento'], terms: 'tipo documento identidad dni cni cedula id type document type هوية رقم الهوية بطاقة الهوية الهوية الوطنية الرقم القومي' },
  { ids: ['persona.id', 'internet.uuid'], terms: 'id uuid guid identificador identifier unique id clave primaria pk' },
  { ids: ['documentos.nhs'], terms: 'nhs seguro medico salud sanidad health insurance numero de salud' },
  { ids: ['empresa.id_fiscal', 'empresa.tipo_id_fiscal'], terms: 'id fiscal cif nif nit rfc rut cnpj ein vat tin tax id taxid steuer-id siret ruc identificacion tributaria رقم ضريبي' },
  { ids: ['persona.nombre'], terms: 'nombre first name given name forename prenom vorname nome اسم الاسم الأول' },
  { ids: ['persona.apellidos'], terms: 'apellidos last name surname family name nom de famille nachname sobrenome اسم العائلة لقب' },
  { ids: ['persona.nombre_completo'], terms: 'nombre completo full name nom complet vollstandiger name' },
  { ids: ['persona.sexo'], terms: 'sexo genero gender sex' },
  { ids: ['persona.email', 'empresa.email_corporativo', 'empleo.email_empleado'], terms: 'email e-mail correo correo electronico mail courriel بريد بريد إلكتروني ايميل' },
  { ids: ['persona.telefono', 'persona.telefono_e164', 'telecom.msisdn'], terms: 'telefono movil celular mobile phone cell tel telephone numero de telefono handy هاتف جوال موبايل رقم الهاتف' },
  { ids: ['persona.fecha_nacimiento', 'persona.edad'], terms: 'fecha de nacimiento nacimiento cumpleanos birth birthday birthdate dob edad age تاريخ الميلاد عمر' },
  { ids: ['direccion.calle', 'direccion.direccion_completa'], terms: 'direccion calle domicilio address street adresse strasse rua عنوان شارع' },
  { ids: ['direccion.ciudad'], terms: 'ciudad localidad poblacion city town ville stadt cidade مدينة' },
  { ids: ['direccion.region'], terms: 'region provincia estado state province comunidad departamento county bundesland' },
  { ids: ['direccion.codigo_postal'], terms: 'codigo postal cp zip zipcode postcode postal code cep plz الرمز البريدي' },
  { ids: ['direccion.pais', 'direccion.codigo_pais'], terms: 'pais country iso 3166 nacion دولة بلد' },
  { ids: ['direccion.zona_horaria'], terms: 'zona horaria timezone time zone tz huso' },
  { ids: ['finanzas.cuenta'], terms: 'iban cuenta cuenta bancaria clabe cbu cci account bank account numero de cuenta حساب بنكي ايبان رقم الحساب' },
  { ids: ['finanzas.tarjeta', 'finanzas.marca_tarjeta', 'finanzas.caducidad', 'finanzas.cvv'], terms: 'tarjeta card credit card debit card tarjeta de credito debito pan cvv cvc بطاقة ائتمان بطاقة بنكية' },
  { ids: ['finanzas.bic'], terms: 'bic swift codigo banco bank code' },
  { ids: ['finanzas.saldo', 'finanzas.importe', 'finanzas.importe_movimiento'], terms: 'importe saldo amount balance monto precio' },
  { ids: ['finanzas.moneda'], terms: 'moneda divisa currency iso 4217' },
  { ids: ['empresa.razon_social'], terms: 'razon social empresa company business nombre comercial firma societe entreprise شركة اسم الشركة' },
  { ids: ['empresa.sitio_web', 'internet.url'], terms: 'sitio web web website url pagina enlace link site' },
  { ids: ['internet.usuario'], terms: 'usuario username user nombre de usuario login alias handle اسم المستخدم' },
  { ids: ['internet.password'], terms: 'contrasena password clave pass secret كلمة المرور' },
  { ids: ['internet.token'], terms: 'token jwt api key apikey secreto' },
  { ids: ['internet.ip_v4', 'internet.ip_v6'], terms: 'ip direccion ip ipv4 ipv6' },
  { ids: ['salud.diagnostico_codigo', 'salud.diagnostico'], terms: 'diagnostico cie icd icd-10 enfermedad disease' },
  { ids: ['salud.medicacion', 'salud.dosis'], terms: 'medicacion medicamento farmaco dosis medicine drug medication' },
  { ids: ['salud.alergia'], terms: 'alergia alergias allergy' },
  { ids: ['salud.grupo_sanguineo'], terms: 'grupo sanguineo sangre blood type' },
  { ids: ['comercio.producto', 'comercio.sku'], terms: 'producto articulo item product sku' },
  { ids: ['comercio.estado_pedido', 'comercio.fecha_pedido', 'comercio.cantidad'], terms: 'pedido orden order compra purchase' },
  { ids: ['empleo.puesto', 'empleo.departamento'], terms: 'puesto cargo trabajo job title position role departamento department وظيفة مسمى وظيفي' },
  { ids: ['empleo.salario_anual'], terms: 'salario sueldo salary wage pay remuneracion راتب' },
  { ids: ['telecom.imei'], terms: 'imei dispositivo device movil' },
  { ids: ['telecom.iccid'], terms: 'iccid sim tarjeta sim' },
  { ids: ['fechas.timestamp_unix'], terms: 'timestamp unix epoch' },
];

const norm = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const BY_ID = new Map();
for (const g of GROUPS) for (const id of g.ids) BY_ID.set(id, (BY_ID.get(id) || '') + ' ' + norm(g.terms));

/** Texto extra (ya normalizado) con los sinónimos de un campo; '' si no tiene. */
export const aliasText = (fieldId) => BY_ID.get(fieldId) || '';
