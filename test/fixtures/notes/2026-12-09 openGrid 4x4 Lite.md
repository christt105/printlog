---
type: print
project: "[[Impresora 3D]]"
modelo: "[[Underware - rejilla openGrid y soporte del switch]]"
fecha: 2026-12-09
resultado:
calidad:
filamento: Elegoo PLA+ negro (perfil "Elegoo PLA+ Negro")
boquilla: 200
cama: 60
altura_capa: 0.2
tiempo: 1h 27m (estimado)
gramos: 10.53
carpeta: http://192.168.1.15:8900/files/Disco/30-39_Creativo/31_3D_Modeling_Printing/31.04_Impresiones/2026-12-09%20openGrid%204x4%20Lite
fotos:
  - 2026-12-09 primera capa.jpg
  - 2026-12-09 primera capa esquina.jpg
  - 2026-12-09 terminada.jpg
  - 2026-12-09 conector Mercusys.jpg
cover: 2026-12-09 terminada.jpg
tags:
  - opengrid
  - primera-capa
related:
  - "[[Project Management/Tasks/Imprimir la rejilla openGrid y el soporte del switch - ug5w2k]]"
  - "[[Project Management/Tasks/Nivelar la cama y ajustar la primera capa - 8wn2fd]]"
  - "[[Project Management/Impresora 3D/Impresiones/2026-11-27 Soporte Mercusys MS105G]]"
---
# 2026-12-09 openGrid 4x4 Lite

Baldosa Lite de 4x4 (112 x 112 x 4 mm) del generador de openGrid de MakerWorld, como prueba antes de la rejilla grande. G-code `openGrid_4x4_PLA_1h27m.gcode` en `31.04_Impresiones`. Primera impresión con los e-steps corregidos (415.2) y la temperatura de la torre (200 °C), flujo 0.98.

## Bien
- Cara superior plana, sin las crestas ni los bordes levantados alrededor de los agujeros del [[2026-11-27 Soporte Mercusys MS105G|soporte Mercusys]]: la sobreextrusión ha desaparecido con los e-steps.
- Paredes, chaflanes y agujeros de tornillo limpios, casi sin hilos.

## Mal
- Primera capa alta, más en una esquina: líneas redondeadas y separadas, se veía la cama entre ellas en los triángulos. Se pegó igual y esa cara va contra la mesa.
- El conector de Underware 2.0 del soporte Mercusys no encaja en openGrid, como se esperaba (es de Multiboard, rejilla de 25 mm).

## La próxima vez
- [ ] Nivelar la cama antes de la rejilla grande ([[Nivelar la cama y ajustar la primera capa - 8wn2fd]]).
- [ ] Imprimir un snap de openGrid para probar cómo engancha en la baldosa.
