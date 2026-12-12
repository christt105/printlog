---
type: print-model
project: "[[Impresora 3D]]"
estado: Idea
url: https://makerworld.com/es/models/783010-underware-2-0-infinite-cable-management
autor: BlackjackDuck y Hands on Katie
cover:
licencia: CC BY-NC-SA
carpeta: http://192.168.1.15:8900/files/Disco/30-39_Creativo/31_3D_Modeling_Printing/31.02_Print_Ready/Underware%20-%20rejilla%20openGrid%20y%20soporte%20del%20switch
material:
tiempo:
gramos:
impresiones: 0
ultima_impresion:
tags:
  - organizacion
  - cables
---
# Underware - rejilla openGrid y soporte del switch

Primera fase de Underware: la rejilla openGrid bajo la mesa y un soporte a medida para el switch. Los canales de cables y el soporte del cargador del portátil vienen después. Guía general en [[Biblia/Underware|Underware]].

## Piezas de esta fase
- Rejilla openGrid (generador de BlackjackDuck en MakerWorld).
- Item Holder, probablemente en variante Clamshell, para el switch.
- Conectores de montaje del Item Holder a openGrid (Multiconnect Snap y plegable, en el Printables de openGrid).

## Archivos
- `openGrid_4x4.stl`: baldosa Lite de 4x4 (112 x 112 x 4 mm) del generador de MakerWorld 1304337, para la prueba.
- `placa-mercusys-opengrid-lite.stl` (y su `.scad`): placa propia para el switch, en forma de T para gastar menos plástico. Mismos cuatro agujeros M3 que [[Mercusys MS105G - soporte Underware|la placa de Multiboard]] (57,4 mm entre parejas, 11,3 mm dentro de cada pareja) y dos snaps de openGrid Lite integrados a 28 mm. 4,6 mm de grosor con tuercas M3 embutidas en la cara de la rejilla; la holgura entre cabeza y placa se ajusta enroscando. Los agujeros quedan centrados en huecos de la baldosa, así que la punta del tornillo entra en el hueco. Tornillería: 4 tornillos M3 x 8 (o x 10 si el anclaje es grueso) y 4 tuercas M3 DIN 934; la cabeza tiene que pasar por el agujero grande del anclaje y no por la ranura. Snaps de `opengrid-snap.scad` de QuackWorks (CC BY-NC-SA); para regenerar hacen falta BOSL2 y QuackWorks junto al `.scad` (con OpenSCAD 2021, `OPENSCADPATH` apuntando a esa carpeta). Desde el 2026-12-11 (versión 2): agujeros de 3,4 mm, huecos de tuerca de 5,9 mm y snaps reducidos a 24,3 mm (`snap_clearance = 0.25`), porque la versión 1 no entraba en la baldosa y el tornillo pasaba atornillado. Detalle en [[Imprimir la rejilla openGrid y el soporte del switch - ug5w2k]].
Guardar los STL en `31.02_Print_Ready/Underware - rejilla openGrid y soporte del switch/` del NAS y rellenar `carpeta`.

## Impresiones
![[Project Management/Impresora 3D/Impresiones.base#Del modelo]]
