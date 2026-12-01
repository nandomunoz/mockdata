<div align="center">

# MockData

**Datos ficticios para pruebas de QA: documentos de 14 países, perfiles y tablas relacionadas en 20 formatos, y con la misma semilla la web y la terminal dan los mismos bytes.**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/cover-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="docs/readme/cover-light.png">
  <img alt="La web de MockData con el DNI ficticio 31644412Y de España, el buscador con el campo DNI elegido y los campos frecuentes debajo" src="docs/readme/cover-light.png" width="900">
</picture>

[Qué es](#qué-es) · [Uso](#uso) · [Instalación](#instalación) · [Configuración](#configuración) · [Tablas relacionadas](#tablas-relacionadas) · [Casos límite](#casos-límite) · [Validez](#validez-de-documentos-y-teléfonos) · [Créditos](#créditos) · [Licencia](#licencia)

[Web](https://nandomunoz.com/mockdata/) · [Esquema de configuración](schemas/config.schema.json) · [Issues](https://github.com/nandomunoz/mockdata/issues)

[![Pages](https://github.com/nandomunoz/mockdata/actions/workflows/pages.yml/badge.svg)](https://github.com/nandomunoz/mockdata/actions/workflows/pages.yml)
[![Licencia](https://img.shields.io/github/license/nandomunoz/mockdata)](LICENSE)
[![Issues](https://img.shields.io/github/issues/nandomunoz/mockdata)](https://github.com/nandomunoz/mockdata/issues)
[![Último commit](https://img.shields.io/github/last-commit/nandomunoz/mockdata)](https://github.com/nandomunoz/mockdata/commits)
[![Stars](https://img.shields.io/github/stars/nandomunoz/mockdata)](https://github.com/nandomunoz/mockdata/stargazers)

</div>

## Qué es

Un generador de datos sintéticos para quien prueba software: eliges país y campos, decides si documentos, cuentas y teléfonos deben ser imposibles, válidos o inválidos, mezclas casos límite y exportas. Hay 96 campos en 11 categorías, 3 países con todos los campos (España, Estados Unidos y Reino Unido) y 11 en nivel básico, entre ellos Arabia Saudí, Emiratos Árabes Unidos, Egipto y Marruecos, con nombres, ciudades y calles en árabe.

Salió de un informe de investigación sobre qué datos necesitan los equipos de QA (`deep-research-report.md`). La web y el CLI comparten el núcleo, y con la misma configuración y semilla dan los mismos bytes. No hay dependencias ni paso de compilación, y la página no hace peticiones a terceros.

El modo por defecto es `safe` a propósito: los documentos tienen el formato correcto pero no pueden pertenecer a nadie.

## Uso

La web no necesita instalación: [nandomunoz.com/mockdata](https://nandomunoz.com/mockdata/).

- Dato: escribe en el buscador (Ctrl+K, ⌘K en Mac) con el nombre que uses en tu país, `dni`, `cedula`, `ssn` o `curp`, y sale el documento de identidad del país elegido. Tocar un campo frecuente copia su valor.
- Perfil: una persona completa con todos los campos del país, que se copia dato a dato o entera, en cualquiera de los 20 formatos.
- Tabla de datos: plantillas, perfiles relacionales o campos sueltos, con formato, lotes, semilla, validez de los documentos, casos límite, celdas vacías y distribución de edades. El engranaje de la cabecera lleva a sus ajustes y el botón «Guía paso a paso» recorre la tabla.
- Español, inglés y árabe (de derecha a izquierda), tema claro, oscuro y de alto contraste.

La semilla por defecto es única en cada primera visita (país, fecha, hora y una parte aleatoria, por ejemplo `es-20261201-070652-k3f9x2`), para que dos personas no reciban los mismos datos. «Copiar enlace» y «Config CLI» reproducen una configuración en otro navegador o en la terminal.

En la terminal, con Node 20 o superior:

```bash
node bin/mockdata.js -c es -f persona.nombre,persona.email,documentos.dni,persona.telefono -n 3 -s demo -F csv
```

```text
nombre,email,dni,telefono,synthetic
Marta,marta.castillo13@example.org,77709318G,+34 052 578 365,true
Carmen,carmen.munoz68@example.org,24705150V,+34 052 158 708,true
Claudia,claudia.hernandez23@example.org,80546184E,+34 052 139 294,true
```

Más ejemplos:

```bash
node bin/mockdata.js -c es -p usuarios -n 1000 -s demo -F csv > usuarios.csv
node bin/mockdata.js -c gb -f persona.nombre_completo,documentos.nino --validity valid -F json
node bin/mockdata.js --config examples/clientes-es.json -o clientes.csv
node bin/mockdata.js -c us -p pagos -n 500 --edge 10 --edge-kind negative -F xlsx -o pagos.xlsx
node bin/mockdata.js -P ecommerce-us -n 1000 -F sql -o tienda.sql         # 3 tablas relacionadas
node bin/mockdata.js --config examples/tienda.json -F xlsx -o tienda.xlsx # una hoja por tabla
node bin/mockdata.js -p usuarios -n 1000000 -F parquet -o usuarios.parquet
node bin/mockdata.js list fields --country us
```

La salida va por trozos. Un millón de filas del preajuste `usuarios` en CSV tardó 16 s con Node 22 en la máquina de desarrollo. Ante una configuración incorrecta el CLI sale con código 2 y lista todos los errores. Dudas o fallos: [Issues](https://github.com/nandomunoz/mockdata/issues).

## Instalación

No hay dependencias que instalar. Hace falta Node 20 o superior para el CLI y los tests, y cualquier servidor estático para la web, porque los módulos ES no cargan con `file://`.

```bash
git clone https://github.com/nandomunoz/mockdata.git
cd mockdata
npm run serve   # web en http://localhost:8080 (python3 -m http.server 8080)
npm link        # opcional: instala el CLI como `mockdata`
npm test        # 65 tests
```

## Configuración

La web y el CLI usan la misma configuración, descrita en [`schemas/config.schema.json`](schemas/config.schema.json):

```json
{
  "country": "es", "seed": "clientes-es", "count": 1000, "format": "csv", "validity": "safe",
  "fields": ["persona.nombre", "documentos.dni", { "id": "documentos.dni", "as": "dni_valido", "validity": "valid" }]
}
```

Un campo es `"categoria.campo"` o un objeto con opciones propias:

| Opción | Para qué |
|---|---|
| `as` | nombre de la columna |
| `validity` | `safe`, `valid` o `invalid` solo para ese campo |
| `edgeRate`, `edgeKind` | casos límite solo en ese campo |
| `range` | `{ "min", "max", "distribution" }` en campos numéricos (precio, importe, stock, cantidad, empleados, fundación); `distribution` es `uniform`, `normal` o `skewed` |

A nivel general también valen `edgeRate`, `edgeKind` y `age` (`{ "min": 18, "max": 85, "distribution": "uniform" }`).

## Tablas relacionadas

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

<details>
<summary>Piezas de una tabla y cómo se exportan</summary>

| Pieza | Qué hace |
|---|---|
| `parent`, `per`, `foreignKey`, `references` | relación padre-hijo y cardinalidad; la clave foránea apunta a `references` del padre (por defecto `id`) |
| `{ "as", "parent": "col" }` | copia una columna del registro padre (por ejemplo el email del cliente en el pedido) |
| `{ "as", "compute": { "op", "of", "decimals" } }` | calculado en el registro: `multiply`, `sum`, `subtract` |
| `aggregates` | en el padre, sobre sus hijos: `count`, `sum`, `min`, `max`, `avg` |
| `"unique": true` | sin repetidos en la tabla (o en el lote, sin `tables`); si choca, se rehace el registro entero para que sus campos sigan casando |

Las tablas se exportan juntas: JSON, YAML y JS como un objeto por tabla, SQL con los padres antes que los hijos, XLSX con una hoja por tabla, NDJSON con `_table` en cada línea, y CSV, TSV y Parquet como un ZIP con un fichero por tabla.

</details>

Perfiles listos, con `-P` en el CLI o en «Perfiles relacionales» en la web (`count` o `-n` fija la tabla principal):

| Perfil | Tablas |
|---|---|
| `ecommerce-us` | clientes → pedidos (0-5) → líneas (1-4); importe = precio × cantidad, total = suma de líneas |
| `banca-es` | clientes (DNI, IBAN y BIC únicos) → movimientos (0-15) |
| `pacientes-gb` | pacientes (NHS number de pruebas, altura, peso e IMC coherentes) → consultas (0-6, CIE-10) |
| `empleados-mx` | empleados (ingreso posterior a los 18 años) |
| `telecom-es` | clientes → líneas (1-3; MSISDN, IMEI de pruebas, ICCID) |

## Casos límite

Con `edgeRate` mayor que 0, ese porcentaje de valores se sustituye por casos del catálogo de [`src/edge/index.js`](src/edge/index.js), según el tipo del campo (texto, email, teléfono, número, fecha, fecha y hora, UUID):

- `boundary`: extremos válidos (cadena vacía, 256 caracteres, Unicode y emojis, 29 de febrero, 2038-01-19, enteros de 32 bits).
- `negative`: valores que hay que rechazar (inyección SQL, XSS, inyección de fórmulas, fechas imposibles, emails mal formados, tipos equivocados, `null`).
- `both`: los dos.

La columna `edge_cases` lista en cada registro los campos alterados, para saber qué resultado esperar.

## Validez de documentos y teléfonos

`safe` conserva el formato pero falla el control, así que ningún valor puede pertenecer a nadie. `valid` sirve para pruebas de aceptación: que un número pase el control no lo asocia a nadie, pero puede coincidir con uno emitido, así que solo para entornos que no llamen, envíen mensajes ni cobren. `invalid` falla a propósito, para pruebas negativas. Mismo DNI de España con la semilla `demo`, en los tres modos:

```text
safe     77709318G   la letra correcta sería T
valid    06383457Z   letra correcta
invalid  5318966X    siete dígitos
```

<details>
<summary>Qué cambia en cada modo, campo por campo</summary>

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

</details>

El modo se aplica a España, Estados Unidos y Reino Unido. Los 11 países de nivel básico (México, Argentina, Colombia, Chile, Francia, Alemania, Brasil, Arabia Saudí `sa`, Emiratos Árabes Unidos `ae`, Egipto `eg` y Marruecos `ma`) siempre usan `safe`. En los cuatro países árabes los emails y usuarios llevan la transliteración latina del nombre.

## Garantía sintética

- Todo sale de listas internas y de un PRNG con semilla. No hay base de datos de personas ni peticiones de red.
- Emails en `example.com`, `.org` y `.net`, y webs en `.example` (RFC 2606).
- Los códigos postales son reales y coherentes con la ciudad, porque un código postal no identifica a nadie; la calle y el número son inventados. En `invalid` llevan prefijos inexistentes.
- IP en rangos de documentación (RFC 5737, RFC 3849) y MAC administradas localmente.
- Los nombres son combinaciones al azar de nombres y apellidos comunes.
- La fecha de referencia es fija: 2026-01-01.

Sintético no equivale a anónimo a efectos legales cuando los datos se derivan de datos reales; aquí no se usa ninguno. Esto no es asesoría legal.

## Qué no hace

No anonimiza datos reales y no consulta registros oficiales: un número «válido» solo pasa el algoritmo de control. Los países de nivel básico no tienen modo válido ni inválido. No hay API ni servicio: se genera en el navegador o en el CLI.

---

Para quien trabaja en el repositorio:

## Arquitectura

```text
index.html, assets/css/       interfaz (site.css; theme.css pasa los colores a los tokens de LUZ; luz-bridge.css deja los elementos propios como estaban)
assets/fonts/                 ET Book (MIT)
assets/vendor/                driver.js (guía) y LUZ, con sus licencias
src/ui/main.js                dato, perfil, tabla, copiar y descargar
src/ui/components/            web components propios: <md-record> (ficha de un registro) y <md-field-search> (buscador de campos)
src/ui/highlight.js           resaltado de la salida
src/ui/i18n.js, i18n/         idiomas: la clave es el texto en español
src/ui/tour.js, motion.js     guía paso a paso y animaciones
src/ui/worker.js              descarga completa en segundo plano (mismos bytes que el CLI)
src/core/config.js            valida la configuración y crea el plan (web y CLI)
src/core/checksums.js         DNI, NIE, SSN, NINO, NHS, CIF, EIN, VAT GB, IBAN, CCC, ABA, Luhn
src/core/engine.js            lotes, tablas relacionadas, unicidad, calculados y agregados
src/core/seed.js              semilla única por defecto
src/core/zip.js               ZIP sin compresión (para XLSX y ZIP de tablas)
src/edge/                     catálogo de casos límite por tipo
src/core/prng.js, dates.js, text.js
src/locales/                  un módulo por país; es, us y gb completos, el resto básico
src/domains/                  un módulo por categoría (persona, dirección, documentos, empresa, empleo, finanzas, comercio, salud, telecom, fechas, internet)
src/profiles/                 preajustes de una tabla y perfiles de varias
src/exporters/                un módulo por formato
schemas/config.schema.json    contrato de la configuración
bin/mockdata.js               CLI
test/                         node --test
```

Para añadir un país, un dominio o un formato, crea el archivo y añade una línea en el `index.js` de su carpeta. Un idioma nuevo es un diccionario en `src/ui/i18n/`; el test `test/i18n.test.js` falla si una cadena del código no está traducida.

Los 65 tests cubren los algoritmos de control (valores de referencia y miles de generaciones por modo), las tarjetas de prueba, el determinismo, los exportadores (el XLSX se descomprime y se comprueba su CRC), los casos límite, los rangos y la aceptación: 1000 usuarios de España sin errores de formato, 10 000 registros en menos de 1 s y el CLI con los mismos bytes que el núcleo.

### Publicación

Cada push a `main` pasa los tests y publica en GitHub Pages ([`.github/workflows/pages.yml`](.github/workflows/pages.yml)) solo lo que la página necesita: `index.html`, `assets`, `src`, `schemas`, `LICENSE`, `robots.txt` y `sitemap.xml`. Los rastreadores leen el `robots.txt` de la raíz del dominio, que ya declara «búsqueda sí, entrenamiento no» para todo el sitio; el de este repositorio solo vale con un dominio propio.

### Pendiente

- Fase 4 del plan: manifiesto de cada generación, informe de calidad, ejemplo de GitHub Action y ejemplos para OpenAPI.
- Comprobar con las fuentes oficiales los rangos de ejemplo (ZIP por ciudad, Ofcom para ficción, prefijos de EIN y ABA).
- Abrir el Parquet con un lector de referencia (pyarrow, DuckDB, Spark): los tests usan un decodificador propio, que solo prueba coherencia interna.
- Confirmar con NHS Digital que el rango 999 está reservado para pruebas, y el uso del TAC `00` (IMEI) y del BIC con localidad `x0`.
- Probar el XLSX en Microsoft Excel (se ha comprobado con LibreOffice); Excel admite como mucho 1 048 576 filas por hoja.
- Las traducciones al inglés y al árabe las hizo una IA y ninguna persona nativa las ha revisado. Los valores generados (profesiones, productos, estados de pedido) siguen en español en todos los países.
- Revisión con lector de pantalla: la interfaz solo se ha comprobado con axe y a mano.

## Créditos

Nando Muñoz ([nandomunoz.com](https://nandomunoz.com)). Los commits están firmados como NandoVejer.

Material de terceros, todo con licencia MIT y su aviso junto a los ficheros:

- La fuente ET Book, de Edward Tufte y colaboradores: [`assets/fonts/LICENSE-ETBook.txt`](assets/fonts/LICENSE-ETBook.txt).
- driver.js, de Kamran Ahmed, para la guía paso a paso: [`assets/vendor/driver.js/LICENSE`](assets/vendor/driver.js/LICENSE).
- LUZ, de Fernando Muñoz y colaboradores de LUZ: [`assets/vendor/luz/catalog/LICENSE`](assets/vendor/luz/catalog/LICENSE).
- Los números de tarjeta de prueba los publican Visa, Mastercard, Stripe y otras pasarelas.

## Licencia

[GNU AGPL-3.0](LICENSE). Úsalo gratis, también en proyectos comerciales; si distribuyes una versión modificada, o la ofreces como servicio web a otras personas, comparte su código fuente con la misma licencia. Los datos generados no quedan bajo la AGPL. La fuente ET Book, driver.js y LUZ son MIT, compatibles, con su licencia en la carpeta de cada uno.

Este README lo redactó un asistente de IA (luz-readme).
