# MockData

Generador de datos **sintéticos** para pruebas de QA. Eliges país y campos, decides si documentos, cuentas y teléfonos deben ser imposibles, válidos o inválidos, mezclas casos límite y exportas a JSON, CSV, NDJSON, TSV, SQL, XML, YAML, Markdown, Excel (XLSX), Parquet, HTML, CSV para Excel en español (punto y coma), SQL con CREATE TABLE, ejemplos OpenAPI 3.1, datasets DBUnit (JUnit) o fixtures de JavaScript, TypeScript, Python, PHP y Ruby: 20 formatos.
También genera **varias tablas relacionadas** (claves foráneas, cardinalidad, totales calculados) y trae perfiles listos para banca, e-commerce, salud, empleo y telecomunicaciones.
Hay una web estática y un CLI que comparten el mismo núcleo: con la misma configuración y semilla, los dos dan los mismos bytes.

No hay build ni dependencias. La web es HTML, CSS y módulos ES planos, con la fuente ET Book servida desde el propio sitio (`assets/fonts/`): la página no hace ninguna petición a terceros.

## Uso

### Web

Abre `index.html` desde un servidor estático (los módulos ES no cargan con `file://`):

```sh
npm run serve        # python3 -m http.server 8080
```

Arriba hay dos pestañas, Dato y Perfil, unidas al buscador (el país sale del navegador y se cambia en el botón de la derecha); debajo, la sección «Tabla de datos». El buscador entiende sinónimos de otros países e idiomas: `dni`, `cedula`, `ssn` o `curp` encuentran el documento de identidad del país elegido, `celular` el teléfono, `zip` el código postal.

- **Dato**: busca un campo (Ctrl+K o ⌘K) o toca uno de los «Campos frecuentes» (documento del país, nombre, email, teléfono, profesión, IBAN…), que copia su valor al portapapeles; el campo elegido aparece como pastilla en el buscador y su X lo quita.
- **Perfil**: una persona con todos los campos del país, agrupados por categoría y con un índice para saltar entre ellas; cada dato se copia con un clic, y cada grupo o el registro entero se copia o descarga en cualquiera de los 20 formatos. El buscador filtra el perfil.
- **Tabla de datos** (sección propia; el engranaje de la cabecera lleva a sus ajustes): plantillas, perfiles relacionales o campos sueltos (agrupados por categoría); formato, lotes, semilla, validez de los documentos, casos límite, celdas vacías y distribución de edades. Vista de texto con colores y números de línea, o de tabla ordenable y paginada. Al pulsar una fila se abre su ficha en un panel lateral, con ‹ › (o ← →) para recorrerlas y, en los perfiles relacionales, el registro padre y los hijos enlazados.
- **Exportar**: cada fila, grupo, registro, lote o tabla tiene un menú con «copiar» y «descargar» en los 20 formatos; «Descargar todo» genera todos los lotes o tablas en segundo plano, también en cualquier formato. Un resumen indica registros, lotes, columnas, tamaño, validez y casos límite.
- **Config CLI** guarda la configuración para `node bin/mockdata.js --config`, y «Copiar enlace» crea un enlace (`#…`) que da los mismos datos en otro navegador. La URL de la página no cambia mientras trabajas: tus últimos ajustes se guardan en el navegador (`localStorage`) y se recuperan al volver.

- **Idiomas**: español, inglés y árabe (de derecha a izquierda), con el selector de la cabecera o `?lang=en` / `?lang=ar` en la URL; si no, el del navegador. Los textos están en `src/ui/i18n/` (la clave es el texto en español).
- **Tema**: sigue al sistema (también `prefers-contrast: more`); el botón de la cabecera pasa por claro, oscuro y alto contraste.
- **Guía paso a paso** de la tabla de datos (driver.js, copia local en `assets/vendor/driver.js`): botón «Guía paso a paso» junto al título, y se abre sola la primera vez que se pulsa el engranaje. Se puede saltar.
- **Semilla por defecto**: única en cada primera visita (país, fecha, hora y una parte aleatoria, p. ej. `es-20261201-070652-k3f9x2`), para que dos personas no obtengan los mismos datos; luego se guarda en el navegador.
- **Animaciones** discretas (aparición de secciones, valor nuevo) solo con `prefers-reduced-motion: no-preference`.

