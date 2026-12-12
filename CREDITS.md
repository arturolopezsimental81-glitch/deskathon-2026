# Créditos de los modelos 3D

El catálogo de Zene usa modelos 3D de Kenney, todos con licencia
[Creative Commons Zero (CC0 1.0)](https://creativecommons.org/publicdomain/zero/1.0/):
dominio público, sin atribución obligatoria. Igual le damos el crédito a Kenney.

| Paquete | Versión | Autor | Licencia | Fuente |
| --- | --- | --- | --- | --- |
| Nature Kit | 2.1 | Kenney ([kenney.nl](https://kenney.nl)) | CC0 1.0 | https://kenney.nl/assets/nature-kit |
| Castle Kit | 2.0 | Kenney ([kenney.nl](https://kenney.nl)) | CC0 1.0 | https://kenney.nl/assets/castle-kit |
| Furniture Kit | 2.0 | Kenney ([kenney.nl](https://kenney.nl)) | CC0 1.0 | https://kenney.nl/assets/furniture-kit |
| Graveyard Kit | 5.0 | Kenney ([kenney.nl](https://kenney.nl)) | CC0 1.0 | https://kenney.nl/assets/graveyard-kit |
| Fantasy Town Kit | 2.0 | Kenney ([kenney.nl](https://kenney.nl)) | CC0 1.0 | https://kenney.nl/assets/fantasy-town-kit |

La licencia de cada paquete se confirmó en su `License.txt` el 10 de diciembre de 2026.

Cuando Meshy está encendido en el worker (`MESHY_ACTIVO=true`), el planificador puede pedir una
pieza que no está en estos paquetes, a lo más una por escena. La genera la API de Meshy
([meshy.ai](https://www.meshy.ai)) como malla sin textura (modelo `meshy-t2.5`), el worker la
pinta de un solo color y la guarda en la tabla `assets` con `origin = 'meshy'`. Mientras se
hace, la escena la muestra como una caja.
