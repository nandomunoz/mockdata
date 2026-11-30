# LUZ 0.5.0 (copia local)

Copia de los ficheros de [LUZ](https://github.com/luz-ds) que usa la página, servidos desde este mismo sitio en lugar de un CDN,
para que la página no haga peticiones a terceros (ni envíe la IP de quien la visita).

| Paquete | Versión | Licencia |
|---|---|---|
| `@luz-ds/tokens` (incluye las fuentes ET Book) | 0.5.0 | MIT, ver `tokens/LICENSE` |
| `@luz-ds/core` | 0.5.0 | MIT, ver `core/LICENSE` |
| `@luz-ds/catalog` | 0.5.0 | MIT, ver `catalog/LICENSE` |

Solo están los ficheros que la página carga, también los que se importan bajo demanda (`import()`) y las fuentes.
Para actualizar, sustituye la carpeta de cada paquete por la de la nueva versión (`npm pack @luz-ds/<paquete>`) y comprueba la página.