### CLI (Node 20 o superior)

```sh
node bin/mockdata.js -c es -p usuarios -n 1000 -s demo -F csv > usuarios.csv
node bin/mockdata.js -c gb -f persona.nombre_completo,documentos.nino --validity valid -F json
node bin/mockdata.js --config examples/clientes-es.json -o clientes.csv
node bin/mockdata.js -c us -p pagos -n 500 --edge 10 --edge-kind negative -F xlsx -o pagos.xlsx
node bin/mockdata.js -c gb -f persona.nombre,persona.edad --age 65-90 -F js -o pacientes.mjs
node bin/mockdata.js -P ecommerce-us -n 1000 -F sql -o tienda.sql      # 3 tablas relacionadas
node bin/mockdata.js --config examples/tienda.json -F xlsx -o tienda.xlsx   # una hoja por tabla
node bin/mockdata.js -p usuarios -n 1000000 -F parquet -o usuarios.parquet
node bin/mockdata.js list profiles
node bin/mockdata.js list fields --country us
```

La salida va por trozos (streaming): 1 000 000 de filas en CSV tardan unos 10 s con memoria constante. `npm link` lo instala como `mockdata`. Ante una configuración incorrecta sale con código 2 y lista todos los errores.

### Configuración

La web y el CLI usan la misma configuración, descrita en [`schemas/config.schema.json`](schemas/config.schema.json):

```json
{
  "country": "es", "seed": "clientes-es", "count": 1000, "format": "csv", "validity": "safe",
  "fields": ["persona.nombre", "documentos.dni", { "id": "documentos.dni", "as": "dni_valido", "validity": "valid" }]
}
```

Un campo es `"categoria.campo"` o un objeto con estas opciones propias:

| Opción | Para qué |
|---|---|
| `as` | nombre de la columna |
| `validity` | `safe`, `valid` o `invalid` solo para ese campo |
| `edgeRate`, `edgeKind` | casos límite solo en ese campo |
| `range` | `{ "min", "max", "distribution" }` en campos numéricos (precio, importe, stock, cantidad, empleados, fundación); `distribution` es `uniform`, `normal` o `skewed` |

Opciones generales nuevas: `edgeRate` y `edgeKind` para todos los campos, y `age` (`{ "min": 18, "max": 85, "distribution": "uniform" }`).

## Varias tablas relacionadas

Con `tables` en lugar de `fields`, cada tabla hija genera entre `per.min` y `per.max` registros por cada registro de su padre, con la clave foránea del padre:

```json
{
  "country": "es", "format": "sql",
  "tables": [
    { "name": "clientes", "count": 200,
      "fields": [{ "id": "persona.id", "unique": true }, "persona.nombre_completo", "direccion.ciudad"],
      "aggregates": [{ "as": "gasto_total", "table": "pedidos", "op": "sum", "of": "total" }] },
    { "name": "pedidos", "parent": "clientes", "per": { "min": 0, "max": 4, "distribution": "skewed" }, "foreignKey": "cliente_id",
      "fields": ["comercio.precio", "comercio.cantidad",
        { "as": "total", "compute": { "op": "multiply", "of": ["precio", "cantidad"] } },
        { "as": "ciudad_envio", "parent": "ciudad" }] }
  ]
}
```

| Pieza | Qué hace |
|---|---|
| `parent`, `per`, `foreignKey`, `references` | relación padre-hijo y cardinalidad; la clave foránea apunta a `references` del padre (por defecto `id`) |
| `{ "as", "parent": "col" }` | copia una columna del registro padre (p. ej. el email del cliente en el pedido) |
| `{ "as", "compute": { "op", "of", "decimals" } }` | calculado en el registro: `multiply`, `sum`, `subtract` |
| `aggregates` | en el padre, sobre sus hijos: `count`, `sum`, `min`, `max`, `avg` |
| `"unique": true` | sin repetidos en la tabla (o en el lote, sin `tables`); si choca, se rehace el registro entero para que sus campos sigan casando |

Las tablas se exportan juntas: JSON/YAML/JS como objeto por tabla, SQL con los padres antes que los hijos, XLSX con una hoja por tabla, NDJSON con `_table` en cada línea, y CSV/TSV/Parquet como ZIP con un fichero por tabla.

### Perfiles

| Perfil | Tablas |
|---|---|
| `ecommerce-us` | clientes → pedidos (0-5) → líneas (1-4); importe = precio × cantidad, total = suma de líneas |
| `banca-es` | clientes (DNI, IBAN, BIC únicos) → movimientos (0-15) |
| `pacientes-gb` | pacientes (NHS number de pruebas, altura, peso e IMC coherentes) → consultas (0-6, CIE-10) |
| `empleados-mx` | empleados (ingreso posterior a los 18 años) |
| `telecom-es` | clientes → líneas (1-3; MSISDN, IMEI de pruebas, ICCID) |

En la web se eligen en «Perfiles relacionales»; en el CLI, con `-P`. `count` (`-n`) fija el tamaño de la tabla principal.

## Casos límite

Con `edgeRate` > 0, ese porcentaje de valores se sustituye por casos del catálogo de [`src/edge/index.js`](src/edge/index.js), según el tipo del campo (texto, email, teléfono, número, fecha, fecha y hora, UUID):

- `boundary`: extremos válidos (cadena vacía, 256 caracteres, Unicode y emojis, 29 de febrero, 2038-01-19, enteros de 32 bits…).
- `negative`: valores a rechazar (inyección SQL, XSS, inyección de fórmulas, fechas imposibles, emails mal formados, tipos equivocados, `null`…).
- `both`: los dos.

La columna `edge_cases` lista en cada registro los campos alterados, para saber qué resultado esperar.

## Validez de documentos y teléfonos

| Modo | DNI / NIE | SSN | NINO | Teléfono |
|---|---|---|---|---|
| `safe` (por defecto) | letra de control errónea | área `000` | prefijo `QQ` | ES `+34 0…`; US 555-0100…0199; GB rangos de Ofcom para ficción |
| `valid` | letra correcta | área 001-899 sin 666 | prefijo asignable, sufijo A-D | numeración válida |
| `invalid` | letra errónea, 7 dígitos o letra fuera de la tabla | 666, 9xx, grupo 00 o serie 0000 | sufijo fuera de A-D o prefijo nunca asignado | longitud o prefijo imposibles |

| Modo | IBAN (ES, GB) | Routing ABA (US) | CIF / EIN / VAT | Tarjeta | Caducidad |
|---|---|---|---|---|---|
| `safe` | control `00` o `01` (fuera de norma y falla mod-97) | control erróneo | control erróneo; EIN `00-` | números de prueba publicados | vigente |
| `valid` | mod-97 correcto (y CCC correcto en ES) | correcto | correcto | números de prueba publicados | vigente |
| `invalid` | otro control de 02-98 | prefijo sin asignar | control, letra o longitud erróneos; EIN con prefijo no usado | Luhn roto | caducada o mes 13 |

Las tarjetas nunca se generan al azar con prefijos reales, tampoco en `valid`: PCI DSS prohíbe usar PAN reales en pruebas, así que se usan los números que publican Visa, Mastercard, Stripe y otras pasarelas.

`safe` conserva el formato pero falla el control, así que ningún valor puede pertenecer a nadie.
`valid` sirve para pruebas de aceptación: que un número pase el control no lo asocia a nadie, pero podría coincidir con uno emitido. Úsalo solo en entornos de prueba.
El modo de validez se aplica a España, Estados Unidos y Reino Unido (nivel completo). Los demás países (nivel básico) siempre usan `safe`: México, Argentina, Colombia, Chile, Francia, Alemania, Brasil y, con nombres, ciudades y calles en árabe, Arabia Saudí (`sa`), Emiratos Árabes Unidos (`ae`), Egipto (`eg`) y Marruecos (`ma`). Sus emails y usuarios usan la transliteración latina de los nombres.

## Garantía sintética

- Todo se genera con listas internas y un PRNG con semilla. No hay base de datos de personas ni peticiones de red.
- Emails en `example.com`/`.org`/`.net` y webs en `.example` (RFC 2606).
- Códigos postales reales y coherentes con la ciudad (un código postal no identifica a nadie); la calle y el número son inventados. En `invalid` llevan prefijos inexistentes.
- IP en rangos de documentación (RFC 5737, RFC 3849) y MAC administradas localmente.
- Los nombres son combinaciones al azar de nombres y apellidos comunes.
- La fecha de referencia es fija (2026-01-01).

Sintético no equivale a anónimo a efectos legales cuando los datos se derivan de datos reales; aquí no se usa ninguno. Esto no es asesoría legal.

## Arquitectura

```
index.html, assets/css/       interfaz (diseño de la landing de MockData)
assets/fonts/                 ET Book (MIT)
src/ui/main.js                dato, perfil, tabla, copiar y descargar
src/ui/worker.js              descarga completa en segundo plano (mismos bytes que el CLI)
src/core/config.js            valida la configuración y crea el plan (web y CLI)
src/core/checksums.js         DNI, NIE, SSN, NINO, NHS, CIF, EIN, VAT GB, IBAN, CCC, ABA, Luhn
src/core/engine.js            lotes, tablas relacionadas, unicidad, calculados y agregados
src/core/zip.js               ZIP sin compresión (para XLSX y ZIP de tablas)
src/edge/                     catálogo de casos límite por tipo
src/core/prng.js, dates.js, text.js
src/locales/                  un módulo por país; es, us y gb completos, el resto básico
src/domains/                  un módulo por categoría (persona, dirección, documentos, empresa, empleo, finanzas, comercio, salud, telecom, fechas, internet)
src/profiles/presets.js       preajustes de campos (una tabla)
src/profiles/profiles.js      perfiles de una o varias tablas
src/exporters/                un módulo por formato
schemas/config.schema.json    contrato de la configuración
bin/mockdata.js               CLI
test/                         node --test
```

Para añadir un país, un dominio o un formato, crea el archivo y añade una línea en el `index.js` de su carpeta.

## Tests

```sh
npm test
```

Cubren los algoritmos de control (valores de referencia y miles de generaciones por modo), las tarjetas de prueba, el determinismo, los exportadores (el XLSX se descomprime y se comprueba su CRC), los casos límite, los rangos y la aceptación:
1000 usuarios ES sin errores de formato, 10 000 registros en menos de 1 s, y el CLI con los mismos bytes que el núcleo.

## Hoja de ruta

Sigue el plan derivado de `deep-research-report.md`:

- **Fase 4:** manifiesto de cada generación, informe de calidad, ejemplo de GitHub Action, ejemplos para OpenAPI.

## Pendiente

- Comprobar con las fuentes oficiales los rangos de ejemplo (rangos de ZIP por ciudad, rangos de Ofcom para ficción, prefijos de EIN y ABA).
- Abrir el Parquet con un lector de referencia (pyarrow, DuckDB, Spark): los tests lo comprueban con un decodificador propio, que solo prueba coherencia interna.
- Confirmar con NHS Digital que el rango 999 está reservado para pruebas, y el uso de TAC `00` (IMEI) y BIC con localidad `x0` como identificadores de prueba.
- Probar el XLSX en Microsoft Excel (se ha comprobado con LibreOffice). Excel admite como mucho 1 048 576 filas por hoja.
- Interfaz en inglés y revisión WCAG 2.2 AA con lector de pantalla.
- No incluye aviso legal ni política de privacidad.

## Publicación

La web se publica en GitHub Pages, en https://nandomunoz.com/mockdata/, con el flujo `.github/workflows/pages.yml`: en cada push a `main` pasa los tests y sube solo lo que la página necesita (`index.html`, `assets`, `src`, `schemas`, `LICENSE`, `robots.txt`, `sitemap.xml`). Los rastreadores leen el `robots.txt` de la raíz del dominio, que ya declara «búsqueda sí, entrenamiento no» para todo el sitio (`Content-Signal: search=yes, ai-input=yes, ai-train=no`); el de este repo solo vale con un dominio propio.

## Licencia

[GNU AGPL-3.0](LICENSE). Úsalo gratis, también en proyectos comerciales; si distribuyes una versión modificada, o la ofreces como servicio web a otras personas, comparte su código fuente con la misma licencia. Los datos generados no quedan bajo la AGPL. La fuente ET Book, los ficheros de LUZ en `assets/vendor/luz` y driver.js en `assets/vendor/driver.js` tienen licencia MIT, compatible, con sus avisos junto a cada uno.
